/* ==========================================================================
   SET 2: the films. One endless strip of cinema film, coiled into a tower.
   The camera stands inside it and the strip runs past as you scroll.
   Every frame is a project from data.js, its title is printed on the edge.
   The lamp in the middle throws the films onto the walls, big and blurred, so
   the room takes on the colours of whatever is in front of you.
   Hover: the real film plays in the frame. Filter: the strip gets re-cut.
   ========================================================================== */
import { THREE, put, group, mat, cyl, torus, clamp, lerp, damp, smooth, inv, Spring, SANS, lathe, bake } from "../kit.js";
import { beamCone } from "../props.js";
import { motes } from "../dust.js";

const HOLE = 0.19, PH = 1.62, H = 2.34, PITCH = 3.25, ROW = 512;

const vert = `
  attribute vec4 aC, aT, aM; uniform float uR, uFlip, uSlope; varying vec2 vQ; varying vec4 vT, vM; varying vec3 vN, vV; varying float vW, vFade;
  void main(){
    float x = position.x * aC.z, y = position.y * ${H.toFixed(3)}, a = aC.x + x / uR;
    vec3 p = vec3( sin( a ) * uR, aC.y + y + x * uSlope, - cos( a ) * uR );
    vec3 c = vec3( sin( aC.x ) * uR, aC.y, - cos( aC.x ) * uR ), t = vec3( cos( aC.x ), 0., sin( aC.x ) ), n = vec3( - sin( aC.x ), 0., cos( aC.x ) );
    float s = 1. + .1 * aM.y; p = mix( p, c + t * x * s + vec3( 0., y * s, 0. ) + n * .5, aM.y );
    vN = normalize( mix( vec3( - sin( a ), 0., cos( a ) ), n, aM.y ) ); if ( uFlip > .5 ) { p.y = - p.y; }
    vec4 w = modelMatrix * vec4( p, 1. ); vV = cameraPosition - w.xyz; vQ = vec2( x, y ); vT = aT; vM = aM; vW = aC.z; vFade = aC.w;
    gl_Position = projectionMatrix * viewMatrix * w;
  }`;
const frag = `
  uniform sampler2D tPics, tEdge; uniform float uFlip, uLevel, uSmear, uRows; varying vec2 vQ; varying vec4 vT, vM; varying vec3 vN, vV; varying float vW, vFade;
  float rrect( vec2 p, vec2 b, float r ) { vec2 d = abs( p ) - b + r; return length( max( d, 0. ) ) + min( max( d.x, d.y ), 0. ) - r; }
  vec3 pic( vec2 u, float lod ) { return texture2D( tPics, vT.xy + clamp( u, .004, .996 ) * vT.zw, lod ).rgb; }
  void main(){
    float dist = length( vV ), dith = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) );
    if ( dith > smoothstep( .35, 1.7, dist ) * vFade ) discard;                                    // frames dissolve right in front of the camera, and at both ends of the strip
    float px = dist * .0016 + .0008, hx = mod( vQ.x + vW * .5, ${HOLE} ) - ${HOLE / 2}, hy = abs( vQ.y ) - ${(PH / 2 + 0.115).toFixed(3)};
    if ( rrect( vec2( hx, hy ), vec2( .052, .043 ), .018 ) < 0. ) discard;
    vec2 half_ = vec2( vW * .5 - .05, ${PH / 2} ); float d = rrect( vQ, half_, .05 ); vec3 n = normalize( vN ), v = normalize( vV );
    float face = dot( n, v ), rim = pow( 1. - abs( face ), 3. );
    float lip = smoothstep( ${(H / 2 - 0.035).toFixed(3)}, ${(H / 2 - 0.012).toFixed(3)}, abs( vQ.y ) );
    vec3 base = vec3( .02, .011, .007 ) + vec3( .34, .2, .09 ) * lip * ( .35 + .65 * vM.z ) + vec3( .09, .1, .13 ) * rim + vec3( .05, .045, .04 ) * smoothstep( .965, 1., abs( dot( reflect( - v, n ), normalize( vec3( .25, .75, .6 ) ) ) ) );
    vec2 u = vec2( face < 0. ? - vQ.x : vQ.x, vQ.y ) / ( half_ * 2. ) + .5; vec3 c = vec3( 0. );      // readable from both sides
    if ( uFlip > .5 ) c = pic( u, 3.5 );
    else if ( uSmear > .01 ) { for ( int i = 0; i < 7; i ++ ) c += pic( u + vec2( ( float( i ) / 6. - .5 + ( dith - .5 ) * .16 ) * uSmear / vW, 0. ), 0. ) / 7.; }
    else c = pic( u, -1.1 );
    float back = face < 0. ? .62 : 1., lamp = 1. - .28 * dot( u - .5, u - .5 ) * 2.;
    vec3 col = mix( c * lamp * back * vM.z * ( 1.3 + .16 * vM.y ), base, smoothstep( - px, px, d ) );
    // title on the edge, burned into the film like a stock number
    float ey = ( - vQ.y - ${(H / 2 - 0.175).toFixed(3)} ) / .13;
    if ( ey > 0. && ey < 1. && uFlip < .5 && uSmear < .4 ) { float k = texture2D( tEdge, vec2( ( ( face < 0. ? - vQ.x : vQ.x ) + vW * .5 ) / 3.2, 1. - ( vM.x + ey ) / uRows ) ).r; col += vec3( 1., .5, .07 ) * k * ( .35 + .85 * vM.z + .5 * vM.y ) * ( face < 0. ? .6 : 1. ); }
    if ( uFlip > .5 ) col *= .34 * ( .25 + .75 * rim * 2.5 );
    gl_FragColor = vec4( col * uLevel, 1. );
  }`;

/* the same strip, thrown onto the round wall behind it */
const wallVert = `
  attribute vec4 aC, aT; uniform float uR, uSlope, uK, uLamp; varying vec2 vP; varying vec4 vT; varying float vW, vFade, vY;
  void main(){
    float x = position.x * aC.z, y = position.y * ${PITCH.toFixed(3)}, a = aC.x + x / uR;
    vec3 p = vec3( sin( a ) * uR * uK, uLamp + ( aC.y + y + x * uSlope - uLamp ) * uK, - cos( a ) * uR * uK );
    vP = position.xy + .5; vT = aT; vW = aC.z; vFade = aC.w; vY = p.y; gl_Position = projectionMatrix * modelViewMatrix * vec4( p, 1. );
  }`;
const wallFrag = `
  uniform sampler2D tPics; uniform float uLevel, uGain; varying vec2 vP; varying vec4 vT; varying float vW, vFade, vY;
  vec3 pic( vec2 o ) { return textureLod( tPics, vT.xy + clamp( vP + o, .07, .93 ) * vT.zw, 4.6 ).rgb; }
  void main(){
    vec2 o = vec2( .028 * 3. / vW, .03 ), e = min( vP, 1. - vP ) * vec2( vW, ${PITCH.toFixed(3)} );
    vec3 c = ( pic( o ) + pic( - o ) + pic( vec2( o.x, - o.y ) ) + pic( vec2( - o.x, o.y ) ) ) * .25;
    float m = smoothstep( 0., .42, e.x ) * smoothstep( .1, 1., e.y ) * vFade * smoothstep( 21., 9., vY );
    gl_FragColor = vec4( c * c * 1.5 * m * uGain * uLevel, 1. );
  }`;

export const buildFilms = (world, { phone, tall, sound }) => {
  const g = new THREE.Group(), all = window.SITE.projects, UI = window.SITE_UI, R = tall ? 5.4 : 5.2, YC = 4.75, slope = PITCH / (2 * Math.PI * R);
  const isTall = all.map(UI.isTall), cell = isTall.map((t) => Math.ceil((PH * (t ? 9 / 16 : 16 / 9) + 0.1) / HOLE) * HOLE);

  /* all stills in one picture, all titles in another: the whole tower is a single draw */
  const AW = 4096, AH = ROW * 3, sheet = document.createElement("canvas"); sheet.width = AW; sheet.height = AH; const sc = sheet.getContext("2d"); sc.fillStyle = "#17150f"; sc.fillRect(0, 0, AW, AH);
  const pics = new THREE.CanvasTexture(sheet); pics.colorSpace = THREE.SRGBColorSpace; pics.anisotropy = 8; pics.wrapS = pics.wrapT = THREE.ClampToEdgeWrapping;
  let ax = 0, ay = 0, left = all.length;
  const spot = all.map((_, i) => i).sort((a, b) => isTall[a] - isTall[b]).reduce((m, i) => { const w = isTall[i] ? 288 : 910; if (ax + w > AW) { ax = 0; ay += ROW; } m[i] = [ax, ay, w, ROW]; ax += w + 2; return m; }, []);
  const ready = new Promise((done) => all.forEach((p, i) => {
    const im = new Image(); im.decoding = "async"; im.onload = im.onerror = () => {
      if (im.naturalWidth) { const [x, y, w, h] = spot[i], k = Math.max(w / im.naturalWidth, h / im.naturalHeight), a = w / k, b = h / k; sc.drawImage(im, (im.naturalWidth - a) / 2, (im.naturalHeight - b) / 2, a, b, x, y, w, h); }
      if (!--left) { pics.needsUpdate = true; done(); }
    }; im.src = p.thumb;
  }));
  const EH = 56, edge = document.createElement("canvas"); edge.width = 2048; edge.height = EH * all.length; const ec = edge.getContext("2d"); ec.fillStyle = "#000"; ec.fillRect(0, 0, 2048, edge.height); ec.fillStyle = "#fff"; ec.textBaseline = "middle";
  all.forEach((p, i) => {
    const max = (cell[i] - 0.1) * 640, name = p.title.toUpperCase(), y = (i + 0.54) * EH; ec.font = `800 46px ${SANS}`; const w = Math.min(ec.measureText(name).width, max); ec.fillText(name, 28, y, max - 20);
    if (!isTall[i]) { ec.font = `600 34px ${SANS}`; ec.fillText(`▸ ${p.category.toUpperCase()}   ▸ ${String(i + 1).padStart(2, "0")}A`, 28 + w + 46, y, Math.max(60, max - w - 80)); }
  });
  const edges = new THREE.CanvasTexture(edge); edges.anisotropy = 8;

  /* the strip */
  const TURNS = phone ? 2.2 : 3, SPAN = TURNS * 2 * Math.PI * R, POOL = 108, geo = new THREE.InstancedBufferGeometry(), flat = new THREE.PlaneGeometry(1, 1, 14, 1);
  geo.index = flat.index; geo.setAttribute("position", flat.attributes.position); geo.instanceCount = 0;
  const aC = new THREE.InstancedBufferAttribute(new Float32Array(POOL * 4), 4), aT = new THREE.InstancedBufferAttribute(new Float32Array(POOL * 4), 4), aM = new THREE.InstancedBufferAttribute(new Float32Array(POOL * 4), 4);
  [aC, aT, aM].forEach((a) => a.setUsage(THREE.DynamicDrawUsage)); geo.setAttribute("aC", aC); geo.setAttribute("aT", aT); geo.setAttribute("aM", aM);
  const U = { tPics: { value: pics }, tEdge: { value: edges }, uR: { value: R }, uSlope: { value: slope }, uLevel: { value: 0 }, uSmear: { value: 0 }, uRows: { value: all.length } };
  const strip = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { ...U, uFlip: { value: 0 } }, vertexShader: vert, fragmentShader: frag, side: THREE.DoubleSide })); strip.frustumCulled = false; strip.raycast = () => {}; g.add(strip);
  // its reflection: only drawn where the floor is in front of it, added on top of the floor
  const wet = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { ...U, uFlip: { value: 1 } }, vertexShader: vert, fragmentShader: frag, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, depthFunc: THREE.GreaterDepth })); wet.frustumCulled = false; wet.renderOrder = -2; wet.raycast = () => {}; g.add(wet);

  // the magic lantern: the same strip again, on the wall
  const wall = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { ...U, uK: { value: 2.7 }, uLamp: { value: 2.5 }, uGain: { value: tall ? 0.6 : 0.68 } }, vertexShader: wallVert, fragmentShader: wallFrag, blending: THREE.AdditiveBlending, depthWrite: false })); wall.frustumCulled = false; wall.renderOrder = -1; wall.raycast = () => {}; g.add(wall);

  /* what is on the strip right now */
  const s = { seq: [], len: 1, at: 0, atSoft: 0, spin: 0, v: 0, cat: "All", next: null, cur: -1, hover: -1, items: [], level: 0, last: 0 };
  const cut = (cat) => {
    s.cat = cat; s.seq = all.map((_, i) => i).filter((i) => cat === "All" || all[i].category === cat); let x = 0; s.mid = s.seq.map((i) => { const m = x + cell[i] / 2; x += cell[i]; return m; }); s.len = x; s.reps = Math.min(Math.ceil(SPAN / x), Math.floor(POOL / s.seq.length)); s.span = s.reps * x;
    s.items = []; for (let r = 0; r < s.reps; r++) s.seq.forEach((i, k) => s.items.push({ i, s: s.mid[k] + r * x, h: 0 }));
    geo.instanceCount = s.items.length; s.laps = Math.max(1, Math.round((phone ? 9 : 13) / x));
    s.items.forEach((o, k) => { const [ax_, ay_, w, h] = spot[o.i]; aT.setXYZW(k, (ax_ + 1) / AW, 1 - (ay_ + h - 1) / AH, (w - 2) / AW, (h - 2) / AH); aM.setXYZW(k, o.i, 0, 1, 0); }); aT.needsUpdate = true; s.cur = -1;
  };
  cut("All");
  const from = () => s.mid[0], to = () => (s.laps > 1 || s.seq.length === 1 ? s.mid[0] + s.laps * s.len : s.mid[s.mid.length - 1]);
  const T0 = 0.3, T1 = 0.9;

  /* a projector lamp in the middle of the tower */
  const base = group(g); put(base, cyl(0.34, 0.42, 0.3, 32), mat.black, [0, 0.15, 0]); put(base, torus(0.33, 0.03, 40, 10), mat.steel, [0, 0.31, 0], [Math.PI / 2, 0, 0]);
  // the reel the strip came from
  put(base, lathe([[0.6, 0.02], [2.3, 0.02], [2.3, 0.05], [0.6, 0.05], [0.6, 0.02]], 64), mat.steel); put(base, torus(2.3, 0.035, 80, 10), mat.steel, [0, 0.05, 0], [Math.PI / 2, 0, 0]); put(base, cyl(1.7, 1.7, 0.1, 64), mat.rubber, [0, 0.1, 0]); bake(base);
  const lampFace = new THREE.Mesh(new THREE.CircleGeometry(0.31, 40), new THREE.MeshBasicMaterial({ color: 0x000000 })); lampFace.rotation.x = -Math.PI / 2; lampFace.position.y = 0.315; g.add(lampFace);
  const shaft = beamCone(g, 0.3, 2.6, 11, 0xffe3b0); shaft.rotation.x = -Math.PI / 2; shaft.position.y = 0.32;
  const air = motes(g, [9, 9, 9], [0, 4.5, 0], phone ? 60 : 160, 0.42);

  /* pointing at a frame: ray against a cylinder */
  const hit = (ray) => {
    const o = ray.origin.clone().sub(g.position), d = ray.direction, a = d.x * d.x + d.z * d.z, b = 2 * (o.x * d.x + o.z * d.z), c = o.x * o.x + o.z * o.z - R * R, q = b * b - 4 * a * c; if (q < 0) return null;
    for (const k of c < 0 ? [(-b + Math.sqrt(q)) / (2 * a)] : [(-b - Math.sqrt(q)) / (2 * a), (-b + Math.sqrt(q)) / (2 * a)]) {
      if (k <= 0.8) continue; const x = o.x + d.x * k, y = o.y + d.y * k, z = o.z + d.z * k, ang = Math.atan2(x, -z);
      for (let n = 0; n < s.items.length; n++) { const it = s.items[n]; if (it.fade < 0.5) continue; let da = ang - it.a; da = Math.atan2(Math.sin(da), Math.cos(da)); if (Math.abs(da) * R < cell[it.i] / 2 && Math.abs(y - it.y - da * R * slope) < H / 2) return { distance: k, point: new THREE.Vector3(x, y, z).add(g.position), n }; }
    }
    return null;
  };
  const corners = [0, 1, 2, 3].map(() => new THREE.Vector3());
  // where the hovered picture sits in the world (top-left, top-right, bottom-right, bottom-left)
  const quad = (n) => {
    const it = s.items[n], w = (cell[it.i] / 2 - 0.05) * 1.1, h = (PH / 2) * 1.1, a = it.a, c = new THREE.Vector3(Math.sin(a) * R - Math.sin(a) * 0.5, it.y, -Math.cos(a) * R + Math.cos(a) * 0.5).add(g.position);
    [[-1, 1], [1, 1], [1, -1], [-1, -1]].forEach(([sx, sy], k) => corners[k].set(c.x + Math.cos(a) * w * sx, c.y + h * sy, c.z + Math.sin(a) * w * sx)); return corners;
  };
  const api = {
    group: g, ready, s, all, hit, quad, cut, picks: [], T0, T1, YC, R,
    recut(cat) { if (cat === s.cat) return; s.next = cat; s.spin = 1; sound.whoosh(1.3); sound.tape(); },
    // section progress at which film k of the current cut is in front
    early: 0.5,
    pOf: (k) => (s.laps > 1 || s.seq.length === 1 ? lerp(T0, T1, (s.mid[k] - s.mid[0]) / (to() - from() || 1)) : lerp(T0, T1, (s.mid[k] - from()) / (to() - from() || 1))),
    keys: tall
      ? [{ u: 0.11, p: [0, 1.7, 15], q: [0, 4.4, 0], f: 46, a: 0.25 }, { u: 0.2, p: [2.2, 2.6, 11.5], q: [0, 4.8, 0], f: 46, a: 0.25 }, { u: T0, p: [0, YC - 0.35, 4.1], q: [0, YC - 0.35, -R], f: 44, a: 0.18, hold: true }, { u: T1, p: [0, YC - 0.35, 4.1], q: [0, YC - 0.35, -R], f: 44, a: 0.18, hold: true }, { u: 0.98, p: [0, YC, -6.4], q: [0, YC - 0.6, -14], f: 46, a: 0.1 }]
      : [{ u: 0.11, p: [-1.5, 1.5, 14.6], q: [0, 4.3, 0], f: 40, a: 0.25 }, { u: 0.2, p: [2.4, 2.4, 10.4], q: [0, 4.7, 0], f: 42, a: 0.25 }, { u: T0, p: [0, YC + 0.05, 1.1], q: [0, YC - 0.38, -R], f: 37, a: 0.2, hold: true }, { u: 0.6, p: [0, YC - 0.1, 0.7], q: [0, YC - 0.38, -R], f: 37, a: 0.2 }, { u: T1, p: [0, YC + 0.05, 1.1], q: [0, YC - 0.38, -R], f: 37, a: 0.2, hold: true }, { u: 0.98, p: [0, YC, -6.4], q: [0, YC - 0.6, -14], f: 42, a: 0.1 }],
    rig: (p, kx) => { const inside = smooth(inv(0.2, 0.32, p)); return { key: ["#ffe9cc", lerp(60, 34, inside), [kx * 1.2, lerp(9, YC + 2.6, inside), lerp(9, 2.8, inside)], [lerp(0, 1.4, inside), lerp(0.4, YC + 1.7, inside), lerp(3, -R, inside)], 0.34, 1], fill: ["#8fb0ff", 3, [-6, 5, 7], [0, 2, 0]], rimL: ["#ff9a4a", 9, [-4, 7, -8], [0, 3, 0]], rimR: ["#8fb0ff", 7, [5, 6, -7], [0, 3, 0]], sky: 0.05, env: 0.3, bloom: 0.55, sat: 1.06, contrast: 1.04, vig: 0.6 }; },
    recScale: (p) => (p > 0.22 && p < 0.9 ? (tall ? 0.46 : 0.3) : 1),
    recAt: (p) => {
      if (p < 0.12) return [2.6, 0, 9.5, 0.3]; if (p < 0.22) return [3.6, 0, 5.8, 0.5]; if (p > 0.9) return [1.6, 0, -12, 2.8];
      const a = tall ? 0.17 : -0.33; return [Math.sin(a) * R, YC + H / 2 + Math.sin(a) * R * slope, -Math.cos(a) * R, -a * 0.9];
    },
    carry3: null,
    update(t, dt, HH, level, p) {
      s.level = damp(s.level, level, 7, dt); U.uLevel.value = s.level; strip.visible = wall.visible = s.level > 0.004; wet.visible = strip.visible && p < 0.42;
      s.at = lerp(from(), to(), clamp((p - T0) / (T1 - T0))) - (1 - smooth(inv(0.02, T0, p))) * 9;
      if (s.spin > 0) { s.spin -= dt / 1.15; if (s.next !== null && s.spin < 0.62) { cut(s.next); s.next = null; api.onCut && api.onCut(); } }
      const extra = s.spin > 0 ? Math.pow(Math.max(s.spin, 0), 2) * (s.next !== null ? 46 : 46) : 0, prev = s.atSoft; s.atSoft = damp(s.atSoft, s.at, 12, dt); if (Math.abs(s.atSoft - s.at) > 30) s.atSoft = s.at;
      const S = s.atSoft - extra, dS = S - (s.lastS ?? S); s.lastS = S; const v = dt > 0 ? dS / dt : 0; s.v = damp(s.v, Math.abs(v) > 200 ? 0 : v, 14, dt); U.uSmear.value = clamp((Math.abs(s.v) - 5) * 0.018, 0, 1.1); { const c = Math.abs(dS) < 1.2 ? -dS : 0, r = api.recAt(p), a = Math.atan2(r[0], -r[2]); api.carry3 = c && p > 0.22 && p < 0.9 ? [c * Math.cos(a), c * 0.099, c * Math.sin(a)] : null; }
      let best = 9, cur = 0; const half = s.span / 2;
      s.items.forEach((o, n) => {
        const x = ((((o.s - S + half) % s.span) + s.span) % s.span) - half; o.x = x; o.a = x / R; o.y = YC + x * slope; o.fade = clamp((half - Math.abs(x)) / 2.4) * clamp((o.y + 0.4) / 0.9);
        if (Math.abs(x) < best) { best = Math.abs(x); cur = n; }
        const near = 1 - smooth(clamp((Math.abs(x) - 0.4) / 2.6)), inside = inv(0.2, 0.32, p); o.h = damp(o.h, n === s.hover ? 1 : 0, 11, dt);
        aC.setXYZW(n, o.a, o.y, cell[o.i], o.fade); aM.setXYZW(n, o.i, smooth(o.h), lerp(1.12, 0.62 + 0.5 * near, inside) + o.h * 0.35, 0);
      });
      aC.needsUpdate = aM.needsUpdate = true;
      const k = s.items[cur]; if (k && k.i !== s.cur && s.spin <= 0) { s.cur = k.i; if (p > T0 - 0.04 && p < T1 + 0.03) sound.tick(); api.onFrame && api.onFrame(all[k.i], s.seq.indexOf(k.i)); }
      s.front = cur; lampFace.material.color.setRGB(5, 4.2, 3).multiplyScalar(s.level); shaft.visible = s.level > 0.02; shaft.material.uniforms.uK.value = 0.085 * s.level * (1 - smooth(inv(0.17, 0.27, p)) * (1 - inv(0.94, 1, p))); air.update(t, s.level, HH);
    },
  };
  return api;
};
