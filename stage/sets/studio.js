/* ==========================================================================
   SET 1: the photo studio. A roll of paper, the name in big letters, a cut-out
   of Devansh, lamps, and a clapperboard. Clap it and the whole look changes.
   ========================================================================== */
import { THREE, mat, put, group, rod, box, rbox, cyl, plane, extrude, glyph, shapeOf, bake, blob, picture, paint, crease, Spring, clamp, lerp, damp, smooth, glow, SANS } from "../kit.js";
import { STANDEE } from "../shapes.js";
import { stand, sandbag, fresnel, octabox, truss, appleBox, tapeRoll, tapeMark, cable, coil, chair, flightCase, clapper, sign } from "../props.js";
import { motes, puffs } from "../dust.js";

/* every clap = a new take = a new look */
export const TAKES = [
  { name: "STUDIO", key: ["#fff3e2", 104], fill: ["#dfe8ff", 9], rimL: ["#ffffff", 34], rimR: ["#cfdcff", 30], sky: 0.3, env: 0.42, gain: [1, 1, 1], lift: [0, 0, 0], sat: 1.06, contrast: 1.08, lamps: "#ffedd2", keep: 0, blinds: 0, keyPos: [-4.4, 5.6, 6.2] },
  { name: "GOLDEN HOUR", key: ["#ff9440", 190], fill: ["#7b6cff", 14], rimL: ["#ff5a2a", 60], rimR: ["#ffb35c", 60], sky: 0.1, env: 0.28, gain: [1.06, 0.98, 0.9], lift: [0.012, 0.002, 0.02], sat: 1.12, contrast: 1.1, lamps: "#ffb066", keep: 0, blinds: 0, keyPos: [-7.4, 2.9, 5.4] },
  { name: "NEON NIGHT", key: ["#ff2fa0", 92], fill: ["#1fd6ff", 46], rimL: ["#ff2bd0", 120], rimR: ["#19e3ff", 130], sky: 0.04, env: 0.26, gain: [1, 0.98, 1.05], lift: [0.012, 0, 0.03], sat: 1.2, contrast: 1.12, lamps: "#ff7ad9", keep: 0, blinds: 0, keyPos: [-6.2, 4.4, 5] },
  { name: "NOIR", key: ["#ffffff", 210], fill: ["#ffffff", 1.6], rimL: ["#ffffff", 26], rimR: ["#ffffff", 48], sky: 0.03, env: 0.14, gain: [1, 1, 1], lift: [0, 0, 0], sat: 1, contrast: 1.24, lamps: "#ffffff", keep: 1, blinds: 1, keyPos: [-6.6, 4.8, 5.6] },
];

let floorTex;
export const floor = (parent, width = 90, length = 90, z = -10, shine = 0.55) => {
  floorTex ||= paint(1024, 1024, (c, w) => {
    c.fillStyle = "#7d7d80"; c.fillRect(0, 0, w, w); let s = 3; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 900; i++) { const x = r() * w, y = r() * w, q = 20 + r() * 120, g = c.createRadialGradient(x, y, 0, x, y, q), d = r() < 0.5; g.addColorStop(0, d ? "rgba(40,40,44,.09)" : "rgba(190,190,192,.07)"); g.addColorStop(1, "rgba(0,0,0,0)"); c.fillStyle = g; c.fillRect(x - q, y - q, q * 2, q * 2); }
    for (let i = 0; i < 60; i++) { c.strokeStyle = `rgba(20,20,22,${0.05 + r() * 0.12})`; c.lineWidth = 0.6 + r() * 1.6; c.beginPath(); let x = r() * w, y = r() * w, a = r() * 6.28; c.moveTo(x, y); for (let k = 0; k < 9; k++) { a += (r() - 0.5) * 0.7; c.lineTo((x += Math.cos(a) * 26), (y += Math.sin(a) * 26)); } c.stroke(); }
  }, { repeat: [width / 9, length / 9] });
  const m = put(parent, plane(width, length), new THREE.MeshStandardMaterial({ color: 0x3c3c40, map: floorTex, roughness: shine, metalness: 0 }), [0, -0.012, z], [-Math.PI / 2, 0, 0], { cast: false });
  return m;
};
// tiny lamps in the distance: out of focus they turn into soft discs
const far = (parent, tall) => {
  const spots = [[-9.5, 3.1, -11], [-11.8, 2.2, -13], [-8.4, 4.9, -14], [-13.5, 4.4, -12], [-15, 3.0, -16], [9.6, 2.7, -11.5], [11.6, 4.2, -13], [8.8, 5.4, -15], [13.4, 2.4, -13], [15, 4.9, -16], [-7.2, 1.3, -12], [7.4, 1.2, -13], [-13, 2.2, -19], [-15.5, 3.6, -22], [-17, 1.6, -17], [-12, 4.6, -24], [-19, 2.8, -20]];
  const g = new THREE.SphereGeometry(0.075, 10, 8), warm = glow("#ffb45e", 9), cool = glow("#a8c8ff", 6), red = glow("#ff3020", 7);
  spots.forEach((p, i) => { const m = new THREE.Mesh(g, i % 5 === 3 ? red : i % 3 === 2 ? cool : warm); m.position.set(...p); parent.add(m); });
};

export const buildStudio = (world, { phone, tall }) => {
  const g = new THREE.Group(), still = group(g);
  const hero = tall ? { p: [0, 2.7, 17.5], q: [0, 2.62, 0], f: 36 } : { p: [0, 1.95, 13.1], q: [0, 1.95, 0], f: 32 };        // where the audience stands
  const mark = tall ? [1.28, 0, 7.5] : [4.72, 0, 1.75];
  const events = { thud() {}, knock() {}, click() {}, clap() {}, up() {} };

  /* paper roll: floor, curve, wall */
  const W = tall ? 7.6 : 10.6, FRONT = tall ? 9.4 : 5.2, back = -3.7, R = 1.8, WALL = tall ? 7.4 : 6.5, prof = [];
  for (let i = 0; i <= 10; i++) prof.push([lerp(FRONT, back + R, i / 10), 0]);
  for (let i = 1; i <= 16; i++) { const a = (i / 16) * (Math.PI / 2); prof.push([back + R - Math.sin(a) * R, R - Math.cos(a) * R]); }
  for (let i = 1; i <= 8; i++) prof.push([back, lerp(R, WALL, i / 8)]);
  const paper = plane(W, 1, 40, prof.length - 1), pp = paper.attributes.position;
  for (let i = 0; i < pp.count; i++) {
    const [z, y] = prof[Math.floor(i / 41)], x = pp.getX(i), u = smooth(clamp((y - 0.6) / 4));
    pp.setXYZ(i, x, y + (z > FRONT - 0.3 ? (z - FRONT + 0.3) * 0.2 : 0) + 0.006, z + (Math.sin(x * 1.7 + y * 0.6) * 0.035 + Math.sin(x * 4.1 - y) * 0.012) * u);
  }
  paper.computeVertexNormals();
  const paperMat = new THREE.MeshLambertMaterial({ color: 0xd2d1cc, side: THREE.DoubleSide });
  const sheet = put(g, paper, paperMat); sheet.castShadow = false;
  put(still, cyl(0.15, 0.15, W + 0.1, 24), mat.white, [0, WALL + 0.1, back - 0.13], [0, 0, Math.PI / 2]); put(still, cyl(0.03, 0.03, W + 1.5, 12), mat.steel, [0, WALL + 0.1, back - 0.13], [0, 0, Math.PI / 2]);
  for (const s of [-1, 1]) stand(still, s * (W / 2 + 0.55), back - 0.13, WALL + 0.2, { r: 0.8, turn: s });

  /* the warehouse around it: floor, and small lights far away in the dark */
  far(g, tall);

  /* the wall behind it: from the front you never see it */
  const flat = group(still, [0, 0, back - 0.85]), FW = W + 0.6, FH = 5.5;
  put(flat, box(FW, FH, 0.03), mat.ply, [0, FH / 2, 0]);
  for (let i = 0; i <= 5; i++) put(flat, box(0.09, FH, 0.05), mat.wood, [lerp(-FW / 2 + 0.045, FW / 2 - 0.045, i / 5), FH / 2, 0.04]);
  for (const y of [0.05, 1.88, 3.66, FH - 0.05]) put(flat, box(FW, 0.1, 0.06), mat.wood, [0, y, -0.045]);
  for (const x of [-FW * 0.36, 0, FW * 0.36]) { rod(flat, [x, 3.4, -0.06], [x, 0.05, -1.9], 0.035, mat.wood, 8); rod(flat, [x, 0.05, -0.06], [x, 0.05, -1.9], 0.03, mat.wood, 8); sandbag(flat, [x, 0.08, -1.7], 1.57); }
  ["WEB DESIGNER", "CINEMATOGRAPHER", "VIDEO EDITOR"].forEach((t, i) => sign(flat, t, FW * 0.92, 1.36, [0, 0.97 + i * 1.79, -0.0165], [0, Math.PI, 0], { size: 0.8, color: "rgba(16,13,10,.9)" }));

  /* the name */
  const S = tall ? 1.2 : 1.32, gap = 0.085 * S, D = 0.44, letters = [], rows = tall ? ["DEV", "ANSH"] : ["DEVANSH"];
  const caps = new THREE.MeshStandardMaterial({ color: 0xffe600, roughness: 0.36, envMapIntensity: 0.7 }); caps.emissive.set(0xffc400); caps.emissiveIntensity = 0.1; caps.userData.own = true;
  rows.forEach((word, row) => {
    const gl = [...word].map((ch) => glyph(ch, S)), total = gl.reduce((n, q) => n + q.w, 0) + gap * (gl.length - 1); let x = -total / 2;
    gl.forEach(({ shapes, w }, i) => {
      const y0 = tall ? (rows.length - 1 - row) * (S + 0.02) : 0, L = group(g, [x + w / 2, y0, 0], [0, 0, 0], true), spin = group(L, [0, 0, 0], [0, 0, 0], true);
      const face = extrude(shapes, D * 0.86, 0.035, 3); face.translate(-w / 2, 0, D / 2 - D * 0.86); put(spin, face, caps);
      const ply = extrude(shapes, 0.04, 0, 1); ply.translate(-w / 2, 0, -D / 2); put(spin, ply, mat.ply);
      if (!tall || row) for (const s of [-1, 1]) { rod(spin, [s * w * 0.3, S * 0.74, -D / 2 - 0.02], [s * w * 0.3, 0.03, -D / 2 - 0.6], 0.022, mat.wood, 8); rod(spin, [s * w * 0.3, 0.03, -D / 2], [s * w * 0.3, 0.03, -D / 2 - 0.62], 0.022, mat.wood, 8); }
      bake(spin);
      const shade = blob(g, L.position.x, -0.05, w * 1.35, 1.25, y0 ? 0 : 0.62, 0.012);
      letters.push({ L, spin, w, y0, shade, y: 0, vy: 0, fall: 0, vf: 0, up: 0, sway: new Spring(190, 9), down: 0, landed: true, order: letters.length });
      x += w + gap;
    });
  });

  /* the cut-out of Devansh */
  const SH = tall ? 6.3 : 5.0, face = extrude([shapeOf(STANDEE.p, SH)], 0.07, 0.006, 1), uv = face.attributes.uv, fp = face.attributes.position, fn = face.attributes.normal;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, fp.getX(i) / (SH * STANDEE.w), fp.getY(i) / SH);
  face.translate((-SH * STANDEE.w) / 2, 0, 0);
  const pic = picture("assets/stage/standee.webp"), photo = new THREE.MeshStandardMaterial({ map: pic, roughness: 0.72, envMapIntensity: 0.5 });
  const uGray = { value: 1 };
  photo.onBeforeCompile = (s) => {                        // printed in black and white, like the poster; the back is plain cardboard
    s.uniforms.uGray = uGray;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying float vFront;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvFront = normal.z;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vFront; uniform float uGray;")
      .replace("#include <map_fragment>", "#include <map_fragment>\nfloat gy = dot( diffuseColor.rgb, vec3( .3, .59, .11 ) ); diffuseColor.rgb = mix( diffuseColor.rgb, vec3( gy ), uGray ); if ( vFront < .5 ) diffuseColor.rgb = vFront < - .5 ? vec3( .42, .28, .16 ) : vec3( .8, .78, .74 );");
  };
  const cut = group(g, [0, 0, tall ? -1.15 : -1.05], [0, 0, 0], true), hinge = group(cut, [0, 0, 0], [0, 0, 0], true);
  put(hinge, face, photo); fn.needsUpdate = true;
  for (const s of [-0.5, 0.5]) { rod(hinge, [s, SH * 0.62, -0.02], [s, 0.03, -1.0], 0.03, mat.wood, 8); rod(hinge, [s, 0.03, -0.02], [s, 0.03, -1.0], 0.026, mat.wood, 8); }
  sign(hinge, "HI, YOU'RE BEHIND THE SCENES", 2.5, 0.34, [0, SH * 0.3, -0.008], [0, Math.PI, 0], { size: 0.46 });
  bake(hinge);
  blob(g, 0, cut.position.z + 0.05, SH * 1.3, 1.1, 0.6, 0.011);
  const board = { lift: 1, vl: 0, tip: new Spring(60, 4.2), turn: new Spring(34, 5.2), spins: 0 };

  /* lamps */
  const lamps = [];
  const LX = tall ? 3.5 : 5.7, big = octabox(g, { pos: [-LX, 4.25, 1.3], aim: [-0.6, 1.5, -0.4], r: tall ? 0.8 : 1.0 }); if (tall) big.head.traverse((o) => (o.castShadow = false)); stand(still, -LX, 1.05, 4.1, { turn: 0.9 }); lamps.push(big);
  if (!tall) { lamps.push(fresnel(g, { pos: [6.15, 3.9, 0.9], aim: [1.2, 1.4, -0.3], r: 0.3, len: 6.4, spread: 1.7, beam: 0.13 })); stand(still, 6.15, 0.75, 3.5, { turn: 0.2 }); }
  const top = tall ? 8.3 : 7.1;
  truss(still, [-W * 0.72, top, 0.9], [W * 0.72, top, 0.9], 0.34); truss(still, [-W * 0.72, top + 0.3, -2.6], [W * 0.72, top + 0.3, -2.6], 0.34);
  (tall ? [-1.9, 0, 1.9] : [-4.2, -2.1, 0, 2.1, 4.2]).forEach((x, i) => {
    rod(still, [x, top - 0.15, 0.9], [x, top - 0.36, 0.9], 0.02, mat.black, 8, { cast: false }); put(still, box(0.1, 0.12, 0.14), mat.black, [x, top - 0.17, 0.9], [0, 0, 0], { cast: false });
    lamps.push(fresnel(g, { pos: [x, top - 0.62, 0.9], aim: [x * 0.72, 0, -0.9 + (i % 2) * 0.7], r: 0.2, len: 6.6, spread: 1.25, beam: 0.085, doors: 0.35 }));
  });
  rod(still, [-W * 0.5, top + 1.2, 0.9], [-W * 0.5, top, 0.9], 0.012, mat.steel, 6, { cast: false }); rod(still, [W * 0.5, top + 1.2, 0.9], [W * 0.5, top, 0.9], 0.012, mat.steel, 6, { cast: false });

  /* clapperboard on a box */
  const slatePos = tall ? [-1.3, 0.3, 7.1] : [-3.5, 0.3, 4.4];
  appleBox(still, [slatePos[0], 0.006, slatePos[2]], 0.24, 0.2, "DEVANSH"); appleBox(still, [slatePos[0] + 0.03, 0.206, slatePos[2] - 0.02], 0.12, 0.1);
  blob(still, slatePos[0], slatePos[2], 1.2, 0.95, 0.6, 0.013);
  const slate = clapper(g, slatePos, [-0.1, 0.24, 0], tall ? 0.74 : 0.8); slate.snap = new Spring(520, 17, slate.open); slate.hop = new Spring(200, 9);

  /* clutter that makes it a real set */
  if (!tall) {
    chair(still, [6.35, 0, -1.0], -0.62); flightCase(still, [-7.4, 0, -1.4], 0.42, [1.25, 0.8, 0.62], { label: "LENSES", wheels: true }); flightCase(still, [-7.25, 0.93, -1.42], 0.3, [0.8, 0.36, 0.5], { label: "AUDIO" });
    appleBox(still, [5.0, 0.006, 1.9], -0.5, 0.2, "FULL"); tapeRoll(still, [5.02, 0.21, 1.86], [0, 0.3, 0]); tapeRoll(still, [-2.35, 0.006, 4.45], [0, 0, 0], mat.yellow, 0.12); tapeRoll(still, [-2.02, 0.006, 4.22], [0, 0.4, 0], mat.black, 0.12);
    cable(still, [[-5.6, 1.5], [-6.4, 2.6], [-6.1, 4.2], [-7.6, 5.0], [-9.6, 4.2], [-12, 5]]); cable(still, [[5.7, 1.1], [6.6, 2.2], [6.2, 3.8], [7.9, 4.8], [9.4, 3.6], [12, 4.4]]); coil(still, 7.3, 2.4, 0.26, 5); coil(still, -6.5, 3.5, 0.22, 3, mat.dark);
  } else { tapeRoll(still, [0.5, 0.006, 8.1], [0, 0.4, 0], mat.yellow, 0.1); cable(still, [[-3.4, 1.4], [-3.9, 2.8], [-4.6, 3.6], [-6, 3.2]]); }
  tapeMark(still, mark[0], mark[2], 0.3, mat.red);
  // what he does, painted on the floor in forced perspective: from the opening camera it reads dead straight,
  // one step to the side and it stretches across the paper like a street painting
  const roles = ["VIDEO EDITOR", "CINEMATOGRAPHER", "WEB DESIGNER"], RX = tall ? 0.079 : 0.342, RY0 = tall ? -0.163 : -0.1515, RY1 = tall ? -0.232 : -0.19;
  const roleTex = paint(tall ? 1024 : 2048, tall ? 512 : 230, (c, w, h) => {
    c.fillStyle = "#121214"; c.textBaseline = "middle"; c.textAlign = "center"; c.font = `900 ${tall ? 158 : 200}px ${SANS}`;
    if (tall) roles.forEach((r, i) => { c.save(); c.translate(w / 2, h * (0.18 + i * 0.33)); c.scale((w * 0.98) / c.measureText(r).width, 0.94); c.fillText(r, 0, 0); c.restore(); });
    else { const line = roles.join("   "), k = (w * 0.99) / c.measureText(line).width; c.save(); c.translate(w / 2, h * 0.54); c.scale(k, 1); c.fillText(line, 0, 0); c.restore(); }
    c.globalCompositeOperation = "destination-out"; let s = 5; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);      // worn paint
    for (let i = 0; i < 1100; i++) { c.fillStyle = `rgba(0,0,0,${r() * 0.42})`; c.fillRect(r() * w, r() * h, 1 + r() * 4, 1 + r() * 2); }
  });
  const rolesMat = new THREE.MeshLambertMaterial({ map: roleTex, transparent: true, polygonOffset: true, polygonOffsetFactor: -2 });
  const roleGeo = plane(1, 1, 24, 24), rp = roleGeo.attributes.position, eyeY = hero.p[1], eyeZ = hero.p[2];
  for (let i = 0; i < rp.count; i++) { const sx = rp.getX(i) * 2 * RX, sy = lerp(RY1, RY0, rp.getY(i) + 0.5), d = eyeY / -sy; rp.setXYZ(i, sx * d, 0.013, eyeZ - d); }
  const rn = roleGeo.attributes.normal; for (let i = 0; i < rn.count; i++) rn.setXYZ(i, 0, 1, 0);
  const roleLine = put(g, roleGeo, rolesMat, [0, 0, 0], [0, 0, 0], { cast: false }); roleLine.renderOrder = 2;
  bake(still);

  /* venetian blinds for the noir look, a clean disc for the others */
  const plainGobo = paint(64, 64, (c) => { c.fillStyle = "#fff"; c.fillRect(0, 0, 64, 64); }), blinds = paint(256, 256, (c) => { c.fillStyle = "#070707"; c.fillRect(0, 0, 256, 256); c.fillStyle = "#fff"; c.filter = "blur(1.6px)"; for (let y = 34; y < 226; y += 22) c.fillRect(24, y, 208, 12); });
  const air = motes(g, [12, 6, 6], [0, 3.2, 0.6], phone ? 90 : 220), dirt = puffs(g);

  /* ---- things you can poke ---- */
  const knock = (l, force = 1) => { if (l.down || l.y > 0.05) return; l.down = 1.5; l.vf = 2.1 * force; events.knock(l); letters.forEach((m) => { const d = Math.abs(m.order - l.order); if (d && d < 3) m.sway.v += (d === 1 ? 1.5 : 0.6) * (m.order > l.order ? 1 : -1); }); };
  const nudge = () => { board.tip.v += 1.1; board.spins++; board.turn.to = board.spins * Math.PI * 2; events.knock(null); };
  const picks = [
    ...letters.map((l) => ({ obj: l.spin, label: "Push", hover() { l.sway.v += 0.55; }, click() { knock(l); } })),
    { obj: hinge, label: "Spin", hover() { board.tip.v += 0.25; }, click: nudge },
    { obj: slate.group, label: "Clap", hover() { slate.snap.to = slate.open + 0.16; }, leave() { slate.snap.to = slate.open; }, click() { events.clap(); } },
    ...lamps.map((l) => ({ obj: l.head, label: "Switch", click() { l.on = !l.on; l.power(l.k); events.click(l); } })),
  ];

  /* ---- light, camera, choreography ---- */
  let T = TAKES[0];
  const lit = lamps.map(() => 0), lampOrder = tall ? [1, 2, 3, 0] : [2, 3, 4, 5, 6, 0, 1];
  const rig = (p, kx) => {
    const b = smooth(clamp((p - 0.3) / 0.3)), mixP = (a, c) => a.map((v, i) => lerp(v, c[i], b));
    return {
      key: [T.key[0], T.key[1], [T.keyPos[0] + kx * 1.7, T.keyPos[1], T.keyPos[2]], [0.2, tall ? 2 : 1.4, -0.6], 0.72, 0.7], map: T.blinds ? blinds : null,
      fill: [...T.fill, [6, 4.5, 8], [0, 1.5, 0]], rimL: [T.rimL[0], lerp(T.rimL[1], 150, b), mixP([-6.4, 5.5, -2.2], [-9.5, 5.6, -13]), mixP([0, 1.2, 0], [0, 2.4, -4.6])], rimR: [...T.rimR, [6.4, 5.5, -2.2], [0, 1.2, 0]],
      sky: T.sky, env: T.env, gain: T.gain, lift: T.lift, sat: T.sat, contrast: T.contrast,
    };
  };
  // before the clap: one lamp on the slate, nothing else
  const dark = () => ({ key: ["#ffe2b8", 88, [slatePos[0] + 1.2, 6.4, slatePos[2] + 2.6], [slatePos[0], 0.55, slatePos[2]], 0.15, 0.8], sky: 0.012, env: 0.05, contrast: 1.1, vig: 0.7 });
  const S0 = slatePos;
  const keys = tall
    ? [{ u: 0, ...hero, a: 0.25 }, { u: 0.26, p: [-6.4, 2.5, 12.5], q: [-0.3, 2.4, -0.2], f: 38 }, { u: 0.5, p: [-10, 2.7, -2.4], q: [-0.8, 2.4, -3.4], f: 46 }, { u: 0.72, p: [-4.6, 2.6, -15], q: [-0.4, 2.9, -4.6], f: 50 }, { u: 0.86, p: [-1.4, 2.2, -18.4], q: [-9.5, 1.6, -15.5], f: 44 }, { u: 1, p: [0, 2.1, -20], q: [0, 2.3, -34], f: 40 }]
    : [{ u: 0, ...hero, a: 0.35 }, { u: 0.24, p: [-6.6, 1.7, 9.4], q: [-0.6, 1.8, 0], f: 33, a: 0.5 }, { u: 0.48, p: [-10.6, 2.3, -2.4], q: [-0.8, 2.0, -3.2], f: 40, a: 0.4 }, { u: 0.7, p: [-4.4, 2.2, -14.4], q: [-0.5, 2.75, -4.6], f: 41, a: 0.3 }, { u: 0.86, p: [-1.4, 2.0, -18.2], q: [-10.5, 1.5, -15.2], f: 38, a: 0.35 }, { u: 1, p: [0, 1.9, -20], q: [0, 2.2, -34], f: 36, a: 0.2 }];
  const far_ = tall ? 1.35 : 1;
  const introKeys = [
    { t: -1, p: [S0[0] + 0.7, 1.05, S0[2] + 4.7 * far_], q: [S0[0] + 0.06, 0.6, S0[2]], f: 32, a: 0.6 }, { t: 0, p: [S0[0] + 0.42, 0.95, S0[2] + 4.0 * far_], q: [S0[0] + 0.04, 0.6, S0[2]], f: 32, a: 0.6 },
    { t: 0.32, p: [S0[0] + 0.5, 1.0, S0[2] + 3.9 * far_], q: [S0[0] + 0.1, 0.7, S0[2]], f: 32, a: 0.6 },
    tall ? { t: 1.35, p: [-0.6, 1.2, 13.5], q: [0, 3.0, 0], f: 42, a: 0.3 } : { t: 1.35, p: [-1.5, 0.75, 8.6], q: [0.2, 1.7, -0.4], f: 44, a: 0.3 },
    tall ? { t: 3.0, p: [0.4, 1.8, 15.5], q: [0, 2.8, 0], f: 39, a: 0.3 } : { t: 3.0, p: [0.5, 1.15, 9.6], q: [0.1, 1.75, -0.2], f: 40, a: 0.3 }, { t: 5.5, ...hero, a: 0.35 }, { t: 9, ...hero, a: 0.35 },
  ];
  // Rec's way in: from the left, over the letters, down to its mark
  const parkour = () => {
    const notes = [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3], list = [], row = letters.filter((l) => (tall ? l.y0 > 0 : true)), from = [row[0].L.position.x - (tall ? 3.6 : 3.2), 0, 0.3]; let time = 0;
    row.forEach((l, i) => { const T = i ? 0.215 : 0.46; time += T; list.push({ at: [l.L.position.x, l.y0 + S, 0], T, h: i ? 0.42 : 0.7, yaw: 1.25, note: notes[i], l }); });
    list.push({ at: mark, T: 0.55, h: 0.75, yaw: 0.4, rest: 0.1 }); time += 0.62;
    return { from, list, time };
  };
  const rise = { t: 9 };

  return {
    keys, introKeys, rig, dark, lit, lampOrder, parkour, recFace: tall ? -0.15 : -0.35,
    recAt: (p) => (p < 0.2 ? [...mark, tall ? -0.15 : -0.35] : p < 0.5 ? [-6.9, 0, -8.4, -1.6] : p < 0.74 ? [-6.6, 0, -13.2, 2.6] : p < 0.93 ? [-6.4, 0, -16.6, 1.9] : [-2.2, 0, -27, 0.4]),
    setTake(i, n) { T = TAKES[i]; lamps.forEach((l) => { l.tint.set(T.lamps); l.on = true; }); slate.write({ take: n, look: T.name }); },
    power(k) { lit.fill(k); lamps.forEach((l) => l.power(k)); },
    raise() { rise.t = 0; },
    wave() { letters.forEach((l, i) => { if (l.down || !l.landed) return; l.y = 0.002; l.vy = 5.4; l.landed = false; l.wait = 0.04 + i * 0.055; l.hopping = true; }); },
    group: g, letters, slate, rolesMat, lamps, board, dirt, events, picks, uGray, blinds, plainGobo, paperMat, tall,
    markRec: mark, slatePos, SH,
    hang() { letters.forEach((l) => { l.y = 8; l.vy = 0; l.landed = false; l.wait = 1e9; }); board.lift = 0; },
    drop(delay = 0) { letters.forEach((l, i) => { l.y = 7.4; l.vy = 0; l.landed = false; l.wait = delay + (tall ? (l.y0 ? 0.5 : 0) + (i % 4) * 0.12 : i * 0.12); }); },
    settle() { rise.t = 9; letters.forEach((l) => { l.L.visible = true; l.y = 0; l.vy = 0; l.landed = true; l.wait = 0; }); board.lift = 1; },
    snap() { slate.snap.to = 0; slate.snap.v = -16; slate.hop.v = 1.4; setTimeout(() => (slate.snap.to = slate.open), 420); },
    update(t, dt, H, level) {
      if (rise.t < 1.2) { const was = rise.t; rise.t += dt; const u = clamp(rise.t / 0.5); board.lift = u * u; if (was < 0.5 && rise.t >= 0.5) { board.lift = 1; board.tip.v = 7; events.up(); dirt.burst(0, 0, cut.position.z + 0.2, 2, 0.4, 22, 0.8); } }
      lamps.forEach((l, i) => l.power(damp(l.k, lit[i] * level, 9, dt)));
      rolesMat.opacity = damp(rolesMat.opacity, level > 0.9 && letters[0].L.visible ? 1 : level, 3, dt);
      for (const l of letters) {
        if (!l.landed) {
          if ((l.wait -= dt) > 0) { if (!l.hopping) { l.L.visible = false; l.shade.material.opacity = 0; } l.L.position.y = l.y0 + l.y; continue; }
          l.L.visible = true; l.vy -= 26 * dt; l.y += l.vy * dt;
          if (l.y <= 0) { const hit = -l.vy; l.y = 0; l.vy = hit > 2 ? hit * 0.24 : 0; if (hit > 2) { events.thud(l, clamp(hit / 18)); if (!l.y0) dirt.burst(l.L.position.x, 0, 0.1, l.w * 0.55, 0.35, 14, clamp(hit / 14, 0.3, 1)); l.sway.v += (l.order % 2 ? 1 : -1) * hit * 0.05; } else { l.landed = true; l.hopping = false; } }
        }
        if (l.down) {                                       // pushed over: falls on its back, bounces, gets up again
          if (l.up <= 0) { l.vf += (0.6 + Math.sin(Math.min(l.fall, 1.5)) * 9.5) * dt; l.fall += l.vf * dt; if (l.fall > 1.4) { l.fall = 1.4; if (l.vf > 1.1) { events.thud(l, clamp(l.vf / 6)); dirt.burst(l.L.position.x, 0, -0.8, l.w * 0.6, 0.7, 14, 0.8); l.vf *= -0.28; } else { l.vf = 0; if ((l.down -= dt) <= 0) { l.up = 1; } } } }
          else { l.up -= dt / 0.62; const u = clamp(1 - l.up); l.fall = 1.4 * (1 - smooth(u)); l.hop = Math.sin(u * Math.PI) * 0.75; if (l.up <= 0) { l.down = l.fall = l.vf = l.hop = 0; l.sway.v += 2.2; events.thud(l, 0.35); dirt.burst(l.L.position.x, 0, 0, l.w * 0.5, 0.3, 8, 0.45); } }
        }
        l.L.position.y = l.y0 + l.y + (l.hop || 0);
        l.spin.rotation.x = -(l.fall || 0); l.spin.rotation.z = l.sway.step(dt) * 0.06;
        l.shade.material.opacity = l.y0 ? 0 : 0.62 * clamp(1 - l.y / 2.5) * (1 - clamp(l.fall || 0) * 0.4);
      }
      hinge.rotation.x = board.tip.step(dt) * 0.12 + (1 - board.lift) * -1.52; hinge.rotation.y = board.turn.step(dt);
      hinge.visible = board.lift > 0.01;
      slate.arm.rotation.z = Math.max(0, slate.snap.step(dt)); slate.group.position.y = slatePos[1] + Math.abs(slate.hop.step(dt)) * 0.12;
      air.update(t, level, H); dirt.update(dt, H);
    },
  };
};
