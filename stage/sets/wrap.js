/* ==========================================================================
   SET 7: the finale. A bright yellow studio, SAY HELLO in letters taller than
   you, confetti, paper planes and an empty director's chair for the next client.
   The brief form is normal HTML, laid over this picture (see panels.js).
   ========================================================================== */
import { THREE, mat, put, group, box, plane, extrude, glyph, bake, blob, clamp, lerp, damp, smooth, inv, rng, Spring } from "../kit.js";
import { chair, octabox, fresnel, stand, cable, coil, tapeRoll, appleBox, sandbag } from "../props.js";

const TAU = Math.PI * 2, std = (color, roughness, metalness = 0, more = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more });

/* ---------- confetti: small cards that shoot up, flutter down and stay on the floor ---------- */
const confetti = (parent, n) => {
  const m = new THREE.InstancedMesh(plane(0.13, 0.085), std(0xffffff, 0.55, 0, { side: THREE.DoubleSide }), n), r = rng(77), o = new THREE.Object3D(), C = [0x111113, 0xffffff, 0xe5322d, 0x12b3c6, 0xc42ba4, 0x111113, 0xffffff].map((c) => new THREE.Color(c));
  const s = Array.from({ length: n }, (_, i) => { m.setColorAt(i, C[i % C.length]); return { p: [0, -5, 0], v: [0, 0, 0], a: [0, 0, 0], w: [0, 0, 0], on: false }; }); let at = 0, live = 0; m.frustumCulled = false; m.castShadow = true; m.userData.keep = true; m.raycast = () => {}; parent.add(m);
  const place = (i) => { const q = s[i]; o.position.set(...q.p); o.rotation.set(...q.a); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }; s.forEach((_, i) => place(i));
  return {
    burst([x, y, z], dir, count, k = 1, wide = 0.55) { for (let i = 0; i < count; i++) { const q = s[at]; at = (at + 1) % n; if (!q.on) live++; const f = (6 + r() * 8) * k; q.on = true; q.p = [x, y, z]; q.v = dir.map((d) => (d + (r() - 0.5) * wide * 2) * f); q.a = [r() * 6, r() * 6, r() * 6]; q.w = [r() * 16 - 8, r() * 16 - 8, r() * 10 - 5]; } },
    clear() { s.forEach((q, i) => { q.on = false; q.p[1] = -5; place(i); }); live = 0; m.instanceMatrix.needsUpdate = true; },
    update(t, dt) {
      if (!live) return; const drag = Math.exp(-2.1 * dt);
      s.forEach((q, i) => {
        if (!q.on) return; q.v[1] -= 5.6 * dt; for (let k = 0; k < 3; k++) { q.v[k] *= drag; q.p[k] += q.v[k] * dt; q.a[k] += q.w[k] * dt; } q.p[0] += Math.sin(t * 5 + i) * 0.35 * dt; q.p[2] += Math.cos(t * 4 + i * 1.7) * 0.35 * dt;
        if (q.p[1] < 0.02) { q.p[1] = 0.012 + (i % 9) * 0.0012; q.a = [-Math.PI / 2, 0, q.a[2]]; q.on = false; live--; } place(i);
      });
      m.instanceMatrix.needsUpdate = true;
    },
  };
};

/* ---------- a folded paper plane; nose along +z ---------- */
const dart = (parent, k = 1) => {
  const P = { n: [0, 0, 0.62], l: [-0.34, 0.07, -0.42], r: [0.34, 0.07, -0.42], a: [-0.045, 0.05, -0.42], b: [0.045, 0.05, -0.42], k: [0, -0.16, -0.36] }, tri = ["nal", "nrb", "nka", "nbk"], g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(tri.flatMap((t) => [...t].flatMap((c) => P[c]))), 3)); g.computeVertexNormals();
  const h = group(parent, [0, 0, 0], [0, 0, 0], true), m = put(h, g, std(0xffffff, 0.6, 0, { side: THREE.DoubleSide, flatShading: true })); m.userData.keep = true; h.scale.setScalar(k); return h;
};

export const buildWrap = (world, { phone, tall, sound, act }) => {
  const g = new THREE.Group(), still = group(g), YEL = 0xffd600;

  /* floor, curve, wall: one sheet of yellow without a corner */
  const prof = [], FR = 21, BK = -8, R = 5; for (let i = 0; i <= 6; i++) prof.push([lerp(FR, BK + R, i / 6), 0]); for (let i = 1; i <= 18; i++) { const a = (i / 18) * (Math.PI / 2); prof.push([BK + R - Math.sin(a) * R, R - Math.cos(a) * R]); } prof.push([BK, 26]);
  const cyc = plane(110, 1, 1, prof.length - 1), cp = cyc.attributes.position; for (let i = 0; i < cp.count; i++) { const [z, y] = prof[Math.floor(i / 2)]; cp.setXYZ(i, cp.getX(i), y, z); } cyc.computeVertexNormals();
  const sheet = put(g, cyc, new THREE.MeshLambertMaterial({ color: YEL, side: THREE.DoubleSide }), [0, 0.002, 0], [0, 0, 0], { cast: false });

  /* the letters: SAY stands on HELLO */
  const S = tall ? 1.12 : 1.64, gap = 0.07 * S, D = tall ? 0.5 : 0.72, CX = tall ? 0 : -2.4, ink = std(0x101012, 0.3, 0, { envMapIntensity: 0.55 }), letters = [], NOTES = [523.3, 587.3, 659.3, 261.6, 329.6, 392, 440, 523.3], words = ["HELLO", "SAY"];
  const sizes = words.map((w) => [...w].map((c) => glyph(c, S))), full = sizes[0].reduce((n, q) => n + q.w, 0) + gap * 4;
  words.forEach((word, row) => { let x = CX - full / 2; sizes[row].forEach(({ shapes, w }) => {
    const L = group(g, [x + w / 2, row * (S + 0.012), 0], [0, 0, 0], true), spin = group(L, [0, 0, 0], [0, 0, 0], true), geo = extrude(shapes, D, 0.05, 4); geo.translate(-w / 2, 0, -D / 2); put(spin, geo, ink); bake(spin);
    letters.push({ L, spin, w, row, x: x + w / 2, y0: L.position.y, y: 0, vy: 0, land: true, wait: 0, sq: new Spring(260, 11), sway: new Spring(150, 7), turn: new Spring(30, 6.4), n: 0, shade: row ? null : blob(g, x + w / 2, 0.05, w * 1.5, D * 2.7, 0.5, 0.014) }); x += w + gap;
  }); });
  letters.forEach((l, i) => (l.note = NOTES[l.row ? i - 5 : i + 3])); const O = letters[4], L2 = letters[3], perch = [(L2.x + O.x) / 2 + (tall ? 0.1 : 0.2), S + 0.004, 0.02];

  /* the chair is free */
  const CH = tall ? [1.95, 0, 2.1] : [2.05, 0, 1.75], seat = group(g, CH, [0, 0, 0], true); chair(seat, [0, 0, 0], tall ? -0.3 : -0.28, "YOU"); seat.scale.setScalar(tall ? 0.9 : 1.12); bake(seat); const wob = new Spring(120, 6);
  /* it is still a film set */
  const lamps = [];
  if (!tall) {
    lamps.push(octabox(g, { pos: [-9.6, 5.0, 3.4], aim: [-3, 1.6, 0], r: 1.25 })); stand(still, -9.6, 3.1, 4.8, { turn: 0.9, shade: false }); lamps.push(fresnel(g, { pos: [4.7, 5.1, -2.2], aim: [0, 1.6, 0], r: 0.34, beam: 0 })); stand(still, 4.7, -2.4, 4.7, { turn: 0.3, shade: false });
    cable(still, [[-9.4, 3.6], [-8.2, 4.8], [-9.2, 6.2], [-11.4, 5.6], [-14, 6.4]], 0.02); cable(still, [[4.9, -2.0], [6.2, -1.0], [5.6, 0.6], [8, 1.4], [12, 0.6]], 0.02); coil(still, -7.7, 3.4, 0.28, 5); tapeRoll(still, [-5.6, 0.004, 2.9], [0, 0, 0], mat.black, 0.15); tapeRoll(still, [-5.2, 0.004, 3.2], [0, 0, 0], std(0xe5322d, 0.4), 0.12); appleBox(still, [3.75, 0.004, 0.55], 0.4, 0.2, "FULL"); sandbag(still, [-6.9, 0.0, 1.7], 0.7);
    blob(still, -9.6, 3.1, 2.2, 2.0, 0.4, 0.012); blob(still, 4.7, -2.4, 2.0, 1.8, 0.4, 0.012);
  }
  bake(still);
  const bits = confetti(g, phone ? 200 : 420), planes = [0, 1, 2].map((i) => ({ h: dart(g, (tall ? 0.8 : 1.15) - i * 0.16), q: i * 2.1, k: 0.34 + i * 0.05 })), mail = { h: dart(g, 2.2), t: 9 }; mail.h.visible = false;
  const pathOf = (t, i, o) => o.set((tall ? 0 : -1.6) + Math.sin(t) * (tall ? 2.9 : 7.6 - i), (tall ? 3.4 : 5.0) + Math.sin(t * 2.1 + i) * 0.7 + i * 0.2, Math.cos(t) * (tall ? 2.6 : 3.6) + 0.4), mailPath = new THREE.CatmullRomCurve3((tall ? [[0, -2, 8], [0.8, 1.5, 5], [-1.4, 3.6, 2.5], [0.2, 4.6, 3], [1.4, 3.6, 1], [-0.6, 6.4, -2], [-3, 9, -5]] : [[4.4, 0.6, 9], [3.4, 2.4, 5.4], [0.2, 3.6, 3.6], [-2.6, 5.4, 2.6], [-0.8, 6.9, 1.6], [1.4, 5.5, 0.6], [-0.6, 5.4, -1.5], [-5, 8.6, -4], [-10, 13, -6]]).map((p) => new THREE.Vector3(...p)));
  const a = new THREE.Vector3(), b = new THREE.Vector3(), fly = (h, from, to, bank) => { h.position.copy(from); h.lookAt(b.copy(to).applyMatrix4(g.matrixWorld)); h.rotateZ(bank); };

  const s = { level: 0, phase: 0, t: 0 }, party = (k = 1) => { sound.pop(); bits.burst([CX - full / 2 - 0.7, 0.3, 1.4], [0.34, 1.15, 0.12], (phone ? 60 : 130) * k, 1); bits.burst([tall ? 2.4 : CX + full / 2 + 1.0, 0.3, 1.4], [-0.34, 1.15, 0.12], (phone ? 60 : 130) * k, 1); };
  const poke = (l) => { if (!l.land) return; l.sq.v -= 5; l.turn.to = ++l.n * TAU; l.sway.v += 1.4; sound.land(0.8, l.note); act.shake(0.25); bits.burst([l.x, l.y0 + S, 0.2], [0, 1, 0.25], 16, 0.62, 0.8); letters.forEach((m) => { if (m !== l && Math.abs(m.x - l.x) < l.w * 1.3) { m.sway.v += Math.sign(m.x - l.x || 1) * 0.8; if (m.row > l.row) { m.vy = 3.2; m.land = false; } } }); };
  const api = {
    group: g, len: 40, letters, s, z: 0,
    keys: tall
      ? [{ u: 0.1, p: [-1.8, 1.5, 13], q: [0, 1.5, 0], f: 46, a: 0.1 }, { u: 0.4, p: [0.3, 3.2, 14.2], q: [0, -2.4, 0], f: 46, a: 0.1, hold: true }, { u: 1, p: [0, 3.3, 13.8], q: [0, -2.35, 0], f: 46, a: 0.1 }]
      : [{ u: 0.1, p: [-7.4, 1.1, 13.6], q: [-1.9, 2.5, 0], f: 42, a: 0.2 }, { u: 0.44, p: [1.5, 2.15, 15.8], q: [0.55, 2.36, 0], f: 34, a: 0.16, hold: true }, { u: 1, p: [-0.4, 2.35, 15.3], q: [0.38, 2.4, 0], f: 34, a: 0.16 }],
    rig: (p, kx) => ({ key: ["#fff6ea", tall ? 300 : 360, [-6.5 + kx * 2.4, 14, 11], [-0.6, 0.6, -0.8], 0.6, 0.95], fill: ["#fff3e0", 60, [3, 16, 7], [0, 1, -3], 1.0], rimL: ["#ffffff", 90, [-9, 8, -5.4], [-2, 2, 0]], rimR: ["#ffffff", 110, [7, 8, -5], [0, 2.4, 0]], sky: 1.9, skyC: ["#fffaf0", "#ffe27a"], env: 0.6, bg: 0xf0c000, fog: [60, 160], sat: 1.05, contrast: 1.04, bloom: 0.03, vig: 0.26, split: 0.0014 }),
    recAt: (p) => (p > 0.3 ? [...perch, -0.06] : tall ? [1.9, 0, 3.4, -0.3] : [3.4, 0, 3.0, -0.5]), recScale: () => (tall ? 0.62 : 0.92),
    // the brief went out: a paper plane carries it
    send() { mail.t = 0; mail.h.visible = true; sound.whoosh(1); party(1); act.cheer(1); letters.forEach((l, i) => { l.land = false; l.vy = 3.6 + (i % 3) * 0.5; }); },
    picks: [
      ...letters.map((l) => ({ obj: l.spin, label: "Spin", hover() { l.sway.v += 0.7; }, click() { poke(l); } })),
      { obj: seat, label: "Take a seat", hover() { wob.v += 1.1; }, click() { wob.v += 4; sound.thud(0.3, 5); const n = document.querySelector("[data-brief] input"); n && n.focus({ preventScroll: true }); } },
      ...lamps.map((l) => ({ obj: l.head, label: "Switch", click() { l.on = !l.on; l.power(l.k); sound.click(); } })),
    ],
    update(t, dt, H, level, p) {
      s.level = level; sheet.visible = level > 0.001; const go = p > 0.13 && level > 0.12;
      if (p < 0.04 && s.phase) { s.phase = 0; bits.clear(); letters.forEach((l) => { l.y = 0; l.land = true; }); }
      if (!s.phase) letters.forEach((l) => (l.L.visible = level < 0.02 || p < 0.1 ? false : l.L.visible));
      if (go && !s.phase) { s.phase = 1; s.t = 0; letters.forEach((l, i) => { l.L.visible = true; l.y = 13; l.vy = -2; l.land = false; l.wait = 0.05 + i * 0.13 + l.row * 0.25; }); }
      if (s.phase === 1) { s.t += dt; if (letters.every((l) => l.land) && s.t > 0.6) { s.phase = 2; party(1); act.cheer(0.8); } }
      letters.forEach((l, i) => {
        if (l.wait > 0) { l.wait -= dt; } else if (!l.land) { l.vy -= 30 * dt; l.y += l.vy * dt; if (l.y <= 0) { const v = -l.vy; l.y = 0; if (v > 3.4) { l.vy = v * 0.2; } else { l.vy = 0; l.land = true; } l.sq.v -= Math.min(v, 16) * 0.42; l.sway.v += (i % 2 ? 1 : -1) * v * 0.03; if (level > 0.2 && v > 2) { sound.thud(clamp(v / 18), i); sound.land(clamp(v / 26), l.note); act.shake(clamp(v / 30)); } } }
        const q = l.sq.step(dt), w = l.sway.step(dt); l.L.position.y = l.y0 + l.y; l.L.scale.set(1 - q * 0.3, 1 + q * 0.6, 1 - q * 0.3); l.spin.rotation.set(0, l.turn.step(dt), w * 0.12); if (l.shade) { l.shade.material.opacity = 0.5 * clamp(1 - l.y / 5) * level; l.shade.visible = l.L.visible; }
      });
      lamps.forEach((l) => l.power(level)); seat.rotation.y = wob.step(dt) * 0.14; bits.update(t, dt);
      planes.forEach((q, i) => { const u = t * q.k + q.q; fly(q.h, pathOf(u, i, a).clone(), pathOf(u + 0.05, i, b).clone(), Math.sin(u * 2) * 0.35 + 0.4); q.h.visible = level > 0.02; });
      if (mail.t < 3.4) { mail.t += dt; const u = smooth(clamp(mail.t / 3.2)); fly(mail.h, mailPath.getPointAt(Math.min(u, 0.985)), mailPath.getPointAt(Math.min(u + 0.014, 1)), Math.sin(u * 14) * 0.6); mail.h.visible = mail.t < 3.2; }
    },
  };
  return api;
};
