/* ==========================================================================
   The camera side of the 3D set: renderer, soft shadows, lights, and a small
   "film" pipeline (focus blur, glow, colour grade, lens effects, grain).
   The 3D is drawn a little smaller than the screen, each frame shifted by a
   fraction of a pixel, and the last frames together build the picture in the
   screen's full resolution. A slower machine gets fewer pixels per frame, not
   a blurry picture.
   ========================================================================== */
import { THREE, clamp, lerp, damp, box, plane } from "./kit.js";

/* ---------- soft shadows: blurrier the further a thing is from its shadow ---------- */
const HARD = "shadow = texture2DCompare( shadowMap, shadowCoord.xy, shadowCoord.z );";
const SOFT = `
  float sA = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) + floor( fract( shadowRadius ) * 100. + .5 ) * .61803399 ) * 6.2831853;      // other samples each frame: the hundredths of the radius count the frames
  vec2 sPx = shadowRadius / shadowMapSize;
  float sZ = 45. / ( 46. - shadowCoord.z * 45. ), sB = 0., sN = 0.;
  for ( int i = 0; i < 6; i ++ ) {
    float t = float( i ) * 2.39996323 + sA, r = sqrt( ( float( i ) + .5 ) / 6. );
    float d = unpackRGBAToDepth( textureLod( shadowMap, shadowCoord.xy + vec2( cos( t ), sin( t ) ) * r * sPx, 0. ) );
    if ( d < shadowCoord.z ) { sB += 45. / ( 46. - d * 45. ); sN += 1.; }
  }
  if ( sN > 0. ) {
    float w = clamp( ( sZ - sB / sN ) * .55, .12, 1. ), s = 0.;
    for ( int i = 0; i < 12; i ++ ) {
      float t = float( i ) * 2.39996323 + sA, r = sqrt( ( float( i ) + .5 ) / 12. );
      s += step( shadowCoord.z, unpackRGBAToDepth( textureLod( shadowMap, shadowCoord.xy + vec2( cos( t ), sin( t ) ) * r * w * sPx, 0. ) ) );
    }
    shadow = s / 12.;
  }`;
if (THREE.ShaderChunk.shadowmap_pars_fragment.includes(HARD)) THREE.ShaderChunk.shadowmap_pars_fragment = THREE.ShaderChunk.shadowmap_pars_fragment.replace(HARD, SOFT);
// lamps that do not reach a pixel cost nothing there: no shadow lookup, no shading
{
  const C = THREE.ShaderChunk, at = C.lights_fragment_begin.indexOf("NUM_SPOT_LIGHTS > 0"), head = C.lights_fragment_begin.slice(0, at), tail = C.lights_fragment_begin.slice(at);
  if (at > 0) C.lights_fragment_begin = head + tail
    .replace(/directLight\.color \*= \( directLight\.visible && receiveShadow \) \? (getShadow\( spotShadowMap[^;]*?\)) : 1\.0;/, "directLight.visible = directLight.visible && dot( geometryNormal, directLight.direction ) > 0.;\nif ( directLight.visible && receiveShadow ) directLight.color *= $1;")
    .replace("RE_Direct( directLight,", "if ( directLight.visible ) RE_Direct( directLight,");
}
{ const C = THREE.ShaderChunk; C.map_fragment = C.map_fragment.replace("texture2D( map, vMapUv )", "texture2D( map, vMapUv, - .7 )"); }
export const SHADOW_NEAR = 1, SHADOW_FAR = 46;

/* ---------- full-screen passes ---------- */
const VERT = "varying vec2 vUv; void main(){ vUv = position.xy * .5 + .5; gl_Position = vec4( position.xy, 0., 1. ); }";
const tri = new THREE.BufferGeometry();
tri.setAttribute("position", new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const pass = (uniforms, fragmentShader, defines = {}) => new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: "varying vec2 vUv;\n" + fragmentShader, defines, depthTest: false, depthWrite: false, toneMapped: false });

const HALF = `
  uniform sampler2D tScene, tDepth; uniform vec2 uPx; uniform vec2 uClip; uniform float uFocus, uAp;
  void main(){
    vec3 c = vec3( 0. ); float d = 1.;                       // the nearest thing around the pixel decides, or the colour of a sharp edge gets smeared over the blur behind it
    for ( int i = 0; i < 4; i ++ ) { vec2 o = uPx * ( vec2( float( i & 1 ), float( i >> 1 ) ) - .5 ); c += min( texture2D( tScene, vUv + o ).rgb, vec3( 14. ) ); d = min( d, min( texture2D( tDepth, vUv + o ).r, texture2D( tDepth, vUv + o * 3. ).r ) ); }
    float z = uClip.x * uClip.y / ( uClip.y - d * ( uClip.y - uClip.x ) );
    gl_FragColor = vec4( c * .25, clamp( ( z - uFocus ) / z * uAp, -1., 1. ) );
  }`;
const BOKEH = `
  uniform sampler2D tHalf; uniform vec2 uR;
  void main(){
    vec4 c = texture2D( tHalf, vUv ); vec3 s = c.rgb; float w = 1., own = abs( c.a ), cover = own;
    float a = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) ) * 6.2831853; vec2 S = vec2( textureSize( tHalf, 0 ) );
    for ( int i = 0; i < TAPS; i ++ ) {
      float r = sqrt( ( float( i ) + .5 ) / float( TAPS ) ), t = float( i ) * 2.39996323 + a;
      vec4 q = texelFetch( tHalf, ivec2( clamp( vUv + vec2( cos( t ), sin( t ) ) * r * uR, 0., .9999 ) * S ), 0 );       // exact pixels: blending would mix colour and distance of two different things
      float reach = q.a < 0. ? - q.a : min( q.a, own + .06 ), k = smoothstep( r - .22, r + .04, reach );   // things behind never bleed over something sharp in front
      s += q.rgb * k; w += k; if ( q.a < 0. ) cover = max( cover, - q.a * k );
    }
    gl_FragColor = vec4( s / w, smoothstep( .05, .32, cover ) );
  }`;
const BRIGHT = `uniform sampler2D tHalf; uniform vec2 uPx;
  void main(){ vec3 c = vec3( 0. ); for ( int i = 0; i < 4; i ++ ) c += texture2D( tHalf, vUv + uPx * ( vec2( float( i & 1 ), float( i >> 1 ) ) * 2. - 1. ) ).rgb * .25;
    float l = max( c.r, max( c.g, c.b ) ); gl_FragColor = vec4( c * smoothstep( 1.15, 2.6, l ), 1. ); }`;
const BLUR = `uniform sampler2D tMap; uniform vec2 uDir;
  void main(){ vec3 c = texture2D( tMap, vUv ).rgb * .196; 
    c += ( texture2D( tMap, vUv + uDir * 1.41 ).rgb + texture2D( tMap, vUv - uDir * 1.41 ).rgb ) * .2969;
    c += ( texture2D( tMap, vUv + uDir * 3.29 ).rgb + texture2D( tMap, vUv - uDir * 3.29 ).rgb ) * .0945;
    c += ( texture2D( tMap, vUv + uDir * 5.18 ).rgb + texture2D( tMap, vUv - uDir * 5.18 ).rgb ) * .0104; gl_FragColor = vec4( c, 1. ); }`;
// the full-size picture keeps its colours squashed ( c / ( 1 + brightest ) ), so a bright lamp cannot sparkle
const SQUASH = `
  vec3 squash( vec3 c ) { return c / ( 1. + max( c.r, max( c.g, c.b ) ) ); }
  vec3 unsquash( vec3 c ) { return c / max( 1. - max( c.r, max( c.g, c.b ) ), .004 ); }`;
const FILM = SQUASH + `
  uniform sampler2D tScene, tBokeh, tB1, tB2, tB3; uniform vec2 uRes; uniform float uTime, uExposure, uDof, uBloom, uWarp, uSplit, uVig, uGrain, uSat, uContrast, uFlash, uFade, uAspect, uSharp;
  uniform vec2 uOff;
  uniform vec3 uLift, uGain;
  vec3 tone( vec3 c ) {                                     // keeps the yellow yellow in bright light
    float x = min( c.r, min( c.g, c.b ) ), o = x < .08 ? x - 6.25 * x * x : .04; c -= o;
    float p = max( c.r, max( c.g, c.b ) ); if ( p < .76 ) return c;
    float d = .24, n = 1. - d * d / ( p + d - .76 ); c *= n / p;
    return mix( c, vec3( n ), 1. - 1. / ( .15 * ( p - n ) + 1. ) );
  }
  float hash( vec2 p ) { vec3 q = fract( vec3( p.xyx ) * .1031 ); q += dot( q, q.yzx + 33.33 ); return fract( ( q.x + q.y ) * q.z ); }
  vec3 look( vec2 uv ) { return unsquash( texture2D( tScene, uv ).rgb ); }
  void main(){
    vec2 c = vUv - .5; float r2 = dot( c * vec2( uAspect, 1. ), c * vec2( uAspect, 1. ) );
    vec2 uv = .5 + c * ( 1. - uWarp * ( .55 - r2 ) );
    vec2 s = c * r2 * uSplit * .6;                           // coloured fringes only towards the corners
    vec3 col = uSplit > .0004 ? vec3( look( uv + s ).r, look( uv ).g, look( uv - s ).b ) : look( uv );
    vec2 e = 1. / uRes; vec3 m = texture2D( tScene, uv ).rgb, n = texture2D( tScene, uv + vec2( 0., e.y ) ).rgb, t = texture2D( tScene, uv - vec2( 0., e.y ) ).rgb, l4 = texture2D( tScene, uv - vec2( e.x, 0. ) ).rgb, r4 = texture2D( tScene, uv + vec2( e.x, 0. ) ).rgb;
    vec3 d = clamp( m + ( m - ( n + t + l4 + r4 ) * .25 ) * uSharp, min( m, min( min( n, t ), min( l4, r4 ) ) ), max( m, max( max( n, t ), max( l4, r4 ) ) ) );      // crisper detail, never brighter or darker than the pixels around it, so no halos
    col += unsquash( d ) - unsquash( m );
    if ( uDof > 0. ) {                                      // four reads side by side melt the grain of the focus blur
      vec2 h = 1. / vec2( textureSize( tBokeh, 0 ) ), o = uv + uOff; vec4 b = .25 * ( texture2D( tBokeh, o + h * vec2( .9, .4 ) ) + texture2D( tBokeh, o + h * vec2( - .4, .9 ) ) + texture2D( tBokeh, o + h * vec2( - .9, - .4 ) ) + texture2D( tBokeh, o + h * vec2( .4, - .9 ) ) );
      col = mix( col, b.rgb, b.a * uDof );
    }
    col += ( texture2D( tB1, uv ).rgb * .5 + texture2D( tB2, uv ).rgb * .6 + texture2D( tB3, uv ).rgb * .7 ) * uBloom;
    col *= uExposure * uGain; col += uLift * ( 1. - smoothstep( 0., .6, max( col.r, max( col.g, col.b ) ) ) );
    col = tone( max( col, 0. ) );
    float l = dot( col, vec3( .2126, .7152, .0722 ) ); col = mix( vec3( l ), col, uSat );
    col = mix( vec3( .18 ), max( col, 1e-5 ), uContrast ); col = max( col, 0. );
    col *= 1. - uVig * smoothstep( .16, .95, r2 );
    col = mix( col, vec3( 1. ), uFlash ); col *= uFade;
    col = mix( col * 12.92, 1.055 * pow( col, vec3( 1. / 2.4 ) ) - .055, step( .0031308, col ) );
    col += ( hash( gl_FragCoord.xy + fract( uTime ) * 917. ) - .5 ) * uGrain * ( 1. - .55 * l );
    gl_FragColor = vec4( col, 1. );
  }`;
// builds the full-size picture: this frame's samples go where they belong, the rest comes from the frames before,
// moved along with the camera. A colour that no longer fits what is there now is pulled back, so nothing drags behind.
// Alpha counts the samples so far.
const RESOLVE = SQUASH + `
  uniform sampler2D tScene, tDepth, tPast; uniform mat4 uBack; uniform vec2 uIn, uOut, uJit; uniform float uFresh;
  vec3 ycc( vec3 c ) { return vec3( dot( c, vec3( .25, .5, .25 ) ), .5 * ( c.r - c.b ), dot( c, vec3( - .25, .5, - .25 ) ) ); }
  vec3 rgb( vec3 c ) { float t = c.x - c.z; return vec3( t + c.y, c.x + c.z, t - c.y ); }
  vec4 past( vec2 uv ) {                                    // sharper than plain blending, or a moving picture would get softer with every frame
    vec2 p = uv * uOut, b = floor( p - .5 ) + .5, f = p - b, w0 = f * ( - .5 + f * ( 1. - .5 * f ) ), w1 = 1. + f * f * ( - 2.5 + 1.5 * f ), w2 = f * ( .5 + f * ( 2. - 1.5 * f ) ), w3 = f * f * ( - .5 + .5 * f ), w = w1 + w2;
    vec2 m = ( b + w2 / w ) / uOut, l = ( b - 1. ) / uOut, r = ( b + 2. ) / uOut; vec4 c = texture2D( tPast, m );
    float k0 = w.x * w.y, k1 = w.x * w0.y, k2 = w0.x * w.y, k3 = w3.x * w.y, k4 = w.x * w3.y;
    vec3 s = c.rgb * k0 + texture2D( tPast, vec2( m.x, l.y ) ).rgb * k1 + texture2D( tPast, vec2( l.x, m.y ) ).rgb * k2 + texture2D( tPast, vec2( r.x, m.y ) ).rgb * k3 + texture2D( tPast, vec2( m.x, r.y ) ).rgb * k4;
    return vec4( clamp( s / ( k0 + k1 + k2 + k3 + k4 ), 0., .996 ), c.a );
  }
  void main(){
    vec2 pos = vUv * uIn + uJit, up = uOut / uIn, base = floor( pos ); ivec2 top = ivec2( uIn ) - 1;
    vec3 sum = vec3( 0. ), soft = vec3( 0. ), lo = vec3( 9. ), hi = vec3( - 9. ), m1 = vec3( 0. ), m2 = vec3( 0. ); float w = 0., ws = 0., near = 1.;
    for ( int i = 0; i < 9; i ++ ) {
      vec2 o = vec2( float( i % 3 ), float( i / 3 ) ) - 1., d = base + o + .5 - pos; ivec2 q = clamp( ivec2( base + o ), ivec2( 0 ), top );
      vec3 c = ycc( squash( max( texelFetch( tScene, q, 0 ).rgb, 0. ) ) ); near = min( near, texelFetch( tDepth, q, 0 ).r );
      float k = exp( - 2.3 * dot( d * up, d * up ) ) + 1e-6, ks = exp( - 1.6 * dot( d, d ) ); sum += c * k; w += k; soft += c * ks; ws += ks;
      lo = min( lo, c ); hi = max( hi, c ); m1 += c; m2 += c * c;
    }
    vec3 now = sum / w; soft /= ws; w = clamp( w, .015, 1. );
    vec4 p = uBack * vec4( vUv * 2. - 1., near * 2. - 1., 1. ); vec2 was = p.xy / p.w * .5 + .5; float moved = length( ( was - vUv ) * uOut );
    if ( uFresh > .5 || p.w <= 0. || was.x < 0. || was.y < 0. || was.x > 1. || was.y > 1. ) { gl_FragColor = vec4( rgb( soft ), .25 / 64. ); return; }
    vec4 h = past( was ); vec3 old = ycc( h.rgb ), mid = m1 / 9., dev = sqrt( max( m2 / 9. - mid * mid, 0. ) ) * 1.3; float run = smoothstep( .3, 3., moved );
    lo = mix( lo, max( lo, mid - dev ), run ); hi = mix( hi, min( hi, mid + dev ), run ); vec3 fit = clamp( old, lo, hi );
    // things that move on their own (a film strip, a video, Rec): the soft picture then differs from the soft picture before, by more than fine detail can explain
    vec2 e = 1. / uIn; vec3 ago = h.rgb * .5 + .125 * ( texture2D( tPast, was + vec2( e.x, 0. ) ).rgb + texture2D( tPast, was - vec2( e.x, 0. ) ).rgb + texture2D( tPast, was + vec2( 0., e.y ) ).rgb + texture2D( tPast, was - vec2( 0., e.y ) ).rgb );
    vec3 gap = abs( ycc( ago ) - soft ), fine = sqrt( max( m2 / 9. - mid * mid, 0. ) ); float own = smoothstep( .42, .95, ( gap.x + gap.y + gap.z ) / ( fine.x + fine.y + fine.z + .012 ) );
    float off = max( clamp( length( fit - old ) * 6. - .25, 0., 1. ) * .8, own * .93 ), n = min( h.a * 64., mix( 14., 6., run ) ) * ( 1. - off );
    if ( n < 1. ) now = mix( soft, now, max( w, n ) );      // hardly anything known here yet: rather soft than blocky
    n += w; gl_FragColor = vec4( clamp( rgb( mix( fit, now, w / n ) ), 0., .996 ), n / 64. );
  }`;

/* ---------- world ---------- */
export const createWorld = (canvas, { phone = false } = {}) => {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.BasicShadowMap;
  renderer.info.autoReset = false;
  renderer.debug.checkShaderErrors = /[?&]debug/.test(location.search);                                    // the check makes the page wait for the graphics chip once per shader

  const scene = new THREE.Scene(); scene.background = new THREE.Color(0x050506);
  const fog = (scene.fog = new THREE.Fog(0x050506, 16, 46));
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 90);

  // reflections: a dark room with a few big studio softboxes, only seen mirrored in shiny things
  const room = new THREE.Scene();
  room.add(new THREE.Mesh(box(24, 14, 24), new THREE.MeshBasicMaterial({ color: 0x0c0c0e, side: THREE.BackSide })));
  const panel = (w, h, x, y, z, k, tint = 0xffffff) => { const m = new THREE.Mesh(plane(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m); };
  panel(9, 5, -3, 6.6, 1, 7); panel(3, 9, -11, 1.5, 3, 5); panel(1.2, 10, 11, 1, 1, 9); panel(6, 1, 4, 3, 11, 3.5); panel(14, 2, 0, -1, -11, 1.1);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(room, 0.02).texture; scene.environmentIntensity = 0.5;

  // one set of lights that travels from stage to stage
  const spot = (intensity, angle, penumbra, shadow, radius) => {
    const l = new THREE.SpotLight(0xffffff, intensity, 0, angle, penumbra, 1.6);
    if (shadow) { l.castShadow = true; l.shadow.mapSize.set(shadow, shadow); l.shadow.camera.near = SHADOW_NEAR; l.shadow.camera.far = SHADOW_FAR; l.shadow.bias = -0.0006; l.shadow.normalBias = 0.02; l.shadow.radius = radius; }
    scene.add(l, l.target);
    return l;
  };
  const lights = {
    key: spot(0, 0.72, 0.7, phone ? 1024 : 1344, phone ? 14 : 20),
    beam: spot(0, 0.3, 0.55, phone ? 512 : 1024, phone ? 6 : 12),
    fill: spot(0, 1.0, 1), rimL: spot(0, 0.8, 0.8), rimR: spot(0, 0.8, 0.8),
    sky: new THREE.HemisphereLight(0xffffff, 0x3a3630, 0),
  };
  scene.add(lights.sky);

  /* render targets */
  const HF = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false };
  const rt = {
    scene: new THREE.WebGLRenderTarget(4, 4, { ...HF, depthBuffer: true, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }),
    half: new THREE.WebGLRenderTarget(4, 4, HF), bokeh: new THREE.WebGLRenderTarget(4, 4, HF),
    b: [0, 1, 2].map(() => [new THREE.WebGLRenderTarget(4, 4, HF), new THREE.WebGLRenderTarget(4, 4, HF)]),
    full: [0, 1].map(() => new THREE.WebGLRenderTarget(4, 4, HF)),                            // the full-size picture: this one and the one before
  };
  // lighter colour format (32 instead of 64 bits per sample): the picture has no transparency, and it halves the memory traffic
  const slim = (t) => { t.format = THREE.RGBFormat; t.type = THREE.HalfFloatType; t.internalFormat = "R11F_G11F_B10F"; };
  if (!/noslim/.test(location.search) && renderer.extensions.has("EXT_color_buffer_float")) { slim(rt.scene.texture); rt.b.flat().forEach((t) => slim(t.texture)); }
  const quad = new THREE.Mesh(tri, null), stage2d = new THREE.Scene(), cam2d = new THREE.Camera();
  quad.frustumCulled = false; stage2d.add(quad);
  const run = (material, target) => { quad.material = material; renderer.setRenderTarget(target); renderer.render(stage2d, cam2d); };
  const U = (v) => ({ value: v });
  const px = new THREE.Vector2(), qpx = new THREE.Vector2(), bokehR = new THREE.Vector2(), res = new THREE.Vector2(), clip = new THREE.Vector2(camera.near, camera.far);
  const P = {
    half: pass({ tScene: U(rt.scene.texture), tDepth: U(rt.scene.depthTexture), uPx: U(px), uClip: U(clip), uFocus: U(12), uAp: U(0) }, HALF),
    bokeh: pass({ tHalf: U(rt.half.texture), uR: U(bokehR) }, BOKEH, { TAPS: 26 }),
    bright: pass({ tHalf: U(rt.half.texture), uPx: U(qpx) }, BRIGHT),
    blur: pass({ tMap: U(null), uDir: U(new THREE.Vector2()) }, BLUR),
    resolve: pass({ tScene: U(rt.scene.texture), tDepth: U(rt.scene.depthTexture), tPast: U(null), uBack: U(new THREE.Matrix4()), uIn: U(new THREE.Vector2()), uOut: U(res), uJit: U(new THREE.Vector2()), uFresh: U(1) }, RESOLVE),
    film: pass({
      tScene: U(rt.full[0].texture), tBokeh: U(rt.bokeh.texture), tB1: U(rt.b[0][0].texture), tB2: U(rt.b[1][0].texture), tB3: U(rt.b[2][0].texture), uRes: U(res), uTime: U(0), uAspect: U(1),
      uExposure: U(1), uDof: U(1), uBloom: U(0.5), uWarp: U(0), uSplit: U(0.0022), uVig: U(0.55), uGrain: U(0.034), uSharp: U(0.7), uOff: U(new THREE.Vector2()), uSat: U(1), uContrast: U(1.06), uFlash: U(0), uFade: U(1),
      uLift: U(new THREE.Color(0, 0, 0)), uGain: U(new THREE.Color(1, 1, 1)),
    }, FILM),
  };
  const film = P.film.uniforms;
  const FX = Object.values(P);

  /* size and quality */
  const size = { w: 1, h: 1, aspect: 1, dpr: 1, out: 0 };                                     // dpr: what the 3D is drawn at, out: what reaches the screen
  // quality steps: how much of the full size is drawn per frame (the frames together fill in the rest)
  const LADDER = [1, 0.9, 0.82, 0.74, 0.67, 0.6, 0.54, 0.5], END = LADDER.length - 1;
  const q = { level: 3, scale: LADDER[3], dof: true, slow: 0, most: phone ? 1.5e6 : 3.2e6 };      // most: pixels on the screen that this graphics chip should fill
  let fresh = true, jit = 0; const V = { now: new THREE.Matrix4(), was: new THREE.Matrix4(), flat: new THREE.Matrix4() };
  const resize = (w, h) => {
    if (w) { size.w = w; size.h = h; }
    size.aspect = size.w / size.h; const out = Math.min(devicePixelRatio || 1, phone ? 2 : 2.5, Math.max(1, Math.sqrt(q.most / (size.w * size.h)))), X = Math.floor(size.w * out), Y = Math.floor(size.h * out);
    if (X !== res.x || Y !== res.y) { size.out = out; renderer.setPixelRatio(out); renderer.setSize(size.w, size.h, false); rt.full.forEach((t) => t.setSize(X, Y)); res.set(X, Y); fresh = true; }      // only a new window size clears the picture, a new quality step does not
    size.dpr = out * q.scale;
    const W = Math.round(size.w * size.dpr), H = Math.round(size.h * size.dpr);
    rt.scene.setSize(W, H); rt.half.setSize(W >> 1, H >> 1); rt.bokeh.setSize(W >> 1, H >> 1);
    rt.b.forEach((pair, i) => pair.forEach((t) => t.setSize(Math.max(4, W >> (2 + i)), Math.max(4, H >> (2 + i)))));
    px.set(1 / W, 1 / H); qpx.set(2 / W, 2 / H); P.resolve.uniforms.uIn.value.set(W, H); film.uAspect.value = size.aspect;
    const r = 0.0165; bokehR.set(r / size.aspect * Math.min(1.25, size.aspect), r * Math.min(1.25, size.aspect));
    camera.aspect = size.aspect; camera.updateProjectionMatrix();
  };
  const setLevel = (n) => { q.level = clamp(n, 0, END); q.scale = LADDER[q.level]; q.dof = q.level < END; resize(); };
  // before the show: draw a few frames, see how fast this graphics chip is, pick a level
  const calibrate = () => {
    const gl = renderer.getContext(), one = new Uint8Array(4), wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one);
    setLevel(3); for (let i = 0; i < 3; i++) render(0, 0); wait();
    const t = performance.now(); for (let i = 0; i < 5; i++) render(0, 0); wait();
    const ms = (q.ms = (performance.now() - t) / 5); if (ms < 4.5 && !phone) q.most = 8.4e6; else if (ms > 14) q.most = phone ? 1.1e6 : 2.4e6;
    let k = 0; while (k < END && ms * Math.pow(LADDER[k] / LADDER[3], 1.6) > 11.5) k++; setLevel(k); fresh = true;
    return ms;
  };
  // during the show: the sharpest picture that still runs smoothly. Frame times decide; where the browser lets us read
  // the graphics chip's own clock, it tells how much of that time the picture itself takes.
  const gl_ = renderer.getContext(), TQ = renderer.extensions.has("EXT_disjoint_timer_query_webgl2") ? renderer.extensions.get("EXT_disjoint_timer_query_webgl2") : null;
  let query = null, turn = 0, seen = 0, times = [], clock = 0, calm = 5, stuck = 0, lastUp = -99, patience = 6, trial = null;
  let next = null;                                           // a new level starts with the next frame: resizing clears the canvas, so it has to be drawn right after
  const clockIn = () => {
    if (!TQ) return false;
    if (query) { if (!gl_.getQueryParameter(query, gl_.QUERY_RESULT_AVAILABLE)) return false; if (!gl_.getParameter(TQ.GPU_DISJOINT_EXT)) { const ms = gl_.getQueryParameter(query, gl_.QUERY_RESULT) / 1e6; if (ms > 0.2 && ms < 200) { q.gpu = q.gpu ? lerp(q.gpu, ms, 0.16) : ms; seen++; } } gl_.deleteQuery(query); query = null; }
    if (turn++ % 3) return false; query = gl_.createQuery(); gl_.beginQuery(TQ.TIME_ELAPSED_EXT, query); return true;
  };
  const pace = (dt) => {
    clock += dt; if (dt <= 0 || next !== null) return; times.push(dt * 1000); if (times.length < 45) return;
    times.sort((a, b) => a - b); const ms = (q.now = times[23]), n = q.level, end = END, s = LADDER[n], gpu = seen > 4 ? q.gpu : 0, cost = (k) => gpu * Math.pow(LADDER[k] / s, 2); times = []; seen = 0;
    const go = (k) => { next = k; q.gpu = 0; }, down = (want) => { let k = n + 1; while (k < end && LADDER[k] > want + 0.03) k++; if (clock - lastUp < 10) patience = Math.min(90, patience * 2); calm = clock + patience; go(k); };
    if (trial) { const { level, was } = trial; trial = null; if (ms > 19.5 && ms > was * 0.94) { stuck = calm = clock + 40; q.slow++; return go(level); } }        // a smaller picture did not help, so size is not the problem: back to sharp
    if (gpu > 14.4 && n < end) return down(s * Math.sqrt(12.4 / gpu));
    if (ms > 19.5) { if (n < end && clock > stuck && (!gpu || gpu > 4)) { trial = { level: n, was: ms }; down(s * Math.sqrt(15 / ms)); } return; }
    q.slow = 0; if (ms > 17.8 || clock < calm) return;
    if (n > 0 && (gpu ? cost(n - 1) < 11.5 : clock > calm + 25)) { lastUp = clock; go(n - 1); }
  };

  const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  const look = { focus: 12, aperture: 0, fast: false }; let tick = 0;
  let before = null;                                         // optional extra render (floor reflections)
  const render = (time, dt) => {
    if (next !== null) { setLevel(next); next = null; }
    renderer.info.reset(); tick++; const timed = dt > 0 && clockIn();
    lights.beam.shadow.autoUpdate = lights.beam.intensity > 0.01; lights.key.shadow.autoUpdate = look.fast || tick % 2 === 0;    // a shadow one frame late is invisible, and half the work
    if (before) before(renderer, scene, camera);
    // shift the camera by a fraction of a pixel, a different one each frame, evenly spread
    const M = P.resolve.uniforms, E = camera.projectionMatrix.elements, W = M.uIn.value.x, H = M.uIn.value.y, e8 = E[8], e9 = E[9];
    camera.updateMatrixWorld(); V.now.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); jit = (jit % Math.ceil(8 / (q.scale * q.scale))) + 1; const jx = halton(jit, 2) - 0.5, jy = halton(jit, 3) - 0.5;
    E[8] -= (2 * jx) / W; E[9] -= (2 * jy) / H; renderer.setRenderTarget(rt.scene); renderer.render(scene, camera); E[8] = e8; E[9] = e9;
    for (const l of [lights.key, lights.beam]) l.shadow.radius = Math.floor(l.shadow.radius) + (tick % 16) / 100;
    M.uJit.value.set(jx, jy); film.uOff.value.set(jx / W, jy / H);
    P.half.uniforms.uFocus.value = look.focus; P.half.uniforms.uAp.value = look.aperture;
    run(P.half, rt.half);
    const dof = q.dof && look.aperture > 0.02; film.uDof.value = dof ? 1 : 0;
    if (dof) run(P.bokeh, rt.bokeh);
    run(P.bright, rt.b[0][0]);
    rt.b.forEach(([a, b], i) => {
      if (i) { P.blur.uniforms.tMap.value = rt.b[i - 1][0].texture; P.blur.uniforms.uDir.value.set(0, 0); run(P.blur, a); }
      P.blur.uniforms.tMap.value = a.texture; P.blur.uniforms.uDir.value.set(1 / a.width, 0); run(P.blur, b);
      P.blur.uniforms.tMap.value = b.texture; P.blur.uniforms.uDir.value.set(0, 1 / a.height); run(P.blur, a);
    });
    M.uBack.value.multiplyMatrices(V.was, V.flat.copy(V.now).invert()); V.was.copy(V.now); M.uFresh.value = fresh ? 1 : 0; fresh = false;
    M.tPast.value = rt.full[1].texture; run(P.resolve, rt.full[0]); film.tScene.value = rt.full[0].texture; rt.full.reverse();
    film.uTime.value = time; run(P.film, null);
    if (timed) gl_.endQuery(TQ.TIME_ELAPSED_EXT);
    pace(dt);
  };

  /* pointing at things */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hits = [];
  const pick = (x, y, list) => {
    ndc.set((x / size.w) * 2 - 1, 1 - (y / size.h) * 2); ray.setFromCamera(ndc, camera);
    let best = null, near = 1e9;
    for (const o of list) {
      if (o.on && !o.on()) continue;
      if (o.test) { const h = o.test(ray.ray); if (h && h.distance < near) { near = h.distance; best = { ...o, hit: h, src: o }; } continue; }
      if (!o.obj.visible) continue;
      hits.length = 0; ray.intersectObject(o.obj, true, hits);
      if (hits.length && hits[0].distance < near) { near = hits[0].distance; best = { ...o, hit: hits[0], src: o }; }
    }
    return best;
  };

  /* get a set ready before anybody sees it: shaders first (they compile beside the page), then its pictures and shapes,
     drawn once into a tiny picture in small bites, one bite per frame. Without this every set would start with a stutter. */
  const lab = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, depthBuffer: true }), LAB = 9; Object.values(lights).forEach((l) => l.layers.enable(LAB));
  const parts = (root) => { const a = []; root.traverse((o) => { if (o.material && (o.isMesh || o.isPoints || o.isLine || o.isSprite)) a.push(o); }); return a; };
  const nextFrame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 7)));      // the quiet part between two frames
  const meet = (m) => { const p = renderer.properties.get(m).currentProgram; if (p) { p.getUniforms(); p.getAttributes(); } };      // read a shader's inputs now, not at its first use
  const wrap = (list) => ({ traverse: (f) => list.forEach(f), traverseVisible() {} });
  const compile = async (root, gentle) => {
    const seen = new Set(), list = parts(root).filter((o) => { const k = `${o.material.uuid}${!!o.isInstancedMesh}${!!o.instanceColor}`; return !seen.has(k) && seen.add(k); }), n = gentle ? 3 : 999, jobs = [];
    for (let i = 0; i < list.length; i += n) { const some = list.slice(i, i + n); renderer.setRenderTarget(rt.scene); jobs.push(renderer.compileAsync(wrap(some), camera, scene)); renderer.setRenderTarget(null); if (gentle) await nextFrame(); }
    if (!gentle) for (const [target, all] of [[rt.half, FX.filter((m) => m !== P.film)], [null, [P.film]]]) { renderer.setRenderTarget(target); jobs.push(renderer.compileAsync(wrap(all.map((material) => ({ material }))), cam2d, stage2d)); }      // the film effects, side by side with the rest
    renderer.setRenderTarget(null); await Promise.all(jobs);
    for (const o of list) { meet(o.material); if (gentle) await nextFrame(); }
    if (gentle) return; FX.forEach(meet);
    const seed = new THREE.Group(); for (const side of [THREE.FrontSide, THREE.DoubleSide]) { const m = new THREE.MeshStandardMaterial({ side }), g = box(0.01, 0.01, 0.01); seed.add(new THREE.Mesh(g, m), new THREE.InstancedMesh(g, m, 1)); }      // every kind of shadow caster once
    seed.children.forEach((o) => { o.castShadow = o.receiveShadow = true; }); drawOnce(seed, seed.children);
  };
  const drawOnce = (root, bite) => {
    const undo = [], set = (o, k, v) => { if (o[k] !== v) { const old = o[k]; undo.push(() => (o[k] = old)); o[k] = v; } }, out = !root.parent && root !== scene, mask = camera.layers.mask;
    if (out) scene.add(root); for (const m of bite) { set(m, "frustumCulled", false); m.layers.enable(LAB); for (let o = m; o && o !== scene; o = o.parent) set(o, "visible", true); }
    camera.layers.set(LAB); lights.key.shadow.needsUpdate = lights.beam.shadow.needsUpdate = true;
    renderer.setRenderTarget(lab); renderer.render(scene, camera); renderer.setRenderTarget(null);
    camera.layers.mask = mask; bite.forEach((m) => m.layers.disable(LAB)); undo.reverse().forEach((f) => f()); if (out) scene.remove(root);
    lights.key.shadow.needsUpdate = lights.beam.shadow.needsUpdate = true;                                                                               // the real shadows come back with the next frame
  };
  const upload = async (root, ready) => {
    const all = new Set(), list = parts(root); let i = 0, n = 5;
    for (const { material: m } of list) { for (const k of ["map", "bumpMap"]) m[k] && all.add(m[k]); for (const k in m.uniforms || {}) { const v = m.uniforms[k].value; v && v.isTexture && all.add(v); } }
    for (const t of all) if (t.image && !t.isVideoTexture && !t.isRenderTargetTexture) { ready && (await ready()); renderer.initTexture(t); if (ready) await nextFrame(); }
    while (i < list.length) { ready && (await ready()); const t = performance.now(); drawOnce(root, list.slice(i, i + n)); i += n; n = Math.round(clamp(n * (performance.now() - t > 5 ? 0.5 : 1.6), 2, 48)); if (ready) await nextFrame(); }
  };

  return { compile, upload, renderer, scene, camera, fog, lights, film, look, size, q, resize, render, pick, ray, ndc, phone, setLevel, calibrate, set before(f) { before = f; } };
};
