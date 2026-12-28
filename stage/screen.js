/* A flat screen in the set that plays one of the site recordings (muted, looped).
   The still is shown until the video runs. The player starts in the dark between two sets, and a second screen (`after`) a moment
   later: starting a video makes any computer stumble for a blink, and here nobody sees it. */
import { THREE, plane, picture, damp } from "./kit.js";

const vert = "varying vec2 vQ; varying vec3 vW, vN; void main(){ vQ = position.xy; vec4 w = modelMatrix * vec4( position, 1. ); vW = w.xyz; vN = normalize( mat3( modelMatrix ) * normal ); gl_Position = projectionMatrix * viewMatrix * w; }";
const frag = `
  uniform sampler2D tA, tB; uniform float uMix, uL, uK, uR, uGlass; uniform vec2 uS; varying vec2 vQ; varying vec3 vW, vN;
  float rr( vec2 p, vec2 b, float r ) { vec2 d = abs( p ) - b + r; return length( max( d, 0. ) ) + min( max( d.x, d.y ), 0. ) - r; }
  void main(){
    float dist = length( cameraPosition - vW ), dith = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( .06711056, .00583715 ) ) ) );
    if ( dith > smoothstep( .5, 1.8, dist ) || rr( vQ, uS * .5, uR ) > 0. ) discard;
    vec2 u = vQ / uS + .5; vec3 c = texture2D( tA, u, - .4 ).rgb; if ( uMix > .001 ) c = mix( c, pow( texture2D( tB, u ).rgb, vec3( 2.2 ) ), uMix );
    vec3 v = normalize( cameraPosition - vW ), r = reflect( - v, vN ); float s = r.x * 1.5 + r.y * .9, g = smoothstep( .1, .16, s ) * ( 1. - smoothstep( .42, .5, s ) ) + .6 * smoothstep( .56, .6, s ) * ( 1. - smoothstep( .64, .69, s ) );
    gl_FragColor = vec4( ( c * uK + g * uGlass ) * uL, 1. );
  }`;

export const screen = (parent, { w, h, poster, video, r = 0.03, k = 1, glass = 0.03, pos = [0, 0, 0], rot = [0, 0, 0], after = 0 }) => {
  const U = { tA: { value: picture(poster) }, tB: { value: null }, uMix: { value: 0 }, uL: { value: 0 }, uK: { value: k }, uR: { value: r }, uGlass: { value: glass }, uS: { value: new THREE.Vector2(w, h) } };
  const m = new THREE.Mesh(plane(w, h), new THREE.ShaderMaterial({ uniforms: U, vertexShader: vert, fragmentShader: frag })); m.position.set(...pos); m.rotation.set(...rot); m.userData.keep = true; parent.add(m);
  let v = null, on = false, ready = false, wait = after; const play = (want) => { if (!v || want === on) return; on = want; want ? v.play().catch(() => {}) : v.pause(); };
  const load = () => {
    v = document.createElement("video"); Object.assign(v, { muted: true, loop: true, playsInline: true, preload: "auto" }); v.setAttribute("muted", ""); v.setAttribute("playsinline", ""); v.src = video;
    const t = new THREE.VideoTexture(v); t.colorSpace = THREE.NoColorSpace; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; U.tB.value = t;
    v.addEventListener("playing", () => (ready = true)); v.addEventListener("error", () => (ready = false));
  };
  return { mesh: m, U, rest() { play(false); wait = after; }, update(level, dt) {
    if (video && !v) load(); if ((wait -= dt) <= 0) play(true);
    U.uL.value = level; U.uMix.value = damp(U.uMix.value, ready && on && v.readyState > 2 ? 1 : 0, 5, dt); m.visible = level > 0.003;
  } };
};
