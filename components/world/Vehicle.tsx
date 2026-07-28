"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import {
  RigidBody,
  CuboidCollider,
  useRapier,
  useBeforePhysicsStep,
  type RapierContext,
  type RapierRigidBody,
} from "@react-three/rapier";
import { Group, MathUtils, Quaternion, Vector3, MeshStandardMaterial, Mesh } from "three";
import { useDriveControls } from "./useDriveControls";
import { updateVehicleSound, playHit } from "@/lib/world/audio";
import { updateTabTitle } from "@/lib/world/tabTitle";

/* ------------------------------------------------------------------ *
 * TUNING — Phase 0 first-pass values. Starting points to dial in by
 * feel; none are sacred. Grouped here on purpose.
 * ------------------------------------------------------------------ */
const SPAWN: [number, number, number] = [0, 1.5, 0];

// Chassis (half-extents).
const CHASSIS_HALF: [number, number, number] = [0.85, 0.28, 1.6];
const SHELL_MASS = 2; // upper body
const BALLAST_MASS = 10; // low slab → keeps centre-of-mass low, resists flips
const BALLAST_Y = -0.22;

// Wheels.
const WHEEL_RADIUS = 0.36;
const WHEEL_WIDTH = 0.3;
const WHEEL_X = 0.86; // half-track
const FRONT_Z = 1.15;
const REAR_Z = -1.2;
const CONNECT_Y = -0.1; // suspension top, relative to chassis centre

// Suspension (rapier internal units — tune live).
const SUSPENSION_REST = 0.28;
const SUSPENSION_STIFFNESS = 28;
const SUSPENSION_COMPRESSION = 0.9;
const SUSPENSION_RELAX = 0.95;
const MAX_SUSPENSION_TRAVEL = 0.18;
const MAX_SUSPENSION_FORCE = 100000;
const FRICTION_SLIP = 1.6;
const SIDE_FRICTION = 0.8;

// Drive.
const ENGINE_FORCE = 60; // per wheel, applied to all four (AWD — forgiving)
const REVERSE_FACTOR = 0.55;
const MAX_STEER = 0.55; // radians
const STEER_SPEED = 6; // how fast steering eases toward target
const BRAKE_FORCE = 12;

// Chassis damping → gives a natural top speed (raycast vehicles have no drag).
const LINEAR_DAMPING = 0.4;
const ANGULAR_DAMPING = 0.6;

// A jump counts as a "Full Send" if all wheels leave the ground for this long
// AND the kart travels a bit horizontally (rules out the spawn drop / kerb bumps).
const JUMP_MIN_AIRTIME = 0.35;
const JUMP_MIN_DIST = 3;

// Camera — diorama lens (Bruno-style): long focal length + high ¾ angle, and a
// DOUBLE-smoothed follow (kart → focus point → camera) so motion reads cinematic,
// not rigidly bolted on. Tune these three lines for framing.
const CAM_OFFSET = new Vector3(0, 8, -20); // behind (-Z) + above; yaw-rotated. Lower angle + further back = more world in frame
const CAM_LOOK_Y = 1.2;
const CAM_LOOK_AHEAD = 3.5; // look this far ahead of the kart → it sits lower in frame, more road visible
const CAM_SMOOTH = 3.5; // camera-position ease rate
const FOCUS_SMOOTH = 9; // focus-point ease rate toward the kart (the 2nd smoothing stage)
const SPEED_ZOOM = 0.26; // extra pull-back at top speed (fraction of offset)
// Collision camera-roll: a damped harmonic oscillator kicked by impacts.
const ROLL_DAMPING = 4;
const ROLL_PULL = 90;

// [x, z] per wheel; indices 0,1 are the (steered) front wheels.
const WHEELS: [number, number][] = [
  [WHEEL_X, FRONT_Z],
  [-WHEEL_X, FRONT_Z],
  [WHEEL_X, REAR_Z],
  [-WHEEL_X, REAR_Z],
];
const FRONT = new Set([0, 1]);

type VehicleController = ReturnType<RapierContext["world"]["createVehicleController"]>;

export interface VehicleProps {
  /** Optional DOM node updated with live speed — set from the HUD. */
  speedRef?: RefObject<HTMLSpanElement | null>;
  /** Optional [x,z] ref updated each frame — used by the zone proximity sensor + minimap. */
  posRef?: RefObject<[number, number]>;
  /** Fires when the kart clears a real jump (airtime + distance) — the ramp egg. */
  onJump?: (airtime: number, dist: number) => void;
  /** 100%-completion reward: a golden paint job. */
  gold?: boolean;
  /** Fires true when the kart is flipped/wedged for a while (offer a reset hint). */
  onStuck?: (stuck: boolean) => void;
  /** Fires on stunts: a landed ramp flip, or ending up turtle (roof-down). */
  onTrick?: (trick: "flip" | "turtle") => void;
}

export default function Vehicle({ speedRef, posRef, onJump, gold, onStuck, onTrick }: VehicleProps) {
  const { world, rapier } = useRapier();
  const camera = useThree((s) => s.camera);

  const chassisRef = useRef<RapierRigidBody | null>(null);
  const controllerRef = useRef<VehicleController | null>(null);
  const steerRefs = useRef<(Group | null)[]>([]);
  const rollRefs = useRef<(Group | null)[]>([]);
  const steerValue = useRef(0);
  const frame = useRef(0);
  const air = useRef({ up: false, t: 0, x: 0, z: 0 }); // airtime tracking for the jump egg
  const focus = useRef(new Vector3()); // smoothed camera focus point (2nd smoothing stage)
  const focusInit = useRef(false);
  const roll = useRef({ value: 0, speed: 0, cd: 0 }); // collision camera-roll oscillator
  // Kart juice: eased visual suspension + steering per wheel, antenna wobble, stuck timer.
  const wheelVis = useRef({ susp: [SUSPENSION_REST, SUSPENSION_REST, SUSPENSION_REST, SUSPENSION_REST], steer: [0, 0, 0, 0] });
  const antennaRef = useRef<Group>(null);
  const prevVel = useRef({ x: 0, z: 0 });
  const stuckState = useRef({ t: 0, on: false });
  const trick = useRef({ spin: 0, turtleArmed: true }); // airborne pitch accumulation + turtle latch
  const [chassisReady, setChassisReady] = useState(false);

  // Rear brake/reverse light meshes — materials declared in JSX, mutated per
  // frame via these refs (the standard R3F pattern, like the wheel refs).
  const brakeRefs = useRef<(Mesh | null)[]>([]);

  const scratch = useMemo(
    () => ({ pos: new Vector3(), desired: new Vector3(), fwd: new Vector3(), look: new Vector3(), quat: new Quaternion(), yaw: new Quaternion(), up: new Vector3(0, 1, 0), right: new Vector3(), upv: new Vector3() }),
    [],
  );

  // Kick the camera-roll oscillator on a real impact (wired to chassis contacts).
  const kickRoll = useCallback((force: number) => {
    const r = roll.current;
    if (r.cd > 0) return; // brief cooldown so grinding a wall doesn't jitter
    const s = Math.min(0.085, force * 0.00022);
    if (s < 0.007) return; // ignore gentle rubs
    r.speed += s * (Math.random() < 0.5 ? 1 : -1);
    r.cd = 0.16;
  }, []);

  const setChassis = useCallback((body: RapierRigidBody | null) => {
    chassisRef.current = body;
    if (body) setChassisReady(true);
  }, []);

  const reset = useCallback(() => {
    const c = chassisRef.current;
    if (!c) return;
    c.setTranslation({ x: SPAWN[0], y: SPAWN[1], z: SPAWN[2] }, true);
    c.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true);
    c.setLinvel({ x: 0, y: 0, z: 0 }, true);
    c.setAngvel({ x: 0, y: 0, z: 0 }, true);
  }, []);

  const controls = useDriveControls(reset);

  // Build the raycast vehicle controller once the chassis body exists.
  useEffect(() => {
    const chassis = chassisRef.current;
    if (!chassis) return;

    const controller = world.createVehicleController(chassis);
    const suspensionDir = new rapier.Vector3(0, -1, 0);
    const axle = new rapier.Vector3(-1, 0, 0);

    for (const [x, z] of WHEELS) {
      controller.addWheel(new rapier.Vector3(x, CONNECT_Y, z), suspensionDir, axle, SUSPENSION_REST, WHEEL_RADIUS);
    }
    for (let i = 0; i < WHEELS.length; i++) {
      controller.setWheelSuspensionStiffness(i, SUSPENSION_STIFFNESS);
      controller.setWheelMaxSuspensionTravel(i, MAX_SUSPENSION_TRAVEL);
      controller.setWheelSuspensionCompression(i, SUSPENSION_COMPRESSION);
      controller.setWheelSuspensionRelaxation(i, SUSPENSION_RELAX);
      controller.setWheelMaxSuspensionForce(i, MAX_SUSPENSION_FORCE);
      controller.setWheelFrictionSlip(i, FRICTION_SLIP);
      controller.setWheelSideFrictionStiffness(i, SIDE_FRICTION);
    }
    controllerRef.current = controller;

    return () => {
      controllerRef.current = null;
      try {
        (controller as unknown as { free?: () => void }).free?.();
      } catch {
        /* world may already be torn down */
      }
    };
  }, [world, rapier, chassisReady]);

  // Apply driver input + integrate the vehicle, locked to the physics step.
  useBeforePhysicsStep((w) => {
    const controller = controllerRef.current;
    if (!controller) return;
    const c = controls.current;
    const dt = w.timestep;

    const engine = c.forward ? ENGINE_FORCE : c.back ? -ENGINE_FORCE * REVERSE_FACTOR : 0;
    const brake = c.brake ? BRAKE_FORCE : 0;
    const target = (c.left ? MAX_STEER : 0) - (c.right ? MAX_STEER : 0);
    steerValue.current = MathUtils.lerp(steerValue.current, target, 1 - Math.exp(-dt * STEER_SPEED));

    for (let i = 0; i < WHEELS.length; i++) {
      controller.setWheelEngineForce(i, engine);
      controller.setWheelBrake(i, brake);
      if (FRONT.has(i)) controller.setWheelSteering(i, steerValue.current);
    }
    controller.updateVehicle(dt);
  });

  // Sync wheel visuals + chase camera each render frame.
  useFrame((_, delta) => {
    const controller = controllerRef.current;
    const chassis = chassisRef.current;
    if (!controller || !chassis) return;

    const p = chassis.translation();

    // Safety net: if the car ever falls through or gets flung off the map,
    // respawn it instead of leaving the camera staring into empty space.
    if (p.y < -8 || Math.abs(p.x) > 250 || Math.abs(p.z) > 250) {
      reset();
      return;
    }
    if (posRef) posRef.current = [p.x, p.z];

    // Wheel-ground contact count — feeds both the jump egg and engine/tire sound.
    const cc = controller as unknown as { wheelIsInContact?(i: number): boolean };
    let contacts = 0;
    for (let i = 0; i < WHEELS.length; i++) if (cc.wheelIsInContact?.(i)) contacts++;

    // Airtime → jump egg: all wheels off the ground for JUMP_MIN_AIRTIME while
    // moving JUMP_MIN_DIST horizontally = a real ramp launch (not the spawn drop).
    if (onJump) {
      const a = air.current;
      if (contacts === 0) {
        if (!a.up) {
          a.up = true;
          a.t = 0;
          a.x = p.x;
          a.z = p.z;
        } else {
          a.t += delta;
        }
      } else if (a.up) {
        a.up = false;
        const dist = Math.hypot(p.x - a.x, p.z - a.z);
        if (a.t > JUMP_MIN_AIRTIME && dist > JUMP_MIN_DIST) onJump(a.t, dist);
      }
    }

    // Stunts (Bruno's flip detection): accumulate PITCH rotation (angvel about the
    // kart's right axis) while airborne; landing upright with ≳¾ of a full rotation
    // banked = a flip. Turtle = resting roof-down (latched, re-arms when upright).
    if (onTrick) {
      const rot0 = chassis.rotation();
      scratch.quat.set(rot0.x, rot0.y, rot0.z, rot0.w);
      scratch.right.set(1, 0, 0).applyQuaternion(scratch.quat);
      scratch.upv.set(0, 1, 0).applyQuaternion(scratch.quat);
      const tk = trick.current;
      if (contacts === 0) {
        const av = chassis.angvel();
        tk.spin += (av.x * scratch.right.x + av.y * scratch.right.y + av.z * scratch.right.z) * delta;
      } else {
        if (Math.abs(tk.spin) > 4.4 && scratch.upv.y > 0.55) onTrick("flip");
        tk.spin = 0;
      }
      if (scratch.upv.y < -0.35) {
        if (tk.turtleArmed) {
          tk.turtleArmed = false;
          onTrick("turtle");
        }
      } else if (scratch.upv.y > 0.6) {
        tk.turtleArmed = true;
      }
    }

    const wv = wheelVis.current;
    for (let i = 0; i < WHEELS.length; i++) {
      const steer = steerRefs.current[i];
      const rollG = rollRefs.current[i];
      if (!steer || !rollG) continue;
      // suspension: ease the visual toward the physics length (squat/rebound spring)
      const targetSusp = controller.wheelSuspensionLength(i) ?? SUSPENSION_REST;
      wv.susp[i] += (targetSusp - wv.susp[i]) * (1 - Math.exp(-25 * delta));
      steer.position.set(WHEELS[i][0], CONNECT_Y - wv.susp[i], WHEELS[i][1]);
      // steering: ease the visual yaw so the wheels turn smoothly
      const targetSteer = controller.wheelSteering(i) ?? 0;
      wv.steer[i] += (targetSteer - wv.steer[i]) * (1 - Math.exp(-16 * delta));
      steer.rotation.y = wv.steer[i];
      rollG.rotation.x = controller.wheelRotation(i) ?? 0;
    }

    // Diorama chase camera. Stage 1: ease a FOCUS point toward the kart. Stage 2:
    // ease the camera toward a yaw-aligned offset from that focus (pulled back at
    // speed). Two smoothings = cinematic lag, not a rigid bolt-on.
    const r = chassis.rotation();
    scratch.pos.set(p.x, p.y, p.z);
    const f = focus.current;
    if (!focusInit.current) { f.copy(scratch.pos); focusInit.current = true; }
    f.lerp(scratch.pos, 1 - Math.exp(-delta * FOCUS_SMOOTH));

    scratch.quat.set(r.x, r.y, r.z, r.w);
    scratch.fwd.set(0, 0, 1).applyQuaternion(scratch.quat);
    const yaw = Math.atan2(scratch.fwd.x, scratch.fwd.z);
    scratch.yaw.setFromAxisAngle(scratch.up, yaw);
    const speed = Math.abs(controller.currentVehicleSpeed());
    const zoom = 1 + SPEED_ZOOM * MathUtils.smoothstep(speed, 8, 34);
    scratch.desired.copy(CAM_OFFSET).multiplyScalar(zoom).applyQuaternion(scratch.yaw).add(f);
    camera.position.lerp(scratch.desired, 1 - Math.exp(-delta * CAM_SMOOTH));
    // look slightly AHEAD of the kart so it sits lower in frame (more road visible)
    scratch.look.set(f.x + Math.sin(yaw) * CAM_LOOK_AHEAD, f.y + CAM_LOOK_Y, f.z + Math.cos(yaw) * CAM_LOOK_AHEAD);
    camera.lookAt(scratch.look);

    // Collision roll: damped oscillator on camera Z, applied after lookAt.
    const rl = roll.current;
    rl.cd = Math.max(0, rl.cd - delta);
    rl.speed += -rl.value * ROLL_PULL * delta;
    rl.value += rl.speed * delta;
    rl.speed *= Math.max(0, 1 - ROLL_DAMPING * delta);
    if (rl.value > 1e-4 || rl.value < -1e-4) camera.rotateZ(rl.value);

    // Engine / tire sound (no-op until audio boots on first gesture).
    const ci = controls.current;
    const throttle = ci.forward ? 1 : ci.back ? -1 : 0;
    const speedAbs = Math.abs(controller.currentVehicleSpeed());
    updateVehicleSound(throttle, speedAbs, ci.brake ? 1 : 0, contacts, delta);

    // ---- Kart juice ----
    // brake (red) / reverse (white) rear lights → bloom
    let er = 0, eg = 0, eb = 0, ei = 0;
    if (ci.brake) { er = 1; eg = 0.12; eb = 0.05; ei = 3; }
    else if (ci.back && !ci.forward) { er = 1; eg = 1; eb = 1; ei = 2.2; }
    for (let i = 0; i < 2; i++) {
      const lm = brakeRefs.current[i]?.material as MeshStandardMaterial | undefined;
      if (lm) { lm.emissive.setRGB(er, eg, eb); lm.emissiveIntensity = ei; }
    }

    // antenna: lean opposite to acceleration (inertia), eased
    const lv = chassis.linvel();
    const invDt = 1 / Math.max(delta, 1e-3);
    const accF = ((lv.x - prevVel.current.x) * Math.sin(yaw) + (lv.z - prevVel.current.z) * Math.cos(yaw)) * invDt;
    const accR = ((lv.x - prevVel.current.x) * Math.cos(yaw) - (lv.z - prevVel.current.z) * Math.sin(yaw)) * invDt;
    prevVel.current.x = lv.x;
    prevVel.current.z = lv.z;
    if (antennaRef.current) {
      const k = 1 - Math.exp(-9 * delta);
      antennaRef.current.rotation.x += (MathUtils.clamp(accF * 0.016, -0.5, 0.5) - antennaRef.current.rotation.x) * k;
      antennaRef.current.rotation.z += (MathUtils.clamp(-accR * 0.016, -0.5, 0.5) - antennaRef.current.rotation.z) * k;
    }

    // scrolling browser-tab kart
    updateTabTitle(speedAbs, delta);

    // stuck / upside-down → offer a reset hint
    if (onStuck) {
      scratch.fwd.set(0, 1, 0).applyQuaternion(scratch.quat); // chassis up vector (quat set above)
      const bad = scratch.fwd.y < 0.35 || ((ci.forward || ci.back) && speedAbs < 0.6);
      const st = stuckState.current;
      st.t = bad ? st.t + delta : 0;
      const nowStuck = st.t > 2.5;
      if (nowStuck !== st.on) {
        st.on = nowStuck;
        onStuck(nowStuck);
      }
    }

    if (speedRef?.current && (frame.current++ & 7) === 0) {
      speedRef.current.textContent = Math.abs(controller.currentVehicleSpeed()).toFixed(1);
    }
  });

  // 100% reward: bright golden paint. Kept low-metalness (no env map in the
  // scene) + a warm emissive sheen so it reads as gold, not dark metal.
  const bodyColor = gold ? "#f4c531" : "#E0A24E";
  const bodyRough = gold ? 0.34 : 0.5;
  const bodyMetal = gold ? 0.25 : 0.1;
  const bodyEmissive = gold ? "#4a3200" : "#000000";
  const bodyEmissiveI = gold ? 0.35 : 0;

  return (
    <RigidBody
      ref={setChassis}
      colliders={false}
      position={SPAWN}
      canSleep={false}
      linearDamping={LINEAR_DAMPING}
      angularDamping={ANGULAR_DAMPING}
      onContactForce={(payload) => {
        kickRoll(payload.totalForceMagnitude);
        playHit(payload.totalForceMagnitude);
      }}
    >
      {/* Shape collider (upper body) + low ballast slab to drop the COM. */}
      <CuboidCollider args={CHASSIS_HALF} mass={SHELL_MASS} />
      <CuboidCollider args={[CHASSIS_HALF[0], 0.12, CHASSIS_HALF[2]]} position={[0, BALLAST_Y, 0]} mass={BALLAST_MASS} />

      {/* ---- Kart visual (warm body pops on every season bg; +Z = forward) ---- */}
      {/* Floor pan / body */}
      <mesh position={[0, -0.02, 0]}>
        <boxGeometry args={[1.45, 0.34, 3.0]} />
        <meshStandardMaterial color={bodyColor} roughness={bodyRough} metalness={bodyMetal} emissive={bodyEmissive} emissiveIntensity={bodyEmissiveI} flatShading />
      </mesh>
      {/* Pointed nose */}
      <mesh position={[0, -0.02, 1.55]} rotation={[Math.PI / 2, 0, 0]}>
        <coneGeometry args={[0.55, 0.6, 4]} />
        <meshStandardMaterial color={bodyColor} roughness={bodyRough} metalness={bodyMetal} emissive={bodyEmissive} emissiveIntensity={bodyEmissiveI} flatShading />
      </mesh>
      {/* Rear engine block */}
      <mesh position={[0, 0.2, -1.05]}>
        <boxGeometry args={[1.0, 0.55, 0.8]} />
        <meshStandardMaterial color="#2b2b2b" roughness={0.6} flatShading />
      </mesh>
      {/* Seat base + back */}
      <mesh position={[0, 0.12, -0.35]}>
        <boxGeometry args={[0.7, 0.16, 0.7]} />
        <meshStandardMaterial color="#222" roughness={0.7} flatShading />
      </mesh>
      <mesh position={[0, 0.42, -0.62]} rotation={[-0.25, 0, 0]}>
        <boxGeometry args={[0.7, 0.6, 0.16]} />
        <meshStandardMaterial color="#222" roughness={0.7} flatShading />
      </mesh>
      {/* Steering column + wheel */}
      <mesh position={[0, 0.28, 0.4]} rotation={[0.7, 0, 0]}>
        <cylinderGeometry args={[0.04, 0.04, 0.5, 6]} />
        <meshStandardMaterial color="#1b1b1b" flatShading />
      </mesh>
      <mesh position={[0, 0.46, 0.55]} rotation={[0.7, 0, 0]}>
        <torusGeometry args={[0.18, 0.04, 6, 12]} />
        <meshStandardMaterial color="#1b1b1b" flatShading />
      </mesh>

      {/* Rear brake/reverse lights (emissive toggled per frame via refs) */}
      {[-0.42, 0.42].map((x, i) => (
        <mesh key={i} ref={(el) => { brakeRefs.current[i] = el; }} position={[x, 0.12, -1.52]}>
          <boxGeometry args={[0.24, 0.14, 0.08]} />
          <meshStandardMaterial color="#2a0806" emissive="#000000" emissiveIntensity={0} toneMapped={false} roughness={0.6} />
        </mesh>
      ))}

      {/* Antenna — a little spring that wobbles with acceleration */}
      <group ref={antennaRef} position={[-0.58, 0.3, -1.12]}>
        <mesh position={[0, 0.36, 0]}>
          <cylinderGeometry args={[0.012, 0.018, 0.72, 5]} />
          <meshStandardMaterial color="#141414" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.74, 0]}>
          <sphereGeometry args={[0.055, 8, 6]} />
          <meshStandardMaterial color="#ff5a3c" emissive="#ff5a3c" emissiveIntensity={0.7} toneMapped={false} />
        </mesh>
      </group>

      {/* Wheels: steer group (yaw) → roll group (spin) → cylinder laid on X. */}
      {WHEELS.map(([x, z], i) => (
        <group key={i} ref={(el) => { steerRefs.current[i] = el; }} position={[x, CONNECT_Y - SUSPENSION_REST, z]}>
          <group ref={(el) => { rollRefs.current[i] = el; }}>
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[WHEEL_RADIUS, WHEEL_RADIUS, WHEEL_WIDTH, 18]} />
              <meshStandardMaterial color="#2a2a2a" roughness={0.8} flatShading />
            </mesh>
            {/* hub marker so wheel rotation is visible */}
            <mesh rotation={[0, 0, Math.PI / 2]}>
              <boxGeometry args={[WHEEL_WIDTH + 0.02, WHEEL_RADIUS * 0.4, WHEEL_RADIUS * 0.4]} />
              <meshStandardMaterial color="#F3F1E8" roughness={0.6} />
            </mesh>
          </group>
        </group>
      ))}
    </RigidBody>
  );
}
