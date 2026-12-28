/* Dust: slow specks floating in the light, and puffs when something heavy lands. */
import { THREE, rng } from "./kit.js";

const vert = `attribute float size, alpha; varying float vA; uniform float uH; void main(){ vA = alpha; vec4 p = modelViewMatrix * vec4( position, 1. ); gl_Position = projectionMatrix * p; gl_PointSize = clamp( size * uH / - p.z, 0., 220. ); }`;
const frag = `varying float vA; uniform vec3 uC; void main(){ float d = length( gl_PointCoord - .5 ) * 2.; gl_FragColor = vec4( uC, vA * pow( max( 1. - d, 0. ), 1.6 ) ); }`;
const cloud = (n, color, blending) => {
  const g = new THREE.BufferGeometry(), a = { p: new Float32Array(n * 3), s: new Float32Array(n), o: new Float32Array(n) };
  g.setAttribute("position", new THREE.BufferAttribute(a.p, 3)); g.setAttribute("size", new THREE.BufferAttribute(a.s, 1)); g.setAttribute("alpha", new THREE.BufferAttribute(a.o, 1));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Color(color) }, uH: { value: 1000 } }, vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, blending, fog: false }));
  m.frustumCulled = false; m.renderOrder = 6;
  return { m, g, a, n, touch() { for (const k in g.attributes) g.attributes[k].needsUpdate = true; } };
};

export const motes = (parent, [w, h, d], [x, y, z], n = 220, k = 0.5) => {
  const c = cloud(n, 0xfff2dc, THREE.AdditiveBlending), r = rng(11), s = [];
  for (let i = 0; i < n; i++) s.push([(r() - 0.5) * w, (r() - 0.5) * h, (r() - 0.5) * d, r() * 6.28, 0.2 + r() * 0.8, r()]);
  c.m.position.set(x, y, z); parent.add(c.m);
  return { m: c.m, update(t, level, H) {
    c.m.visible = level > 0.02; if (!c.m.visible) return;
    s.forEach(([a, b, e, q, v, o], i) => {
      c.a.p[i * 3] = a + Math.sin(t * 0.13 * v + q) * 0.7; c.a.p[i * 3 + 1] = ((b + h / 2 + t * 0.05 * v) % h) - h / 2; c.a.p[i * 3 + 2] = e + Math.cos(t * 0.11 * v + q * 2) * 0.7;
      c.a.s[i] = 0.012 + o * 0.022; c.a.o[i] = k * level * (0.35 + 0.65 * Math.abs(Math.sin(t * 0.6 * v + q)));
    });
    c.m.material.uniforms.uH.value = H; c.touch();
  } };
};

export const puffs = (parent, n = 160, color = 0xd9d5cc) => {
  const c = cloud(n, color, THREE.NormalBlending), s = Array.from({ length: n }, () => ({ l: 0, t: 1, v: [0, 0, 0], r: 0 }));
  let at = 0; parent.add(c.m); const r = rng(5);
  return {
    // a ring of dust around (x, z)
    burst(x, y, z, w = 0.6, d = 0.3, count = 16, k = 1) {
      for (let i = 0; i < count; i++) {
        const o = s[at], a = (i / count) * 6.283 + r() * 0.6, j = at * 3, f = 0.5 + r() * 0.9; at = (at + 1) % n;
        c.a.p[j] = x + Math.cos(a) * w; c.a.p[j + 1] = y + 0.03 + r() * 0.05; c.a.p[j + 2] = z + Math.sin(a) * d;
        o.v = [Math.cos(a) * f * k, (0.12 + r() * 0.42) * k, Math.sin(a) * f * k]; o.l = o.t = 0.7 + r() * 0.9; o.r = (0.16 + r() * 0.3) * k;
      }
    },
    // a jet of mist from (x, y, z) along dir
    spray([x, y, z], dir, count = 40, k = 1, size = 1) {
      for (let i = 0; i < count; i++) {
        const o = s[at], j = at * 3, f = (2.2 + r() * 3.4) * k; at = (at + 1) % n;
        c.a.p[j] = x; c.a.p[j + 1] = y; c.a.p[j + 2] = z; o.v = dir.map((q) => (q + (r() - 0.5) * 0.62) * f); o.l = o.t = 0.8 + r() * 1.3; o.r = (0.24 + r() * 0.5) * size;
      }
    },
    update(dt, H) {
      let any = false;
      s.forEach((o, i) => {
        if (o.l <= 0) { c.a.o[i] = 0; return; }
        any = true; o.l -= dt; const u = 1 - o.l / o.t, f = Math.exp(-3 * dt);
        for (let k = 0; k < 3; k++) { c.a.p[i * 3 + k] += o.v[k] * dt; o.v[k] *= f; }
        c.a.s[i] = o.r * (0.6 + u * 1.9); c.a.o[i] = 0.3 * Math.min(u * 9, 1) * (1 - u) * (1 - u);
      });
      c.m.visible = any; c.m.material.uniforms.uH.value = H; if (any) c.touch();
    },
  };
};
