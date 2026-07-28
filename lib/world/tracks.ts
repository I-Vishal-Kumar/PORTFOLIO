import {
  WebGLRenderTarget,
  Scene,
  OrthographicCamera,
  InstancedMesh,
  PlaneGeometry,
  MeshBasicMaterial,
  CanvasTexture,
  Object3D,
  AdditiveBlending,
  DoubleSide,
  LinearFilter,
  type WebGLRenderer,
  type Texture,
  type MeshStandardMaterial,
} from "three";

/**
 * TIRE TRACKS — an influence map the kart stamps as it drives, so the world can
 * REACT (grass flattens along your path). Bruno's trick (folio-2025 Tracks.js),
 * simplified for our fixed play area: one top-down orthographic render target
 * covering the whole drivable region; the kart drops soft additive "stamps" into
 * a ring buffer; the grass shader samples it by world position and mows tufts
 * where tracks exist. Old tracks vanish as the ring buffer wraps → grass regrows.
 */

export const TRACKS_WORLD = 170; // covers world XZ in [-85, 85]
const RES = 1024; // ~0.17 u/texel
const N = 1500; // ring-buffer stamps (~600u of recent trail)
const STEP = 0.4; // min kart travel between stamps
const STAMP = 2.3; // stamp diameter in world units

let rt: WebGLRenderTarget | null = null;
let scene: Scene | null = null;
let cam: OrthographicCamera | null = null;
let mesh: InstancedMesh | null = null;
let dummy: Object3D | null = null;
let idx = 0;
let lastX = 1e9;
let lastZ = 1e9;
let dirty = true;

function makeStampTex(): CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d")!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,0.9)");
  g.addColorStop(0.5, "rgba(255,255,255,0.4)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
}

/** Idempotent — safe to call from every consumer. */
export function initTracks() {
  if (rt) return;
  rt = new WebGLRenderTarget(RES, RES, { depthBuffer: false, stencilBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter });
  scene = new Scene();
  cam = new OrthographicCamera(-TRACKS_WORLD / 2, TRACKS_WORLD / 2, TRACKS_WORLD / 2, -TRACKS_WORLD / 2, 0.1, 100);
  cam.position.set(0, 50, 0);
  cam.up.set(0, 0, -1); // world +X → +u, world +Z → -v (matched in the grass shader)
  cam.lookAt(0, 0, 0);

  const geo = new PlaneGeometry(1, 1);
  geo.rotateX(-Math.PI / 2); // lie flat on XZ
  const smat = new MeshBasicMaterial({ map: makeStampTex(), transparent: true, blending: AdditiveBlending, depthTest: false, depthWrite: false, side: DoubleSide });
  mesh = new InstancedMesh(geo, smat, N);
  mesh.frustumCulled = false;
  dummy = new Object3D();
  dummy.position.set(0, -1000, 0);
  dummy.scale.setScalar(0);
  dummy.updateMatrix();
  for (let i = 0; i < N; i++) mesh.setMatrixAt(i, dummy.matrix);
  mesh.instanceMatrix.needsUpdate = true;
  scene.add(mesh);
}

export function getTracksTexture(): Texture | null {
  return rt ? rt.texture : null;
}

/** Drop a stamp at the kart position (throttled by distance). */
export function stampTrack(x: number, z: number) {
  if (!mesh || !dummy) return;
  if ((x - lastX) ** 2 + (z - lastZ) ** 2 < STEP * STEP) return;
  lastX = x;
  lastZ = z;
  dummy.position.set(x, 0, z);
  dummy.rotation.set(0, Math.random() * Math.PI, 0);
  dummy.scale.set(STAMP, 1, STAMP);
  dummy.updateMatrix();
  mesh.setMatrixAt(idx, dummy.matrix);
  mesh.instanceMatrix.needsUpdate = true;
  idx = (idx + 1) % N;
  dirty = true;
}

/** Re-render the stamp buffer into the RT (call once per frame with the renderer). */
export function renderTracks(gl: WebGLRenderer) {
  if (!rt || !scene || !cam || !dirty) return;
  dirty = false;
  const prev = gl.getRenderTarget();
  gl.setRenderTarget(rt);
  gl.render(scene, cam);
  gl.setRenderTarget(prev);
}

/**
 * Patch an INSTANCED MeshStandardMaterial so its instances flatten where the kart
 * has driven — same tracks RT the grass reads. Used for flowers + mushrooms so
 * they get crushed too. `flatten` = how far to squash the height (0..1).
 */
export function applyCrush(mat: MeshStandardMaterial, flatten = 0.85) {
  mat.onBeforeCompile = (shader) => {
    initTracks();
    shader.uniforms.uTracks = { value: getTracksTexture() };
    shader.uniforms.uTracksSize = { value: TRACKS_WORLD };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D uTracks;\nuniform float uTracksSize;")
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec2 _tuv = vec2(instanceMatrix[3][0], -instanceMatrix[3][2]) / uTracksSize + 0.5;
          float _crush = clamp(texture2D(uTracks, _tuv).r, 0.0, 1.0);
          transformed.y *= 1.0 - _crush * ${flatten.toFixed(3)};
          transformed.xz *= 1.0 + _crush * 0.18;
        #endif`,
      );
  };
  mat.needsUpdate = true;
}
