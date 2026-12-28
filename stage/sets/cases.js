/* ==========================================================================
   SET 5: about. A wall of road cases: the numbers are stencilled on, the
   brands are stickers. In front of it one case per service springs open.
   Rec rides along on a camera dolly.
   Content: SITE.stats, SITE.brands, SITE.services
   ========================================================================== */
import { THREE, mat, put, group, rod, box, rbox, cyl, ball, torus, plane, extrude, bake, blob, paint, picture, decal, clamp, lerp, damp, smooth, inv, rng, Spring, glow, SANS } from "../kit.js";
import { flightCase, beamCone, cable, coil, tapeRoll, sandbag } from "../props.js";
import { motes } from "../dust.js";

const TAU = Math.PI * 2, std = (color, roughness, metalness = 0, more = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more });
const YEL = std(0xffdf00, 0.34), INK = std(0x141416, 0.4), PAPER = std(0xf3f1ea, 0.55);

/* ---------- what jumps out of the cases. Each returns { g, update(t, open) } ---------- */
const scissors = (parent) => {
  const g = group(parent, [0, 0, 0], [0, 0, 0], true), film = paint(1024, 128, (c, w, h) => {
    c.fillStyle = "#120f0d"; c.fillRect(0, 0, w, h); const tint = ["#ff7a1a", "#1fb6d8", "#ffd21a", "#e2345c", "#7d5cff", "#35c07a"];
    for (let i = 0; i < 6; i++) { c.fillStyle = tint[i]; c.fillRect(i * (w / 6) + 8, 26, w / 6 - 16, h - 52); c.fillStyle = "rgba(255,255,255,.35)"; c.beginPath(); c.arc(i * (w / 6) + 60, 58, 14, 0, TAU); c.fill(); c.fillStyle = "rgba(0,0,0,.3)"; c.beginPath(); c.moveTo(i * (w / 6) + 8, h - 26); c.lineTo(i * (w / 6) + 80, 62); c.lineTo(i * (w / 6) + w / 6 - 8, h - 26); c.fill(); }
    c.fillStyle = "#f2efe6"; for (let i = 0; i < 48; i++) for (const y of [7, h - 18]) c.fillRect(i * (w / 48) + 5, y, 11, 11);
  }, { repeat: [1, 1] });
  const strip = (side) => { const p = plane(1.5, 0.36, 30, 1), a = p.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i); a.setZ(i, Math.sin((x + side * 0.75) * 2.6) * 0.09); } p.computeVertexNormals(); const h = group(g, [side * 0.02, -0.34, 0], [0, 0, 0], true), m = put(h, p, std(0xffffff, 0.35, 0, { map: film, side: THREE.DoubleSide }), [side * 0.76, 0, 0]); m.userData.keep = true; return h; };
  const L = strip(-1), R = strip(1);
  const half = (s) => {
    const h = group(g, [0, 0.14, s * 0.02], [0, 0, 0], true), k = new THREE.Shape(); k.moveTo(-0.055, 0.08); k.lineTo(-0.075, -0.08); k.quadraticCurveTo(-0.06, -0.62, 0.0, -0.78); k.lineTo(0.075, -0.05); k.lineTo(0.05, 0.1); k.closePath();
    const b = extrude(k, 0.03, 0.006, 1); if (s < 0) b.scale(-1, 1, 1); put(h, b, mat.steel); rod(h, [0, 0.04, 0.015], [s * -0.17, 0.42, 0.015], 0.04, YEL); put(h, torus(0.17, 0.045, 36, 14), YEL, [s * -0.24, 0.58, 0.015], [0, 0, 0], { scale: [0.86, 1.15, 1] }); bake(h); return h;
  };
  const A = half(1), B = half(-1); put(g, cyl(0.045, 0.045, 0.1, 20), mat.gun, [0, 0.14, 0.01], [Math.PI / 2, 0, 0]);
  return { g, update(t, open, sound) { const q = (t * 0.62) % 1, cut = q < 0.16 ? smooth(q / 0.16) : 1 - smooth(clamp((q - 0.16) / 0.5)), a = 0.42 * (1 - cut) + 0.03; A.rotation.z = -a; B.rotation.z = a; film.offset.x = (t * 0.06) % 1; const gap = cut > 0.9 ? 1 : 0; L.position.x = damp(L.position.x, -0.02 - gap * 0.1, 9, 0.016); R.position.x = damp(R.position.x, 0.02 + gap * 0.1, 9, 0.016); L.rotation.z = -0.1 - 0.1 * gap; R.rotation.z = 0.1 + 0.1 * gap; if (q < this.q && open > 0.9 && sound) sound.click(); this.q = q; }, q: 0 };
};
const drone = (parent) => {
  const g = group(parent, [0, 0, 0], [0, 0, 0], true), b = group(g), props = []; put(b, rbox(0.46, 0.17, 0.62, 0.075, 4), PAPER); put(b, rbox(0.34, 0.06, 0.4, 0.028, 2), INK, [0, 0.09, 0.02]); put(b, rbox(0.12, 0.03, 0.1, 0.012, 1), YEL, [0, 0.13, -0.1]);
  for (const x of [-1, 1]) for (const z of [-1, 1]) { rod(b, [x * 0.18, 0.02, z * 0.2], [x * 0.62, 0.05, z * 0.52], 0.034, INK, 10); put(b, cyl(0.065, 0.075, 0.13, 20), PAPER, [x * 0.62, 0.07, z * 0.52]); put(b, cyl(0.03, 0.03, 0.05, 14), YEL, [x * 0.62, 0.15, z * 0.52]); rod(b, [x * 0.55, 0.0, z * 0.46], [x * 0.55, -0.2, z * 0.46], 0.014, INK, 8); const p = group(g, [x * 0.62, 0.175, z * 0.52], [0, 0, 0], true); put(p, rbox(0.62, 0.008, 0.045, 0.003, 1), INK, [0, 0, 0], [0.16, 0, 0]); p.userData.s = x * z; props.push(p); const d = new THREE.Mesh(new THREE.CircleGeometry(0.32, 36), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide })); d.rotation.x = -Math.PI / 2; d.position.copy(p.position); d.raycast = () => {}; g.add(d); }
  put(b, ball(0.12, 24), INK, [0, -0.13, 0.27]); put(b, cyl(0.06, 0.06, 0.05, 24), mat.gun, [0, -0.13, 0.385], [Math.PI / 2, 0, 0]); bake(b); const led = put(g, ball(0.022, 10), glow("#ff2a1a", 6), [0.1, 0.02, 0.315], [0, 0, 0], { cast: false });
  return { g, update(t, open) { props.forEach((p) => (p.rotation.y += p.userData.s * 0.9)); g.rotation.set(0.16 + Math.sin(t * 1.3) * 0.09, Math.sin(t * 0.7) * 0.45, Math.sin(t * 1.1) * 0.11); g.position.set(Math.sin(t * 0.8) * 0.18, 0.12 + Math.sin(t * 1.7) * 0.07, Math.cos(t * 0.9) * 0.08); led.visible = Math.sin(t * 7) > 0; } };
};
const grade = (parent) => {
  const g = group(parent, [0, 0, 0], [0, 0, 0], true), b = group(g), W = 1.75, H = W * 0.5625, U = { map: { value: picture("assets/frames/lBs5jUGvbig_1.webp") }, uX: { value: 0.5 }, uL: { value: 1 } };
  put(b, rbox(W + 0.08, H + 0.08, 0.06, 0.02, 2), INK, [0, 0.18, -0.035]);
  const s = new THREE.Mesh(plane(W, H), new THREE.ShaderMaterial({ uniforms: U, vertexShader: "varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }", fragmentShader: "uniform sampler2D map; uniform float uX, uL; varying vec2 vU; void main(){ vec3 c = texture2D( map, vU, - .5 ).rgb; float l = dot( c, vec3( .21, .72, .07 ) ); vec3 log_ = mix( vec3( l ), c, .28 ) * .3 + .13; vec3 fin = c * c * .35 + c * .95; fin = mix( vec3( dot( fin, vec3( .21, .72, .07 ) ) ), fin, 1.25 ); vec3 o = vU.x < uX ? fin : log_; o = mix( o, vec3( 1., .8, 0. ) * 1.3, step( abs( vU.x - uX ), .006 ) ); gl_FragColor = vec4( o * uL, 1. ); }" })); s.position.set(0, 0.18, 0.002); s.userData.keep = true; g.add(s);
  const balls = [-0.52, 0, 0.52].map((x, i) => { put(b, cyl(0.22, 0.24, 0.06, 40), INK, [x, -0.48, 0.14], [0.5, 0, 0]); put(b, torus(0.19, 0.016, 40, 10), std([0xff4a3a, 0x3adf7a, 0x3a8dff][i], 0.4, 0, { emissive: [0xff2010, 0x10c050, 0x1060ff][i], emissiveIntensity: 0.6 }), [x, -0.448, 0.157], [Math.PI / 2 + 0.5, 0, 0]); const o = put(g, ball(0.135, 28), std(0x2a2a30, 0.16), [x, -0.45, 0.155]); put(o, ball(0.022, 10), YEL, [0, 0.128, 0.03]); return o; });
  bake(b);
  return { g, update(t, open, _, level) { U.uX.value = 0.5 + 0.42 * Math.sin(t * 0.75); U.uL.value = level; balls.forEach((o, i) => o.rotation.set(Math.sin(t * 0.75 + i) * 0.9, 0, Math.cos(t * 0.6 + i * 2) * 0.9)); } };
};
const motion = (parent) => {
  const g = group(parent, [0, 0, 0], [0, 0, 0], true), core = put(g, new THREE.IcosahedronGeometry(0.44, 0), std(0xffdf00, 0.22, 0, { flatShading: true })), wire = new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(0.72, 1)), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 })); g.add(wire); wire.raycast = () => {};
  const pts = []; for (let i = 0; i <= 90; i++) { const a = (i / 90) * TAU; pts.push(new THREE.Vector3(Math.sin(a) * 1.02, Math.sin(a * 2) * 0.32, Math.cos(a) * 0.62)); }
  const curve = new THREE.CatmullRomCurve3(pts.slice(0, -1), true), line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xffdf00, transparent: true, opacity: 0.6 })); line.raycast = () => {}; g.add(line);
  const keys = [0, 0.25, 0.5, 0.75].map((u) => { const m = put(g, new THREE.OctahedronGeometry(0.075, 0), PAPER); m.position.copy(curve.getPointAt(u)); return m; }), dot = put(g, ball(0.085, 20), std(0xff3a5c, 0.25));
  return { g, update(t) { const beat = (t * 0.5) % 1, e = beat < 0.5 ? 4 * beat ** 3 : 1 - Math.pow(-2 * beat + 2, 3) / 2, n = Math.floor(t * 0.5); core.rotation.set((n + e) * 1.57, (n + e) * 1.05, 0); const k = 1 + 0.2 * Math.sin(e * Math.PI); core.scale.set(k, 2 - k, k); wire.rotation.set(-t * 0.3, t * 0.22, 0); const u = ((n % 4) + e) / 4; dot.position.copy(curve.getPointAt(u % 1)); keys.forEach((m, i) => { const d = Math.min(Math.abs(u - i / 4), 1 - Math.abs(u - i / 4)); m.scale.setScalar(1 + clamp(1 - d * 14) * 0.9); m.rotation.y = t; }); } };
};
const browser = (parent) => {
  const g = group(parent, [0, 0, 0], [0, 0, 0], true), b = group(g); put(b, rbox(1.72, 1.12, 0.06, 0.05, 3), PAPER, [0, 0.06, -0.03]); put(b, rbox(1.72, 0.17, 0.066, 0.05, 3), INK, [0, 0.545, -0.028]); [0xff5a4a, 0xffc22a, 0x35c860].forEach((c, i) => put(b, ball(0.028, 14), std(c, 0.4), [-0.75 + i * 0.09, 0.545, 0.012])); put(b, rbox(0.95, 0.075, 0.02, 0.03, 2), std(0x3a3a3f, 0.6), [0.14, 0.545, 0.008]); bake(b);
  const R = std(0xe5322d, 0.4), G = std(0xd9d6cc, 0.6), blocks = [[0.72, 0.5, -0.4, 0.13, YEL], [0.7, 0.13, 0.4, 0.31, INK], [0.5, 0.06, 0.3, 0.16, G], [0.58, 0.06, 0.34, 0.06, G], [0.3, 0.12, 0.2, -0.08, R], [0.46, 0.28, -0.53, -0.32, G], [0.46, 0.28, 0, -0.32, INK], [0.46, 0.28, 0.53, -0.32, G]].map(([w, h, x, y, m], i) => { const o = put(g, rbox(w, h, 0.05, 0.02, 2), m, [x, y, 0.03]); o.userData.d = i; return o; });
  const a = new THREE.Shape(); [[0, 0], [0, -0.36], [0.085, -0.28], [0.14, -0.41], [0.2, -0.385], [0.145, -0.255], [0.26, -0.25]].forEach(([x, y], i) => a[i ? "lineTo" : "moveTo"](x, y)); a.closePath(); const cur = group(g, [0, 0, 0.2], [0, 0, 0], true); put(cur, extrude(a, 0.05, 0.01, 1), INK); put(cur, extrude(a, 0.03, 0, 1), PAPER, [-0.018, 0.022, -0.01], [0, 0, 0], { scale: 1.12 }); bake(cur);
  return { g, update(t, open) { const q = (t * 0.2) % 1; blocks.forEach((o, i) => { const k = clamp((q * 1.6 - i * 0.07) * 4.5), out = q > 0.86 ? clamp((q - 0.86 - i * 0.008) * 11) : 0, e = 1 - Math.pow(1 - k, 3); o.position.z = 0.03 + (1 - e) * 0.9 + out * 0.8; o.scale.setScalar(Math.max(0.001, e * (1 - out))); }); const c = q < 0.5 ? smooth(q * 2) : 1 - smooth(clamp((q - 0.72) * 4)); cur.position.set(lerp(0.75, 0.24, c), lerp(-0.62, -0.1, c), 0.24 - (q > 0.52 && q < 0.57 ? 0.09 : 0)); } };
};
const TOYS = [scissors, drone, grade, motion, browser];

export const buildCases = (world, { phone, tall, sound, act }) => {
  const g = new THREE.Group(), still = group(g), SITE = window.SITE, jobs = SITE.services, N = jobs.length, GAP = 4.7, X = (i) => i * GAP - (tall ? 4 : 1.7), WX = tall ? 2.2 : 6.6;      // cases stand from left to right, the wall sits behind them

  /* ===== the wall ===== */
  const wall = group(still, [WX, 0, -4.6]), rows = tall
    ? [[2.5, 2.6, 2.6, 2.6, 2.6, 2.5], [2.8, 2.2, 3.0, 2.9, 2.2, 2.6], [2.5, 2.6, 2.6, 2.6, 2.6], [2.3, 2.9, 2.9, 2.3], [2.6, 2.6, 2.6]]
    : [[2.5, 2.9, 2.4, 2.9, 2.5, 2.8, 2.6, 2.3], [2.8, 2.5, 3.0, 2.6, 2.9, 2.4, 2.7], [2.9, 2.5, 2.9, 2.6, 2.8, 2.5], [2.4, 2.8, 2.6, 2.6]], hs = tall ? [1.5, 1.45, 1.5, 1.4, 1.3] : [1.55, 1.5, 1.5, 1.25], slots = [], r = rng(23);
  const SKIN = [std(0x35373d, 0.46), std(0x2a2c31, 0.42), std(0x45484f, 0.5), std(0x7f848b, 0.5, 0.35), std(0x303238, 0.44)];
  let y = 0; rows.forEach((row, j) => { let x = -row.reduce((a, b) => a + b + 0.05, 0) / 2 + (r() - 0.5) * 0.7; row.forEach((w, i) => { const h = hs[j], z = (r() - 0.5) * 0.3, d = 1.35, k = (i * 3 + j * 2 + (i * j) % 3) % 5; const box_ = flightCase(wall, [x + w / 2, y, z], (r() - 0.5) * 0.045, [w, h, d], { wheels: false, lid: j % 2 ? 0.26 : 0.32, skin: SKIN[k], seg: 8 }); slots.push({ g: box_, light: k === 3, x: x + w / 2, y: h * 0.36, z: d / 2 + 0.004, w, h: h * 0.62, j }); x += w + 0.05; }); y += hs[j] + 0.01; });
  // numbers in the middle, stickers around them
  const far_ = (o) => Math.abs(o.x - (tall ? 0 : -0.6)) * (tall ? 2.2 : 0.8) + Math.abs(o.j - (tall ? 2.6 : 1.7)) * 1.6 + (o.light ? 9 : 0) + (tall || o.j ? 0 : 6), by = slots.slice().sort((a, b) => far_(a) - far_(b)), used = new Set(), stat = (s, o) => {
    used.add(o); const tex = paint(1024, 380, (c, w, h) => { c.fillStyle = "#ffe200"; c.textBaseline = "alphabetic"; c.font = `900 268px ${SANS}`; const n = `${s.value}${s.suffix || ""}`, nw = Math.min(c.measureText(n).width, w * 0.58); c.fillText(n, 24, 262, w * 0.58); c.font = `800 74px ${SANS}`; const words = s.label.toUpperCase().split(" "), lines = []; let l = ""; words.forEach((q) => { if (c.measureText((l + " " + q).trim()).width > w - nw - 84) { lines.push(l); l = q; } else l = (l + " " + q).trim(); }); lines.push(l); lines.forEach((q, i) => c.fillText(q, nw + 60, 262 - (lines.length - 1 - i) * 78, w - nw - 80)); c.globalCompositeOperation = "destination-out"; const k = rng(s.value + 3); for (let i = 0; i < 420; i++) { c.fillStyle = `rgba(0,0,0,${k() * 0.5})`; c.fillRect(k() * w, k() * h, 1 + k() * 5, 1 + k() * 3); } });
    const w = Math.min(o.w * 0.92, 2.5), m = decal(tex, w, w * 0.371); m.position.set(0, o.y + 0.02, o.z); m.receiveShadow = true; o.g.add(m);
  };
  const order = tall ? [0, 1, 2, 3] : [0, 1, 2, 3], picksB = []; order.forEach((i) => SITE.stats[i] && stat(SITE.stats[i], by[i]));
  const free = by.filter((o) => !used.has(o)); SITE.brands.forEach((b, i) => { const o = free[i % free.length], s = 0.92, m = new THREE.Mesh(plane(s, s), std(0xffffff, 0.5, 0, { map: picture(b.logo), polygonOffset: true, polygonOffsetFactor: -3 })); m.position.set((r() - 0.5) * (o.w - 1.5) * 0.7, o.y, o.z + 0.004); m.rotation.z = (r() - 0.5) * 0.3; m.receiveShadow = true; o.g.add(m); m.userData.keep = true; picksB.push({ obj: m, label: b.name, click() { window.open(b.url, "_blank", "noopener"); } }); });
  const label = (text, bg, ink) => paint(512, 170, (c, w, h) => { c.fillStyle = bg; c.fillRect(0, 0, w, h); c.strokeStyle = ink; c.lineWidth = 6; c.strokeRect(12, 12, w - 24, h - 24); c.fillStyle = ink; c.font = `900 78px ${SANS}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(text, w / 2, h / 2 + 5, w - 50); });
  [["FRAGILE", "#e5322d", "#fff"], ["THIS SIDE UP", "#f3f1ea", "#111"], ["DEVANSH", "#ffe200", "#111"], ["ON SET", "#1f6fe0", "#fff"], ["FRAGILE", "#e5322d", "#fff"], ["LENSES", "#f3f1ea", "#111"]].forEach(([t, bg, ink], i) => { const o = free[(SITE.brands.length + i) % free.length]; if (!o) return; const m = new THREE.Mesh(plane(1.05, 0.35), std(0xffffff, 0.6, 0, { map: label(t, bg, ink), polygonOffset: true, polygonOffsetFactor: -3 })); m.position.set((r() - 0.5) * 0.6, o.y + (i % 2 ? 0.12 : -0.1), o.z + 0.004); m.rotation.z = (r() - 0.5) * 0.34; o.g.add(m); });
  for (const [cx, cz, cr, s] of [[WX - (tall ? 9.6 : 12.2), -2.6, 0.5, [1.3, 0.9, 0.7]]]) flightCase(still, [cx, 0, cz], cr, s, { label: "CABLES", wheels: true });

  /* ===== one case per service ===== */
  const BARS = [[0xf4cf00, "#141416"], [0x12b3c6, "#0d1416"], [0x28b04c, "#0d140f"], [0xc42ba4, "#ffffff"], [0xdc2a20, "#ffffff"]];      // the cases are painted like TV colour bars
  const CW = 2.15, CH = 0.98, CD = 1.12, boxes = jobs.map((job, i) => {
    const [tint, ink] = BARS[i % BARS.length], paint_ = std(tint, 0.42), o = group(g, [X(i), 0, 0], [0, 0, 0], true), b = group(o); flightCase(b, [0, 0, 0], 0, [CW, CH, CD], { lid: 0.001, wheels: true, label: "", skin: paint_ }); const T = CH + 0.12;
    const tex = paint(1024, 330, (c, w, h) => { c.fillStyle = ink; c.textAlign = "center"; c.textBaseline = "middle"; const words = job.name.toUpperCase().split(" "), two = job.name.length > 10; const lines = two ? [words.slice(0, Math.ceil(words.length / 2)).join(" "), words.slice(Math.ceil(words.length / 2)).join(" ")].filter(Boolean) : [words.join(" ")]; let s = lines.length > 1 ? 158 : 210; c.font = `900 ${s}px ${SANS}`; const m = Math.max(...lines.map((l) => c.measureText(l).width)); if (m > w * 0.94) s *= (w * 0.94) / m; c.font = `900 ${s}px ${SANS}`; lines.forEach((l, k) => c.fillText(l, w / 2, h / 2 + (k - (lines.length - 1) / 2) * s * 0.94 + s * 0.04)); c.globalCompositeOperation = "destination-out"; const k = rng(i * 9 + 5); for (let j = 0; j < 260; j++) { c.fillStyle = `rgba(0,0,0,${k() * 0.42})`; c.fillRect(k() * w, k() * h, 1 + k() * 5, 1 + k() * 3); } });
    const d = decal(tex, 1.9, 1.9 * 0.322); d.position.set(0, 0.12 + CH * 0.5, CD / 2 + 0.02); d.receiveShadow = true; b.add(d);
    put(b, box(CW - 0.1, 0.03, CD - 0.1), mat.rubber, [0, T - 0.005, 0]); const strip = glow("#ffd890", 0), lips = [[0, CD / 2 - 0.08, CW - 0.16, 0.02], [0, -CD / 2 + 0.08, CW - 0.16, 0.02], [-CW / 2 + 0.08, 0, 0.02, CD - 0.16], [CW / 2 - 0.08, 0, 0.02, CD - 0.16]].map(([x, z, w, dd]) => put(b, box(w, 0.012, dd), strip, [x, T + 0.012, z], [0, 0, 0], { cast: false })); bake(b);
    const lid = group(o, [0, T, -CD / 2], [0, 0, 0], true); put(lid, box(CW - 0.01, 0.24, CD - 0.01), paint_, [0, 0.12, CD / 2]); for (const s of [-1, 1]) { put(lid, box(CW, 0.024, 0.03), mat.steel, [0, 0.228, CD / 2 + (s * CD) / 2]); put(lid, box(0.03, 0.024, CD), mat.steel, [(s * CW) / 2, 0.228, CD / 2]); put(lid, box(CW, 0.024, 0.03), mat.steel, [0, 0.012, CD / 2 + (s * CD) / 2]); put(lid, box(0.03, 0.024, CD), mat.steel, [(s * CW) / 2, 0.012, CD / 2]); for (const q of [-1, 1]) { put(lid, box(0.036, 0.24, 0.036), mat.steel, [(s * (CW - 0.016)) / 2, 0.12, CD / 2 + (q * (CD - 0.016)) / 2]); put(lid, ball(0.035, 12), mat.steel, [(s * CW) / 2, 0.235, CD / 2 + (q * CD) / 2]); } } bake(lid);
    // light in the lid, behind the thing that jumps out
    const back = new THREE.Mesh(plane(CW - 0.24, CD - 0.24), new THREE.ShaderMaterial({ uniforms: { uL: { value: 0 } }, side: THREE.DoubleSide, vertexShader: "varying vec2 vU; void main(){ vU = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }", fragmentShader: "uniform float uL; varying vec2 vU; void main(){ vec2 q = abs( vU ); float e = smoothstep( .9, .97, max( q.x, q.y ) ), g = 1. - dot( vU, vU ) * .32; vec3 c = mix( vec3( .035, .03, .03 ) + vec3( .42, .2, .05 ) * g * .22, vec3( 1.9, 1.35, .72 ), e ); gl_FragColor = vec4( c * uL, 1. ); }" })); back.rotation.x = Math.PI / 2; back.position.set(0, -0.004, CD / 2); back.userData.keep = true; lid.add(back);
    const holder = group(o, [0, T, 0.08], [0, 0, 0], true), toy = TOYS[i % TOYS.length](holder); blob(g, X(i), 0, CW * 1.35, CD * 1.7, 0.7, 0.014);
    return { o, lid, back, strip, holder, toy, sp: new Spring(62, 6.4), li: new Spring(80, 9), up: false, T };
  });
  /* rails and dolly */
  const RZ = tall ? 2.5 : 2.35, RA = X(0) - 4.5, RX = X(N - 1) + 5.5; for (const z of [RZ - 0.31, RZ + 0.31]) rod(still, [RA, 0.1, z], [RX, 0.1, z], 0.03, mat.steel, 12); for (let x = RA; x <= RX; x += 0.92) put(still, rbox(0.13, 0.05, 0.86, 0.01, 1), mat.wood, [x, 0.035, RZ]);
  const dolly = group(g, [0, 0, RZ], [0, 0, 0], true), wheels = [], dk = group(dolly); put(dk, rbox(1.05, 0.06, 0.82, 0.02, 2), mat.ply, [0, 0.27, 0]); put(dk, rbox(1.09, 0.03, 0.86, 0.01, 1), mat.black, [0, 0.235, 0]); rod(dk, [0.5, 0.28, -0.36], [0.74, 1.18, -0.36], 0.022, mat.steel); rod(dk, [0.5, 0.28, 0.36], [0.74, 1.18, 0.36], 0.022, mat.steel); rod(dk, [0.74, 1.18, -0.36], [0.74, 1.18, 0.36], 0.028, mat.yellow); bake(dk);
  for (const x of [-0.36, 0.36]) for (const z of [-0.31, 0.31]) { const w = group(dolly, [x, 0.18, z], [0, 0, 0], true); put(w, cyl(0.078, 0.078, 0.07, 24), mat.yellow, [0, 0, 0], [Math.PI / 2, 0, 0]); put(w, box(0.11, 0.02, 0.075), INK); bake(w); wheels.push(w); }
  if (!tall) { cable(still, [[-7.4, 3.9], [-8.8, 4.7], [-10.2, 4.0], [-12, 4.9]]); coil(still, -7.6, -0.2, 0.3, 5); tapeRoll(still, [-1.6, 0, 3.7]); tapeRoll(still, [8.2, 0, 3.7], [0, 0.4, 0], mat.black, 0.11); }
  bake(still);
  /* work lamps over the wall */
  const cones = (tall ? [WX - 1.9, WX + 1.9] : [WX - 6.6, WX, WX + 6.6]).map((x) => { const top = tall ? 9.4 : 8.0; const s = group(g, [x, top, -1.7]); put(s, cyl(0.09, 0.42, 0.34, 32, true), std(0x1a1a1c, 0.4, 0, { side: THREE.DoubleSide })); rod(s, [0, 0.16, 0], [0, 6, 0], 0.012, mat.rubber, 6, { cast: false }); const bulb = put(s, ball(0.12, 16), glow("#ffdca0", 0), [0, -0.08, 0], [0, 0, 0], { cast: false }), c = beamCone(s, 0.3, 2.5, 7.4, 0xffd9a0); c.rotation.x = Math.PI / 2; c.position.y = -0.1; return { bulb, c }; });
  const air = motes(g, [26, 6, 7], [WX, 3, 0], phone ? 60 : 180, 0.5);

  const A = 0.37, B = 0.85, uOf = (i) => lerp(A, B, N > 1 ? i / (N - 1) : 0), s = { cur: -1, x: 0, level: 0 }, back = tall ? 7.6 : 6.4;
  const railX = (p) => { const q = clamp((p - A) / (B - A)) * (N - 1); return p < A ? lerp(tall ? WX + 0.4 : 4.7, X(0) + (tall ? 0.95 : 1.95), smooth(inv(0.27, A, p))) : X(q) + (tall ? 0.95 : 1.95); };
  const api = {
    group: g, len: 36, jobs, boxes, uOf, s, fadeOut: 0.9,
    keys: [
      ...(tall ? [{ u: 0.1, p: [WX, 3.4, 20], q: [WX, -0.2, -4], f: 46, a: 0.12 }, { u: 0.25, p: [WX - 1.2, 3.2, 18.5], q: [WX - 0.1, -0.7, -4], f: 46, a: 0.15 }] : [{ u: 0.1, p: [3.0, 2.5, 14.2], q: [1.0, 2.75, -4], f: 40, a: 0.12 }, { u: 0.25, p: [0.2, 2.4, 13.2], q: [0.6, 2.7, -4], f: 40, a: 0.14 }]),
      ...jobs.map((_, i) => ({ u: uOf(i), p: [X(i) + (tall ? 0.35 : 0.95), tall ? 2.5 : 2.1, back], q: [X(i) + (tall ? 0.05 : 0.02), tall ? 1.2 : 1.06, 0], f: tall ? 46 : 37, a: 0.26, hold: true })),
      { u: 0.985, p: [X(N - 1) + 3.6, 2.4, -1.5], q: [X(N - 1) - 1.5, 2.3, -14], f: 42, a: 0.1 },
    ],
    rig: (p, kx) => { const near = smooth(inv(0.28, 0.37, p)), x = lerp(WX - 2, s.x - 1.4, near); return { key: ["#ffe6c4", lerp(330, 150, near), [x - 5.2 + kx * 1.4, lerp(9.4, 6.6, near), lerp(10.5, 7, near)], [x + 0.6, lerp(2.1, 1.0, near), lerp(-3, 0, near)], lerp(0.8, 0.52, near), 0.8], fill: ["#9dbcff", lerp(60, 20, near), [x + 7, 4.2, 9], [x + 2, 1.8, -2]], rimL: ["#ff8b3d", lerp(110, 40, near), [x - lerp(11, 5.5, near), lerp(6.5, 5, near), lerp(3.5, -2.6, near)], [x, 1.2, lerp(-3, 0.2, near)]], rimR: ["#6fa4ff", lerp(120, 64, near), [x + lerp(11, 5.5, near), lerp(6.5, 5, near), lerp(2.5, -2.6, near)], [x + lerp(3, 0, near), 1.2, lerp(-3, 0.2, near)]], sky: 0.2, env: 0.6, fog: [18, 46], bloom: 0.5, sat: 1.07, contrast: 1.07 }; },
    recAt: (p) => ( p > 0.93 ? [X(N - 1) + 4.4, 0, -7, 2.6] : [s.x, 0.3, RZ, -0.25]), recScale: (p) => (p > 0.2 && p < 0.93 ? (tall ? 0.62 : 0.8) : 1),
    picks: [...picksB, ...boxes.map((b, i) => ({ obj: b.o, label: "Boo", on: () => i === s.cur, click() { b.sp.v += 9; b.li.v -= 5; sound.whoosh(0.5); act.wonder(); } }))],
    update(t, dt, H, level, p) {
      s.level = level; const x = railX(p), was = s.x; s.x = damp(s.x, x, 5.5, dt); if (Math.abs(s.x - x) > 9) s.x = x; const dx = s.x - was; dolly.position.x = s.x; wheels.forEach((w) => (w.rotation.z -= dx / 0.08)); api.carry3 = Math.abs(dx) < 1 && p > 0.2 && p < 0.93 ? [dx, 0, 0] : null;
      const at = p > 0.3 && p < 0.93 ? clamp(Math.round(clamp((p - A) / (B - A)) * (N - 1)), 0, N - 1) : -1; if (at !== s.cur) { s.cur = at; if (at >= 0) { if (level > 0.3) { sound.whoosh(0.7); sound.click(); } api.onJob && api.onJob(jobs[at], at, N); } }
      boxes.forEach((b, i) => { const up = i === s.cur; b.sp.to = up ? 1 : 0; b.li.to = up ? 1 : 0; const e = b.sp.step(dt), l = clamp(b.li.step(dt), 0, 1.15); b.lid.rotation.x = -1.92 * l; b.holder.visible = e > 0.03; b.holder.scale.setScalar(Math.max(0.001, clamp(e, 0, 1.3) * (tall ? 0.94 : 1))); b.holder.position.y = b.T + 0.92 * e - 0.2; const k = level * clamp(l); b.back.material.uniforms.uL.value = k; b.back.visible = l > 0.02; b.strip.color.set("#ffd890").multiplyScalar(k * 2.2); if (b.holder.visible) b.toy.update(t, e, level > 0.3 ? sound : null, level); });
      cones.forEach(({ bulb, c }) => { bulb.material.color.set("#ffdca0").multiplyScalar(level * 7); c.visible = level > 0.02; c.material.uniforms.uK.value = 0.085 * level; }); air.update(t, level, H);
    },
  };
  return api;
};
