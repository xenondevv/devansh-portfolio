/* ==========================================================================
   SET 4: the websites, each in a world of its own.
   Bare Essence: a velvet theatre with giant ribbed bottles. Tap one: it sprays.
   Strategist's Cut: a pop-up newspaper, sealed with a stamp of red wax.
   The big screens play the real recordings; click them to visit the site.
   ========================================================================== */
import { THREE, mat, put, group, rod, box, rbox, cyl, ball, torus, plane, lathe, extrude, crease, bake, blob, paint, picture, clamp, lerp, damp, smooth, inv, rng, Spring } from "../kit.js";
import { screen } from "../screen.js";
import { motes, puffs } from "../dust.js";

const TAU = Math.PI * 2, std = (color, roughness, metalness = 0, more = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more });
const visit = (url) => window.open(url, "_blank", "noopener");

/* ---------- velvet ---------- */
const velvet = (parent, side, W, H, folds, pos) => {
  const m = new THREE.Mesh(plane(1, 1, folds * 14, 12), new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { uO: { value: 0 }, uT: { value: 0 }, uL: { value: 0 }, uS: { value: side }, uW: { value: W }, uH: { value: H }, uN: { value: folds } },
    vertexShader: `
      uniform float uO, uT, uS, uW, uH, uN; varying vec3 vN, vW; varying float vA, vY;
      void main(){                                               // uv.x: 0 = outer edge, 1 = middle of the stage
        float u = uv.x, v = uv.y, tie = sin( clamp( v * 1.12, 0., 1. ) * 3.14159 ), w = uW * ( 1. - uO * ( .62 + .2 * tie ) );
        float ph = u * uN * 6.2831853 + sin( v * 2.2 + u * 5. ) * .4 + sin( uT * .7 + u * 9. ) * .07, amp = ( .1 + .13 * uO ) * ( .7 + .45 * ( 1. - v ) );
        vec3 p = vec3( uS * ( uW - u * w ), v * uH, sin( ph ) * amp + sin( u * 13. + v * 1.7 + uT * .5 ) * .07 );
        float dz = cos( ph ) * amp * uN * 6.2831853, dx = - uS * w;
        vN = mat3( modelMatrix ) * normalize( vec3( - dz / dx, 0., 1. ) ); vA = .5 + .5 * sin( ph ); vY = v;
        vec4 q = modelMatrix * vec4( p, 1. ); vW = q.xyz; gl_Position = projectionMatrix * viewMatrix * q;
      }`,
    fragmentShader: `
      uniform float uL; varying vec3 vN, vW; varying float vA, vY;
      void main(){
        float dith = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) ); if ( dith > smoothstep( .4, 1.6, length( cameraPosition - vW ) ) ) discard;
        vec3 v = normalize( cameraPosition - vW ), n = normalize( vN ), l = normalize( vec3( - .38, .72, .8 ) ); if ( dot( n, v ) < 0. ) n = - n;
        float d = max( dot( n, l ) * .72 + .28, 0. ), rim = pow( 1. - abs( dot( n, v ) ), 2. ), ao = mix( .16, 1., vA ), pool = smoothstep( 9.5, 1.2, length( ( vW.xy - vec2( - .4, 3.2 ) ) * vec2( .9, 1. ) ) );
        vec3 c = vec3( .30, .016, .03 ) * d * 1.7 * ao + vec3( .66, .055, .085 ) * rim * ao * .6 + vec3( 1., .45, .3 ) * pow( max( dot( reflect( - l, n ), v ), 0. ), 12. ) * .05;
        gl_FragColor = vec4( c * mix( .2, 1.25, pool ) * mix( .5, 1., smoothstep( 0., .1, vY ) ) * uL, 1. );
      }`,
  }));
  m.position.set(...pos); m.frustumCulled = false; m.userData.keep = true; m.raycast = () => {}; parent.add(m);
  return m;
};

/* ---------- cut stone: a ball cut flat by random planes ---------- */
const stone = std(0x4d1512, 0.8), rock = (parent, pos, [w, h, d], seed, top = 0.6) => {
  const g = new THREE.IcosahedronGeometry(1, 9), p = g.attributes.position, r = rng(seed), v = new THREE.Vector3(), cuts = [[new THREE.Vector3(0.04, 1, 0.03).normalize(), top]];
  for (let i = 0; i < 26; i++) cuts.push([new THREE.Vector3(r() - 0.5, (r() - 0.5) * 0.8, r() - 0.5).normalize(), 0.7 + r() * 0.24]);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let k = 1; cuts.forEach(([n, c]) => { const q = v.dot(n); if (q > 0.001) k = Math.min(k, c / q); }); k *= 1 + Math.sin(v.x * 31 + seed) * Math.sin(v.y * 27) * Math.sin(v.z * 29 + 1) * 0.012; p.setXYZ(i, v.x * k * w, v.y * k * h, v.z * k * d); }
  return put(parent, crease(g, 0.34), stone, pos, [0, r() * 6, 0]);
};

/* ---------- ribbed bottle, 1 unit tall without its cap ---------- */
let ribs, grain;
const bottleGeo = () => (ribs ||= (() => {
  const prof = [[0, 0], [0.36, 0], [0.405, 0.018], [0.424, 0.06], [0.424, 0.1], [0.408, 0.13], [0.408, 0.8], [0.4, 0.86], [0.36, 0.915], [0.28, 0.945], [0.15, 0.955], [0.15, 1], [0, 1]], F = 30, S = F * 6, out = [];
  const P = (j, i) => { const [r, y] = prof[j], a = (i / S) * TAU, q = r * (1 + 0.034 * Math.cos(a * F) * (y > 0.04 && y < 0.9 ? 1 : 0.3)); return [Math.sin(a) * q, y, Math.cos(a) * q]; };
  for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < S; i++) { const a = P(j, i), b = P(j, i + 1), c = P(j + 1, i + 1), d = P(j + 1, i); out.push(...a, ...b, ...c, ...a, ...c, ...d); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(out), 3)); return crease(g, 0.95);
})());
const juice = (tint) => {
  const m = std(tint, 0.06, 0, { envMapIntensity: 1.5, emissive: tint }), U = { uLit: { value: 0 } }; m.userData.own = true; m.userData.U = U;
  m.onBeforeCompile = (s) => {
    s.uniforms.uLit = U.uLit;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vL;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvL = position;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vL; uniform float uLit;").replace("#include <emissivemap_fragment>", `
      float ndv = abs( dot( normalize( normal ), normalize( vViewPosition ) ) ), liquid = ( 1. - smoothstep( .772, .785, vL.y ) ) * smoothstep( .07, .1, vL.y ), rib = .5 + .5 * cos( atan( vL.x, vL.z ) * 30. );
      diffuseColor.rgb = mix( vec3( .1, .095, .09 ), diffuseColor.rgb * .4, liquid );
      totalEmissiveRadiance *= uLit * ( liquid * ( .07 + .42 * ndv * ndv * mix( .45, 1., rib ) + .2 * smoothstep( .15, .78, vL.y ) ) + ( 1. - liquid ) * .05 );`);
  };
  return m;
};
const bottle = (parent, pos, s, ry, { name, tint, label, ink }) => {
  const g = group(parent, pos, [0, ry, 0], true); g.scale.setScalar(s);
  const m = juice(tint), b = put(g, bottleGeo(), m);
  const tex = paint(512, 440, (c, w, h) => {
    c.fillStyle = label; c.fillRect(0, 0, w, h); c.strokeStyle = ink; c.lineWidth = 3; c.globalAlpha = 0.6; c.strokeRect(16, 16, w - 32, h - 32); c.globalAlpha = 1; c.fillStyle = ink; c.textAlign = "center"; c.textBaseline = "middle";
    const F = "'Cormorant Garamond', Georgia, serif"; if ("letterSpacing" in c) c.letterSpacing = "12px"; c.font = `500 74px ${F}`; c.fillText("BARE", w / 2 + 6, 92); if ("letterSpacing" in c) c.letterSpacing = "9px"; c.font = `500 26px ${F}`; c.fillText("ESSENCE", w / 2 + 4, 142);
    if ("letterSpacing" in c) c.letterSpacing = "0px"; c.font = `500 84px ${F}`; c.fillText(name, w / 2, 250, w - 70); c.font = `500 34px ${F}`; c.fillText("Parfum", w / 2, 352);
  });
  put(g, new THREE.CylinderGeometry(0.438, 0.438, 0.55, 20, 1, true, -0.64, 1.28), std(0xffffff, 0.55, 0, { map: tex }), [0, 0.45, 0], [0, 0, 0], { cast: false });
  const cap = group(g, [0, 1.02, 0], [0, 0, 0], true); grain ||= paint(512, 256, (c, w, h) => { c.fillStyle = "#8a4320"; c.fillRect(0, 0, w, h); const r = rng(9); for (let i = 0; i < 150; i++) { c.strokeStyle = r() < 0.5 ? `rgba(40,14,4,${0.08 + r() * 0.2})` : `rgba(214,122,62,${0.06 + r() * 0.14})`; c.lineWidth = 1 + r() * 4; c.beginPath(); const y = r() * h; c.moveTo(0, y); for (let x = 0; x <= w; x += 32) c.lineTo(x, y + Math.sin(x * 0.012 + i) * 7); c.stroke(); } });
  put(cap, ball(0.3, 36), std(0xffffff, 0.42, 0, { map: grain }), [0, 0.27, 0], [0, 0, 0.35]); put(cap, cyl(0.17, 0.17, 0.07, 32), mat.brass, [0, 0.0, 0]);
  blob(parent, pos[0], pos[2], s * 1.5, s * 1.3, 0.6, pos[1] + 0.012);
  return { group: g, body: b, cap, lit: m.userData.U.uLit, s, pop: new Spring(150, 7.5), spin: new Spring(40, 6), tilt: new Spring(120, 6), nozzle: new THREE.Vector3(0, 1.06, 0) };
};

/* ==========================================================================  BARE ESSENCE  */
export const buildVelvet = (world, { phone, tall, sound, act }) => {
  const g = new THREE.Group(), still = group(g), site = window.SITE.websites[0], brass = std(0xc79a4b, 0.28, 1), wall = std(0x47101a, 0.85);
  // back wall with an arch, and a sun behind it
  const AR = tall ? 2.5 : 3.5, AY = tall ? 4.6 : 3.1, AZ = -4.6, sh = new THREE.Shape(); sh.moveTo(-13, 0); sh.lineTo(-AR, 0); sh.lineTo(-AR, AY); sh.absarc(0, AY, AR, Math.PI, 0, true); sh.lineTo(AR, 0); sh.lineTo(13, 0); sh.lineTo(13, 12); sh.lineTo(-13, 12); sh.closePath();
  put(still, extrude(sh, 0.6, 0.05, 2), wall, [0, 0, AZ - 0.6]);
  for (const [r, z, t] of [[AR + 0.06, 0.03, 0.07], [AR + 0.42, 0.02, 0.035]]) { put(still, new THREE.TorusGeometry(r, t, 12, 72, Math.PI), brass, [0, AY, AZ + z]); for (const s of [-1, 1]) rod(still, [s * r, 0, AZ + z], [s * r, AY, AZ + z], t, brass, 12); }
  const sun = new THREE.Mesh(new THREE.CircleGeometry(tall ? 3.4 : 4.6, 64), new THREE.ShaderMaterial({ uniforms: { uL: { value: 0 } }, transparent: true, depthWrite: false, vertexShader: "varying vec2 vU; varying float vD; void main(){ vU = uv * 2. - 1.; vec4 p = modelViewMatrix * vec4( position, 1. ); vD = - p.z; gl_Position = projectionMatrix * p; }", fragmentShader: "uniform float uL; varying vec2 vU; varying float vD; void main(){ float d = length( vU ), k = 1. - smoothstep( .5, .515, d ); vec3 c = mix( vec3( 1., .2, .06 ), vec3( 1., .5, .2 ), vU.y * .5 + .5 ) * k * 1.15 + vec3( .75, .08, .05 ) * pow( max( 1. - d, 0. ), 2. ) * .75; gl_FragColor = vec4( c * uL * smoothstep( 1., 5., vD ), max( k, pow( max( 1. - d, 0. ), 1.5 ) ) ); }" }));
  sun.position.set(0, tall ? 4.7 : 3.3, AZ - 6); g.add(sun);
  // stage floor and stones
  put(still, cyl(tall ? 7 : 11, tall ? 7 : 11, 0.05, 80), std(0x2a0a0d, 0.62), [0, 0, -1], [0, 0, 0], { cast: false });
  const B = {
    nocturne: { name: "Nocturne", tint: 0xa8c02c, label: "#0f2f27", ink: "#ebe7d4" }, alchemy: { name: "Alchemy", tint: 0xe2b93a, label: "#14141a", ink: "#ebe7d4" },
    obsidian: { name: "Obsidian", tint: 0xd8691c, label: "#3a130a", ink: "#ebe7d4" }, alabaster: { name: "Alabaster", tint: 0xe0c48e, label: "#e6d9bd", ink: "#3a1712" },
  };
  let bottles;
  if (tall) {
    rock(still, [-1.35, 0, 1.4], [1.15, 0.62, 0.95], 5); rock(still, [1.5, 0, 0.9], [1.2, 0.95, 1.0], 8); rock(still, [0.3, 0, 2.7], [0.8, 0.36, 0.7], 12);
    bottles = [bottle(g, [-1.35, 0.37, 1.4], 1.25, 0.3, B.nocturne), bottle(g, [1.5, 0.57, 0.9], 1.45, -0.3, B.obsidian), bottle(g, [0.3, 0.21, 2.7], 0.86, -0.1, B.alchemy)];
  } else {
    rock(still, [5.05, 0, 1.0], [1.7, 0.95, 1.3], 5); rock(still, [3.4, 0, 2.9], [1.15, 0.5, 0.95], 8); rock(still, [7.35, 0, -0.9], [1.8, 1.3, 1.4], 12); rock(still, [-5.6, 0, -0.9], [1.9, 0.9, 1.3], 15); rock(still, [2.9, 0, 0.1], [1.0, 0.42, 0.8], 21); rock(still, [-7.4, 0, 0.6], [1.2, 0.7, 1.0], 25);
    bottles = [bottle(g, [5.05, 0.57, 1.0], 1.9, -0.35, B.obsidian), bottle(g, [3.4, 0.3, 2.9], 1.3, -0.2, B.nocturne), bottle(g, [7.35, 0.78, -0.9], 1.85, -0.55, B.alabaster), bottle(g, [-5.6, 0.54, -0.9], 1.95, 0.45, B.alchemy)];
  }
  // the site itself, on a big framed screen (and on a phone as tall as a door)
  const screens = [], frame = (w, h, pos, rot, thick = 0.1) => { const f = group(g, pos, rot, true), r = 0.035; put(f, rbox(w + thick, h + thick, 0.09, 0.05, 3), mat.black, [0, 0, -0.05]); for (const s of [-1, 1]) { rod(f, [(s * (w + thick)) / 2, -(h + thick) / 2, 0], [(s * (w + thick)) / 2, (h + thick) / 2, 0], r, brass, 10); rod(f, [-(w + thick) / 2, (s * (h + thick)) / 2, 0], [(w + thick) / 2, (s * (h + thick)) / 2, 0], r, brass, 10); } bake(f); return f; };
  if (tall) { const w = 2.55, h = (w * 778) / 360, f = frame(w, h, [0, 1.35 + h / 2, -1.1], [0, 0, 0], 0.14); screens.push({ f, s: screen(f, { w, h, poster: site.phonePoster, video: site.phone, r: 0.12, pos: [0, 0, 0.012] }) }); }
  else {
    const w = 5.9, h = w / 1.6, f = frame(w, h, [-1.05, 1.35 + h / 2, -1.6], [0, 0.07, 0]); screens.push({ f, s: screen(f, { w, h, poster: site.poster, video: site.video, pos: [0, 0, 0.012] }) });
    const pw = 1.32, ph = (pw * 778) / 360, q = frame(pw, ph, [2.8, 0.36 + ph / 2 + 0.05, -0.1], [-0.03, -0.2, 0], 0.09); screens.push({ f: q, s: screen(q, { w: pw, h: ph, poster: site.phonePoster, video: site.phone, r: 0.07, pos: [0, 0, 0.012], after: 1.5 }) });
    for (const x of [-3.2, 1.1]) rod(still, [x, 1.35 + h, -1.65], [x, 12, -1.65], 0.012, brass, 6, { cast: false });
  }
  blob(still, tall ? 0 : -1.05, -1.6, tall ? 3.4 : 6.6, 1.4, 0.6, 0.03);
  bake(still);
  const CW = tall ? 6.4 : 9.6, CH = tall ? 11 : 8.4, cloth = [velvet(g, -1, CW, CH, tall ? 8 : 12, [0, 0, 4.2]), velvet(g, 1, CW, CH, tall ? 8 : 12, [0, 0, 4.2])];
  // haze over the floor
  const hazeTex = paint(128, 128, (c) => { const q = c.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, "rgba(255,255,255,.55)"); q.addColorStop(0.5, "rgba(255,255,255,.18)"); q.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = q; c.fillRect(0, 0, 128, 128); });
  const haze = Array.from({ length: phone ? 4 : 8 }, (_, i) => { const m = new THREE.Mesh(plane(7.5, 2.6), new THREE.MeshBasicMaterial({ map: hazeTex, color: 0x000000, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); m.position.set((i % 2 ? 1 : -1) * (1.5 + (i % 4)), 0.55 + (i % 3) * 0.25, -3.4 + i * 0.85); m.raycast = () => {}; m.renderOrder = 5; g.add(m); return m; });
  const air = motes(g, [12, 6, 8], [0, 3, 1], phone ? 60 : 160, 0.55), mist = puffs(g, phone ? 120 : 260, 0xf3dfcf), v = new THREE.Vector3();
  const spray = (b) => { b.pop.v += 9; b.spin.to += Math.PI * 2; b.tilt.v += 2.4; const n = v.copy(b.nozzle).applyMatrix4(b.group.matrix); sound.spray(); mist.spray([n.x, n.y + 0.1, n.z], [-0.35 * Math.sign(n.x || 1), 0.75, 0.55], phone ? 34 : 64, 0.55 + b.s * 0.25, b.s * 0.7); s.p > 0.58 && b === bottles[1] ? act.startle() : act.wonder(n.clone().setZ(n.z + api.z)); };
  const s = { level: 0, open: 0 }, top = (b) => [b.group.position.x, b.group.position.y + b.s * 1.575, b.group.position.z];
  const api = {
    group: g, len: 32, bottles, spray, fadeOut: 0.93, rest() { screens.forEach((q) => q.s.rest()); },
    keys: tall
      ? [{ u: 0.1, p: [0, 2.6, 16], q: [0, 3.0, 2], f: 44, a: 0.2 }, { u: 0.33, p: [0, 2.8, 14.6], q: [0, 1.95, 0], f: 44, a: 0.25 }, { u: 0.6, p: [-2.6, 2.4, 13.4], q: [0.1, 2.0, 0], f: 44, a: 0.3 }, { u: 0.86, p: [1.7, 2.0, 11.6], q: [0.1, 2.6, 0], f: 44, a: 0.3 }, { u: 0.985, p: [0, 4.1, -0.9], q: [0, 4.1, -9], f: 44, a: 0.05 }]
      : [{ u: 0.1, p: [-0.7, 2.2, 13.2], q: [0, 2.7, 3], f: 36, a: 0.25 }, { u: 0.34, p: [0.55, 2.15, 11.4], q: [0.75, 2.25, 0], f: 36, a: 0.35 }, { u: 0.6, p: [-3.4, 1.7, 9.6], q: [0.9, 2.2, 0], f: 36, a: 0.45 }, { u: 0.84, p: [4.9, 1.5, 9.2], q: [1.7, 2.15, 0], f: 36, a: 0.34 }, { u: 0.985, p: [-1.05, 3.2, -1.5], q: [-1.1, 3.2, -9], f: 40, a: 0.05 }],
    rig: (p, kx) => ({ key: ["#ffd9b0", 165, [-5.5 + kx * 1.4, 7.8, 7.6], [tall ? 0 : 1.2, 1.5, 0.4], 0.62, 0.85], fill: ["#ff5a48", 12, [6, 3, 8], [0, 1.5, 0]], rimL: ["#ff5030", 70, [-8.5, 5.6, -3.4], [0, 1.8, 0.4]], rimR: ["#ffb27a", 130, [7, 5.2, -3.8], [2, 1.4, 0.6]], sky: 0.16, skyC: ["#ff8a78", "#3a0a10"], env: 0.62, bg: 0x140507, fog: [15, 42], gain: [1.03, 0.985, 0.96], bloom: 0.55, sat: 1.06, contrast: 1.06, vig: 0.6 }),
    recAt: (p) => (p < 0.2 ? [tall ? 1.3 : 2.4, 0, 6.6, -0.3] : p > 0.94 ? [1.2, 0, -8.6, 2.6] : p > 0.58 ? [...top(bottles[1]), 0.05] : tall ? [1.5, 0, 3.4, -0.25] : [1.05, 0, 3.5, 0.05]), recScale: (p) => (p > 0.2 && p < 0.94 ? (tall ? 0.6 : 0.78) : 1),
    picks: [
      ...bottles.map((b) => ({ obj: b.group, label: "Spray", hover() { b.tilt.v += 0.9; }, click() { spray(b); } })),
      ...screens.map(({ f, s: q }) => ({ obj: q.mesh, label: "Visit", click() { visit(site.url); } })),
    ],
    update(t, dt, H, level, p) {
      s.level = level; s.p = p; const o = smooth(inv(0.12, 0.28, p)); if (o > 0.02 && !s.moved && level > 0.2) { s.moved = true; sound.whoosh(1.2); } if (o === 0) s.moved = false;
      s.open = damp(s.open, o, 6, dt); cloth.forEach((c) => { c.material.uniforms.uO.value = s.open; c.material.uniforms.uT.value = t; c.material.uniforms.uL.value = level * 1.15; c.visible = level > 0.003; });
      sun.material.uniforms.uL.value = level; haze.forEach((m, i) => { m.position.x += Math.sin(t * 0.13 + i * 2) * 0.004; m.material.color.setRGB(0.24, 0.055, 0.045).multiplyScalar(level); m.visible = level > 0.02; });
      bottles.forEach((b) => { b.lit.value = level; const y = b.pop.step(dt); b.cap.position.y = 1.02 + Math.max(0, y) * 0.16; b.cap.rotation.y = b.spin.step(dt); b.cap.rotation.z = y * 0.05; b.group.rotation.z = b.tilt.step(dt) * 0.035; });
      screens.forEach(({ f, s: q }) => { q.update(level, dt); f.children.forEach((c) => c === q.mesh || (c.visible = p < 0.95)); }); air.update(t, level, H); mist.update(dt, H);
    },
  };
  return api;
};

/* ==========================================================================  STRATEGIST'S CUT  */
export const buildPaper = (world, { phone, tall, sound, act }) => {
  const g = new THREE.Group(), still = group(g), site = window.SITE.websites[1], white = std(0xf4f0e6, 0.92), INK = "#1a1714", RED = "#8f0f14", F = "'Playfair Display', Georgia, serif";
  const img = (n) => picture(`assets/web/strategistscut-${n}.webp`);
  const ground = put(g, plane(120, 90), new THREE.MeshLambertMaterial({ color: 0xe9e3d6 }), [0, -0.004, -6], [-Math.PI / 2, 0, 0], { cast: false });

  /* the front page, lying on the floor */
  const PW = tall ? 9.2 : 14, PH = PW * 1.25, page = document.createElement("canvas"); page.width = 1640; page.height = 2050; const c = page.getContext("2d"), sheet = new THREE.CanvasTexture(page); sheet.colorSpace = THREE.SRGBColorSpace; sheet.anisotropy = 8;
  const greek = (x, y, w, n, r, lh = 15) => { c.fillStyle = "rgba(26,23,20,.62)"; for (let i = 0; i < n; i++) { let a = x; const end = x + (i === n - 1 ? w * 0.55 : w); while (a < end - 6) { const q = Math.min(8 + r() * 34, end - a); c.fillRect(a, y + i * lh, q, 5.5); a += q + 7; } } };
  const draw = (pics = {}) => {
    const r = rng(17); c.fillStyle = "#fdfbf6"; c.fillRect(0, 0, 1640, 2050); c.fillStyle = INK; c.textAlign = "center"; c.textBaseline = "middle"; c.font = `400 148px ${F}`; c.fillText("STRATEGIST’S CUT", 820, 150, 1480);
    c.fillRect(60, 250, 1520, 4); c.fillRect(60, 262, 1520, 1.5); c.fillRect(60, 330, 1520, 1.5); c.font = `400 30px Georgia, serif`; c.fillText("FASHION        TECH        CULTURE        LAW", 820, 298); c.fillStyle = RED; c.font = `italic 400 30px Georgia, serif`; c.fillText("Where strategy leaves a mark.", 820, 368);
    const slot = (k, x, y, w, h) => { if (pics[k]) { const m = pics[k], s = Math.max(w / m.width, h / m.height), a = w / s, b = h / s; c.drawImage(m, (m.width - a) / 2, 0, a, b, x, y, w, h); } else { c.fillStyle = "#d8d0c0"; c.fillRect(x, y, w, h); } };
    slot("painting", 470, 420, 700, 466); slot("vase", 60, 420, 350, 440); slot("portrait", 1230, 420, 350, 280);
    c.fillStyle = INK; c.font = `400 62px ${F}`; ["AI Influencer Marketing", "in India Is Booming.", "Is Your Campaign Legal?"].forEach((l, i) => c.fillText(l, 820, 944 + i * 66, 700));      // a real headline from the site
    greek(470, 1140, 335, 38, r); greek(835, 1140, 335, 38, r); greek(60, 900, 350, 54, r); greek(1230, 740, 350, 30, r); slot("column", 1230, 1230, 350, 500); greek(60, 1760, 730, 16, r); greek(835, 1760, 745, 16, r); c.fillStyle = "rgba(26,23,20,.4)"; for (const x of [440, 1200]) c.fillRect(x, 420, 1.5, 1300); c.fillRect(60, 1735, 1520, 2);
    sheet.needsUpdate = true;
  };
  draw(); Promise.all(["painting", "vase", "portrait", "column"].map((k) => img(k).userData.ready.then((t) => [k, t.image]))).then((a) => { const pics = {}; a.forEach(([k, m]) => { if (!m) return; const q = document.createElement("canvas"); q.width = m.width; q.height = m.height; const x = q.getContext("2d"); x.translate(0, m.height); x.scale(1, -1); x.drawImage(m, 0, 0); pics[k] = q; }); draw(pics); });      // textures are stored upside down
  const pg = plane(PW, PH, 36, 46), pp = pg.attributes.position; for (let i = 0; i < pp.count; i++) { const x = pp.getX(i) / (PW / 2), y = pp.getY(i) / (PH / 2), k = Math.max(0, Math.abs(x) + Math.abs(y) * 0.9 - 1.52); pp.setZ(i, 0.012 + k * k * (x * y > 0 ? 5.2 : 2.6) + 0.012 * Math.sin(x * 5 + y * 3)); } pg.computeVertexNormals();
  const paperMat = std(0xffffff, 0.94, 0, { map: sheet, side: THREE.DoubleSide }); put(g, pg, paperMat, [0, 0, tall ? 0.6 : 0.4], [-Math.PI / 2, 0, 0.02]);

  /* cards that fold up out of the page */
  const cards = [], card = (w, h, x, z, ry, at, { tex, y0 = 0, legs = true } = {}) => {
    const h0 = group(g, [x, 0.02, z], [0, ry, 0], true), hinge = group(h0, [0, 0, 0], [-Math.PI / 2, 0, 0], true), f = group(hinge);
    put(f, rbox(w + 0.14, h + 0.14, 0.045, 0.012, 1), white, [0, y0 + h / 2 + 0.07, 0]); if (tex) put(f, plane(w, h), std(0xffffff, 0.85, 0, { map: tex }), [0, y0 + h / 2 + 0.07, 0.0245], [0, 0, 0], { cast: false });
    if (y0) for (const s of [-1, 1]) put(f, box(0.16, y0 + 0.2, 0.03), white, [s * w * 0.4, y0 / 2, -0.03]);
    if (legs) for (const s of [-1, 1]) { const L = Math.min(1.5, (y0 + h) * 0.34); rod(f, [s * w * 0.34, L * 1.5, -0.03], [s * w * 0.34, 0, -L], 0.035, white, 6); put(f, box(0.12, 0.02, L), white, [s * w * 0.34, 0.01, -L / 2]); }
    bake(f); const o = { hinge, f, sp: new Spring(46, 7), at, up: false, y: y0 + h / 2 + 0.07 }; cards.push(o); return o;
  };
  const mast = paint(2048, 290, (k, w, h) => { k.fillStyle = "#fdfbf6"; k.fillRect(0, 0, w, h); k.fillStyle = INK; k.textAlign = "center"; k.textBaseline = "middle"; k.font = `400 206px ${F}`; k.fillText("STRATEGIST’S CUT", w / 2, h * 0.53, w * 0.94); });
  let main, side = null;
  if (tall) { const w = 2.5, h = (w * 778) / 360; main = card(w, h, 0, -0.9, 0, 0.2, {}); main.s = screen(main.f, { w, h, poster: site.phonePoster, video: site.phone, r: 0.02, k: 0.92, glass: 0, pos: [0, main.y, 0.03] }); card(5.2, 0.736, 0, -1.9, 0, 0.27, { tex: mast, y0: 5.75 }); card(1.25, 1.57, -2.5, 0.4, 0.34, 0.31, { tex: img("vase") }); card(1.9, 1.27, 2.7, 0.0, -0.4, 0.34, { tex: img("painting") }); }
  else {
    const w = 6.1, h = w / 1.6; main = card(w, h, 0.95, -1.4, -0.03, 0.2, {}); main.s = screen(main.f, { w, h, poster: site.poster, video: site.video, r: 0.02, k: 0.92, glass: 0, pos: [0, main.y, 0.03] });
    const pw = 1.4, ph = (pw * 778) / 360; side = card(pw, ph, 5.25, 0.1, -0.36, 0.3, {}); side.s = screen(side.f, { w: pw, h: ph, poster: site.phonePoster, video: site.phone, r: 0.02, k: 0.92, glass: 0, pos: [0, side.y, 0.03], after: 1.5 });
    card(8.2, 1.161, 0.6, -3.1, 0, 0.26, { tex: mast, y0: 4.25 }); card(1.75, 2.193, -4.0, -1.6, 0.3, 0.33, { tex: img("vase") }); card(2.7, 1.8, -5.9, -2.3, 0.42, 0.36, { tex: img("painting") }); card(1.5, 3.0, 7.3, -1.7, -0.5, 0.38, { tex: img("column") });
  }

  /* wax seal and the stamp that makes it */
  const SR = tall ? 0.78 : 0.98, SP = tall ? [1.45, 0.02, 1.5] : [3.35, 0.02, 3.1], seal = group(g, SP, [0, -0.25, 0], true), out = [], uv = [], RN = 30, SN = 128;
  const wax = (ri, si) => { const a = (si / SN) * TAU, R = SR * (1 + 0.05 * Math.sin(5 * a + 1) + 0.032 * Math.sin(8 * a) + 0.02 * Math.sin(13 * a + 2)), q = ri / RN, k = (q - 0.7) / 0.3, h = q < 0.7 ? 0.085 + 0.02 * Math.exp(-Math.pow((q - 0.62) / 0.022, 2)) : 0.085 * Math.sqrt(Math.max(0, 1 - k)) + 0.105 * Math.sin(Math.PI * Math.pow(k, 0.8)); return [[Math.sin(a) * R * q, h * SR, Math.cos(a) * R * q], [0.5 + Math.sin(a) * q * 0.5, 0.5 - Math.cos(a) * q * 0.5]]; };
  for (let i = 0; i < RN; i++) for (let j = 0; j < SN; j++) { const A = wax(i, j), B = wax(i + 1, j), C = wax(i + 1, j + 1), D = wax(i, j + 1); for (const q of i ? [A, B, C, A, C, D] : [A, B, C]) { out.push(...q[0]); uv.push(...q[1]); } }
  let wg = new THREE.BufferGeometry(); wg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(out), 3)); wg.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(uv), 2)); wg = crease(wg, 1.2);
  const mono = paint(512, 512, (k) => { k.fillStyle = "#000"; k.fillRect(0, 0, 512, 512); k.filter = "blur(3px)"; k.fillStyle = "#fff"; k.textAlign = "center"; k.textBaseline = "middle"; k.font = `500 250px ${F}`; k.fillText("S", 222, 226); k.fillText("C", 300, 292); k.strokeStyle = "#fff"; k.lineWidth = 6; k.beginPath(); k.arc(256, 256, 138, 0, TAU); k.stroke(); }, { srgb: false });
  const waxMat = new THREE.MeshPhysicalMaterial({ color: 0x9a0a10, roughness: 0.36, clearcoat: 0.7, clearcoatRoughness: 0.22, bumpMap: mono, bumpScale: 9, envMapIntensity: 0.9 }); put(seal, wg, waxMat);
  for (const [a, d, r] of [[0.7, 1.16, 0.07], [2.4, 1.2, 0.05], [4.1, 1.14, 0.085], [5.2, 1.22, 0.04]]) put(seal, ball(r, 14), waxMat, [Math.sin(a) * SR * d, 0.012, Math.cos(a) * SR * d], [0, 0, 0], { scale: [1.25, 0.45, 1] });
  const stamp = group(g, [SP[0], 9, SP[2]], [0, 0, 0], true), brass = std(0xc9a052, 0.24, 1); stamp.scale.setScalar(SR / 0.98);
  put(stamp, lathe([[0, 0.1], [0.66, 0.1], [0.72, 0.13], [0.72, 0.34], [0.62, 0.44], [0.26, 0.5], [0.2, 0.62], [0.24, 0.72], [0, 0.72]], 56), brass); put(stamp, lathe([[0, 0.7], [0.24, 0.7], [0.3, 0.86], [0.2, 1.1], [0.23, 1.5], [0.4, 1.86], [0.42, 2.1], [0.3, 2.34], [0, 2.42]], 48), std(0x3a1a10, 0.32)); bake(stamp);
  const mark = blob(g, SP[0], SP[2], SR * 2.9, SR * 2.7, 0, 0.028);

  /* loose pages in the air */
  const leaf = plane(1.25, 1.56, 10, 12), lp = leaf.attributes.position; for (let i = 0; i < lp.count; i++) lp.setZ(i, Math.sin(lp.getY(i) * 1.9 + 0.4) * 0.17 + lp.getX(i) * lp.getX(i) * 0.12); leaf.computeVertexNormals();
  const leaves = Array.from({ length: phone ? 5 : 9 }, (_, i) => { const m = put(g, leaf, paperMat, [0, 0, 0]); const r = rng(40 + i * 7); r(); m.userData.q = [(r() - 0.5) * (tall ? 7 : 15), 3 + r() * 4.5, -5 + r() * 9, r() * 6, 0.3 + r() * 0.5]; m.raycast = () => {}; return m; });
  const bits = puffs(g, 90, 0xcfc6b4), s = { level: 0, t: 99, done: false };
  const press = () => { if (s.t < 1.5) return; s.t = 0; s.hit = false; sound.whoosh(0.7); };
  const api = {
    group: g, len: 34, press, rest() { main.s.rest(); side && side.s.rest(); },
    keys: tall
      ? [{ u: 0.1, p: [0, 10.5, 12.5], q: [0, 0, 0.4], f: 46, a: 0.1 }, { u: 0.3, p: [-1.4, 5.6, 16.4], q: [0, 1.1, 0], f: 44, a: 0.15 }, { u: 0.55, p: [1.3, 4.7, 16.2], q: [0, 1.15, 0], f: 44, a: 0.2 }, { u: 0.85, p: [-1.8, 4.0, 15.4], q: [0.1, 1.3, 0], f: 44, a: 0.2 }, { u: 0.985, p: [0, 7.4, 2], q: [0, 5.6, -8], f: 46, a: 0.05 }]
      : [{ u: 0.1, p: [0.4, 9.6, 9.4], q: [0.2, 0, 0.2], f: 40, a: 0.1 }, { u: 0.3, p: [-1.6, 4.1, 12.4], q: [0.7, 1.9, 0], f: 37, a: 0.2 }, { u: 0.55, p: [2.0, 3.5, 11.0], q: [1.0, 1.95, 0], f: 37, a: 0.3 }, { u: 0.85, p: [-2.7, 1.9, 10.0], q: [1.1, 2.0, 0], f: 37, a: 0.35 }, { u: 0.985, p: [0, 6.4, 1.6], q: [0, 5.2, -8], f: 42, a: 0.05 }],
    rig: (p, kx) => ({ key: ["#fff1dc", 215, [-7.5 + kx * 1.5, 10, 8.5], [0.6, 0.6, 0.2], 0.72, 0.8], fill: ["#ffffff", 26, [7, 5, 9], [0, 1, 0]], rimL: ["#ffffff", 20, [-6, 6, -6], [0, 1, 0]], rimR: ["#ffe9d0", 26, [7, 6, -5], [0, 1, 0]], sky: 1.55, skyC: ["#ffffff", "#e9dfcd"], env: 0.62, bg: 0xe4ddce, fog: [17, 46], bloom: 0.12, sat: 1.02, contrast: 1.03, vig: 0.22, split: 0.0014 }),
    recAt: (p) => (p > 0.94 ? [1.4, 0, -11, 2.8] : p < (tall ? 0.45 : 0.2) ? [tall ? -1.6 : -2.3, 0, tall ? 4.4 : 3.9, 0.3] : tall ? [-1.75, 0, 1.7, 0.5] : [1.35, 0, 3.6, 0.7]), recScale: (p) => (p < 0.94 ? (tall ? 0.72 : 0.85) : 1),
    picks: [{ obj: seal, label: "Stamp", on: () => seal.visible, click: press }, { obj: main.s.mesh, label: "Visit", on: () => main.up, click() { visit(site.url); } }, ...(side ? [{ obj: side.s.mesh, label: "Visit", on: () => side.up, click() { visit(site.url); } }] : [])],
    update(t, dt, H, level, p) {
      s.level = level; ground.visible = level > 0.001;
      cards.forEach((k) => { const up = p > k.at - 0.055 && p < 0.965; if (up !== k.up) { k.up = up; k.sp.to = up ? 1 : 0; if (level > 0.2) sound.paper(); } const x = k.sp.step(dt); k.hinge.rotation.x = -(Math.PI / 2) * (1 - x); });
      main.s.update(level, dt); side && side.s.update(level, dt);
      // the stamp comes down once, and again on every click
      if (p > 0.42 && !s.done) { s.done = true; press(); } if (p < 0.3 && s.done) { s.done = false; s.t = 99; }
      s.t += dt; const a = s.t; let y = 9; if (a < 0.34) y = 9 * (1 - Math.pow(a / 0.34, 2)); else if (a < 0.72) y = 0; else if (a < 1.6) y = 9 * smooth((a - 0.72) / 0.88);
      stamp.position.y = y + 0.03; stamp.visible = y < 8.9 && level > 0.02; if (a >= 0.34 && a < 1 && !s.hit) { s.hit = true; sound.stamp(); act.shake(1.05); act.startle(); bits.burst(SP[0], 0, SP[2], SR * 1.05, SR, 26, 1.1); leaves.forEach((l) => (l.userData.k = 1)); }
      seal.visible = s.done && (s.hit || a > 1); const grow = seal.visible ? clamp((a - 0.34) / 0.2) : 0; seal.scale.setScalar(0.86 + 0.14 * grow); mark.material.opacity = Math.max(seal.visible ? 0.4 : 0, stamp.visible ? 0.4 * (1 - y / 9) : 0);
      leaves.forEach((l) => { const [x, h, z, o, v] = l.userData.q, k = (l.userData.k = damp(l.userData.k || 0, 0, 1.4, dt)); l.userData.up = (l.userData.up || 0) + k * dt * 3; l.position.set(x + Math.sin(t * 0.22 * v + o) * 1.3, h + Math.sin(t * 0.35 * v + o * 2) * 0.6 + Math.min(1.2, k * 1.2), z + Math.cos(t * 0.18 * v + o) * 0.9); l.rotation.set(-1.1 + Math.sin(t * 0.5 * v + o) * 0.6 + k * 0.8, o + t * 0.16 * v, Math.sin(t * 0.4 * v + o * 3) * 0.5); });
      bits.update(dt, H);
    },
  };
  return api;
};
