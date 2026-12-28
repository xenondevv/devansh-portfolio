/* ==========================================================================
   SET 6: the darkroom. Red light, three trays, and the top reels hanging on a
   line to dry. The prints develop when you walk in. Under the red lamp they
   look red; your pointer is a torch that shows their real colours.
   Content: SITE.instagram (handle, blurb, reels)
   ========================================================================== */
import { THREE, mat, put, group, rod, box, rbox, cyl, ball, torus, plane, lathe, tube, bake, blob, paint, clamp, lerp, damp, smooth, inv, rng, Spring, glow, SANS } from "../kit.js";
import { beamCone } from "../props.js";
import { motes } from "../dust.js";

const TAU = Math.PI * 2, std = (color, roughness, metalness = 0, more = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more });
const HAND = "'Segoe Print','Bradley Hand','Comic Sans MS',cursive";

/* ---------- one print: photo, white border, and the likes written underneath ---------- */
const PW = 1.24, IW = 1.08, IH = (IW * 16) / 9, TOP = 0.08, PH = TOP + IH + 0.3;
const printTexture = (reel) => {
  const W = 760, k = W / PW, H = Math.round(PH * k), c = document.createElement("canvas"); c.width = W; c.height = H;
  const x = c.getContext("2d"), tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const ix = ((PW - IW) / 2) * k, iy = TOP * k, iw = IW * k, ih = IH * k;
  const draw = (img) => {
    x.fillStyle = "#f4f1e9"; x.fillRect(0, 0, W, H);
    if (img) { const s = Math.max(iw / img.naturalWidth, ih / img.naturalHeight), sw = iw / s, sh = ih / s; x.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, ix, iy, iw, ih); }
    x.fillStyle = "#19171a"; x.textBaseline = "alphabetic"; x.font = `700 86px ${HAND}`; x.fillText(reel.likes, ix + 74, H - 74);
    x.save(); x.translate(ix + 34, H - 104); x.scale(1.5, 1.5); x.beginPath(); x.moveTo(0, 14); x.bezierCurveTo(-26, -6, -14, -24, 0, -10); x.bezierCurveTo(14, -24, 26, -6, 0, 14); x.fillStyle = "#c8161d"; x.fill(); x.restore();
    x.fillStyle = "#4c484c"; x.font = `400 27px ${HAND}`; x.fillText(reel.audio, ix + 4, H - 26, iw - 8); tex.needsUpdate = true;
  };
  draw(); const img = new Image(); img.onload = () => draw(img); img.src = reel.cover; return tex;
};
const printVert = `
  float yy = 1. - uv.y, ph = uT * 1.15 + uP, zz = .055 * yy * sin( ph - yy * 2.2 ) + uCurl * yy * yy * yy + .02 * sin( uv.x * 3.14 ) * yy;`;
const paperPrint = (tex, phase) => {
  const U = { uDev: { value: 0 }, uT: { value: 0 }, uP: { value: phase }, uCurl: { value: 0.1 }, uBurn: { value: 0 } }, m = std(0xffffff, 0.42, 0, { map: tex, side: THREE.DoubleSide, envMapIntensity: 0.5 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float uT, uP, uCurl;")
      .replace("#include <beginnormal_vertex>", `${printVert}\nfloat dz = .055 * ( sin( ph - yy * 2.2 ) - yy * 2.2 * cos( ph - yy * 2.2 ) ) + 3. * uCurl * yy * yy;\nvec3 objectNormal = normalize( vec3( 0., dz / ${PH.toFixed(3)}, 1. ) );`)
      .replace("#include <begin_vertex>", "vec3 transformed = position; transformed.z += zz;");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uDev, uBurn;")
      .replace("#include <map_fragment>", `#include <map_fragment>
        vec3 c0 = diffuseColor.rgb; vec2 q = vMapUv; float l = sqrt( dot( c0, vec3( .3, .59, .11 ) ) );
        float blot = .09 * sin( q.x * 7. + sin( q.y * 5. ) * 2. ) * sin( q.y * 6. - q.x * 3. ) + .04 * sin( q.x * 23. + q.y * 17. );
        float a = smoothstep( 0., .5, uDev * 1.6 - .05 + blot * ( 1. - uDev ) - l * .85 );
        diffuseColor.rgb = mix( vec3( .84, .82, .77 ), mix( vec3( l * l ) * vec3( 1.03, .98, .9 ), c0, smoothstep( .45, 1., uDev ) ), a );
        if ( ! gl_FrontFacing ) diffuseColor.rgb = vec3( .8, .78, .73 );`);
  };
  return { m, U };
};

/* ---------- developer, stop bath, fixer: dark water that ripples ---------- */
const liquid = (parent, w, d, y, x, z, tint, tex) => {
  const U = { uT: { value: 0 }, uL: { value: 0 }, uS: { value: new THREE.Vector2(w, d) }, uC: { value: new THREE.Color(tint) }, tP: { value: tex }, uShow: { value: 0 }, uR: { value: [0, 1, 2].map(() => new THREE.Vector3(0, 0, -99)) } }, m = new THREE.Mesh(plane(w, d), new THREE.ShaderMaterial({
    uniforms: U, vertexShader: "varying vec2 vU; varying vec3 vW; void main(){ vU = uv; vec4 w = modelMatrix * vec4( position, 1. ); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `uniform float uT, uL, uShow; uniform vec2 uS; uniform vec3 uC, uR[3]; uniform sampler2D tP; varying vec2 vU; varying vec3 vW;
      void main(){
        vec2 p = ( vU - .5 ) * uS, g = .035 * vec2( cos( p.x * 7. + uT * 1.4 ) + cos( ( p.x + p.y ) * 9. - uT * 1.1 ), sin( p.y * 8. - uT * 1.2 ) + cos( ( p.x - p.y ) * 6. + uT ) );
        for ( int i = 0; i < 3; i++ ) { vec2 e = p - uR[i].xy; float r = length( e ) + .001, a = uT - uR[i].z, f = r - a * .75; g += e / r * sin( f * 42. ) * exp( - abs( f ) * 7. ) * exp( - a * 1.5 ) * .75; }
        vec3 n = normalize( vec3( - g.x, 1., g.y ) ), v = normalize( cameraPosition - vW ), r = reflect( - v, n ); float k = .16 + .84 * pow( 1. - max( dot( n, v ), 0. ), 3. );
        vec3 sky = vec3( 1.15, .05, .02 ) * ( .3 + .7 * smoothstep( .1, .8, r.y ) ) * ( .75 + .25 * sin( r.x * 9. ) ) + vec3( 9., 1.4, .5 ) * pow( max( dot( r, normalize( vec3( - .25, .62, - .2 ) ) ), 0. ), 90. );
        vec2 u = vec2( ( p.y + g.y * .16 ) / ( uS.y * .74 ) + .5, .5 + ( p.x + g.x * .16 ) / ( uS.x * .86 ) ); u = vec2( 1. - u.x, u.y ); vec3 c = uC;
        if ( uShow > 0. && u.x > 0. && u.x < 1. && u.y > 0. && u.y < 1. ) { vec3 t = texture2D( tP, u ).rgb; float l = sqrt( dot( t, vec3( .3, .59, .11 ) ) ), a = smoothstep( 0., .5, uShow * 1.6 - l * .85 ); c = mix( vec3( .8 ), vec3( l * l ), a ) * vec3( .5, .05, .03 ); }
        gl_FragColor = vec4( ( c * ( 1. - k ) + sky * k ) * uL, 1. );
      }` }));
  m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.userData.keep = true; parent.add(m); let at = 0;
  return { m, U, drop(px, pz) { U.uR.value[at].set(px, -pz, U.uT.value); at = (at + 1) % 3; } };
};

export const buildDarkroom = (world, { phone, tall, sound, act }) => {
  const g = new THREE.Group(), still = group(g), reels = window.SITE.instagram.reels, N = reels.length, r = rng(41);
  const STEP = tall ? 2.0 : 1.66, X0 = tall ? -(N - 1) * STEP * 0.5 : -0.62, X = (i) => X0 + i * STEP, LZ = -0.85, mid = X((N - 1) / 2);

  /* ===== the room: glossy tiles, a shelf of bottles, a clock ===== */
  const tiles = paint(512, 512, (c, w) => { c.fillStyle = "#5c5855"; c.fillRect(0, 0, w, w); for (let j = 0; j < 8; j++) for (let i = -1; i < 4; i++) { const v = 200 + r() * 34; c.fillStyle = `rgb(${v},${v - 4},${v - 9})`; c.fillRect(i * 128 + (j % 2) * 64 + 3, j * 64 + 3, 122, 58); } }, { repeat: [7.5, 3.4] });
  const bump = paint(512, 512, (c, w) => { c.fillStyle = "#000"; c.fillRect(0, 0, w, w); c.filter = "blur(2px)"; c.fillStyle = "#fff"; for (let j = 0; j < 8; j++) for (let i = -1; i < 4; i++) c.fillRect(i * 128 + (j % 2) * 64 + 5, j * 64 + 5, 118, 54); }, { srgb: false, repeat: [7.5, 3.4] });
  const wall = put(g, plane(24, 6.6), new THREE.MeshPhongMaterial({ color: 0xa39b95, map: tiles, bumpMap: bump, bumpScale: 1.6, specular: 0x4a4a4a, shininess: 46 }), [mid, 3.3, -3.6], [0, 0, 0], { cast: false });
  put(still, box(24, 0.16, 0.05), mat.black, [mid, 0.08, -3.56]);
  const amber = std(0x4a1c08, 0.12), milk = std(0xcfc9be, 0.35), lab = std(0xe9e4d8, 0.7), cap = std(0x17171a, 0.5);
  const jar = (x, y, z, h, w, m) => { put(still, lathe([[0, 0], [w, 0], [w, h * 0.66], [w * 0.92, h * 0.74], [w * 0.36, h * 0.86], [w * 0.36, h * 0.93], [0, h * 0.93]], 28), m, [x, y, z]); put(still, cyl(w * 0.42, w * 0.42, h * 0.1, 20), cap, [x, y + h * 0.95, z]); put(still, new THREE.CylinderGeometry(w * 1.012, w * 1.012, h * 0.3, 24, 1, true, -0.9, 1.8), lab, [x, y + h * 0.36, z], [0, 0, 0], { cast: false }); };
  for (const [y, a, b] of tall ? [[4.75, mid - 4.2, mid + 4.2]] : [[4.75, mid - 7.4, mid + 7.2]]) { put(still, box(b - a, 0.06, 0.5), mat.wood, [(a + b) / 2, y, -3.32]); for (let x = a + 0.4; x < b - 0.4; x += 0.42 + r() * 0.5) { const h = 0.42 + r() * 0.42; jar(x, y + 0.03, -3.34 + (r() - 0.5) * 0.08, h, 0.11 + r() * 0.09, r() < 0.62 ? amber : milk); } for (let x = a + 0.7; x < b; x += 2.2) put(still, box(0.05, 0.34, 0.4), mat.black, [x, y - 0.2, -3.38]); }
  // the clock shows your own time
  const clockX = tall ? mid + 1.4 : mid - 4.3, clockY = tall ? 5.9 : 3.35, clock = group(g, [clockX, clockY, -3.5], [0, 0, 0], true), face = paint(512, 512, (c) => { c.fillStyle = "#0c0b0b"; c.beginPath(); c.arc(256, 256, 254, 0, TAU); c.fill(); for (let i = 0; i < 60; i++) { c.save(); c.translate(256, 256); c.rotate((i / 60) * TAU); c.fillStyle = "#d9ffcf"; c.fillRect(-(i % 5 ? 2 : 6), -238, i % 5 ? 4 : 12, i % 5 ? 14 : 36); c.restore(); } c.fillStyle = "#d9ffcf"; c.font = `800 44px ${SANS}`; c.textAlign = "center"; c.fillText("FRAMEVERSEE", 256, 360, 240); });
  put(clock, cyl(0.56, 0.56, 0.12, 48), mat.black, [0, 0, 0], [Math.PI / 2, 0, 0]); const dial = put(clock, new THREE.CircleGeometry(0.52, 48), new THREE.MeshBasicMaterial({ map: face, color: 0x000000 }), [0, 0, 0.063], [0, 0, 0], { cast: false }); dial.userData.keep = true;
  const hands = [[0.27, 0.036], [0.4, 0.026], [0.43, 0.01]].map(([h, w], i) => { const p = group(clock, [0, 0, 0.07 + i * 0.006], [0, 0, 0], true), m = put(p, plane(w, h), new THREE.MeshBasicMaterial({ color: 0x000000 }), [0, h / 2 - 0.04, 0], [0, 0, 0], { cast: false }); return { p, m }; }); bake(clock);

  /* ===== the bench with three trays ===== */
  const BX0 = tall ? X(0) - 2.4 : X(0) - 1.5, BX1 = tall ? X(N - 1) + 2.4 : X(N - 1) + 2.1, BW = BX1 - BX0, BX = (BX0 + BX1) / 2, BY = 0.95, BZ = 0.42;
  put(still, rbox(BW, 0.07, 1.36, 0.015, 1), std(0x5a4030, 0.5), [BX, BY - 0.035, BZ]); put(still, box(BW - 0.16, 0.2, 1.2), mat.black, [BX, BY - 0.17, BZ]);
  for (let x = BX0 + 0.2; x <= BX1 - 0.1; x += (BW - 0.4) / 4) for (const z of [-0.56, 0.56]) put(still, box(0.09, BY - 0.07, 0.09), mat.black, [x, (BY - 0.07) / 2, BZ + z]);
  put(still, box(BW - 0.3, 0.04, 1.1), mat.wood, [BX, 0.26, BZ]); for (let i = 0; i < (tall ? 7 : 9); i++) { const x = BX0 + 0.5 + r() * (BW - 1); r() < 0.5 ? jar(x, 0.28, BZ + 0.2 + r() * 0.2, 0.34 + r() * 0.14, 0.12, r() < 0.5 ? amber : milk) : put(still, rbox(0.42, 0.12 + r() * 0.14, 0.32, 0.01, 1), r() < 0.5 ? mat.yellow : mat.red, [x, 0.35, BZ + 0.25], [0, r() - 0.5, 0]); }
  const TW = 1.52, TD = 1.02, TH = 0.15, tx = tall ? [0, 1, 2].map((i) => X(i) + STEP / 2) : [-1, 0, 1].map((i) => BX - 0.72 + i * 1.72), tray = [0xe8e4da, 0xc4201c, 0x55585e];
  const covers = reels.map((q) => printTexture(q)), baths = tx.map((x, i) => {
    const m = std(tray[i], 0.32); put(still, rbox(TW, 0.03, TD, 0.012, 1), m, [x, BY + 0.016, BZ]);
    for (const s of [-1, 1]) { put(still, rbox(TW, TH, 0.035, 0.014, 1), m, [x, BY + TH / 2, BZ + (s * TD) / 2]); put(still, rbox(0.035, TH, TD, 0.014, 1), m, [x + (s * TW) / 2, BY + TH / 2, BZ]); }
    put(still, rbox(0.2, 0.03, 0.16, 0.012, 1), m, [x - TW / 2 - 0.05, BY + TH - 0.012, BZ + TD * 0.36]);
    rod(still, [x + 0.36, BY + 0.19, BZ - 0.5], [x + 0.06, BY + 0.12, BZ + 0.2], 0.013, mat.steel, 8); rod(still, [x + 0.42, BY + 0.19, BZ - 0.48], [x + 0.08, BY + 0.12, BZ + 0.2], 0.013, mat.steel, 8);
    return { x, ...liquid(g, TW - 0.05, TD - 0.05, BY + TH * 0.66, x, BZ, ["#200605", "#1a0403", "#150708"][i], covers[(i + 1) % N]) };
  });
  // the enlarger at the end of the bench
  if (!tall) { const ex = BX0 - 0.95, ez = -0.5; put(still, box(1.0, 0.82, 0.9), mat.black, [ex, 0.41, ez]); put(still, rbox(1.02, 0.07, 0.94, 0.012, 1), mat.wood, [ex, 0.86, ez]); rod(still, [ex, 0.88, ez - 0.36], [ex, 3.0, ez - 0.36], 0.045, mat.steel, 18); put(still, rbox(0.2, 0.2, 0.34, 0.03, 2), mat.gun, [ex, 2.42, ez - 0.28]); put(still, lathe([[0, 0], [0.2, 0], [0.23, 0.08], [0.23, 0.42], [0.12, 0.6], [0, 0.62]], 30), mat.black, [ex, 2.34, ez]); for (let i = 0; i < 5; i++) put(still, cyl(0.17 - i * 0.017, 0.17 - i * 0.017, 0.045, 4), i % 2 ? mat.rubber : mat.dark, [ex, 2.3 - i * 0.05, ez], [0, 0.785, 0]); put(still, cyl(0.06, 0.07, 0.12, 24), mat.steel, [ex, 2.02, ez]); put(still, ball(0.045, 14), mat.yellow, [ex + 0.13, 2.42, ez - 0.28]); }
  bake(still);

  /* ===== the line and the prints ===== */
  const LY = 4.12, sag = (x) => LY - 0.16 + Math.pow((x - mid) / (tall ? 5 : 6), 2) * 0.16, LA = mid - (tall ? 6 : 8), LB = mid + (tall ? 6 : 8), pts = []; for (let i = 0; i <= 24; i++) { const x = lerp(LA, LB, i / 24); pts.push([x, sag(x), LZ]); }
  put(g, tube(pts, 0.011, 80, 6), mat.steel);
  const peg = (h, x) => { const b = group(h, [x, 0.02, 0.01]); for (const z of [-0.018, 0.018]) put(b, rbox(0.05, 0.19, 0.02, 0.005, 1), mat.wood, [0, 0, z], [z * 3, 0, 0]); put(b, torus(0.022, 0.006, 12, 6), mat.steel, [0, 0.01, 0], [0, Math.PI / 2, 0]); };
  const prints = reels.map((reel, i) => {
    const h = group(g, [X(i), sag(X(i)) - 0.03, LZ], [0, 0, 0], true), s = paperPrint(covers[i], i * 1.9), geo = plane(PW, PH, 6, 22); geo.translate(0, -PH / 2 + 0.03, 0);
    const m = put(h, geo, s.m); m.userData.keep = true; peg(h, -PW * 0.36); peg(h, PW * 0.36); bake(h);
    return { h, m, U: s.U, reel, dev: 0, wait: 0, swing: new Spring(26, 1.7), turn: new Spring(40, 3.4) };
  });
  // strips of negatives between the prints and in front of the lens
  const neg = paint(128, 1024, (c, w, h) => { c.fillStyle = "#3a1206"; c.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) { const q = c.createLinearGradient(0, i * 128, w, i * 128 + 128); q.addColorStop(0, `hsl(${18 + r() * 24} 80% ${26 + r() * 26}%)`); q.addColorStop(1, `hsl(${8 + r() * 20} 70% ${12 + r() * 18}%)`); c.fillStyle = q; c.fillRect(20, i * 128 + 6, w - 40, 116); c.fillStyle = `rgba(20,4,0,${0.4 + r() * 0.3})`; c.beginPath(); c.arc(30 + r() * 60, i * 128 + 70, 14 + r() * 22, 0, TAU); c.fill(); } c.fillStyle = "#ffcf9a"; for (let i = 0; i < 64; i++) for (const x of [5, w - 14]) c.fillRect(x, i * 16 + 4, 9, 8); });
  const strips = (tall ? [X(0) - 1.05, X(1) + 1.0, X(3) + 1.05] : [X(0) - 0.98, X(3) + 1.0, X(3) + 1.32]).map((x, i) => { const L = 2.2 + (i % 2) * 0.5, h = group(g, [x, sag(x) - 0.02, LZ + 0.02], [0, 0, 0], true), p = plane(0.24, L, 1, 26), a = p.attributes.position; for (let k = 0; k < a.count; k++) { const y = L / 2 - a.getY(k), u = y / L; a.setY(k, -y); a.setX(k, a.getX(k) * Math.cos(u * 0.8 * (i % 2 ? 1 : -1))); a.setZ(k, a.getX(k) * 0.5 * u + Math.sin(u * 5 + i) * 0.05); } p.computeVertexNormals(); const m = put(h, p, std(0xffffff, 0.18, 0, { map: neg, side: THREE.DoubleSide })); m.userData.keep = true; put(h, rbox(0.12, 0.06, 0.05, 0.01, 1), mat.steel); bake(h); return { h, q: i * 2.1 }; });

  /* ===== the safelight ===== */
  const LX = tall ? mid - 0.2 : mid - 3.05, lampH = tall ? 5.6 : 4.75, safe = group(g, [LX, lampH, 0.35], [0, 0, 0], true), sb = group(safe);
  put(sb, lathe([[0.05, 0.34], [0.12, 0.3], [0.2, 0.16], [0.44, 0.0], [0.46, -0.04], [0.42, -0.04], [0.17, 0.12], [0, 0.14]], 44), std(0x1c1c1f, 0.35, 0, { side: THREE.DoubleSide })); rod(sb, [0, 0.3, 0], [0, 5, 0], 0.012, mat.rubber, 6, { cast: false }); bake(sb);
  const bulb = put(safe, ball(0.17, 24), glow("#ff2412", 0), [0, 0.02, 0], [0, 0, 0], { cast: false }); bulb.userData.keep = true; const shaft = beamCone(safe, 0.36, 2.7, 5.2, 0xff2410); shaft.rotation.x = Math.PI / 2; shaft.position.y = -0.04;
  const air = motes(g, [12, 5, 5], [mid, 2.6, 0.6], phone ? 50 : 130, 0.4);

  const A = 0.26, B = 0.86, uOf = (i) => lerp(A, B, N > 1 ? i / (N - 1) : 0), s = { level: 0, cur: -1, white: 0, aim: new THREE.Vector3(mid, 3, LZ), sway: new Spring(9, 0.8) }, v = new THREE.Vector3();
  const fog = () => prints.forEach((p, i) => { p.dev = 0; p.wait = 0.5 + i * 0.35; });      // white light ruins the paper: start again
  const api = {
    group: g, len: 36, prints, baths, uOf, s, fadeOut: 0.92, z: 0,
    keys: tall
      ? [{ u: 0.1, p: [X(0) - 1.2, 2.9, 10.6], q: [X(0) + 0.6, 2.6, LZ], f: 46, a: 0.2 }, ...prints.map((_, i) => ({ u: uOf(i), p: [X(i) + 0.12, 2.75, 5.9], q: [X(i), 1.95, LZ], f: 46, a: 0.3, hold: true })), { u: 0.985, p: [X(N - 1) + 1.05, 3.0, 0.7], q: [X(N - 1) + 1.05, 3.0, -8], f: 46, a: 0.05 }]
      : [{ u: 0.1, p: [mid - 4.4, 2.0, 10.4], q: [mid - 0.9, 2.4, LZ], f: 40, a: 0.3 }, { u: 0.34, p: [mid - 1.9, 3.2, 8.9], q: [mid - 0.5, 2.34, LZ], f: 38, a: 0.22 }, { u: 0.82, p: [mid + 0.9, 3.6, 8.2], q: [mid - 0.36, 2.4, LZ], f: 38, a: 0.24 }, { u: 0.985, p: [mid, 3.0, 0.6], q: [mid, 3.0, -8], f: 42, a: 0.05 }],
    rig: (p, kx, t, st) => {
      const cam = world.camera, live = st && st.phase === "on" && st.ptr.in && !tall;
      if (live) { v.set(st.ptr.sx, -st.ptr.sy, 0.5).unproject(cam).sub(cam.position); const k = (LZ + api.z - cam.position.z) / (v.z || -1); s.to = [clamp(cam.position.x + v.x * k, mid - 7, mid + 6), clamp(cam.position.y + v.y * k, 0.4, 5.6)]; }
      else s.to = tall ? [X(clamp((p - A) / (B - A)) * (N - 1)), 2.95] : [mid + Math.sin(t * 0.55) * STEP * 1.6, 3.0 + Math.sin(t * 0.83) * 0.25];
      const w = s.white, c = Math.sin(t * 0.7) * 0.05;
      return {
        key: ["#fff0da", (tall ? 104 : 150) * (1 + w * 0.6), [s.aim.x * 0.35 + mid * 0.65 + 0.9, 3.7, 8.4], [s.aim.x, s.aim.y, LZ], tall ? 0.2 : 0.165, 0.85],
        fill: [w > 0.5 ? "#fff3e0" : "#ff1a08", 34 + w * 90, [LX + 0.4 + c, lampH + 0.2, 2.6], [mid, 1.5, -1.4], 1.05], rimL: ["#ff1405", 24, [mid - 7.5, 3.4, 3.2], [mid, 2.4, -1.2]], rimR: ["#ff1a06", 28, [mid + 7.5, 4.6, 2.2], [mid + 0.4, 2.0, -1.6]],
        sky: 0.24 + w, skyC: w > 0.5 ? ["#ffffff", "#998877"] : ["#ff2814", "#3a0502"], env: 0.05 + w * 0.3, bg: 0x070102, fog: [16, 40], sat: 1.1, contrast: 1.08, gain: [1, 1, 1], lift: [0.012, 0, 0], bloom: 0.55, vig: 0.62,
      };
    },
    focusAt: (p) => (tall && p > 0.2 && p < 0.9 ? prints[clamp(Math.round(((p - A) / (B - A)) * (N - 1)), 0, N - 1)].h : null),
    recAt: (p) => (tall ? (p > 0.2 && p < 0.92 ? [X(clamp(Math.round(((p - A) / (B - A)) * (N - 1)), 0, N - 1)) + 0.98, BY, BZ + 0.42, -0.3] : [p < 0.5 ? X(0) + 1.2 : X(N - 1) + 2, 0, 3.4, -0.3]) : p > 0.94 ? [mid + 1.4, 0, 2.6, 2.8] : [X(N - 1) + 1.14, BY, BZ + 0.2, -0.5]), recScale: (p) => (p > 0.08 && p < 0.94 ? (tall ? 0.5 : 0.72) : 1),
    picks: [
      ...prints.map((p) => ({ obj: p.m, label: "Open reel", hover(hit) { p.swing.v += 0.9; p.turn.v += hit && hit.uv ? (hit.uv.x - 0.5) * 2.4 : 0.6; sound.paper(); }, click() { p.swing.v += 2.4; window.open(p.reel.url, "_blank", "noopener"); } })),
      ...baths.map((b) => ({ obj: b.m, label: "Splash", move(hit) { if (performance.now() - (b.at || 0) > 260) { b.at = performance.now(); b.drop(hit.point.x - b.x, hit.point.z - api.z - BZ); } }, click(hit) { b.drop(hit.point.x - b.x, hit.point.z - api.z - BZ); sound.drop(); act.startle(); } })),
      { obj: safe, label: "Do not touch", hover() { s.sway.v += 0.5; }, click() { s.whiteTo = 1; s.whiteT = 0.75; sound.click(); act.flash(0.7); fog(); act.startle(); s.sway.v += 1.2; } },
    ],
    update(t, dt, H, level, p) {
      s.level = level; s.aim.x = damp(s.aim.x, s.to ? s.to[0] : mid, 7, dt); s.aim.y = damp(s.aim.y, s.to ? s.to[1] : 3, 7, dt);
      if (s.whiteT > 0) { s.whiteT -= dt; if (s.whiteT <= 0) { s.whiteTo = 0; sound.click(); } } s.white = damp(s.white, s.whiteTo || 0, 22, dt);
      wall.visible = p < 0.9 || level > 0.004;
      safe.rotation.z = s.sway.step(dt) * 0.5 + Math.sin(t * 0.9) * 0.012; bulb.material.color.set(s.white > 0.5 ? "#fff4e0" : "#ff2412").multiplyScalar(level * 8); shaft.visible = level > 0.02; shaft.material.uniforms.uK.value = 0.15 * level; shaft.material.uniforms.uC.value.set(s.white > 0.5 ? "#ffeed8" : "#ff2410");
      prints.forEach((q, i) => {
        const seen = tall ? p > uOf(i) - 0.12 : p > 0.1 + i * 0.035; if (p < 0.04) { q.dev = 0; q.wait = 0; } else if (seen && level > 0.3) { q.wait -= dt; if (q.wait <= 0) q.dev = Math.min(1, q.dev + dt * 0.34); }
        q.U.uDev.value = smooth(q.dev); q.U.uT.value = t; q.h.rotation.x = q.swing.step(dt) * 0.16; q.h.rotation.y = q.turn.step(dt) * 0.1 + Math.sin(t * 0.5 + i * 2) * 0.03;
      });
      strips.forEach((q) => { q.h.rotation.y = Math.sin(t * 0.6 + q.q) * 0.5; q.h.rotation.z = Math.sin(t * 0.8 + q.q) * 0.025; });
      baths.forEach((b, i) => { b.U.uT.value = t; b.U.uL.value = level * (1 + s.white); b.U.uShow.value = i ? 0 : (t * 0.09) % 1.25; if (Math.floor(t * 0.4 + i * 0.37) !== b.n) { b.n = Math.floor(t * 0.4 + i * 0.37); b.drop((r() - 0.5) * 1.1, (r() - 0.5) * 0.7); } });
      dial.material.color.setScalar(level * 0.75); const now = new Date(), S = now.getSeconds() + now.getMilliseconds() / 1000, M = now.getMinutes() + S / 60, HH = (now.getHours() % 12) + M / 60; [HH / 12, M / 60, Math.floor(S) / 60].forEach((k, i) => { hands[i].p.rotation.z = -k * TAU; hands[i].m.material.color.set(i === 2 ? "#ff3a22" : "#d9ffcf").multiplyScalar(level * (i === 2 ? 1.4 : 1)); });
      air.update(t, level * 0.8, H);
    },
  };
  return api;
};
