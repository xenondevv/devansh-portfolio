/* ==========================================================================
   SET 3: the lens. A cinema lens as big as a house. The iris opens, you fly
   through the glass, and on the other side the stills come into focus one by
   one in a night full of out-of-focus lights.
   Frames: SITE.cinema.frames plus the real footage from SITE.stills.
   ========================================================================== */
import { THREE, mat, put, group, box, cyl, torus, plane, lathe, extrude, bake, blob, paint, picture, clamp, lerp, damp, smooth, inv, rng, SANS } from "../kit.js";
import { flightCase, appleBox, cable, tapeRoll } from "../props.js";
import { motes } from "../dust.js";

const TAU = Math.PI * 2, CY = 2.95;

/* ---------- glass: only reflections. A window, a strip light and a lamp, mirrored in every element in its own coating colour ---------- */
const glassMat = (tint, k) => new THREE.ShaderMaterial({
  uniforms: { uT: { value: new THREE.Color(tint) }, uK: { value: k }, uL: { value: 0 } }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  vertexShader: "varying vec3 vN, vP; void main(){ vec4 w = modelMatrix * vec4( position, 1. ); vP = w.xyz; vN = mat3( modelMatrix ) * normal; gl_Position = projectionMatrix * viewMatrix * w; }",
  fragmentShader: `
    uniform vec3 uT; uniform float uK, uL; varying vec3 vN, vP;
    float rect( vec2 p, vec2 b, float s ) { vec2 d = abs( p ) - b; return 1. - smoothstep( - s, s, max( d.x, d.y ) ); }
    vec2 on( vec3 r, vec3 d, out float k ) { vec3 t = normalize( cross( vec3( 0., 1., 0. ), d ) ), b = cross( d, t ); k = dot( r, d ); return vec2( dot( r, t ), dot( r, b ) ) / max( k, .001 ); }
    void main(){
      vec3 v = normalize( cameraPosition - vP ), n = normalize( vN ); if ( dot( n, v ) < 0. ) n = - n;
      vec3 r = reflect( - v, n ), c = vec3( 0. ); float f = pow( 1. - max( dot( n, v ), 0. ), 3.2 ), k; vec2 q;
      q = on( r, normalize( vec3( - .62, .5, .6 ) ), k ); if ( k > 0. ) { float w = rect( q, vec2( .4, .3 ), .012 ); w *= smoothstep( .012, .024, abs( q.x ) ) * smoothstep( .012, .024, abs( q.y - .04 ) ); c += uT * w * 1.5; }
      q = on( r, normalize( vec3( .95, .12, .5 ) ), k ); if ( k > 0. ) c += mix( uT, vec3( 1. ), .35 ) * rect( q, vec2( .07, .85 ), .03 ) * 1.1;
      q = on( r, normalize( vec3( .3, .8, .55 ) ), k ); if ( k > 0. ) c += mix( uT, vec3( 1. ), .7 ) * ( 1. - smoothstep( .05, .085, length( q ) ) ) * 2.6;
      c += uT * ( .018 + .42 * f );
      gl_FragColor = vec4( c * uK * uL, 1. );
    }`,
});

/* ---------- iris: eleven blades, drawn in one shader ---------- */
const irisMat = () => new THREE.ShaderMaterial({
  uniforms: { uA: { value: 0.1 }, uRot: { value: 0 }, uL: { value: 0 } }, side: THREE.DoubleSide,
  vertexShader: "varying vec2 vQ; void main(){ vQ = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1. ); }",
  fragmentShader: `
    uniform float uA, uRot, uL; varying vec2 vQ;
    float hash( float n ) { return fract( sin( n * 91.7 ) * 4371.3 ); }
    void main(){
      float edge = 9., next = - 9., open = 1., id = 0.; vec2 nb = vec2( 0. );
      for ( int i = 0; i < 11; i ++ ) {
        float t = float( i ) * .57119866 + uRot; vec2 n = vec2( cos( t ), sin( t ) ), m = vec2( cos( t + .57119866 ), sin( t + .57119866 ) ); float d = dot( vQ, n ) - uA, e = dot( vQ, m ) - uA;
        if ( d > 0. ) { open = 0.; if ( e <= 0. ) { nb = n; edge = d; next = e; id = float( i ); } }
      }
      if ( open > .5 ) discard;
      float l = .5 + .5 * dot( nb, vec2( - .55, .83 ) ), along = dot( vQ, vec2( - nb.y, nb.x ) );
      float grain = mix( hash( floor( edge * 190. ) + id * 7. ), hash( floor( edge * 67. ) ), .5 );
      vec3 c = mix( vec3( .014, .014, .016 ), vec3( .30, .28, .26 ), l * l ) * ( .72 + .42 * grain ) * ( 1. + .5 * sin( along * 1.6 + id ) * l );
      c += vec3( 1., .82, .52 ) * exp( - edge * 70. ) * ( .12 + l * .8 );
      c *= 1. - .86 * exp( next * 9. );
      gl_FragColor = vec4( c * uL, 1. );
    }`,
});

/* ---------- a still in the dark: sharp when the focus is on it, with a camera's focus brackets around it ---------- */
const frameVert = "uniform float uFlip; varying vec2 vQ; varying vec3 vW; void main(){ vQ = position.xy; vec4 w = modelMatrix * vec4( position, 1. ); if ( uFlip > .5 ) w.y = - w.y; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }";
const frameFrag = `
  uniform sampler2D map; uniform vec2 uS; uniform float uFlip, uBlur, uK, uAF, uL; varying vec2 vQ; varying vec3 vW;
  float rr( vec2 p, vec2 b, float r ) { vec2 d = abs( p ) - b + r; return length( max( d, 0. ) ) + min( max( d.x, d.y ), 0. ) - r; }
  void main(){
    float dist = length( cameraPosition - vW ), dith = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) );
    if ( dith > smoothstep( .8, 2.6, dist ) ) discard;
    vec2 h = uS * .5; float px = dist * .0016 + .001, d = rr( vQ, h, .03 ), card = rr( vQ, h + .055, .05 ); vec3 c = vec3( 0. );
    if ( card < 0. ) {
      vec2 u = vQ / uS + .5; float a = dith * 6.2831853;
      if ( uBlur > .02 ) { for ( int i = 0; i < 9; i ++ ) { float t = float( i ) * 2.39996 + a, r = sqrt( ( float( i ) + .5 ) / 9. ) * uBlur * .055; c += texture2D( map, clamp( u + vec2( cos( t ), sin( t ) * uS.x / uS.y ) * r, .002, .998 ), uBlur * 4.5 ).rgb / 9.; } } else c = texture2D( map, clamp( u, .002, .998 ), - 1.1 ).rgb;
      c = mix( c * uK * ( 1. - .5 * dot( u - .5, u - .5 ) ), vec3( .82, .8, .76 ) * ( .1 + uK * .55 ), smoothstep( - px, px, d ) );
    } else {
      vec2 g = h + mix( .62, .17, uAF ), q = abs( vQ ) - g; float len = .34, w = .022;
      float arm = max( min( step( abs( q.x ), w ) * step( q.y, w ) * step( - len, q.y ), 1. ), min( step( abs( q.y ), w ) * step( q.x, w ) * step( - len, q.x ), 1. ) );
      if ( arm < .5 || uAF < .04 || uFlip > .5 || dith > uAF * 1.4 ) discard; c = vec3( 1., .8, .0 ) * 1.25;
    }
    if ( uFlip > .5 ) { float up = clamp( 1. - ( - vW.y ) / 4.2, 0., 1. ); c *= .3 * up; }
    gl_FragColor = vec4( c * uL, 1. );
  }`;

/* ---------- lights out of focus: each point is a disc as big as its blur ---------- */
const lights = (parent, n, box_, seed, max) => {
  const r = rng(seed), P = new Float32Array(n * 3), C = new Float32Array(n * 4), tint = [[1, 0.52, 0.16], [1, 0.62, 0.24], [1, 0.42, 0.1], [0.24, 0.72, 1], [1, 0.16, 0.2], [1, 0.9, 0.72], [0.55, 0.36, 1]];
  for (let i = 0; i < n; i++) {
    const a = r() * TAU, q = 3.6 + Math.pow(r(), 0.7) * 9; let x = Math.cos(a) * q * 1.25, y = CY + Math.sin(a) * q * 0.62; if (y < 0.25) y = 0.25 + r() * 1.5;
    P.set([x, y, lerp(box_[0], box_[1], r())], i * 3); const c = tint[Math.floor(Math.pow(r(), 1.5) * tint.length)]; C.set([...c, 0.4 + r() * 1.1], i * 4);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("c", new THREE.BufferAttribute(C, 4));
  const U = { uFocus: { value: 5 }, uH: { value: 800 }, uL: { value: 0 }, uT: { value: 0 }, uMax: { value: max } };
  const make = (flip) => {
    const m = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: { ...U, uFlip: { value: flip } }, transparent: !flip, blending: THREE.AdditiveBlending, depthWrite: false, depthFunc: flip ? THREE.GreaterDepth : THREE.LessEqualDepth,      // the mirrored ones are drawn first, straight onto the floor
      vertexShader: `attribute vec4 c; uniform float uFocus, uH, uL, uT, uMax, uFlip; varying vec3 vC; varying float vS; varying vec2 vD;
        void main(){ vec4 w = modelMatrix * vec4( position, 1. ); if ( uFlip > .5 ) w.y = - w.y; vec4 p = viewMatrix * w; float z = - p.z, s = abs( z - uFocus ) / max( z, .1 ) * .105 * uH / max( uFocus * .32, 1. ) + 3.; s = min( s, uMax );
          gl_Position = projectionMatrix * p; gl_PointSize = s; vS = s; vD = gl_Position.xy / gl_Position.w; float tw = .8 + .2 * sin( uT * ( .6 + c.a ) + position.x * 9. );
          vC = c.rgb * uL * tw * c.a * mix( .34, 7., pow( 3. / s, 1.15 ) ) * smoothstep( .6, 2.4, z ) * ( uFlip > .5 ? .22 : 1. ) * smoothstep( 62., 34., z ); }`,
      fragmentShader: `varying vec3 vC; varying float vS; varying vec2 vD;
        void main(){ vec2 q = ( gl_PointCoord * 2. - 1. ); vec2 cut = vD * vec2( .34, - .34 ); float a = atan( q.y, q.x ), n = 6.2831853 / 11., k = cos( mod( a + .2, n ) - n * .5 ) / cos( n * .5 );      // eleven blades = eleven corners
          float d = max( length( q ) * mix( 1., k, .55 ), length( q + cut ) * .98 ), e = 2.4 / vS; float m = 1. - smoothstep( 1. - e * 2.4, 1. - e * .2, d ); if ( m < .01 ) discard;
          gl_FragColor = vec4( vC * m * ( .72 + .5 * smoothstep( .72, .97, d ) ), 1. ); }`,
    }));
    m.frustumCulled = false; m.raycast = () => {}; m.renderOrder = flip ? -2 : 4; parent.add(m); return m;
  };
  return { U, a: make(0), b: make(1) };
};

export const buildLens = (world, { phone, tall, sound }) => {
  const g = new THREE.Group(), still = group(g), SITE = window.SITE, UI = window.SITE_UI;

  /* ===== the lens ===== */
  const L = group(g, [0, CY, 0]), turn = (geo) => geo.rotateX(Math.PI / 2), body = group(L), S = phone ? 72 : 112;
  put(body, turn(lathe([[1.6, -2.45], [2.2, -2.45], [2.3, -2.32], [2.3, -1.35], [2.46, -1.2], [2.46, 1.9], [2.56, 2.0], [2.7, 2.12], [2.7, 2.74], [2.64, 2.84], [2.28, 2.84], [2.2, 2.62], [2.08, 2.58], [2.08, 2.42], [1.98, 2.38], [1.98, 2.22], [1.92, 2.18], [1.92, -2.0], [1.6, -2.2], [1.6, -2.45]], S)), mat.black);
  put(body, turn(lathe([[1.55, -2.78], [2.02, -2.78], [2.02, -2.45], [1.55, -2.45], [1.55, -2.78]], S)), mat.steel);
  for (let i = 0; i < 9; i++) put(body, new THREE.TorusGeometry(1.915, 0.022, 6, S), i % 3 ? mat.dark : mat.gun, [0, 0, -1.8 + i * 0.44], [0, 0, 0], { cast: false });
  for (const z of [1.98, -1.16, 2.72]) put(body, new THREE.TorusGeometry(z > 2.5 ? 2.7 : 2.47, 0.014, 6, S), mat.steel, [0, 0, z], [0, 0, 0], { cast: false });
  put(body, turn(lathe([[2.46, 0.1], [2.53, 0.12], [2.53, 0.22], [2.46, 0.24]], S)), mat.yellow, [0, 0, 0], [0, 0, 0], { cast: false });
  // engraving around the front
  const ring = paint(2048, 2048, (c, w) => {
    c.clearRect(0, 0, w, w); c.translate(w / 2, w / 2); c.fillStyle = "#e9e7e0"; c.textAlign = "center"; c.textBaseline = "middle"; c.font = `800 84px ${SANS}`;
    const line = "DEVANSH DEV SINGH  •  CINE 35mm T1.5  •  BEHIND THE LENS  •  MADE IN INDIA  •  ", chars = [...line], widths = chars.map((x) => c.measureText(x).width + 6), sum = widths.reduce((a, b) => a + b, 0), r = w * 0.4645; let a = -Math.PI * 0.28;
    chars.forEach((ch, i) => { const s = (widths[i] / sum) * TAU; a += s / 2; c.save(); c.rotate(a); c.translate(0, -r); if (ch === "•") c.fillStyle = "#ffe600"; c.fillText(ch, 0, 0); c.restore(); a += s / 2; });
  });
  put(body, new THREE.RingGeometry(2.29, 2.63, S), new THREE.MeshStandardMaterial({ map: ring, transparent: true, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2 }), [0, 0, 2.8415], [0, 0, 0], { cast: false });
  // cradle, boxes, clutter
  for (const [z, r] of [[-1.75, 2.31], [0.02, 2.545]]) { const s = new THREE.Shape(), a = Math.asin((CY - 1.12) / r), x = Math.cos(a) * r; s.moveTo(-2.15, 0); s.lineTo(2.15, 0); s.lineTo(2.15, 1.12); s.lineTo(x, 1.12); s.absarc(0, CY, r, -a, -Math.PI + a, true); s.lineTo(-2.15, 1.12); s.closePath(); put(still, extrude(s, 0.3, 0.015, 1), mat.ply, [0, 0, z - 0.15]); }
  bake(body);
  // rings that turn
  const gear = (r, n, d) => { const s = new THREE.Shape(); for (let i = 0; i < n; i++) { const a = (i / n) * TAU, b = TAU / n; [[0, r], [0.28, r], [0.42, r + 0.085], [0.86, r + 0.085]].forEach(([k, q], j) => s[i || j ? "lineTo" : "moveTo"](Math.cos(a + b * k) * q, Math.sin(a + b * k) * q)); } s.closePath(); const h = new THREE.Path(); h.absarc(0, 0, 2.44, 0, TAU, true); s.holes.push(h); return extrude(s, d, 0.012, 1); };
  const band = (r, z0, z1, list, color, seed) => {
    const tex = paint(4096, 170, (c, w, h) => { c.fillStyle = "#101012"; c.fillRect(0, 0, w, h); c.textAlign = "center"; c.textBaseline = "middle"; for (let k = 0; k < 2; k++) list.forEach((t, i) => { const x = ((i + 0.5) / list.length + k) * (w / 2); c.fillStyle = color; c.font = `800 92px ${SANS}`; c.fillText(t, x, h * 0.42); c.fillRect(x - 3, h * 0.8, 6, h * 0.2); for (let j = 1; j < 5; j++) { c.globalAlpha = 0.55; c.fillRect(x + (j / 5) * (w / 2 / list.length) - 1.5, h * 0.88, 3, h * 0.12); c.globalAlpha = 1; } }); });
    tex.wrapS = THREE.RepeatWrapping; const m = new THREE.Mesh(turn(cyl(r, r, z1 - z0, S, true)), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 })); m.position.z = (z0 + z1) / 2; return m;
  };
  const focus = group(L, [0, 0, 0], [0, 0, 0], true), iris = group(L, [0, 0, 0], [0, 0, 0], true);
  put(focus, gear(2.56, phone ? 84 : 120, 0.74), mat.dark, [0, 0, 1.06]); focus.add(band(2.478, 0.36, 0.96, ["0.3", "0.4", "0.5", "0.7", "1", "1.5", "2", "3", "5", "∞"], "#ffe600"));
  put(iris, gear(2.56, phone ? 84 : 120, 0.4), mat.dark, [0, 0, -0.52]); iris.add(band(2.478, -1.08, -0.6, ["T1.5", "2", "2.8", "4", "5.6", "8", "11", "16", "22"], "#f1f0ec"));
  bake(focus); bake(iris);
  const blades = new THREE.Mesh(new THREE.CircleGeometry(1.92, 72), irisMat()); blades.position.z = -0.05; blades.raycast = () => {}; L.add(blades);
  // glass: curved forward and backward, so the reflections slide against each other
  const glass = [[2.36, 3.0, 1, "#ff8a3c", 1], [1.72, 4.6, -1, "#7dff9a", 0.55], [1.2, 2.5, 1, "#c05bff", 0.75], [0.55, 6, 1, "#ffb14a", 0.4], [-0.7, 3.2, -1, "#4da3ff", 0.8], [-1.5, 2.4, 1, "#ff5a7a", 0.55], [-2.1, 2.7, -1, "#6fe3ff", 0.7]].map(([z, R, s, tint, k]) => {
    const geo = new THREE.SphereGeometry(R, 72, 18, 0, TAU, 0, Math.asin(Math.min(0.999, (z < -2 ? 1.6 : 1.95) / R))); geo.rotateX((s * Math.PI) / 2); geo.translate(0, 0, z - s * R);
    const m = new THREE.Mesh(geo, glassMat(tint, k)); m.renderOrder = 6; m.raycast = () => {}; L.add(m); return m;
  });
  blob(still, 0, 0.1, 6.6, 7.4, 0.75);
  if (!tall) {
    flightCase(still, [-5.4, 0, -3.6], 0.5, [1.25, 0.8, 0.62], { label: "35mm", wheels: true }); flightCase(still, [4.9, 0, -1.6], -0.4, [1.1, 0.7, 0.6], { label: "FILTERS", wheels: true });
    appleBox(still, [3.4, 0.0, 3.5], -0.3, 0.2, "DEVANSH"); tapeRoll(still, [-3.0, 0.0, 3.6]); cable(still, [[-4.4, 1.6], [-5.4, 3.2], [-4.6, 5.0], [-6.8, 6.4], [-10, 6]]);
  }
  bake(still);
  const air = motes(g, [8, 5, 7], [0, 3, 6], phone ? 50 : 140, 0.5);

  /* ===== the stills ===== */
  const seen = new Set(), wide = SITE.cinema.frames.filter((f) => !seen.has(f.video) && seen.add(f.video)).map((f) => ({ ...f, w: 4.4, h: 2.475 }));
  const up = SITE.stills.filter((s) => !/motion|teaser/i.test(s.genre)).map((f) => ({ ...f, w: 1.8, h: 3.2 })), list = [];
  for (let i = 0; i < Math.max(wide.length, up.length); i++) { wide[i] && list.push(wide[i]); up[i] && list.push(up[i]); }
  const N = list.length, STEP = tall ? 5.6 : 5.9, FIRST = -11.5, D = tall ? 5.4 : 5.7, A = 0.43, B = 0.87, side = tall ? 0.12 : 1.05;
  const shots = list.map((f, i) => {
    const k = tall && f.w > f.h ? 0.545 : tall ? 0.86 : f.w > f.h ? 1 : 0.92, w = f.w * k, h = f.h * k, x = (i % 2 ? 1 : -1) * side * (f.w > f.h ? 1 : 1.25), y = tall ? 3.0 : 2.6, geo = plane(w + 1.4, h + 1.4), tex = picture(f.src);
    const mk = (flip) => new THREE.ShaderMaterial({ uniforms: { map: { value: tex }, uS: { value: new THREE.Vector2(w, h) }, uFlip: { value: flip }, uBlur: { value: 1 }, uK: { value: 1 }, uAF: { value: 0 }, uL: { value: 0 } }, vertexShader: frameVert, fragmentShader: frameFrag, side: THREE.DoubleSide, ...(flip ? { blending: THREE.AdditiveBlending, depthWrite: false, depthFunc: THREE.GreaterDepth } : {}) });
    const m = new THREE.Mesh(geo, mk(0)), r = new THREE.Mesh(geo, mk(1)); m.position.set(x, y, FIRST - i * STEP); m.rotation.y = -Math.sign(x) * (tall ? 0.05 : 0.17); m.frustumCulled = false; r.frustumCulled = false; r.renderOrder = -2; r.raycast = () => {}; g.add(m); g.add(r);
    const o = { gain: 1 };                                   // dark stills get more light while they wait out of focus, or they look like black cards
    tex.userData.ready.then(() => { if (!tex.image) return; const c = document.createElement("canvas"); c.width = c.height = 12; const x2 = c.getContext("2d"); x2.drawImage(tex.image, 0, 0, 12, 12); const d = x2.getImageData(0, 0, 12, 12).data; let sum = 0; for (let j = 0; j < d.length; j += 4) sum += d[j] * 0.3 + d[j + 1] * 0.59 + d[j + 2] * 0.11; o.gain = clamp(0.4 / (sum / 144 / 255 + 0.01), 1, 2.6); });
    return { f, m, r, w, h, x, y, light: o, z: FIRST - i * STEP, sharp: 0, tilt: [0, 0], to: [0, 0], ry: m.rotation.y };
  });
  const END = FIRST - (N - 1) * STEP, len = -END + 20, bokeh = lights(g, phone ? 170 : 420, [-3.5, END - 16], 11, (phone ? 110 : 170) * world.size.dpr);
  const s = { cur: 0, last: -1, open: 0, warp: 0 }, uOf = (i) => lerp(A, B, N > 1 ? i / (N - 1) : 0);

  const api = {
    group: g, len, list, shots, s, uOf, fadeOut: 0.93,
    keys: [
      ...(tall ? [{ u: 0.1, p: [-4.2, 2.2, 17], q: [0, 3.0, 0.4], f: 40, a: 0.2 }, { u: 0.21, p: [-1.6, 2.6, 14], q: [0, 2.95, 0], f: 40, a: 0.2 }] : [{ u: 0.1, p: [-6.2, 1.35, 11.6], q: [0.5, 2.55, 0.6], f: 34, a: 0.25 }, { u: 0.2, p: [-3.2, 2.0, 10.6], q: [0.2, 2.8, 0.4], f: 34, a: 0.25 }]),
      { u: 0.3, p: [0, CY, tall ? 9 : 6.8], q: [0, CY, -3], f: 40, a: 0.12 }, { u: 0.375, p: [0, CY, 0.4], q: [0, CY - 0.05, -9], f: 66, a: 0.1 },
      ...shots.map((o, i) => ({ u: uOf(i), p: [o.x * 0.42, tall ? 2.75 : 2.3, o.z + D * (o.w > o.h || tall ? 1 : 1.08)], q: [o.x * (o.w > o.h ? 0.62 : 0.5), tall ? 2.6 : 2.16, o.z], f: tall ? 48 : 40, a: 0.5, hold: true })),
      { u: 0.985, p: [0, 2.1, END - 5], q: [0, 2.1, END - 15], f: 42, a: 0.15 },
    ],
    // the still in focus: main.js asks where to focus
    focusAt: (p) => (p > 0.385 && p < 0.93 ? shots[s.cur].m : null),
    rig: (p, kx) => {
      const inside = inv(0.27, 0.34, p) * (1 - inv(0.4, 0.45, p)), hall = smooth(inv(0.36, 0.43, p)), z = hall ? lerp(0, shots[s.cur].z, hall) : 0;
      return hall < 0.02
        ? { key: ["#ffe9cf", 150, [-6.4 + kx, 7.2, 8.4], [0.2, 2.2, 0.8], 0.52, 0.7], fill: ["#7fa6ff", 9, [7, 3.5, 7], [0, 2.4, 0]], rimL: ["#ff9448", 46, [-7, 5.5, -3.5], [0, 3.4, 0]], rimR: ["#7db0ff", 90, [7, 6, -4], [0, 3.4, 0]], sky: 0.09, env: 0.62, bloom: 0.55, warp: 0.42 * inside, split: 0.0022 + 0.05 * inside, contrast: 1.08 }
        : { key: ["#ffd9a8", 34, [2.5 + kx, 6.5, z + 5], [0, 0.6, z], 0.6, 1], fill: ["#6f9cff", 5, [-5, 4, z + 5], [0, 1, z]], rimL: ["#ff8a3a", 22, [-4.5, 4, z - 4], [0, 1, z]], rimR: ["#59a8ff", 20, [4.5, 4, z - 4], [0, 1, z]], sky: 0.05, env: 0.34, bloom: 0.5, warp: 0.42 * inside * (1 - hall), split: 0.0026 + 0.05 * inside * (1 - hall), sat: 1.08, vig: 0.62 };
    },
    recAt: (p) => {
      if (p < 0.27) return [tall ? 1.9 : 3.5, 0, tall ? 6.4 : 4.4, tall ? -0.2 : -0.5]; if (p < 0.37) return [4.3, 0, -3.6, -2.6]; if (p > 0.95) return [1.6, 0, END - 13, 0.4];
      const o = shots[s.cur], q = -Math.sign(o.x) || 1, edge = o.x + o.w / 2; if (!tall) { const x = Math.min(edge + 0.95, 3.2); return [x, 0, o.z + (x < edge + 0.6 ? 1.2 : 0.5), -0.35]; }      // right of the picture: the title is on the left
      return [o.x + q * (o.w / 2 + (tall ? 0.15 : 0.95)), 0, o.z + (tall ? 1.1 : 0.5), -q * 0.35];
    },
    recScale: (p) => (tall && p > 0.37 && p < 0.95 ? 0.7 : 1),
    picks: shots.map((o, i) => ({ obj: o.m, label: "Play", on: () => i === s.cur && s.level > 0.5 && s.p > 0.4, move(h) { const v = o.m.worldToLocal(h.point.clone()); o.to = [clamp(v.x / o.w, -0.5, 0.5), clamp(v.y / o.h, -0.5, 0.5)]; }, leave() { o.to = [0, 0]; }, click() { UI.playItem({ title: o.f.caption, video: o.f.video, thumb: o.f.src }); } })),
    update(t, dt, H, level, p) {
      s.level = level; s.p = p; const near = level > 0.003;
      // iris and rings follow the scroll
      const o = smooth(inv(0.14, 0.33, p)), a = lerp(0.16 + Math.sin(t * 0.9) * 0.02, 1.95, o); s.open = damp(s.open, a, 9, dt); if (Math.abs(s.open - a) > 1) s.open = a;
      const U = blades.material.uniforms; U.uA.value = s.open; U.uRot.value = s.open * 0.62; U.uL.value = level; blades.visible = near && s.open < 1.93;
      focus.rotation.z = 0.9 + p * 7 + Math.sin(t * 0.3) * 0.04; iris.rotation.z = -0.4 - s.open * 0.7; const notch = Math.floor(focus.rotation.z / 0.16); if (notch !== s.notch && p > 0.03 && p < 0.36) { s.notch = notch; sound.tick(); }
      glass.forEach((m) => { m.material.uniforms.uL.value = level * (1 - smooth(inv(0.375, 0.41, p))); m.visible = near && p < 0.42; });
      air.update(t, level * (1 - inv(0.34, 0.4, p)), H);
      // which still is in focus
      const i = clamp(Math.round(inv(A, B, p) * (N - 1)), 0, N - 1); s.cur = i;
      if (i !== s.last) { s.last = i; if (p > 0.4 && p < 0.92) sound.focus(); api.onShot && api.onShot(list[i], i, N); }
      const dof = world.q.dof;
      shots.forEach((q, k) => {
        const on = k === i && p > 0.385; q.sharp = damp(q.sharp, on ? 1 : 0, on ? 6.5 : 5, dt); const far_ = Math.abs(k - i); q.m.visible = near && p > 0.22; q.r.visible = q.m.visible && p > 0.36 && far_ < 3;
        q.tilt[0] = damp(q.tilt[0], q.to[0], 6, dt); q.tilt[1] = damp(q.tilt[1], q.to[1], 6, dt); q.m.rotation.set(-q.tilt[1] * 0.16, q.ry + q.tilt[0] * 0.2, 0); q.m.position.y = q.y + Math.sin(t * 0.5 + k * 1.7) * 0.03; q.r.position.copy(q.m.position); q.r.rotation.copy(q.m.rotation);
        const V = q.m.material.uniforms, W = q.r.material.uniforms, lit = (lerp(0.34 * q.light.gain, 0.34, q.sharp) + 0.72 * q.sharp) * (1 - 0.2 * Math.min(far_, 2)) * (1 - 0.5 * inv(0.22, 0.4, 0.4 - (p - 0.22)));
        V.uBlur.value = (1 - q.sharp) * (dof ? 0.42 : 1); V.uK.value = lit; V.uAF.value = smooth(clamp(q.sharp * 1.35 - 0.35)); V.uL.value = level; W.uBlur.value = 0.8; W.uK.value = lit; W.uL.value = level;
      });
      const B_ = bokeh.U; B_.uH.value = H; B_.uL.value = level * (0.35 + 0.65 * smooth(inv(0.16, 0.42, p))); B_.uT.value = t; B_.uFocus.value = world.look.focus; bokeh.a.visible = near; bokeh.b.visible = near && p > 0.36;
    },
  };
  return api;
};
