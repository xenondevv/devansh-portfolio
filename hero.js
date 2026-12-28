/* ==========================================================================
   HERO - the films orbit the portrait: behind the head, in front of the chest.
   Plain WebGL2, no library. Layers, back to front:
     wall colour blob > far cards > portrait > card shadows > near cards > name outline
   Move the pointer: colour bleeds into the black & white photo.
   Drag sideways: spin the orbit. Click a card: play it. Scroll: the orbit flies open.
   If WebGL2 is missing the plain photo stays, nothing breaks.
   ========================================================================== */
(() => {
  if (document.documentElement.classList.contains("is3d")) return;      // the 3D version draws its own opening
  const S = window.SITE, UI = window.SITE_UI;
  const hero = document.querySelector(".hero");
  const cv = document.querySelector("[data-hero-gl]");
  const nameEl = document.querySelector("[data-wordmark]");
  const HERO = (window.HERO = { p: 0, nameY: 0 });       // motion.js writes scroll progress here
  const gl = cv.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl || !S.orbit || !S.orbit.length) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* ---------- shaders ---------- */
  const PTS = 24;
  const compile = (vs, fs) => {
    const p = gl.createProgram();
    for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(t);
      gl.shaderSource(s, "#version 300 es\nprecision highp float;\n" + src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.bindAttribLocation(p, 0, "a"); gl.linkProgram(p);
    const u = {};
    for (let i = 0, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i < n; i++) {
      const name = gl.getActiveUniform(p, i).name; u[name.replace("[0]", "")] = gl.getUniformLocation(p, name);
    }
    return { p, u };
  };
  const BLOB = `
    uniform vec4 uPts[${PTS}]; uniform int uN; uniform vec2 uRes; uniform float uDpr;
    float blob() {                                   // soft dots, thresholded into one liquid shape
      vec2 q = vec2(gl_FragCoord.x, uRes.y * uDpr - gl_FragCoord.y) / uDpr;
      float f = 0.;
      for (int i = 0; i < uN; i++) f += uPts[i].w * max(0., 1. - distance(q, uPts[i].xy) / uPts[i].z);
      return smoothstep(.27, .43, f);
    }`;
  let card, flat;
  try {
    // cards are bent around the orbit's cylinder
    card = compile(`
      in vec2 a; out vec2 uv; out float vz;
      uniform vec2 uRes, uC, uSize; uniform float uR, uAng, uPhi, uRho, uD, uGrow, uDrop;
      void main() {
        uv = a;
        float t = uAng + (a.x - .5) * uSize.x * uGrow / uR;
        vec3 p = vec3(uR * sin(t), (.5 - a.y) * uSize.y * uGrow - uDrop, uR * cos(t));
        p = vec3(p.x, p.y * cos(uPhi) - p.z * sin(uPhi), p.y * sin(uPhi) + p.z * cos(uPhi));
        p.xy = mat2(cos(uRho), sin(uRho), -sin(uRho), cos(uRho)) * p.xy + uC;
        vz = p.z / uR;
        gl_Position = vec4(p.xy / (uRes * .5), 0., max(.05, (uD - p.z) / uD));
      }`, `
      in vec2 uv; in float vz; out vec4 o;
      uniform sampler2D uT; uniform vec2 uSize; uniform float uA, uLift, uShadow;
      void main() {
        vec2 h = uSize * .5, q = abs((uv - .5) * uSize) - h;
        if (uShadow > .5) {
          vec2 e = smoothstep(vec2(0.), vec2(.28, .28), .5 - abs(uv - .5));
          o = vec4(0., 0., 0., e.x * e.y * .5 * uA); return;
        }
        float r = 7., d = length(max(q + r, 0.)) - r, aa = fwidth(d);
        float m = (1. - smoothstep(-aa, aa, d)) * uA;
        vec2 t = gl_FrontFacing ? uv : vec2(1. - uv.x, uv.y);      // no mirrored text on the far side
        vec3 c = texture(uT, t).rgb;
        c *= mix(.42, 1., smoothstep(-1., .5, vz)) * (1. + uLift * .12);
        o = vec4(c * m, m);
      }`);
    flat = compile(`
      in vec2 a; out vec2 uv; uniform vec2 uRes; uniform vec4 uBox;
      void main() { uv = a; vec2 p = (uBox.xy + a * uBox.zw) / uRes; gl_Position = vec4(p.x * 2. - 1., 1. - p.y * 2., 0., 1.); }`, `
      in vec2 uv; out vec4 o; uniform sampler2D uT; uniform int uMode; uniform float uA; ${BLOB}
      void main() {
        float b = blob();
        if (uMode == 0) { o = vec4(.812, .804, .784, 1.) * b * uA; return; }        // lit wall
        vec4 t = texture(uT, uv);
        if (uMode == 1) {                                                            // portrait
          float side = smoothstep(0., .09, uv.x) * smoothstep(1., .91, uv.x);
          vec3 c = t.rgb / max(t.a, .001);
          float g = clamp((dot(c, vec3(.2126, .7152, .0722)) * 1.04 - .5) * 1.08 + .5, 0., 1.);
          o = vec4(mix(vec3(g), c, b), 1.) * t.a * side * uA; return;
        }
        o = vec4(1., 1., 0., 1.) * mix(t.r, t.g, b) * uA;                             // name: solid, outline inside the blob
      }`);
  } catch (err) { console.warn("hero: WebGL off,", err.message); return; }

  /* ---------- geometry + textures ---------- */
  const COLS = 24, strip = [];
  for (let i = 0; i <= COLS; i++) strip.push(i / COLS, 0, i / COLS, 1);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(strip), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const tex = (src, mip) => {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    if (mip) gl.generateMipmap(gl.TEXTURE_2D);
    return t;
  };
  const load = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });

  /* ---------- layout (CSS pixels, origin at the hero's centre, y up) ---------- */
  let W = 0, H = 0, dpr = 1, R = 0, D = 0, PHI = 0, cy = 0, cardH = 0, gapA = 0, fig = [0, 0, 0, 0];
  let cards = [], portrait = null, nameTex = null, nameDirty = true;
  const RHO = -0.13;
  const layout = () => {
    W = hero.clientWidth; H = hero.clientHeight;
    dpr = Math.min(W < 700 ? 2 : 1.75, devicePixelRatio || 1);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    D = H * 1.8;
    const phone = W < 700 || H > W * 1.05;                   // upright screens: bigger ring, cards leave the sides
    R = phone ? H * 0.42 : Math.min(W * 0.4, H * 0.72);
    cardH = phone ? H * 0.135 : H * 0.19;
    const nearK = D / (D - R), farK = D / (D + R);           // perspective at the front / back of the ring
    const front = phone ? -0.24 : -0.275, back = phone ? 0.225 : 0.3;     // where the ring crosses the body, fraction of H
    const drop = ((back - front) * H) / (nearK + farK);
    PHI = Math.asin(Math.min(0.9, drop / R));
    cy = front * H + drop * nearK;
    const sum = cards.reduce((n, c) => n + c.ar * cardH, 0);
    gapA = Math.max(0.02, (Math.PI * 2 - sum / R) / Math.max(1, cards.length));
    if (sum / R > Math.PI * 1.9) { cardH *= (Math.PI * 1.8 * R) / sum; gapA = (Math.PI * 0.2) / cards.length; }   // too many cards: shrink to fit
    let a = 0;
    cards.forEach((c) => { const w = (c.ar * cardH) / R; c.a = a + w / 2; a += w + gapA; });
    const img = hero.querySelector(".hero__gray");
    fig = [(W - img.offsetWidth) / 2, H - img.offsetHeight, img.offsetWidth, img.offsetHeight];
    nameDirty = true;
  };
  new ResizeObserver(layout).observe(hero);

  /* ---------- the name as a texture: red = solid, green = outline ---------- */
  const buildName = () => {
    nameDirty = false;
    const c2 = document.createElement("canvas"); c2.width = cv.width; c2.height = cv.height;
    const c = c2.getContext("2d"), cs = getComputedStyle(nameEl), fs = parseFloat(cs.fontSize), ls = parseFloat(cs.letterSpacing) || 0;
    const hr = hero.getBoundingClientRect(), k = W / hr.width || 1, spans = [...nameEl.children];
    if (!spans.length) return;
    const mark = document.createElement("i");
    mark.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline";
    spans[0].appendChild(mark);
    const base = (mark.getBoundingClientRect().bottom - spans[0].getBoundingClientRect().top) * k;
    mark.remove();
    c.font = `${cs.fontWeight} ${fs}px ${cs.fontFamily}`;
    if ("fontStretch" in c) c.fontStretch = "semi-expanded";
    c.globalCompositeOperation = "lighter"; c.lineJoin = "round";
    spans.forEach((sp) => {
      const ch = sp.textContent.toUpperCase();
      if (!ch.trim()) return;
      const r = sp.getBoundingClientRect(), sx = Math.max(0.5, (r.width * k - ls) / (c.measureText(ch).width || 1));
      c.setTransform(dpr * sx, 0, 0, dpr, (r.left - hr.left) * k * dpr, ((r.top - hr.top) * k + base - HERO.nameY) * dpr);
      c.fillStyle = "#f00"; c.fillText(ch, 0, 0);
      c.strokeStyle = "#0f0"; c.lineWidth = Math.max(1.5, fs * 0.012) / sx; c.strokeText(ch, 0, 0);
    });
    nameTex && gl.deleteTexture(nameTex);
    nameTex = tex(c2, false);
  };
  document.fonts && document.fonts.addEventListener("loadingdone", () => (nameDirty = true));

  /* ---------- pointer: colour blob, drag to spin, hover + click ---------- */
  let px = 0, py = 0, bx = 0, by = 0, inside = false, primed = false, headR = 0, lx = -1e4, ly = -1e4;
  let spin = 0.4, vel = 0, drag = null, moved = 0, hot = -1;
  const trail = [];
  const local = (e) => { const r = hero.getBoundingClientRect(), k = W / r.width || 1; return [(e.clientX - r.left) * k, (e.clientY - r.top) * k]; };
  hero.addEventListener("pointermove", (e) => {
    [px, py] = local(e);
    if (!primed) { bx = px; by = py; primed = true; }
    inside = true;
    if (drag !== null) {
      const dx = e.clientX - drag; drag = e.clientX; moved += Math.abs(dx);
      spin += dx / (R * 1.5); vel = dx / (R * 1.5) * 60;
      if (moved > 6) UI.cursor.show("Spin");
    }
  });
  hero.addEventListener("pointerleave", () => { inside = false; drag = null; hot = -1; UI.cursor.hide(); });
  hero.addEventListener("pointerdown", (e) => { if (e.button) return; [px, py] = local(e); drag = e.clientX; moved = 0; });
  addEventListener("pointerup", () => { drag = null; });
  addEventListener("pointercancel", () => { drag = null; inside = false; });
  hero.addEventListener("click", () => { if (moved < 7) { const i = pick(); if (i >= 0) UI.playItem(cards[i].item); } });

  // same maths as the vertex shader, to know which card is under the pointer
  const project = (t, v) => {
    const x = Rn * Math.sin(t), z0 = Rn * Math.cos(t);
    const y = v * Math.cos(PHI) - z0 * Math.sin(PHI), z = v * Math.sin(PHI) + z0 * Math.cos(PHI);
    const X = x * Math.cos(RHO) - y * Math.sin(RHO), Y = x * Math.sin(RHO) + y * Math.cos(RHO) + cy, k = D / Math.max(1, D - z);
    return [W / 2 + X * k, H / 2 - Y * k];
  };
  let Rn = 0;
  const pick = () => {
    let best = -1, bz = -2;
    cards.forEach((c, i) => {
      const t = c.a + spin, z = Math.cos(t);
      if (z < bz) return;
      if (z < 0 && Math.abs(px - W / 2) < H * 0.2 && py > H * 0.1) return;           // hidden behind the head
      const w = (c.ar * cardH) / Rn / 2, q = [project(t - w, cardH / 2), project(t + w, cardH / 2), project(t + w, -cardH / 2), project(t - w, -cardH / 2)];
      let pos = 0, neg = 0;
      q.forEach((p, j) => { const n = q[(j + 1) % 4], s = (n[0] - p[0]) * (py - p[1]) - (n[1] - p[1]) * (px - p[0]); s > 0 ? pos++ : neg++; });
      if (!pos || !neg) { best = i; bz = z; }
    });
    return best;
  };

  /* ---------- draw ---------- */
  const quad = () => gl.drawArrays(gl.TRIANGLE_STRIP, 0, strip.length / 2);
  const pts = new Float32Array(PTS * 4);
  let visible = true, t0 = 0, last = 0, open = 0, booted = false;
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(hero);

  const draw = (now) => {
    requestAnimationFrame(draw);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
    if (!visible || !W || hero.classList.contains("is-covered") || document.hidden) return;
    const t = now / 1000;
    if (!t0 && document.body.classList.contains("is-ready")) t0 = t;
    const k = t0 ? Math.min(1, (t - t0) / 1.9) : 0;
    open = reduce ? (t0 ? 1 : 0) : 1 - Math.pow(1 - k, 4);

    // spin: slow drift + flick inertia + a burst on entry
    vel *= Math.pow(0.08, dt);
    const drift = reduce ? 0 : (hot >= 0 ? 0.03 : 0.16) + (1 - open) * 5;
    if (drag === null) spin += (vel + drift) * dt;
    const p = HERO.p, turn = spin;
    Rn = R * (0.25 + 0.75 * open) * (1 + p * 0.9);
    if (fine && drag === null && inside && p < 0.3) {
      const h = pick();
      if (h !== hot) { hot = h; h >= 0 ? UI.cursor.show(cards[h].item.go ? "Look" : "Play") : UI.cursor.hide(); }
    }
    hero.style.cursor = hot >= 0 ? "pointer" : drag !== null ? "grabbing" : "grab";

    // colour blob: follows the pointer; on touch screens it wanders by itself
    let tx = px, ty = py, act = inside;
    if (!fine && !inside && !reduce) { tx = W * (0.5 + 0.26 * Math.sin(t * 0.7)); ty = H * (0.42 + 0.2 * Math.sin(t * 1.1 + 1)); act = open > 0.9; if (!primed) { bx = tx; by = ty; primed = true; } }
    headR += ((act ? 1 : 0) - headR) * (1 - Math.pow(0.004, dt));
    if (act) {
      const e = 1 - Math.pow(0.0008, dt); bx += (tx - bx) * e; by += (ty - by) * e;
      if (Math.hypot(bx - lx, by - ly) > 14) { trail.push([bx, by, t]); lx = bx; ly = by; }
    }
    while (trail.length && (t - trail[0][2] > 1.5 || trail.length > PTS - 1)) trail.shift();
    const base = Math.max(70, Math.min(W, H) * 0.17); let n = 0;
    const put = (x, y, r, a) => { pts.set([x, y, r, a], n * 4); n++; };
    if (headR > 0.01) put(bx, by, base * 1.15, 0.9 * headR);
    trail.forEach(([x, y, s]) => { const l = Math.max(0, 1 - (t - s) / 1.5), q = l * l * (3 - 2 * l); if (n < PTS && q > 0.01) put(x, y, base * (0.35 + 0.65 * q), 0.55 * q); });
    if (nameDirty && k >= 1) buildName();                 // after the letters have risen into place
    hero.classList.toggle("gl-name", n > 0 && k >= 1 && !!nameTex);

    gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const F = (mode, box, texture, a = 1) => {
      gl.useProgram(flat.p);
      gl.uniform2f(flat.u.uRes, W, H); gl.uniform1f(flat.u.uDpr, dpr); gl.uniform1i(flat.u.uN, n); gl.uniform4fv(flat.u.uPts, pts);
      gl.uniform4f(flat.u.uBox, ...box); gl.uniform1i(flat.u.uMode, mode); gl.uniform1f(flat.u.uA, a);
      gl.bindTexture(gl.TEXTURE_2D, texture || portrait); quad();
    };
    const C = (c, shadow) => {
      gl.useProgram(card.p); const u = card.u, w = c.ar * cardH, g = shadow ? 1.3 : 1 + c.lift * 0.09;
      gl.uniform2f(u.uRes, W, H); gl.uniform2f(u.uC, 0, cy + p * H * 0.1); gl.uniform2f(u.uSize, w, cardH);
      gl.uniform1f(u.uR, Rn); gl.uniform1f(u.uAng, c.a + turn + p * 2.2); gl.uniform1f(u.uPhi, PHI * (1 + p * 0.5)); gl.uniform1f(u.uRho, RHO);
      gl.uniform1f(u.uD, D); gl.uniform1f(u.uGrow, g); gl.uniform1f(u.uDrop, shadow ? cardH * 0.16 : 0);
      gl.uniform1f(u.uA, open * c.fade); gl.uniform1f(u.uLift, c.lift); gl.uniform1f(u.uShadow, shadow ? 1 : 0);
      gl.bindTexture(gl.TEXTURE_2D, c.tex); quad();
    };
    cards.forEach((c, i) => { c.z = Math.cos(c.a + turn + p * 2.2); c.lift += ((i === hot ? 1 : 0) - c.lift) * (1 - Math.pow(0.001, dt)); c.fade = Math.min(1, c.fade + dt * 3); });
    const order = cards.filter((c) => c.tex).sort((a, b) => a.z - b.z);
    if (n) F(0, [0, 0, W, H]);
    order.filter((c) => c.z < 0).forEach((c) => C(c));
    F(1, fig, portrait);
    order.filter((c) => c.z >= 0).forEach((c) => { C(c, true); C(c); });
    if (hero.classList.contains("gl-name")) F(2, [0, HERO.nameY, W, H], nameTex);
    if (!booted) { booted = true; hero.classList.add("hero--gl"); }
  };

  load(S.portrait).then((img) => {
    portrait = tex(img, true);
    cards = S.orbit.map((item) => ({ item, ar: 0.75, a: 0, lift: 0, fade: 0, tex: null }));
    layout();
    requestAnimationFrame(draw);
    Promise.all(cards.map((c) => load(c.item.src).then((i) => { c.ar = i.naturalWidth / i.naturalHeight; c.img = i; }, () => (c.dead = true)))).then(() => {
      cards = cards.filter((c) => !c.dead);
      cards.forEach((c) => { c.tex = tex(c.img, true); c.img = null; });
      layout();
    });
  }, () => {});
  cv.addEventListener("webglcontextlost", () => { hero.classList.remove("hero--gl", "gl-name"); visible = false; });
})();
