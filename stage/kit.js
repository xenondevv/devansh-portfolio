/* ==========================================================================
   Modelling kit for the 3D set: maths helpers, shared materials, geometry
   builders and canvas textures. Everything on the set is built from these,
   there are no 3D model files to download.
   ========================================================================== */
import * as THREE from "three";
import { GLYPHS } from "./shapes.js";
export { THREE };

/* ---------- maths ---------- */
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const inv = (a, b, v) => clamp((v - a) / (b - a));
export const smooth = (t) => t * t * (3 - 2 * t);
export const smoother = (t) => t * t * t * (t * (6 * t - 15) + 10);
export const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
export const outCubic = (t) => 1 - Math.pow(1 - t, 3);
export const outBack = (t, s = 1.7) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);
export const bounce = (t) => {
  const n = 7.5625, d = 2.75;
  if (t < 1 / d) return n * t * t;
  if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
  if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
  return n * (t -= 2.625 / d) * t + 0.984375;
};
export const rng = (seed) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
export class Spring {
  constructor(k = 120, c = 10, x = 0) { this.k = k; this.c = c; this.x = x; this.v = 0; this.to = x; }
  step(dt) {
    for (let left = dt; left > 0; left -= 0.008) {
      const h = Math.min(left, 0.008);
      this.v += ((this.to - this.x) * this.k - this.v * this.c) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
}

/* ---------- materials (shared, so parts can be merged) ---------- */
const std = (color, roughness, metalness = 0, more = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more });
export const mat = {
  black: std(0x131315, 0.42), rubber: std(0x0e0e0f, 0.85), dark: std(0x232427, 0.5, 0.2),
  steel: std(0xb4b8bd, 0.3, 1), gun: std(0x4b4e54, 0.36, 1), brass: std(0xc79a4b, 0.3, 1),
  yellow: std(0xffdf00, 0.36), white: std(0xf1f0ec, 0.6), red: std(0xd2141b, 0.45),
  wood: std(0xb9824e, 0.62), ply: std(0xd1a876, 0.78), board: std(0xb48d5f, 0.95),
  cloth: std(0x17171a, 0.95), grey: std(0x8d8f92, 0.7), sand: std(0x2c2d30, 0.98),
};
export const glow = (color, k = 1) => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), toneMapped: false });

/* ---------- geometry ---------- */
// box with rounded edges
export const rbox = (w, h, d, r = 0.03, s = 3) => {
  r = Math.min(r, w / 2, h / 2, d / 2);
  const n = s * 2 + 1, g = new THREE.BoxGeometry(1, 1, 1, n, n, n).toNonIndexed(), p = g.attributes.position, m = g.attributes.normal;
  const b = new THREE.Vector3(w, h, d).multiplyScalar(0.5).subScalar(r), v = new THREE.Vector3(), q = new THREE.Vector3(), half = 0.5 / n;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); q.copy(v);
    q.x -= Math.sign(q.x) * half; q.y -= Math.sign(q.y) * half; q.z -= Math.sign(q.z) * half; q.normalize();
    p.setXYZ(i, b.x * Math.sign(v.x) + q.x * r, b.y * Math.sign(v.y) + q.y * r, b.z * Math.sign(v.z) + q.z * r);
    m.setXYZ(i, q.x, q.y, q.z);
  }
  return g;
};
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const cyl = (a, b, h, s = 24, open = false) => new THREE.CylinderGeometry(a, b, h, s, 1, open);
export const ball = (r, s = 24) => new THREE.SphereGeometry(r, s, Math.round(s * 0.7));
export const torus = (r, t, a = 32, b = 12) => new THREE.TorusGeometry(r, t, b, a);
export const plane = (w, h, a = 1, b = 1) => new THREE.PlaneGeometry(w, h, a, b);
// spin a profile [[radius, height], ...] around the y axis; hard corners stay hard
export const lathe = (pts, s = 48) => crease(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(Math.max(x, 0.0001), y)), s), 0.55);
export const tube = (pts, r = 0.02, seg = 60, s = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, s, false);

// smooth the shading across soft edges, keep it crisp across hard ones
export function crease(geo, angle = 0.6) {
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = p.count, lim = Math.cos(angle);
  const f = new Float32Array(n * 3), at = new Map(), keys = new Array(n);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < n; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a);
    b.cross(c);                                                  // length = area, so big faces weigh more
    for (let j = i; j < i + 3; j++) {
      f[j * 3] = b.x; f[j * 3 + 1] = b.y; f[j * 3 + 2] = b.z;
      const k = (keys[j] = `${Math.round(p.getX(j) * 4000)},${Math.round(p.getY(j) * 4000)},${Math.round(p.getZ(j) * 4000)}`);
      at.has(k) ? at.get(k).push(j) : at.set(k, [j]);
    }
  }
  const out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const x = f[i * 3], y = f[i * 3 + 1], z = f[i * 3 + 2], l = Math.hypot(x, y, z) || 1;
    let sx = 0, sy = 0, sz = 0;
    for (const j of at.get(keys[i])) {
      const u = f[j * 3], v = f[j * 3 + 1], w = f[j * 3 + 2], m = Math.hypot(u, v, w) || 1;
      if ((x * u + y * v + z * w) / (l * m) >= lim) { sx += u; sy += v; sz += w; }
    }
    const s = Math.hypot(sx, sy, sz) || 1;
    out[i * 3] = sx / s; out[i * 3 + 1] = sy / s; out[i * 3 + 2] = sz / s;
  }
  g.setAttribute("normal", new THREE.BufferAttribute(out, 3));
  return g;
}

// flat outline(s) pushed into depth, with a small rounded edge
export const extrude = (shapes, depth, bevel = 0.03, steps = 3) => {
  const g = new THREE.ExtrudeGeometry(shapes, { depth: Math.max(depth - bevel * 2, 0.001), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: steps, curveSegments: 24 });
  g.translate(0, 0, bevel);
  return crease(g, 0.5);
};
export const shapeOf = (pts, k = 1) => { const s = new THREE.Shape(); for (let i = 0; i < pts.length; i += 2) s[i ? "lineTo" : "moveTo"](pts[i] * k, pts[i + 1] * k); return s; };
export const glyph = (ch, size = 1) => {
  const g = GLYPHS[ch], solid = [];
  for (const [hole, ...pts] of g.s) if (!hole) solid.push(shapeOf(pts, size));
  for (const [hole, ...pts] of g.s) if (hole) solid[0].holes.push(shapeOf(pts, size));
  return { shapes: solid, w: g.w * size };
};

/* ---------- scene helpers ---------- */
export const put = (parent, geo, material, pos = [0, 0, 0], rot = [0, 0, 0], { cast = true, receive = true, scale } = {}) => {
  const m = new THREE.Mesh(geo, material);
  m.position.set(...pos); m.rotation.set(...rot);
  if (scale) m.scale.set(...(Array.isArray(scale) ? scale : [scale, scale, scale]));
  m.castShadow = cast; m.receiveShadow = receive;
  parent.add(m);
  return m;
};
export const group = (parent, pos = [0, 0, 0], rot = [0, 0, 0], live = false) => {
  const g = new THREE.Group(); g.position.set(...pos); g.rotation.set(...rot); g.userData.live = live; parent && parent.add(g); return g;
};
// a rod between two points
export const rod = (parent, a, b, r, material, s = 12, opt) => {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), m = put(parent, cyl(r, r, d.length(), s), material, [0, 0, 0], [0, 0, 0], opt);
  m.position.copy(A).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
  return m;
};
// One material for every plain part: colour, roughness and metalness are stored in the shape itself.
export const uber = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 1, vertexColors: true });
uber.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 rm; varying vec2 vRm;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRm = rm;");
  s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec2 vRm;")
    .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor *= vRm.x;").replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\nmetalnessFactor *= vRm.y;");
};
const plain = (m) => m.isMeshStandardMaterial && !m.map && !m.transparent && m.side === THREE.FrontSide && !m.userData.own;
// Merge everything that never moves on its own into one mesh: hundreds of parts, a handful of draw calls.
export const bake = (root) => {
  root.updateMatrixWorld(true);
  const back = root.matrixWorld.clone().invert(), bins = new Map(), drop = [];
  (function walk(o) {
    if (o !== root && o.userData.live) return;
    if (o.isMesh && !o.isInstancedMesh && !Array.isArray(o.material) && !o.userData.keep) {
      const k = [plain(o.material) ? "uber" : o.material.uuid, o.castShadow, o.receiveShadow, o.renderOrder].join();
      bins.has(k) || bins.set(k, []); bins.get(k).push(o); drop.push(o);
    }
    o.children.slice().forEach(walk);
  })(root);
  for (const [key, list] of bins) {
    const one = key.startsWith("uber");
    const parts = list.map((o) => {
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(), mx = back.clone().multiply(o.matrixWorld);
      g.applyMatrix4(mx);
      if (mx.determinant() < 0) flip(g);
      return g;
    });
    const n = parts.reduce((s, g) => s + g.attributes.position.count, 0), P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), C = one && new Float32Array(n * 3), R = one && new Float32Array(n * 2);
    let at = 0;
    parts.forEach((g, i) => {
      const c = g.attributes.position.count, m = list[i].material;
      P.set(g.attributes.position.array, at * 3); N.set(g.attributes.normal.array, at * 3);
      if (g.attributes.uv) U.set(g.attributes.uv.array, at * 2);
      if (one) for (let j = at; j < at + c; j++) { C[j * 3] = m.color.r; C[j * 3 + 1] = m.color.g; C[j * 3 + 2] = m.color.b; R[j * 2] = m.roughness; R[j * 2 + 1] = m.metalness; }
      at += c; g.dispose();
    });
    const out = new THREE.BufferGeometry();
    out.setAttribute("position", new THREE.BufferAttribute(P, 3)); out.setAttribute("normal", new THREE.BufferAttribute(N, 3)); out.setAttribute("uv", new THREE.BufferAttribute(U, 2));
    if (one) { out.setAttribute("color", new THREE.BufferAttribute(C, 3)); out.setAttribute("rm", new THREE.BufferAttribute(R, 2)); }
    const m = new THREE.Mesh(out, one ? uber : list[0].material);
    m.castShadow = list[0].castShadow; m.receiveShadow = list[0].receiveShadow; m.renderOrder = list[0].renderOrder; m.userData.keep = true;
    root.add(m);
  }
  drop.forEach((o) => o.parent && o.parent.remove(o));
  return root;
};
const flip = (g) => {
  for (const k in g.attributes) {
    const a = g.attributes[k], s = a.itemSize;
    for (let i = 0; i < a.count; i += 3) for (let j = 0; j < s; j++) { const x = a.array[i * s + j]; a.array[i * s + j] = a.array[(i + 2) * s + j]; a.array[(i + 2) * s + j] = x; }
  }
};

/* ---------- textures ---------- */
export const SANS = "Archivo, 'Helvetica Neue', Arial, sans-serif", MONO = "'JetBrains Mono', ui-monospace, Menlo, monospace";
export const paint = (w, h, draw, { srgb = true, repeat } = {}) => {
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
};
// picture from a file, shrunk to the size we need while it decodes
const cache = new Map();
export const picture = (url, w, h) => {
  const key = url + w; if (cache.has(key)) return cache.get(key);
  const t = new THREE.Texture(); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.flipY = false;
  t.userData.ready = fetch(url).then((r) => r.blob()).then((b) => createImageBitmap(b, { imageOrientation: "flipY", premultiplyAlpha: "none", ...(w ? { resizeWidth: w, resizeHeight: h, resizeQuality: "high" } : {}) }))
    .then((im) => { t.image = im; t.needsUpdate = true; return t; }).catch(() => t);
  cache.set(key, t);
  return t;
};
export const decal = (tex, w, h, more = {}) => new THREE.Mesh(plane(w, h), std(0xffffff, 0.8, 0, { map: tex, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, ...more }));

// soft dark patch under things, so they sit on the floor
let blobTex;
export const blob = (parent, x, z, w, d, k = 0.55, y = 0.004) => {
  blobTex ||= paint(128, 128, (c) => { const g = c.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, "rgba(0,0,0,1)"); g.addColorStop(0.45, "rgba(0,0,0,.55)"); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(0, 0, 128, 128); });
  const m = new THREE.Mesh(plane(w, d), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, opacity: k, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.renderOrder = 1; m.userData.keep = true;
  parent.add(m);
  return m;
};
