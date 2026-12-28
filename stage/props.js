/* ==========================================================================
   Film equipment, modelled from simple shapes. 1 unit = 1 metre.
   Heads and doors that move are "live" groups; the rest gets merged by bake().
   ========================================================================== */
import { THREE, mat, put, group, rod, box, rbox, cyl, ball, torus, plane, lathe, tube, paint, glow, blob, rng, SANS, crease, bake as bake1 } from "./kit.js";

const TAU = Math.PI * 2;

/* ---------- light in the air ---------- */
const beamVert = "varying vec3 vN, vV; varying float vD; uniform float uL; void main(){ vec4 p = modelViewMatrix * vec4( position, 1. ); vN = normalMatrix * normal; vV = - p.xyz; vD = position.z / uL; gl_Position = projectionMatrix * p; }";
const beamFrag = "varying vec3 vN, vV; varying float vD; uniform vec3 uC; uniform float uK; void main(){ float e = abs( dot( normalize( vN ), normalize( vV ) ) ); float a = pow( e, 2.2 ) * pow( max( 1. - vD, 0. ), 1.7 ) * smoothstep( 0., .03, vD ); gl_FragColor = vec4( uC * a * uK, 1. ); }";
export const beamCone = (parent, r0, r1, len, color = 0xfff0da) => {
  const g = new THREE.CylinderGeometry(r1, r0, len, 40, 1, true); g.translate(0, len / 2, 0); g.rotateX(Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Color(color) }, uK: { value: 0 }, uL: { value: len } }, vertexShader: beamVert, fragmentShader: beamFrag, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  m.userData.keep = true; m.renderOrder = 5; m.raycast = () => {}; parent.add(m);      // light cannot be clicked
  return m;
};

/* ---------- stands ---------- */
export const sandbag = (parent, pos, ry = 0) => {
  const g = group(parent, pos, [0, ry, 0]);
  for (const s of [-1, 1]) { const m = put(g, ball(0.13, 16), mat.sand, [s * 0.13, 0.075, 0], [0, 0, s * -0.35]); m.scale.set(1.05, 0.6, 1.35); }
  put(g, rbox(0.12, 0.03, 0.09, 0.012), mat.yellow, [0, 0.155, 0]);
  return g;
};
export const stand = (parent, x, z, h, { r = 0.55, turn = 0.4, bag = true, shade = true } = {}) => {
  const g = group(parent, [x, 0, z], [0, turn, 0]);
  rod(g, [0, 0.14, 0], [0, h * 0.56, 0], 0.03, mat.black); rod(g, [0, h * 0.5, 0], [0, h, 0], 0.02, mat.steel);
  put(g, cyl(0.045, 0.045, 0.11), mat.black, [0, h * 0.56, 0]); put(g, cyl(0.014, 0.014, 0.1), mat.black, [0.07, h * 0.56, 0], [0, 0, Math.PI / 2]); put(g, ball(0.03, 12), mat.yellow, [0.125, h * 0.56, 0]);
  put(g, cyl(0.048, 0.048, 0.08), mat.black, [0, 0.7, 0]); put(g, cyl(0.044, 0.044, 0.06), mat.black, [0, 0.2, 0]);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU, c = Math.cos(a), s = Math.sin(a);
    rod(g, [c * 0.04, 0.7, s * 0.04], [c * r, 0.035, s * r], 0.017, mat.black); rod(g, [c * 0.04, 0.2, s * 0.04], [c * r * 0.52, 0.35, s * r * 0.52], 0.012, mat.steel);
    put(g, ball(0.032, 10), mat.rubber, [c * r, 0.03, s * r]);
  }
  if (bag) sandbag(g, [0.27, 0.2, 0], 1.57);
  if (shade) blob(parent, x, z, r * 2.6, r * 2.6, 0.5);
  return g;
};

/* ---------- lamps ---------- */
let ringTex;
const lensTex = () => (ringTex ||= paint(256, 256, (c) => {
  c.fillStyle = "#fff"; c.fillRect(0, 0, 256, 256);
  for (let r = 126; r > 6; r -= 9) { const g = c.createRadialGradient(128, 128, Math.max(r - 9, 0), 128, 128, r); g.addColorStop(0, "#ffffff"); g.addColorStop(1, "#b9ab95"); c.fillStyle = g; c.beginPath(); c.arc(128, 128, r, 0, TAU); c.fill(); }
}));
// theatre lamp with four doors. head looks along +z; lamp.power(0..1) lights lens and beam
export const fresnel = (parent, { pos, aim, r = 0.25, color = 0xffedd2, len = 7, spread = 1.5, beam = 0.16, doors = 0.5, yoke = true }) => {
  const head = group(parent, pos, [0, 0, 0], true); head.lookAt(new THREE.Vector3(...aim).applyMatrix4(parent.matrixWorld));
  const b = group(head);
  const body = put(b, lathe([[0, -0.52], [r * 0.62, -0.52], [r * 0.78, -0.46], [r * 0.8, -0.2], [r * 1.02, -0.12], [r * 1.02, 0.02], [r * 0.93, 0.02], [r * 0.93, -0.04], [0, -0.04]].map(([a, y]) => [a, y])), mat.black); body.rotation.x = Math.PI / 2;
  for (let i = 0; i < 6; i++) { const f = put(b, torus(r * 0.82, 0.012, 32, 8), mat.dark, [0, 0, -0.24 - i * 0.04]); f.castShadow = false; }
  put(b, torus(r * 0.98, 0.022, 40, 10), mat.gun, [0, 0, 0.02]);
  for (let i = 0; i < 4; i++) {
    const h = group(b, [0, 0, 0.03], [0, 0, (i * Math.PI) / 2]), wide = i % 2 ? 1.5 : 1.75;
    put(h, box(r * wide, r * 1.25, 0.012), mat.black, [0, r * 1.0 + Math.sin(doors) * r * 0.62, Math.cos(doors) * r * 0.62], [Math.PI / 2 - doors, 0, 0]);
  }
  if (yoke) { const y = put(b, new THREE.TorusGeometry(r * 1.24, 0.018, 8, 30, Math.PI), mat.black, [0, 0, -0.16], [0, 0, 0]); y.scale.y = 1.05; for (const s of [-1, 1]) { put(b, cyl(0.04, 0.04, 0.05), mat.yellow, [s * r * 1.24, 0, -0.16], [0, 0, Math.PI / 2]); } }
  const face = new THREE.Mesh(new THREE.CircleGeometry(r * 0.93, 40), new THREE.MeshBasicMaterial({ map: lensTex(), color: 0x000000 })); face.position.z = 0.012; face.userData.keep = true; head.add(face);
  const cone = beam ? beamCone(head, r * 0.85, spread, len, color) : null;
  bake1(head);
  const tint = new THREE.Color(color), lamp = { head, face, cone, k: 0, on: true, tint, beam, power(k) { lamp.k = k; const v = lamp.on ? k : 0; face.material.color.copy(tint).multiplyScalar(0.02 + v * 5.5); if (cone) { cone.visible = v > 0.01; cone.material.uniforms.uK.value = v * beam; cone.material.uniforms.uC.value.copy(tint); } } };
  lamp.power(0);
  return lamp;
};
// big eight-sided softbox
export const octabox = (parent, { pos, aim, r = 0.95, color = 0xfff6e8 }) => {
  const head = group(parent, pos, [0, 0, 0], true); head.lookAt(new THREE.Vector3(...aim).applyMatrix4(parent.matrixWorld));
  const shell = put(head, crease(new THREE.LatheGeometry([[0.13, -0.62], [r * 0.72, -0.34], [r, 0.02], [r, 0.1], [r * 0.97, 0.1], [r * 0.97, 0]].map((p) => new THREE.Vector2(...p)), 8), 0.2), mat.cloth); shell.rotation.x = Math.PI / 2; shell.rotation.y = Math.PI / 8;
  put(head, cyl(0.12, 0.12, 0.5), mat.black, [0, 0, -0.82], [Math.PI / 2, 0, 0]); put(head, cyl(0.125, 0.125, 0.03), mat.yellow, [0, 0, -0.7], [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) * (TAU / 8); rod(head, [Math.cos(a) * 0.13, Math.sin(a) * 0.13, -0.63], [Math.cos(a) * r, Math.sin(a) * r, 0.02], 0.009, mat.steel, 6); }
  const tex = paint(256, 256, (c) => { const g = c.createRadialGradient(128, 128, 0, 128, 128, 140); g.addColorStop(0, "#fff"); g.addColorStop(0.5, "#f1efeb"); g.addColorStop(1, "#9d9a95"); c.fillStyle = g; c.fillRect(0, 0, 256, 256); });
  const face = new THREE.Mesh(new THREE.CircleGeometry(r * 0.98, 8, Math.PI / 8), new THREE.MeshBasicMaterial({ map: tex, color: 0x000000 })); face.position.z = 0.03; face.userData.keep = true; head.add(face);
  bake1(head);
  const tint = new THREE.Color(color), lamp = { head, face, k: 0, on: true, tint, power(k) { lamp.k = k; face.material.color.copy(tint).multiplyScalar(0.02 + (lamp.on ? k : 0) * 2.1); } };
  lamp.power(0);
  return lamp;
};

/* ---------- rigging ---------- */
export const truss = (parent, a, b, size = 0.3) => {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B), g = group(parent, a), h = size / 2;
  g.quaternion.setFromUnitVectors(new THREE.Vector3(1, 0, 0), B.clone().sub(A).normalize());
  const o = { cast: false };
  for (const y of [-h, h]) for (const z of [-h, h]) rod(g, [0, y, z], [L, y, z], 0.022, mat.steel, 8, o);
  const n = Math.round(L / 0.62);
  for (let i = 0; i < n; i++) {
    const x0 = (i / n) * L, x1 = ((i + 1) / n) * L, f = i % 2 ? 1 : -1;
    for (const z of [-h, h]) rod(g, [x0, -h * f, z], [x1, h * f, z], 0.011, mat.steel, 6, o);
    for (const y of [-h, h]) rod(g, [x0, y, h * f], [x1, y, -h * f], 0.011, mat.steel, 6, o);
  }
  return g;
};

/* ---------- small things ---------- */
const stencil = (text, w = 512, h = 160, color = "rgba(20,16,12,.82)", size = 0.5) => paint(w, h, (c) => { c.fillStyle = color; c.font = `900 ${h * size}px ${SANS}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(text, w / 2, h * 0.53, w * 0.92); });
export const sign = (parent, text, w, h, pos, rot = [0, 0, 0], opt = {}) => {
  const m = put(parent, plane(w, h), new THREE.MeshStandardMaterial({ map: stencil(text, Math.round(512 * Math.max(1, w / h / 3.2)), 160, opt.color, opt.size), transparent: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 }), pos, rot, { cast: false });
  return m;
};
export const appleBox = (parent, pos, ry = 0, h = 0.2, text = "") => {
  const g = group(parent, pos, [0, ry, 0]);
  put(g, rbox(0.52, h, 0.32, 0.012, 2), mat.ply, [0, h / 2, 0]);
  for (const s of [-1, 1]) put(g, rbox(0.012, 0.035, 0.11, 0.005, 1), mat.rubber, [s * 0.256, h * 0.62, 0]);
  if (text) sign(g, text, 0.4, 0.12, [0, h / 2, 0.1625]);
  return g;
};
export const tapeRoll = (parent, pos, rot = [0, 0, 0], color = mat.yellow, r = 0.1) => {
  const g = group(parent, pos, rot);
  put(g, lathe([[r * 0.68, 0], [r, 0], [r, 0.05], [r * 0.68, 0.05], [r * 0.68, 0]], 40), color); put(g, lathe([[r * 0.62, 0.001], [r * 0.68, 0.001], [r * 0.68, 0.049], [r * 0.62, 0.049], [r * 0.62, 0.001]], 40), mat.board);
  return g;
};
export const tapeMark = (parent, x, z, ry = 0, material = mat.red, s = 0.34) => {
  const g = group(parent, [x, 0.006, z], [0, ry, 0]);
  for (const a of [0.785, -0.785]) put(g, box(s, 0.004, 0.05), material, [0, 0, 0], [0, a, 0], { cast: false });
  return g;
};
export const cable = (parent, pts, r = 0.014, material = mat.rubber) => put(parent, tube(pts.map(([x, z, y = r]) => [x, y, z]), r, pts.length * 14, 7), material, [0, 0, 0], [0, 0, 0], { cast: true });
export const coil = (parent, x, z, r = 0.2, n = 4, material = mat.rubber) => { for (let i = 0; i < n; i++) put(parent, torus(r - (i % 2) * 0.012, 0.014, 36, 8), material, [x + (i % 2) * 0.01, 0.016 + i * 0.024, z], [Math.PI / 2, 0, 0]); };

/* ---------- director's chair ---------- */
export const chair = (parent, pos, ry, text = "DEVANSH") => {
  const g = group(parent, pos, [0, ry, 0]), W = 0.33, D = 0.23, seat = 0.78;
  for (const z of [-D, D]) { rod(g, [-W, 0.03, z], [W, seat, z], 0.02, mat.wood); rod(g, [W, 0.03, z + 0.03], [-W, seat, z + 0.03], 0.02, mat.wood); rod(g, [-W, 0.36, z], [W, 0.36, z], 0.013, mat.wood); }
  for (const x of [-W, W]) {
    put(g, rbox(0.045, 0.04, 0.6, 0.012, 2), mat.wood, [x, 0.03, 0]); put(g, rbox(0.045, 0.04, 0.56, 0.012, 2), mat.wood, [x, seat, 0]);
    rod(g, [x, seat, -D], [x, seat + 0.66, -D - 0.05], 0.02, mat.wood); rod(g, [x, seat, D], [x, seat + 0.24, D], 0.02, mat.wood); put(g, rbox(0.075, 0.03, 0.56, 0.012, 2), mat.wood, [x, seat + 0.25, 0]);
  }
  put(g, rbox(0.56, 0.03, 0.05, 0.012, 2), mat.wood, [0, 0.3, D + 0.06]);
  const s = plane(W * 2, 0.46, 12, 1), p = s.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, -Math.cos((p.getX(i) / W) * 1.5) * 0.05); s.computeVertexNormals();
  const cloth = new THREE.MeshStandardMaterial({ color: 0x17171a, roughness: 0.95, side: THREE.DoubleSide });
  put(g, s, cloth, [0, seat + 0.02, 0], [-Math.PI / 2, 0, 0]);
  const tex = paint(1024, 300, (c, w, h) => { c.fillStyle = "#151517"; c.fillRect(0, 0, w, h); c.fillStyle = "#ffe600"; c.font = `900 150px ${SANS}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(text, w / 2, h / 2 + 8, w * 0.86); c.strokeStyle = "rgba(255,255,255,.14)"; c.setLineDash([12, 9]); c.lineWidth = 3; c.strokeRect(14, 14, w - 28, h - 28); });
  const back = plane(W * 2 + 0.05, 0.22, 12, 1), q = back.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, -Math.cos((q.getX(i) / W) * 1.45) * 0.045); back.computeVertexNormals();
  put(g, back, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, side: THREE.DoubleSide }), [0, seat + 0.53, -D - 0.015], [0.07, 0, 0]);
  blob(g, 0, 0, 1.2, 1.1, 0.5);
  return g;
};

/* ---------- flight case ---------- */
export const flightCase = (parent, pos, ry, [w, h, d], { label = "", stickers = [], wheels = false, lid = 0.32, skin = mat.black, seg = 14 } = {}) => {
  const g = group(parent, pos, [0, ry, 0]), y = wheels ? 0.12 : 0, e = 0.016;
  put(g, box(w - 0.01, h - 0.01, d - 0.01), skin, [0, y + h / 2, 0]);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(g, box(0.035, h, 0.035), mat.steel, [(sx * (w - e)) / 2, y + h / 2, (sz * (d - e)) / 2]);
  for (const yy of [0, h * (1 - lid) - 0.012, h * (1 - lid) + 0.012, h]) for (const s of [-1, 1]) { put(g, box(w, 0.022, 0.03), mat.steel, [0, y + Math.min(Math.max(yy, 0.012), h - 0.012), (s * (d - e)) / 2]); put(g, box(0.03, 0.022, d), mat.steel, [(s * (w - e)) / 2, y + Math.min(Math.max(yy, 0.012), h - 0.012), 0]); }
  for (const sx of [-1, 1]) for (const sy of [0, 1]) for (const sz of [-1, 1]) put(g, ball(0.034, seg), mat.steel, [(sx * w) / 2 - sx * 0.012, y + sy * h + (sy ? -0.012 : 0.012), (sz * d) / 2 - sz * 0.012]);
  for (const s of w > 0.9 ? [-0.3, 0.3] : [0]) { put(g, box(0.1, 0.1, 0.012), mat.gun, [s * w, y + h * (1 - lid), d / 2 + 0.006]); put(g, rbox(0.05, 0.03, 0.02, 0.006, 1), mat.steel, [s * w, y + h * (1 - lid), d / 2 + 0.018]); }
  for (const s of [-1, 1]) { put(g, box(0.012, 0.09, 0.17), mat.gun, [(s * w) / 2 + s * 0.005, y + h * 0.42, 0]); rod(g, [(s * w) / 2 + s * 0.03, y + h * 0.42, -0.06], [(s * w) / 2 + s * 0.03, y + h * 0.42, 0.06], 0.011, mat.rubber); }
  if (wheels) for (const sx of [-1, 1]) for (const sz of [-1, 1]) { put(g, cyl(0.05, 0.05, 0.035, 18), mat.rubber, [sx * (w / 2 - 0.1), 0.05, sz * (d / 2 - 0.08)], [0, 0, Math.PI / 2]); put(g, box(0.07, 0.03, 0.09), mat.steel, [sx * (w / 2 - 0.1), 0.105, sz * (d / 2 - 0.08)]); }
  if (label) sign(g, label, Math.min(w * 0.8, h * 3), Math.min(w * 0.25, h * 0.94) * 0.62, [0, y + h * (1 - lid) * 0.5, d / 2 + 0.0015], [0, 0, 0], { color: "rgba(255,230,0,.95)", size: 0.62 });
  for (const [tex, sx, sy, s, a = 0] of stickers) put(g, plane(s, s), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, polygonOffset: true, polygonOffsetFactor: -3 }), [sx * w * 0.5, y + sy * h, d / 2 + 0.002], [0, 0, a], { cast: false });
  return g;
};

/* ---------- clapperboard ---------- */
// slate.clap() snaps the stick shut; slate.write({ take, scene }) rewrites the chalk
export const clapper = (parent, pos, rot, scale = 1) => {
  const g = group(parent, pos, rot, true); g.scale.setScalar(scale);
  const W = 1.16, H = 0.84, T = 0.045, face = document.createElement("canvas"); face.width = 1160; face.height = 840;
  const c = face.getContext("2d"), tex = new THREE.CanvasTexture(face); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const stripes = (flip) => paint(1160, 120, (k, w, h) => { k.fillStyle = "#f4f3ee"; k.fillRect(0, 0, w, h); k.fillStyle = "#0d0d0e"; for (let x = -160; x < w + 160; x += 210) { k.beginPath(); const s = flip ? -90 : 90; k.moveTo(x, h); k.lineTo(x + 105, h); k.lineTo(x + 105 + s, 0); k.lineTo(x + s, 0); k.fill(); } k.fillStyle = "#ffe600"; k.fillRect(0, flip ? 0 : h - 9, w, 9); });
  const info = { take: 1, scene: "01", roll: "A001", look: "STUDIO" };
  const chalk = (t, x, y, s, max) => { c.font = `700 ${s}px 'Segoe Print','Bradley Hand','Comic Sans MS',cursive`; c.fillStyle = "rgba(250,250,245,.95)"; c.fillText(t, x, y, max); };
  const write = (more) => {
    Object.assign(info, more);
    c.fillStyle = "#121214"; c.fillRect(0, 0, 1160, 840);
    const r = rng(7); for (let i = 0; i < 46; i++) { c.strokeStyle = `rgba(255,255,255,${0.012 + r() * 0.03})`; c.lineWidth = 10 + r() * 46; c.beginPath(); const x = r() * 1160, y = r() * 840; c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 520, y + (r() - 0.5) * 130); c.stroke(); }
    c.strokeStyle = "#e9e8e3"; c.lineWidth = 5; c.strokeRect(22, 22, 1116, 796);
    const line = (x0, y0, x1, y1) => { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); };
    line(22, 190, 1138, 190); line(22, 430, 1138, 430); line(22, 620, 1138, 620); line(400, 190, 400, 430); line(770, 190, 770, 430); line(580, 620, 580, 818);
    c.textAlign = "left"; c.textBaseline = "alphabetic";
    const cap = (t, x, y) => { c.font = `600 27px ${SANS}`; c.fillStyle = "#bdbcb7"; c.fillText(t, x, y); };
    cap("PROD.", 48, 66); cap("ROLL", 48, 232); cap("SCENE", 426, 232); cap("TAKE", 796, 232); cap("LOOK", 48, 472); cap("CAMERA", 48, 662); cap("DATE", 606, 662);
    c.font = `900 112px ${SANS}`; c.fillStyle = "#ffe600"; c.fillText("DEVANSH", 190, 146, 900);
    chalk(info.roll, 60, 372, 118, 320); chalk(info.scene, 452, 385, 150, 290); chalk(String(info.take), 850, 388, 160, 260); chalk(info.look, 200, 566, 104, 900); chalk("REC", 60, 780, 96, 480);
    chalk(new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "2-digit" }), 606, 772, 82, 510);
    tex.needsUpdate = true;
  };
  write(); document.fonts && document.fonts.ready.then(() => write());
  put(g, rbox(W, H, T, 0.02, 2), mat.black, [0, H / 2, 0]);
  const f = put(g, plane(W - 0.03, H - 0.03), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.62 }), [0, H / 2, T / 2 + 0.001], [0, 0, 0], { cast: false }); f.userData.keep = true;
  const bar = (parent2, y, flip) => { put(parent2, rbox(W, 0.115, T, 0.012, 2), mat.black, [W / 2, y, 0]); for (const s of [1, -1]) put(parent2, plane(W - 0.02, 0.1), new THREE.MeshStandardMaterial({ map: stripes(flip), roughness: 0.5 }), [W / 2, y, s * (T / 2 + 0.001)], [0, s < 0 ? Math.PI : 0, 0], { cast: false }); };
  const low = group(g, [-W / 2, H + 0.005, 0]); bar(low, 0.0575, true);
  const arm = group(g, [-W / 2 + 0.05, H + 0.118, 0], [0, 0, 0], true), armIn = group(arm, [-0.05, 0, 0]); bar(armIn, 0.0575, false);
  put(g, cyl(0.045, 0.045, T + 0.03, 24), mat.steel, [-W / 2 + 0.05, H + 0.11, 0], [Math.PI / 2, 0, 0]);
  bake1(g); bake1(arm);
  arm.rotation.z = 0.5;
  return { group: g, arm, info, write, open: 0.5 };
};

/* ---------- monitor on a stand (shows any texture) ---------- */
export const monitor = (parent, pos, ry, tex, { w = 1.0, h = 0.5625, stand: st = 1.25, tilt = 0 } = {}) => {
  const g = group(parent, pos, [0, ry, 0]);
  if (st) stand(g, 0, 0, st, { r: 0.42, bag: false });
  const s = group(g, [0, st + h / 2, 0.05], [tilt, 0, 0]);
  put(s, rbox(w + 0.07, h + 0.07, 0.07, 0.018, 2), mat.black); put(s, rbox(0.12, 0.12, 0.08, 0.015, 1), mat.dark, [0, -h * 0.28, -0.06]);
  for (const [x, y, a, b, r] of [[0, h / 2 + 0.11, w + 0.06, 0.2, [0.95, 0, 0]], [-w / 2 - 0.09, 0, 0.2, h + 0.05, [0, 0.95, 0]], [w / 2 + 0.09, 0, 0.2, h + 0.05, [0, -0.95, 0]]]) put(s, box(a, b, 0.008), mat.black, [x, y, 0.1], r);
  const screen = new THREE.Mesh(plane(w, h), new THREE.MeshBasicMaterial({ map: tex, color: 0x000000 })); screen.position.z = 0.0365; screen.userData.keep = true; s.add(screen);
  put(s, ball(0.012, 8), mat.red, [w / 2 - 0.02, -h / 2 - 0.018, 0.034]);
  return { group: g, screen };
};
export { glow, stencil };
