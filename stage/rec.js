/* ==========================================================================
   REC, the camera that runs this set. Film reels for ears, a lens for an eye
   (it blinks by closing its aperture), a real "eyebrow" (that is what the flag
   above a cinema lens is called), a cable for a tail and three tripod legs.
   It hops to where you go, looks at what you point at, and takes pictures.
   ========================================================================== */
import { THREE, mat, put, group, rod, box, rbox, cyl, ball, torus, plane, lathe, tube, paint, bake, blob, extrude, clamp, lerp, damp, smooth, Spring, rng, SANS } from "./kit.js";
import { beamCone } from "./props.js";

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/* the eye: painted in a shader so it can look around, open up and blink */
const eyeVert = "varying vec2 vP; varying vec3 vN, vV; void main(){ vP = uv * 2. - 1.; vec4 p = modelViewMatrix * vec4( position, 1. ); vN = normalMatrix * normal; vV = - p.xyz; gl_Position = projectionMatrix * p; }";
const eyeFrag = `
  varying vec2 vP; varying vec3 vN, vV; uniform vec2 uLook; uniform float uOpen, uPupil, uHot, uLit; uniform vec3 uTint;
  void main(){
    vec2 p = vP; float r = length( p ); vec3 v = normalize( vV ), n = normalize( vN );
    vec2 par = ( v.xy - n.xy * dot( v, n ) ) * .16;                               // depth inside the glass
    vec2 c = uLook * .3, q = p - c - par; float d = length( q ), a = atan( q.y, q.x );
    vec3 deep = mix( vec3( .012, .014, .03 ), vec3( .05, .03, .12 ), smoothstep( 1., .2, length( p + vec2( .3, .4 ) ) ) );
    float fibre = .72 + .28 * sin( a * 34. + sin( a * 9. ) * 3. ) * smoothstep( .15, .5, d );
    vec3 iris = mix( vec3( 1., .55, .02 ), vec3( 1., .88, .08 ), smoothstep( .32, .64, d ) ) * fibre * uTint;
    vec3 col = mix( iris, deep, smoothstep( .66, .71, d ) );
    col = mix( vec3( .004 ), col, smoothstep( uPupil - .02, uPupil + .03, d ) );
    col = mix( col, vec3( .02, .012, .004 ), smoothstep( .035, .0, abs( d - .675 ) ) );
    col += uTint * uHot * ( 6. * smoothstep( uPupil + .04, 0., d ) + 1.1 * smoothstep( .9, .1, d ) );
    col *= .35 + .65 * uLit;
    // aperture: seven steel blades
    float A = atan( p.y, p.x ) + uOpen * .9, S = 6.2831853 / 7., k = mod( A, S ) - S * .5, edge = r * cos( k );
    float gate = mix( -.02, 1.04, uOpen ), blade = smoothstep( gate - .012, gate + .012, edge );
    float id = floor( A / S ), sheen = .5 + .5 * sin( id * 2.4 + k * 5. );
    col = mix( col, mix( vec3( .05, .052, .058 ), vec3( .24, .245, .26 ), sheen * ( .4 + .6 * r ) ) * uLit, blade );
    // reflections on the front glass
    vec2 w = p - vec2( -.36, .4 ); w = mat2( .94, .34, -.34, .94 ) * w; float win = smoothstep( .2, .16, max( abs( w.x ) * 1.15, abs( w.y ) ) );
    col += vec3( 1.5 ) * win * ( .35 + .65 * uLit ) * ( 1. - .55 * blade );
    col += vec3( .5, .7, 1. ) * .5 * smoothstep( .1, .07, length( p - vec2( .42, -.44 ) ) ) * uLit;
    col += vec3( .3, .18, .5 ) * smoothstep( .8, 1., r ) * .5 * uLit;
    gl_FragColor = vec4( col, 1. );
    #include <fog_fragment>
  }`;

export const buildRec = (parent, { scale: full = 1 } = {}) => {
  let scale = full;
  const root = group(parent, [0, 0, 0], [0, 0, 0], true), body = group(root, [0, 0, 0], [0, 0, 0], true), neck = group(body, [0, 0.13, 0], [0, 0, 0], true), head = group(neck, [0, 0.26, 0], [0, 0, 0], true);
  root.scale.setScalar(scale);
  const cream = new THREE.MeshStandardMaterial({ color: 0xf0e4c8, roughness: 0.42 });

  /* tripod plate and head */
  put(body, cyl(0.17, 0.19, 0.06, 32), mat.gun, [0, -0.03, 0]); put(body, cyl(0.11, 0.15, 0.07, 32), mat.black, [0, 0.035, 0]); put(body, ball(0.105, 24), mat.steel, [0, 0.1, 0]);
  for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2 + Math.PI / 2; put(body, rbox(0.09, 0.09, 0.09, 0.02, 2), mat.black, [Math.cos(a) * 0.15, -0.05, Math.sin(a) * 0.15], [0, -a, 0]); }
  bake(body);

  /* case */
  put(head, rbox(0.66, 0.46, 0.5, 0.055, 4), cream); put(head, rbox(0.6, 0.4, 0.05, 0.03, 3), mat.black, [0, 0, 0.245]);
  put(head, rbox(0.5, 0.05, 0.4, 0.02, 2), mat.black, [0, -0.245, 0]); put(head, rbox(0.56, 0.045, 0.34, 0.02, 2), mat.black, [0, 0.24, -0.02]);
  for (const s of [-1, 1]) {
    put(head, rbox(0.02, 0.33, 0.37, 0.01, 2), mat.wood, [s * 0.327, 0, -0.01]);
    for (const y of [-0.15, 0.15]) { put(head, cyl(0.013, 0.013, 0.01, 12), mat.brass, [s * 0.27, y * 1.08, 0.272], [Math.PI / 2, 0, 0]); }
  }
  for (let i = 0; i < 5; i++) put(head, box(0.1, 0.008, 0.006), mat.gun, [0.205, -0.085 - i * 0.02, 0.272], [0, 0, 0], { cast: false });
  put(head, plane(0.13, 0.05), new THREE.MeshStandardMaterial({ map: paint(256, 98, (c, w, h) => { c.fillStyle = "#ffe600"; c.font = `900 92px ${SANS}`; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText("REC", w / 2, h / 2 + 6); }), transparent: true, roughness: 0.6 }), [0.205, 0.13, 0.2715], [0, 0, 0], { cast: false });
  // viewfinder on the back
  put(head, rbox(0.13, 0.12, 0.26, 0.02, 2), mat.black, [-0.17, 0.1, -0.34]); put(head, cyl(0.075, 0.055, 0.09, 24), mat.rubber, [-0.17, 0.1, -0.5], [Math.PI / 2, 0, 0]);
  // lens barrel
  const z = (g, m, at) => put(head, g, m, [0, -0.01, at], [Math.PI / 2, 0, 0]);
  z(cyl(0.215, 0.225, 0.05, 48), mat.steel, 0.285); z(cyl(0.19, 0.2, 0.1, 48), mat.black, 0.35); z(cyl(0.207, 0.207, 0.055, 48), mat.yellow, 0.415);
  for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; put(head, box(0.014, 0.012, 0.05), mat.yellow, [Math.cos(a) * 0.21, -0.01 + Math.sin(a) * 0.21, 0.415], [0, 0, a + Math.PI / 2], { cast: false }); }
  const hood = put(head, lathe([[0.19, 0], [0.205, 0.005], [0.228, 0.1], [0.216, 0.1], [0.19, 0.035], [0.18, 0.03]], 48), mat.black, [0, -0.01, 0.44], [Math.PI / 2, 0, 0]); hood.castShadow = true;
  // tally light
  const tallyMat = new THREE.MeshBasicMaterial({ color: 0x220202 }); put(head, cyl(0.03, 0.03, 0.02, 20), mat.black, [-0.225, 0.13, 0.272], [Math.PI / 2, 0, 0]);
  const tally = put(head, ball(0.022, 16), tallyMat, [-0.225, 0.13, 0.283], [0, 0, 0], { cast: false }); tally.userData.keep = true;
  bake(head);

  const eyeMat = new THREE.ShaderMaterial({ uniforms: { uLook: { value: new THREE.Vector2() }, uOpen: { value: 1 }, uPupil: { value: 0.36 }, uHot: { value: 0 }, uLit: { value: 1 }, uTint: { value: new THREE.Color(1, 1, 1) } }, vertexShader: eyeVert, fragmentShader: eyeFrag });
  const eyeGeo = new THREE.CircleGeometry(0.186, 48); { const p = eyeGeo.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, 0.045 * (1 - (p.getX(i) ** 2 + p.getY(i) ** 2) / 0.0346)); eyeGeo.computeVertexNormals(); }
  const eye = put(head, eyeGeo, eyeMat, [0, -0.01, 0.462], [0, 0, 0], { cast: false, receive: false });

  /* eyebrow */
  const brow = group(head, [0, 0.215, 0.45], [0, 0, 0], true); put(brow, rbox(0.5, 0.016, 0.2, 0.006, 1), mat.black, [0, 0, 0.09]); put(brow, rbox(0.12, 0.03, 0.04, 0.008, 1), mat.steel, [0, 0, 0]); bake(brow);

  /* film reels = ears */
  const hole = (x, y, r) => { const p = new THREE.Path(); p.absarc(x, y, r, 0, Math.PI * 2, true); return p; };
  const disc = new THREE.Shape(); disc.absarc(0, 0, 0.225, 0, Math.PI * 2, false); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; disc.holes.push(hole(Math.cos(a) * 0.13, Math.sin(a) * 0.13, 0.052)); }
  const ears = [-1, 1].map((s) => {
    const e = group(head, [s * 0.215, 0.455, -0.03], [0, 0, s * -0.1], true), w = group(e, [0, 0, 0], [0, 0, 0], true);
    for (const d of [-0.05, 0.036]) put(w, extrude([disc], 0.014, 0.003, 1), mat.steel, [0, 0, d]);
    put(w, cyl(0.185, 0.185, 0.07, 40), mat.rubber, [0, 0, 0], [Math.PI / 2, 0, 0]); put(w, cyl(0.045, 0.045, 0.125, 24), mat.yellow, [0, 0, 0], [Math.PI / 2, 0, 0]); put(w, torus(0.225, 0.009, 48, 8), mat.steel, [0, 0, 0.045]);
    for (let i = 0; i < 3; i++) { const a = (i / 3) * Math.PI * 2; put(w, box(0.012, 0.035, 0.005), mat.black, [Math.cos(a) * 0.026, Math.sin(a) * 0.026, 0.064], [0, 0, a - Math.PI / 2], { cast: false }); }
    bake(w);
    return { e, w, s, tilt: new Spring(120, 7) };
  });
  for (const s of [-1, 1]) put(head, rbox(0.05, 0.2, 0.05, 0.012, 1), mat.black, [s * 0.2, 0.32, -0.04]);

  /* crank and tail */
  const crank = group(head, [0.345, -0.03, -0.04], [0, 0, 0], true); put(crank, cyl(0.05, 0.05, 0.03, 24), mat.brass, [0, 0, 0], [0, 0, Math.PI / 2]); put(crank, rbox(0.014, 0.17, 0.03, 0.006, 1), mat.steel, [0.02, 0.07, 0]); put(crank, cyl(0.02, 0.024, 0.09, 16), mat.wood, [0.07, 0.145, 0], [0, 0, Math.PI / 2]); bake(crank);
  const tail = group(head, [0.12, -0.12, -0.25], [0, 0, 0], true), coilPts = []; for (let i = 0; i <= 60; i++) { const u = i / 60, a = u * Math.PI * 12; coilPts.push([Math.cos(a) * 0.035, 0.02 + u * 0.28 + Math.sin(a) * 0.035, -0.04 - Math.sin(u * 2.4) * 0.24]); }
  put(tail, tube(coilPts, 0.011, 180, 6), mat.yellow); put(tail, cyl(0.024, 0.02, 0.08, 16), mat.steel, [0.03, 0.34, -0.2], [0.5, 0, 0]); bake(tail);
  bake(head);

  /* legs: a pair of wooden sticks with a steel tube that slides out */
  const legs = [0, 1, 2].map((i) => {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 2, up = group(parent, [0, 0, 0], [0, 0, 0], true), low = group(parent, [0, 0, 0], [0, 0, 0], true);
    for (const s of [-1, 1]) put(up, rbox(0.026, 0.44, 0.036, 0.008, 1), mat.wood, [s * 0.034, -0.24, 0]);
    put(up, rbox(0.11, 0.045, 0.055, 0.012, 1), mat.black, [0, -0.45, 0]); put(up, rbox(0.1, 0.03, 0.05, 0.008, 1), mat.black, [0, -0.1, 0]); put(up, ball(0.02, 12), mat.yellow, [0.07, -0.45, 0]);
    put(low, cyl(0.017, 0.017, 0.6, 14), mat.steel, [0, 0.33, 0]); put(low, ball(0.036, 16), mat.rubber, [0, 0.032, 0]); bake(up); bake(low); up.scale.setScalar(scale); low.scale.setScalar(scale);
    return { a, up, low, foot: V(), from: V(), to: V(), hip: V() };
  });
  const shade = blob(parent, 0, 0, 1.5 * scale, 1.3 * scale, 0.6, 0.014); shade.renderOrder = 1;
  const beam = beamCone(head, 0.16, 1.5, 7, 0xffe9c4); beam.position.set(0, -0.01, 0.55); beam.visible = false;

  /* ---------- behaviour ---------- */
  const s = {
    pos: V(), yaw: 0, yawTo: 0, target: V(), look: V(0, 1.5, 12), hop: null, queue: [], crouch: 0, rest: 0,
    squash: new Spring(260, 13, 1), lean: new Spring(90, 9), brow: new Spring(160, 11, 0), roll: new Spring(60, 7), tail: new Spring(70, 3.2),
    blink: 0, nextBlink: 1.5, open: 1, pupil: 0.36, spin: 2, hot: 0, hotTo: 0, tally: 0, mood: 0, excite: 0, hy: 0, hp: 0, lx: 0, ly: 0, film: 0,
  };
  const on = { land() {}, jump() {} }, HIP = 0.74, r = rng(9);
  const footHome = (l, out, yaw, at) => out.set(at.x + Math.cos(l.a - yaw) * 0.4 * scale, at.y, at.z + Math.sin(l.a - yaw) * 0.4 * scale);
  const plant = () => legs.forEach((l) => footHome(l, l.foot, s.yaw, s.pos));
  const jump = (to, h, T) => { s.hop = { t: 0, T, from: s.pos.clone(), to: to.clone(), h }; legs.forEach((l) => { l.from.copy(l.foot); footHome(l, l.to, s.yawTo, to); }); s.squash.v += 3.2; on.jump(s.hop); };
  const tmp = V(), dir = V(), q = new THREE.Quaternion(), eyeAt = V();

  const api = {
    root, head, body, s, on, full, eye: eyeMat, beam,
    size(v) { s.size = v * full; },
    // the floor under it moved (film strip): it moves along until it hops back
    carry(x, y, z) { if (s.hop) return; s.pos.x += x; s.pos.y += y; s.pos.z += z; legs.forEach((l) => { l.foot.x += x; l.foot.y += y; l.foot.z += z; }); },
    place(x, y, z, yaw = 0) { s.pos.set(x, y, z); s.target.copy(s.pos); s.yaw = s.yawTo = yaw; s.hop = null; s.queue.length = 0; plant(); },
    // walks there; after a long jump on the page it runs in from just outside the picture
    goTo(x, z, y = 0) { s.target.set(x, y, z); if (!s.queue.length && tmp.copy(s.target).sub(s.pos).length() > 15) { tmp.normalize(); s.hop = null; s.pos.copy(s.target).addScaledVector(tmp, -5.5).setY(Math.min(y, 0)); s.yaw = Math.atan2(tmp.x, tmp.z); plant(); } },
    startle(h = 0.55) { if (!s.hop && !s.queue.length) { s.yawTo = s.yaw; jump(tmp.copy(s.pos), h, 0.42); s.rest = 0.3; } api.wonder(); s.blink = 1; },
    route(list) { s.queue = list.map((p) => ({ ...p, at: V(...p.at) })); },      // a chain of exact jumps
    lookAt(v) { s.look.copy(v); },
    blink() { s.blink = 1; },
    cheer(v = 1) { s.excite = Math.max(s.excite, v); s.brow.v += 9 * v; s.squash.v += 2.4 * v; s.tail.v += 9; },
    wonder() { s.brow.to = 0.55; s.pupil = 0.5; clearTimeout(api._w); api._w = setTimeout(() => (s.brow.to = 0), 1100); },
    light(v) { s.hotTo = v; }, tally(v) { s.tally = v; }, busy: () => !!s.hop || s.queue.length > 0,
    eyeWorld: (out) => head.localToWorld(out.set(0, -0.01, 0.56)),
    visible(v) { root.visible = shade.visible = v; legs.forEach((l) => (l.up.visible = l.low.visible = v)); },
    update(t, dt) {
      if (s.size !== undefined && Math.abs(s.size - scale) > 0.001) { scale = damp(scale, s.size, 5, dt); root.scale.setScalar(scale); shade.scale.setScalar(scale / full); }
      /* moving: always in hops */
      if (!s.hop) {
        s.rest -= dt;
        if (s.queue.length) { if (s.rest <= 0) { const n = s.queue.shift(); s.yawTo = n.yaw ?? s.yawTo; jump(n.at, n.h ?? 0.5, n.T ?? 0.3); s.rest = n.rest ?? 0; } }
        else {
          const d = tmp.copy(s.target).sub(s.pos).setY(0).length();
          if (d > 0.28 * Math.max(scale, 0.7) && s.rest <= 0) {
            // bigger leaps when it has fallen behind; only the hop that really climbs or drops takes longer
            const far = clamp(d / 6), rush = clamp((d - 4) / 6), step = Math.min(d, lerp(1.1, 2.6, far) + rush * 2.4), toY = step >= d - 0.01 ? s.target.y : Math.min(0, s.target.y), rise = Math.abs(toY - s.pos.y); dir.copy(s.target).sub(s.pos).setY(0).normalize();
            s.yawTo = Math.atan2(dir.x, dir.z); jump(tmp.copy(s.pos).addScaledVector(dir, step).setY(toY), lerp(0.3, 0.6, far) + rush * 0.35 + rise * 0.12, lerp(0.36, 0.3, far) + rush * 0.06 + Math.min(0.3, rise * 0.05)); s.rest = 0.035;
          } else if (s.face !== undefined && d <= 0.28 * Math.max(scale, 0.7)) s.yawTo = s.face;
        }
      }
      let air = 0;
      if (s.hop) {
        const h = s.hop; h.t += dt; const u = clamp(h.t / h.T); air = 4 * u * (1 - u);
        s.pos.lerpVectors(h.from, h.to, u); s.pos.y += air * h.h;
        legs.forEach((l, i) => { const w = clamp(u * 1.18 - i * 0.05), e = smooth(w); l.foot.lerpVectors(l.from, l.to, e); l.foot.y += 4 * w * (1 - w) * h.h * 1.12 + Math.sin(w * Math.PI) * 0.1; });
        s.lean.to = clamp(Math.hypot(h.to.x - h.from.x, h.to.z - h.from.z) / 2) * 0.22 * (u < 0.5 ? 1 : -0.6);
        if (u >= 1) { s.hop = null; s.pos.copy(h.to); s.squash.v -= 5.2 + h.h * 3; ears.forEach((e) => (e.tilt.v += e.s * 3.4)); s.spin += 7; s.lean.to = 0; s.tail.v += 5; on.land(h); }
      }
      s.yaw += wrap(s.yawTo - s.yaw) * (1 - Math.exp(-9 * dt));
      if (!s.hop) legs.forEach((l) => { footHome(l, tmp, s.yaw, s.pos); l.foot.lerp(tmp, 1 - Math.exp(-14 * dt)); });

      /* body */
      const sq = clamp(s.squash.step(dt), 0.62, 1.35), breathe = Math.sin(t * 2.1) * 0.006;
      root.position.copy(s.pos); root.rotation.set(0, s.yaw, 0);
      body.position.y = HIP * (0.5 + 0.5 * sq) + breathe; body.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq)); body.rotation.x = s.lean.step(dt);

      /* looking */
      root.updateMatrixWorld(true);
      head.getWorldPosition(eyeAt); dir.copy(s.look).sub(eyeAt); const flat = Math.hypot(dir.x, dir.z), yaw = clamp(wrap(Math.atan2(dir.x, dir.z) - s.yaw), -1.25, 1.25), pitch = clamp(Math.atan2(dir.y, flat), -0.6, 0.75);
      s.hy = damp(s.hy, yaw * 0.86, 7, dt); s.hp = damp(s.hp, pitch * 0.8, 7, dt); s.lx = damp(s.lx, clamp((yaw - s.hy) * 2.6, -1, 1), 16, dt); s.ly = damp(s.ly, clamp((pitch - s.hp) * 2.6, -1, 1), 16, dt);
      s.excite = Math.max(0, s.excite - dt * 0.7);
      neck.rotation.set(0, s.hy, 0); head.rotation.set(-s.hp + Math.sin(t * 1.3) * 0.012, 0, s.roll.step(dt) + Math.sin(t * 0.7) * 0.02 + Math.sin(t * 16) * 0.05 * s.excite);

      /* face */
      if ((s.nextBlink -= dt) < 0) { s.blink = 1; s.nextBlink = 1.8 + r() * 3.6; if (r() < 0.25) s.nextBlink = 0.24; }
      s.blink = Math.max(0, s.blink - dt * 5.5); const lid = s.blink > 0 ? Math.abs(s.blink * 2 - 1) : 1;
      s.open = damp(s.open, (s.wink ?? 1) * smooth(lid), 40, dt); s.pupil = damp(s.pupil, 0.36 + s.excite * 0.1, 3, dt); s.hot = damp(s.hot, s.hotTo, 8, dt);
      eyeMat.uniforms.uLook.value.set(s.lx, s.ly); eyeMat.uniforms.uOpen.value = clamp(s.open, 0.02, 1); eyeMat.uniforms.uPupil.value = s.pupil; eyeMat.uniforms.uHot.value = s.hot;
      brow.rotation.x = -0.12 - s.brow.step(dt) * 0.9 + (1 - s.open) * 0.16;
      tallyMat.color.setRGB(0.13 + s.tally * (Math.sin(t * 5) > -0.3 ? 7 : 0.6), 0.01 + s.tally * 0.12, 0.012);
      beam.visible = s.hot > 0.02; beam.material.uniforms.uK.value = s.hot * (s.beamK ?? 0.12);

      /* ears, crank, tail */
      s.spin = damp(s.spin, 1.1 + s.tally * 1.6 + s.excite * 6, 1.8, dt); s.film += s.spin * dt;
      ears.forEach((e) => { e.w.rotation.z = -s.film * (e.s < 0 ? 1 : 0.82); e.e.rotation.z = e.s * -0.1 + e.tilt.step(dt) * 0.1; });
      crank.rotation.x = s.film * 1.7; tail.rotation.set(0, 0, 0.2 + s.tail.step(dt) * 0.09 + Math.sin(t * 3.1) * 0.05 + Math.sin(t * 13) * 0.25 * s.excite);

      /* legs reach from the hip to wherever the foot is */
      root.updateMatrixWorld(true);
      legs.forEach((l) => {
        l.hip.set(Math.cos(l.a) * 0.15, -0.06, Math.sin(l.a) * 0.15); body.localToWorld(l.hip);
        dir.copy(l.hip).sub(l.foot); const len = dir.length() || 1; q.setFromUnitVectors(UP, dir.divideScalar(len));
        l.up.position.copy(l.hip); l.up.quaternion.copy(q); l.low.position.copy(l.foot); l.low.quaternion.copy(q);
        const k = len / scale; l.up.scale.set(scale, scale * Math.min(1, k / 0.56), scale); l.low.scale.set(scale, scale * clamp((k - 0.1) / 0.6, 0.3, 1.6), scale);
      });
      const lift = s.pos.y - (s.hop ? lerp(s.hop.from.y, s.hop.to.y, s.hop.t / s.hop.T) : s.pos.y); shade.position.set(s.pos.x, (s.hop ? lerp(s.hop.from.y, s.hop.to.y, s.hop.t / s.hop.T) : s.pos.y) + 0.014, s.pos.z); shade.material.opacity = 0.6 * (1 - clamp(lift * 1.1) * 0.7);
    },
  };
  plant();
  return api;
};
