import { CanvasTexture, RepeatWrapping, SRGBColorSpace, NoColorSpace } from "three";

/**
 * Procedural leaf-cluster textures (NO downloads) — the missing "surface detail"
 * that makes foliage read as leafy instead of a plain smooth blob (see
 * ASSET_GUIDE.md). Pipeline: stamp many soft leaf ovals into a HEIGHT canvas →
 * derive a green COLOR map from height → derive a NORMAL map from height via a
 * Sobel filter. The normal map gives the single directional light per-leaf
 * light & shadow with NO shadow maps. Generated once, cached.
 */

function makeHeightCanvas(size: number, leaves: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, size, size);
  ctx.globalCompositeOperation = "lighten"; // overlapping leaves keep the higher point
  // deterministic-ish RNG so the texture is stable
  let s = 0x1234abcd;
  const rnd = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const stamp = (x: number, y: number) => {
    const r = size * (0.022 + rnd() * 0.05);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rnd() * Math.PI * 2);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.55, "rgba(165,165,165,0.85)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  for (let i = 0; i < leaves; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    stamp(x, y);
    // wrap copies near edges → seamless tiling
    if (x < size * 0.12) stamp(x + size, y);
    if (x > size * 0.88) stamp(x - size, y);
    if (y < size * 0.12) stamp(x, y + size);
    if (y > size * 0.88) stamp(x, y - size);
  }
  return c;
}

function makeColorCanvas(height: HTMLCanvasElement): HTMLCanvasElement {
  const size = height.width;
  const h = height.getContext("2d")!.getImageData(0, 0, size, size).data;
  const out = document.createElement("canvas");
  out.width = out.height = size;
  const octx = out.getContext("2d")!;
  const img = octx.createImageData(size, size);
  const lo = [30, 58, 24];
  const hi = [120, 168, 74];
  for (let i = 0; i < size * size; i++) {
    const t = h[i * 4] / 255;
    const e = t * t * (3 - 2 * t);
    img.data[i * 4] = lo[0] + (hi[0] - lo[0]) * e;
    img.data[i * 4 + 1] = lo[1] + (hi[1] - lo[1]) * e;
    img.data[i * 4 + 2] = lo[2] + (hi[2] - lo[2]) * e;
    img.data[i * 4 + 3] = 255;
  }
  octx.putImageData(img, 0, 0);
  return out;
}

function makeNormalCanvas(height: HTMLCanvasElement, strength: number): HTMLCanvasElement {
  const size = height.width;
  const src = height.getContext("2d")!.getImageData(0, 0, size, size).data;
  const H = (x: number, y: number) => {
    x = (x + size) % size;
    y = (y + size) % size;
    return src[(y * size + x) * 4] / 255;
  };
  const out = document.createElement("canvas");
  out.width = out.height = size;
  const octx = out.getContext("2d")!;
  const img = octx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const tl = H(x - 1, y - 1), t = H(x, y - 1), tr = H(x + 1, y - 1);
      const l = H(x - 1, y), r = H(x + 1, y);
      const bl = H(x - 1, y + 1), b = H(x, y + 1), br = H(x + 1, y + 1);
      const dx = tr + 2 * r + br - (tl + 2 * l + bl);
      const dy = bl + 2 * b + br - (tl + 2 * t + tr);
      let nx = -dx * strength;
      let ny = -dy * strength;
      const nz = 1;
      const inv = 1 / Math.hypot(nx, ny, nz);
      nx *= inv;
      ny *= inv;
      const i = (y * size + x) * 4;
      img.data[i] = (nx * 0.5 + 0.5) * 255;
      img.data[i + 1] = (ny * 0.5 + 0.5) * 255;
      img.data[i + 2] = (nz * inv * 0.5 + 0.5) * 255;
      img.data[i + 3] = 255;
    }
  }
  octx.putImageData(img, 0, 0);
  return out;
}

let cachedAlpha: CanvasTexture | null = null;

/**
 * Leaf-CLUMP alpha texture for leaf-cards: a ragged cluster of leaf shapes
 * (white = opaque) on black, used as `alphaMap` + alphaTest so each card cuts out
 * a clump of leaves. The card's RGB comes from the material/instance colour.
 */
export function getLeafAlpha(): CanvasTexture {
  if (cachedAlpha) return cachedAlpha;
  const size = 256;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "#fff";
  let s = 0x77aa31;
  const rnd = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const N = 17;
  for (let i = 0; i < N; i++) {
    const a = rnd() * Math.PI * 2;
    const rr = Math.pow(rnd(), 0.6) * size * 0.33;
    const cx = size / 2 + Math.cos(a) * rr;
    const cy = size / 2 + Math.sin(a) * rr;
    const lr = size * (0.06 + rnd() * 0.085);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rnd() * Math.PI * 2);
    ctx.beginPath();
    ctx.ellipse(0, 0, lr, lr * 1.7, 0, 0, Math.PI * 2); // tall leaf shape
    ctx.fill();
    ctx.restore();
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = NoColorSpace;
  cachedAlpha = tex;
  return tex;
}

let cachedFoliage: CanvasTexture | null = null;

/**
 * Ragged foliage-CLUMP alpha for AUTUMN canopy cards: pointed leaves radiating
 * from the centre with a heavy outward tail (some spike far out, gaps between) so
 * the card's silhouette is jagged, not a round puff. This is what stops the crown
 * reading as balls of leaves — each edge card cuts an irregular leafy outline.
 */
export function getFoliageAlpha(): CanvasTexture {
  if (cachedFoliage) return cachedFoliage;
  const size = 256;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "#fff";
  let s = 0x3ab19d;
  const rnd = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const N = 26;
  for (let i = 0; i < N; i++) {
    const a = rnd() * Math.PI * 2;
    // heavy outward tail: most leaves mid-radius, a few spike to the edge
    const rr = Math.pow(rnd(), 1.3) * size * 0.44;
    const cx = size / 2 + Math.cos(a) * rr;
    const cy = size / 2 + Math.sin(a) * rr;
    const lr = size * (0.045 + rnd() * 0.07);
    ctx.save();
    ctx.translate(cx, cy);
    // outer leaves point outward (radial); inner ones random → ragged fringe
    ctx.rotate(rr > size * 0.24 ? a + Math.PI / 2 + (rnd() - 0.5) * 0.6 : rnd() * Math.PI * 2);
    ctx.beginPath();
    ctx.moveTo(0, -lr * 1.9); // pointed tip
    ctx.quadraticCurveTo(lr * 0.85, 0, 0, lr * 1.1);
    ctx.quadraticCurveTo(-lr * 0.85, 0, 0, -lr * 1.9);
    ctx.fill();
    ctx.restore();
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = NoColorSpace;
  cachedFoliage = tex;
  return tex;
}

// ---------------------------------------------------------------------------
// Particle SPRITES (for THREE.Points): white shapes on a transparent canvas —
// used as `map` on PointsMaterial (tinted by material colour) so particles read
// as leaves/petals/snow instead of the default square point.
// ---------------------------------------------------------------------------

const spriteCache = new Map<string, CanvasTexture>();

function sprite(key: string, size: number, draw: (ctx: CanvasRenderingContext2D, s: number) => void): CanvasTexture {
  let t = spriteCache.get(key);
  if (t) return t;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  ctx.clearRect(0, 0, size, size);
  draw(ctx, size);
  t = new CanvasTexture(c);
  t.colorSpace = NoColorSpace;
  spriteCache.set(key, t);
  return t;
}

/** Falling-leaf sprite: a pointed leaf drawn diagonally, with a tiny stem. */
export function getLeafSprite(): CanvasTexture {
  return sprite("leaf", 64, (ctx, s) => {
    ctx.fillStyle = "#fff";
    ctx.strokeStyle = "#fff";
    ctx.translate(s / 2, s / 2);
    ctx.rotate(Math.PI / 4);
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.32); // tip
    ctx.quadraticCurveTo(s * 0.2, -s * 0.08, 0, s * 0.26); // right edge → base
    ctx.quadraticCurveTo(-s * 0.2, -s * 0.08, 0, -s * 0.32); // left edge
    ctx.fill();
    ctx.lineWidth = s * 0.045;
    ctx.beginPath(); // stem
    ctx.moveTo(0, s * 0.24);
    ctx.lineTo(0, s * 0.4);
    ctx.stroke();
  });
}

/** Petal sprite: a soft rounded teardrop. */
export function getPetalSprite(): CanvasTexture {
  return sprite("petal", 64, (ctx, s) => {
    ctx.fillStyle = "#fff";
    ctx.translate(s / 2, s / 2);
    ctx.rotate(0.6);
    ctx.beginPath();
    ctx.moveTo(0, s * 0.3);
    ctx.bezierCurveTo(-s * 0.28, s * 0.08, -s * 0.18, -s * 0.3, 0, -s * 0.3);
    ctx.bezierCurveTo(s * 0.18, -s * 0.3, s * 0.28, s * 0.08, 0, s * 0.3);
    ctx.fill();
  });
}

/** Snowflake sprite: a soft round dot (gaussian falloff). */
export function getSnowSprite(): CanvasTexture {
  return sprite("snow", 64, (ctx, s) => {
    const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.5, "rgba(255,255,255,0.7)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, s, s);
  });
}

/** Rain sprite: a thin vertical streak, fading at both ends. */
export function getRainSprite(): CanvasTexture {
  return sprite("rain", 32, (ctx, s) => {
    const g = ctx.createLinearGradient(0, 0, 0, s);
    g.addColorStop(0, "rgba(255,255,255,0)");
    g.addColorStop(0.35, "rgba(255,255,255,0.9)");
    g.addColorStop(0.65, "rgba(255,255,255,0.9)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(s * 0.42, 0, s * 0.16, s);
  });
}

let cachedGrass: CanvasTexture | null = null;

/**
 * Grass-blade CLUSTER alpha: a tuft of ~15 tapered, slightly bent blades (white =
 * opaque) rising from the bottom on black. Used as `alphaMap` + alphaTest on a
 * tuft-card quad so ONE card = a whole dense tuft of grass (the lush technique).
 * Roots at the bottom of the image → uv.y=0 (base) after three's default flipY.
 */
export function getGrassAlpha(): CanvasTexture {
  if (cachedGrass) return cachedGrass;
  const size = 256;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "#fff";
  let s = 0x51a23f;
  const rnd = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const N = 16;
  for (let i = 0; i < N; i++) {
    const bx = size * (0.06 + rnd() * 0.88);
    const baseW = size * (0.016 + rnd() * 0.02);
    const h = size * (0.42 + rnd() * 0.52);
    const topY = size - h;
    const bend = (rnd() - 0.5) * size * 0.14;
    const tipX = bx + bend;
    ctx.beginPath();
    ctx.moveTo(bx - baseW, size);
    ctx.quadraticCurveTo(bx - baseW * 0.4 + bend * 0.5, size - h * 0.5, tipX, topY);
    ctx.quadraticCurveTo(bx + baseW * 0.4 + bend * 0.5, size - h * 0.5, bx + baseW, size);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = NoColorSpace;
  cachedGrass = tex;
  return tex;
}

const barkCache = new Map<string, { color: CanvasTexture; normal: CanvasTexture }>();

/**
 * Procedural BARK (colour + Sobel-derived normal map), tileable, shared by
 * trunks + branches. Two kinds:
 *  - "cherry" — dark red-brown with vertical ridges + the distinctive light
 *    HORIZONTAL lenticel bands of cherry trees (sakura).
 *  - "maple"  — greyer grey-brown, ridged/furrowed, NO lenticel bands (maples,
 *    ginkgo, and the other autumn species read grey-brown rather than cherry-red).
 */
export function getBarkTextures(kind: "cherry" | "maple" = "cherry") {
  const cached = barkCache.get(kind);
  if (cached) return cached;
  const size = 256;
  let s = kind === "maple" ? 0x9a71c2 : 0xba54c4;
  const rnd = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  // maple bark is more deeply furrowed → a few more, stronger vertical ridges
  const ridgeN = kind === "maple" ? 56 : 48;
  const ridges = Array.from({ length: ridgeN }, () => ({ x: rnd() * size, w: 2 + rnd() * 9, up: rnd() < 0.5, a: (kind === "maple" ? 0.1 : 0.08) + rnd() * 0.14 }));
  // lenticel bands: cherry only
  const lents = kind === "cherry" ? Array.from({ length: 24 }, () => ({ x: rnd() * size, y: rnd() * size, w: 9 + rnd() * 24, h: 2.5 + rnd() * 3.5 })) : [];

  // height map: mid grey + ridge streaks (wrapped) + raised lenticel dashes
  const hc = document.createElement("canvas");
  hc.width = hc.height = size;
  const hctx = hc.getContext("2d")!;
  hctx.fillStyle = "#808080";
  hctx.fillRect(0, 0, size, size);
  for (const r of ridges) {
    hctx.fillStyle = r.up ? `rgba(255,255,255,${r.a})` : `rgba(0,0,0,${r.a})`;
    hctx.fillRect(r.x, 0, r.w, size);
    hctx.fillRect(r.x - size, 0, r.w, size);
  }
  for (const l of lents) {
    hctx.fillStyle = "rgba(255,255,255,0.5)";
    hctx.fillRect(l.x, l.y, l.w, l.h);
    hctx.fillRect(l.x - size, l.y, l.w, l.h);
  }

  // colour map: dark furrows → lighter ridges, lenticels warm-light on top
  const hData = hctx.getImageData(0, 0, size, size).data;
  const cc = document.createElement("canvas");
  cc.width = cc.height = size;
  const cctx = cc.getContext("2d")!;
  const img = cctx.createImageData(size, size);
  const lo = kind === "maple" ? [60, 55, 48] : [52, 40, 34]; // dark furrow (grey-brown / cherry)
  const hi = kind === "maple" ? [112, 105, 95] : [96, 76, 64]; // lighter ridge
  for (let i = 0; i < size * size; i++) {
    const t = hData[i * 4] / 255;
    img.data[i * 4] = lo[0] + (hi[0] - lo[0]) * t;
    img.data[i * 4 + 1] = lo[1] + (hi[1] - lo[1]) * t;
    img.data[i * 4 + 2] = lo[2] + (hi[2] - lo[2]) * t;
    img.data[i * 4 + 3] = 255;
  }
  cctx.putImageData(img, 0, 0);
  cctx.fillStyle = "rgba(158,124,102,0.85)"; // lenticel bands
  for (const l of lents) {
    cctx.fillRect(l.x, l.y, l.w, l.h);
    cctx.fillRect(l.x - size, l.y, l.w, l.h);
  }

  const color = new CanvasTexture(cc);
  const normal = new CanvasTexture(makeNormalCanvas(hc, 2.2));
  for (const t of [color, normal]) {
    t.wrapS = t.wrapT = RepeatWrapping;
    t.repeat.set(2, 2);
    t.anisotropy = 4;
  }
  color.colorSpace = SRGBColorSpace;
  normal.colorSpace = NoColorSpace;
  const result = { color, normal };
  barkCache.set(kind, result);
  return result;
}

let cachedBlossom: CanvasTexture | null = null;

/**
 * Blossom-CLUSTER alpha for sakura cards: a ragged cluster of small round puffs
 * (white = opaque) on black — reads as a mass of cherry blossoms on a card.
 */
export function getBlossomAlpha(): CanvasTexture {
  if (cachedBlossom) return cachedBlossom;
  const size = 256;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "#fff";
  let s = 0x5a4b1a;
  const rnd = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2;
    const rr = Math.pow(rnd(), 0.6) * size * 0.34;
    const cx = size / 2 + Math.cos(a) * rr;
    const cy = size / 2 + Math.sin(a) * rr;
    const pr = size * (0.045 + rnd() * 0.06);
    ctx.beginPath();
    ctx.arc(cx, cy, pr, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new CanvasTexture(c);
  tex.colorSpace = NoColorSpace;
  cachedBlossom = tex;
  return tex;
}

let cachedPetal: CanvasTexture | null = null;

/**
 * Petal alpha: a single rounded teardrop petal (white = opaque) on black, base at
 * the bottom. Used as `alphaMap` + alphaTest on petal quads so each reads as a
 * soft rounded petal rather than a rectangle.
 */
export function getPetalAlpha(): CanvasTexture {
  if (cachedPetal) return cachedPetal;
  const size = 128;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = "#fff";
  // teardrop: narrow at the base (bottom), round at the tip (top)
  ctx.beginPath();
  ctx.moveTo(size * 0.5, size * 0.98); // base point
  ctx.bezierCurveTo(size * 0.06, size * 0.62, size * 0.2, size * 0.04, size * 0.5, size * 0.04);
  ctx.bezierCurveTo(size * 0.8, size * 0.04, size * 0.94, size * 0.62, size * 0.5, size * 0.98);
  ctx.fill();
  const tex = new CanvasTexture(c);
  tex.colorSpace = NoColorSpace;
  cachedPetal = tex;
  return tex;
}

let cached: { color: CanvasTexture; normal: CanvasTexture } | null = null;

export function getLeafTextures() {
  if (cached) return cached;
  const height = makeHeightCanvas(256, 620);
  const colorTex = new CanvasTexture(makeColorCanvas(height));
  const normalTex = new CanvasTexture(makeNormalCanvas(height, 2.6));
  for (const t of [colorTex, normalTex]) {
    t.wrapS = t.wrapT = RepeatWrapping;
    t.anisotropy = 8;
  }
  colorTex.colorSpace = SRGBColorSpace;
  normalTex.colorSpace = NoColorSpace; // normal maps MUST be linear
  cached = { color: colorTex, normal: normalTex };
  return cached;
}
