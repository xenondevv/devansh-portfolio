/* ==========================================================================
   THE DIRECTOR. Runs the 3D version of the site: loads the sets, plays the
   opening, moves the camera with the scroll, handles light, clicks and photos.
   The page underneath stays normal HTML. If anything here fails, the site
   falls back to the flat version (see the small script in index.html's head).
   ========================================================================== */
import { THREE, clamp, lerp, damp, inv, smooth, smoother, outCubic, Spring } from "./kit.js";
import { createWorld } from "./world.js";
import { buildRec } from "./rec.js";
import { sound } from "./sound.js";
import { buildStudio, TAKES, floor } from "./sets/studio.js";
import { buildFilms } from "./sets/films.js";
import { buildLens } from "./sets/lens.js";
import { buildVelvet, buildPaper } from "./sets/worlds.js";
import { buildCases } from "./sets/cases.js";
import { buildDarkroom } from "./sets/darkroom.js";
import { buildWrap } from "./sets/wrap.js";
import { filmPanel, shotPanel, sitePanels, aboutPanel, reelPanel, briefPanel } from "./panels.js";

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const html = document.documentElement, SITE = window.SITE, UI = window.SITE_UI;
const LOCAL = /^(localhost|127\.0\.0\.1)(:|$)/.test(location.host), TEST = LOCAL && /debug/.test(location.search);      // ?debug on this computer: show errors instead of the flat page
const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;
// section id in index.html, set. The sets stand one behind the other; a set can ask for more room with its own `len`
const GAP = 34, builders = [["top", buildStudio], ["work", buildFilms], ["stills", buildLens], ["web", buildVelvet], ["web2", buildPaper], ["about", buildCases], ["instagram", buildDarkroom], ["contact", buildWrap]];

/* ---------- smooth camera path through a list of keys ---------- */
const track = (keys) => {
  const n = keys.length, v = keys.map((k) => [...k.p, ...k.q, k.f, k.a ?? 0.3, k.d ?? Math.hypot(k.p[0] - k.q[0], k.p[1] - k.q[1], k.p[2] - k.q[2])]);
  const m = v.map((a, i) => a.map((_, j) => (i === 0 || i === n - 1 || keys[i].hold ? 0 : (v[i + 1][j] - v[i - 1][j]) / (keys[i + 1].u - keys[i - 1].u))));
  const out = new Array(9);
  return (u) => {
    let i = 0; while (i < n - 2 && u > keys[i + 1].u) i++;
    const a = keys[i].u, w = keys[i + 1].u - a, t = clamp((u - a) / w), t2 = t * t, t3 = t2 * t;
    for (let j = 0; j < 9; j++) out[j] = (2 * t3 - 3 * t2 + 1) * v[i][j] + (t3 - 2 * t2 + t) * w * m[i][j] + (3 * t2 - 2 * t3) * v[i + 1][j] + (t3 - t2) * w * m[i + 1][j];
    return out;
  };
};

const fontsReady = async () => {
  const t0 = performance.now();
  while (performance.now() - t0 < 3500) {
    try { await Promise.all([document.fonts.load("900 40px Archivo"), document.fonts.load("500 40px 'Cormorant Garamond'", "Bare"), document.fonts.load("400 40px 'Playfair Display'", "Cut")]); } catch (_) {}
    if ([/Archivo/, /Cormorant/, /Playfair/].every((n) => [...document.fonts].some((f) => n.test(f.family) && f.status === "loaded"))) return;
    await new Promise((r) => setTimeout(r, 60));
  }
};
const breathe = () => new Promise((r) => setTimeout(r, 0));
const flat = (why) => window.FLAT(why);

const boot = async () => {
  window.STAGE_ON = true;                                    // tells the page head that the code has arrived
  const canvas = $("[data-canvas3d]"), isTall = () => canvas.clientWidth < innerHeight * 0.82, tall = isTall(), phone = tall || Math.min(innerWidth, innerHeight) < 600;
  const load = $("[data-leader]"), step = (k) => load && load.style.setProperty("--k", k);
  await fontsReady(); step(0.25);
  const world = createWorld(canvas, { phone }), { scene, camera, lights: L, film, look } = world;
  world.resize(canvas.clientWidth, canvas.clientHeight);
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); flat("graphics context lost"); });

  /* build the sets one by one */
  const act = { shake() {}, wonder() {}, startle() {}, cheer() {}, flash() {} };      // what a set can ask the director for
  const sets = []; let far = 0;
  for (const [id, build] of builders) {
    const z = far, s = build(world, { phone, tall, z, sound, act });
    s.id = id; s.z = z; far -= s.len || GAP; s.group.position.z = z; s.i = sets.length; sets.push(s);
    step(0.25 + (0.65 * sets.length) / builders.length); await breathe();
  }
  const ground = floor(scene, 130, 130 - far, far / 2); ground.renderOrder = -3;
  const studio = sets[0], rec = buildRec(scene, { scale: tall ? 0.84 : 1 });
  const keys = []; sets.forEach((s) => s.keys.forEach((k) => keys.push({ ...k, u: s.i + k.u, p: [k.p[0], k.p[1], k.p[2] + s.z], q: [k.q[0], k.q[1], k.q[2] + s.z] })));
  const path = track(keys);

  /* ---------- where are we on the page ---------- */
  const secs = sets.map((s) => document.getElementById(s.id)); let spans = [];
  const measure = () => { const M = document.documentElement.scrollHeight - innerHeight, y = secs.map((e) => e.getBoundingClientRect().top + scrollY); spans = y.map((a, i) => [a, Math.max(1, (i + 1 < y.length ? y[i + 1] : M) - a)]); };
  // between two sets it is dark for a moment: scrolling passes those stretches three times faster [dark until, dark from]
  const DARK = [[0, 0.925], [0.025, 0.97], [0.045, 0.935], [0.03, 0.99], [0.03, 0.99], [0.05, 0.945], [0.035, 0.985], [0.012, 1]], QUICK = 3;
  const share = ([a, b], p) => Math.min(p, a) / QUICK + clamp(p - a, 0, b - a) + Math.max(0, p - b) / QUICK;
  const progress = (y) => {
    let i = spans.length - 1; while (i && y < spans[i][0]) i--;
    const d = DARK[i], a = d[0] / QUICK, m = d[1] - d[0], x = clamp((y - spans[i][0]) / spans[i][1]) * share(d, 1);
    return i + clamp(x < a ? x * QUICK : x < a + m ? d[0] + x - a : d[1] + (x - a - m) * QUICK);
  };
  const placeOf = (u) => { const i = clamp(Math.floor(u), 0, spans.length - 1); return spans[i][0] + (spans[i][1] * share(DARK[i], u - i)) / share(DARK[i], 1); };      // the way back: where to scroll for a place in the show

  /* ---------- state ---------- */
  const st = { u: 0, uSoft: 0, phase: "load", t: 0, level: 0, flash: 0, shake: 0, take: 0, ptr: { x: 0, y: 0, sx: 0, sy: 0, at: -9, moved: false, in: false }, drag: null, yaw: 0, pitch: 0, key: new Spring(30, 9), hover: null, idle: 0, photo: false, photos: 0 };
  const V = (a) => new THREE.Vector3(...a), tmp = V([0, 0, 0]), tmp2 = V([0, 0, 0]), camP = V([0, 0, 0]), camQ = V([0, 0, 0]);
  const ptr = st.ptr;

  /* ---------- light: one rig that belongs to whichever set is on ---------- */
  const lamp = (l, c, k, pos, at, z, angle, pen) => { l.color.set(c); l.intensity = k; l.position.set(pos[0], pos[1], pos[2] + z); l.target.position.set(at[0], at[1], at[2] + z); if (angle) l.angle = angle; if (pen !== undefined) l.penumbra = pen; };
  const NO = ["#ffffff", 0, [0, 5, 0], [0, 0, 0]];
  const applyRig = (r, z, k) => {
    lamp(L.key, r.key[0], r.key[1] * k, r.key[2], r.key[3], z, r.key[4] ?? 0.72, r.key[5] ?? 0.7); L.key.map = r.map || studio.plainGobo;
    lamp(L.fill, ...swap(r.fill, k), z); lamp(L.rimL, ...swap(r.rimL, k), z); lamp(L.rimR, ...swap(r.rimR, k), z);
    L.sky.intensity = r.sky * k; if (r.skyC) { L.sky.color.set(r.skyC[0]); L.sky.groundColor.set(r.skyC[1]); } else { L.sky.color.set(0xffffff); L.sky.groundColor.set(0x3a3630); }
    scene.environmentIntensity = r.env * (0.12 + 0.88 * k);
    const b = r.bg ?? 0x050506; scene.background.set(b).multiplyScalar(r.bg ? k : 1); world.fog.color.copy(scene.background); world.fog.near = r.fog?.[0] ?? 16; world.fog.far = r.fog?.[1] ?? 46;
    film.uGain.value.setRGB(...(r.gain ?? [1, 1, 1])); film.uLift.value.setRGB(...(r.lift ?? [0, 0, 0])); film.uSat.value = r.sat ?? 1.05; film.uContrast.value = r.contrast ?? 1.06; film.uExposure.value = r.exposure ?? 1;
    film.uBloom.value = r.bloom ?? 0.5; film.uVig.value = r.vig ?? 0.55; film.uSplit.value = r.split ?? 0.0022; film.uWarp.value = r.warp ?? 0;
  };
  const swap = (a, k) => { const [c, i, p, q] = a || NO; return [c, i * k, p, q]; };

  /* ---------- flash, takes, photos ---------- */
  const flash = (v = 0.8) => { st.flash = Math.max(st.flash, v); };
  const setTake = (i, quiet) => { st.take = (i + TAKES.length) % TAKES.length; studio.setTake(st.take, i + 1); const c = $("[data-take]"); if (c) c.textContent = `Take ${i + 1}: ${TAKES[st.take].name[0]}${TAKES[st.take].name.slice(1).toLowerCase()}`; };
  let takes = 0;
  const clap = () => {
    if (st.phase === "wait") return roll();
    if (st.phase !== "on") return;
    studio.snap(); sound.clap(); flash(0.7); takes++; setTake(takes); studio.wave(); rec.cheer(1); st.shake = 0.5;
  };
  studio.events.clap = clap;
  studio.events.thud = (l, k) => { sound.thud(k, l.order); st.shake = Math.max(st.shake, k * 0.9); };
  studio.events.knock = (l) => { sound.whoosh(0.5); rec.wonder(); if (l) { st.idle = -1.6; st.gaze = l.L.getWorldPosition(new THREE.Vector3()).setY(0.5); } };
  studio.events.click = (l) => { sound.click(); st.idle = -1.2; st.gaze = l.head.getWorldPosition(new THREE.Vector3()); rec.wonder(); };
  studio.events.up = () => { sound.thud(0.7, 3); st.shake = Math.max(st.shake, 0.6); };
  rec.on.land = (h) => { sound.land(clamp(h.h + 0.25), h.note); studio.dirt.burst(rec.s.pos.x, rec.s.pos.y, rec.s.pos.z - studio.z, 0.3, 0.25, 7, 0.3); };
  rec.on.jump = () => sound.hop(0);

  Object.assign(act, { shake(k) { st.shake = Math.max(st.shake, k); }, wonder(at) { rec.wonder(); if (at) { st.idle = -1.6; st.gaze = at; } }, startle: () => rec.startle(), cheer: (k) => rec.cheer(k), flash });

  const shoot = () => { rec.cheer(1); rec.blink(); st.photo = true; };
  const develop = () => {                                    // called right after a frame is drawn
    st.photo = false; st.photos++; sound.shutter(); flash(1); rec.s.hop || (rec.s.squash.v += 3);
    const W = 900, H = 900, c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d");
    const s = Math.min(canvas.width, canvas.height), sx = (canvas.width - s) / 2; x.drawImage(canvas, sx, (canvas.height - s) / 2, s, s, 0, 0, W, H);
    const card = document.createElement("canvas"); card.width = 1000; card.height = 1200; const y = card.getContext("2d"); y.fillStyle = "#f6f4ee"; y.fillRect(0, 0, 1000, 1200); y.drawImage(c, 50, 50); y.fillStyle = "#17171a"; y.font = "700 62px 'Segoe Print','Bradley Hand','Comic Sans MS',cursive"; y.textAlign = "center"; y.fillText("on set with Devansh", 500, 1068); y.font = "400 30px 'JetBrains Mono',monospace"; y.fillStyle = "#77757a"; y.fillText("devanshdevsingh.online", 500, 1132);
    const f = $("[data-pola]"); f.querySelector("img").src = card.toDataURL("image/jpeg", 0.9); f.querySelector("a").href = f.querySelector("img").src; f.classList.remove("on"); void f.offsetWidth; f.classList.add("on"); clearTimeout(develop.t); develop.t = setTimeout(() => f.classList.remove("on"), 9000); sound.paper();
  };
  $("[data-pola-close]").addEventListener("click", () => $("[data-pola]").classList.remove("on"));

  /* ---------- the opening ---------- */
  const lock = (v) => { document.body.style.overflow = v ? "hidden" : ""; };
  const introCam = track(studio.introKeys.map((k) => ({ ...k, u: k.t })));
  const fit = { t: 9, from: 1 };                             // when the opening ends, the picture makes room for the timeline bar: tell the camera, and ease into the new frame
  const done = () => {
    if (st.phase === "on") return;
    st.phase = "on"; st.t = 0; html.classList.remove("s-wait", "s-roll", "s-load"); html.classList.add("s-on"); lock(false); UI.finish();
    studio.settle(); st.level = 1; studio.power(1); rec.visible(true); rec.s.face = studio.recFace; if (!rec.busy()) rec.goTo(studio.markRec[0], studio.markRec[2]); rec.tally(1); sound.drop(); rec.s.brow.v += 6;
    { const h = world.size.h; world.resize(canvas.clientWidth, canvas.clientHeight); fit.from = h / world.size.h; fit.t = 0; }
    measure();
  };
  const cues = [];                                           // [time, what happens]
  const roll = () => {
    if (st.phase !== "wait") return;
    st.phase = "roll"; st.t = 0; html.classList.replace("s-wait", "s-roll");
    studio.snap(); sound.clap(); flash(0.9); st.shake = 0.8;
    const n = studio.lamps.length, order = studio.lampOrder;
    order.forEach((i, k) => cues.push([0.55 + k * 0.13, () => { studio.lamps[i].power(1.6); studio.lit[i] = 1; st.level = (k + 1) / n; sound.bang(k); }]));
    cues.push([1.35, () => { studio.drop(0); sound.whoosh(1); }]);
    cues.push([2.75, () => { studio.raise(); sound.whoosh(0.8); }]);
    const steps = studio.parkour(); let at = 3.3;
    cues.push([at, () => { rec.place(steps.from[0], 0, steps.from[2], 1.57); rec.visible(true); rec.s.face = undefined; rec.s.target.set(...studio.markRec); rec.tally(1); rec.route(steps.list); }]);
    cues.push([at + steps.time, () => { done(); }]);
  };
  const skip = () => { if (st.phase === "on" || st.phase === "load") return; cues.length = 0; flash(0.6); rec.visible(true); rec.s.queue.length = 0; rec.place(...studio.markRec, studio.recFace); done(); };

  /* ---------- pointer ---------- */
  const clickable = () => sets.filter((s) => s.group.visible && Math.abs(st.u - s.i - 0.5) < 0.62).flatMap((s) => s.picks || []);
  const recPick = { obj: rec.root, label: "Photo", hover() { rec.cheer(0.4); }, click: shoot };
  const target = () => (st.phase === "wait" ? studio.picks.filter((p) => p.label === "Clap") : [...clickable(), recPick]);
  const setPtr = (e) => { const b = canvas.getBoundingClientRect(); ptr.px = e.clientX - b.left; ptr.py = e.clientY - b.top; ptr.x = (ptr.px / b.width) * 2 - 1; ptr.y = (ptr.py / b.height) * 2 - 1; ptr.moved = true; ptr.at = performance.now(); ptr.in = e.target === canvas; };
  addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse" || st.drag) setPtr(e);
    if (st.drag) { const dx = e.clientX - st.drag.x, dy = e.clientY - st.drag.y; if (!st.drag.on && Math.hypot(dx, dy) > 7) { st.drag.on = true; html.classList.add("is-looking"); UI.cursor.hide(); } if (st.drag.on) { st.yawTo = clamp(st.drag.yaw - dx * 0.0032, -0.75, 0.75); st.pitchTo = clamp(st.drag.pitch + dy * 0.0016, -0.12, 0.3); } }
  }, { passive: true });
  canvas.addEventListener("pointerdown", (e) => { setPtr(e); if (st.phase !== "on") return; st.drag = { x: e.clientX, y: e.clientY, yaw: st.yaw, pitch: st.pitch, on: false }; });
  const letGo = () => { if (st.drag && st.drag.on) { st.dragged = performance.now(); html.classList.remove("is-looking"); } st.drag = null; st.yawTo = st.pitchTo = 0; };
  addEventListener("pointerup", letGo); addEventListener("pointercancel", letGo);
  canvas.addEventListener("click", (e) => {
    if (performance.now() - (st.dragged || -999) < 60) return;
    setPtr(e); sound.start();
    const hit = world.pick(ptr.px, ptr.py, target());
    if (hit) { dispatchEvent(new Event("site:pause")); hit.src.click(hit.hit, hit.src); }
    else if (st.phase === "wait") roll();
  });
  document.addEventListener("mouseleave", () => (ptr.in = false));
  addEventListener("keydown", (e) => { if (e.target.closest("input, textarea, select, button, a")) return; if (st.phase === "wait" && [" ", "Enter"].includes(e.key)) { e.preventDefault(); roll(); } if (e.key === "Escape") skip(); if (e.key.toLowerCase() === "c" && st.phase === "on" && !e.ctrlKey && !e.metaKey) clap(); });
  ["wheel", "touchmove"].forEach((n) => addEventListener(n, () => st.phase === "roll" && st.t > 0.6 && skip(), { passive: true }));
  $("[data-skip]").addEventListener("click", skip);
  $$("[data-mute]").forEach((b) => { const paint = () => { b.setAttribute("aria-pressed", String(!sound.muted)); b.querySelector("span").textContent = sound.muted ? "Sound off" : "Sound on"; }; b.addEventListener("click", () => { sound.toggle(); paint(); }); paint(); });

  $$('[data-clap]').forEach((b) => b.addEventListener('click', clap));

  let hoverU = 0;
  const unhover = () => { const was = st.hover; if (!was) return; was.leave && was.leave(); st.hover = st.spot = null; UI.cursor.hide(); canvas.style.cursor = ""; };
  const hover = () => {
    if (!fine || st.drag?.on) return;
    if (!ptr.moved) {                                        // the mouse rests, but scrolling moves the set along under it
      const slid = Math.abs(st.uSoft - hoverU); if (slid < 3e-4) return;
      if (Math.abs(st.u - st.uSoft) > 1e-3) { if (slid > 4e-3) unhover(); return; }      // on the move: let go. Once it stops: look again
    }
    ptr.moved = false; hoverU = st.uSoft;
    const hit = ptr.in && (st.phase === "on" || st.phase === "wait") ? world.pick(ptr.px, ptr.py, target()) : null, was = st.hover;
    if ((hit && hit.src) !== was) { was && was.leave && was.leave(); st.hover = hit ? hit.src : null; hit && hit.src.hover && hit.src.hover(hit.hit, hit.src); hit && hit.src.label ? (UI.cursor.show(hit.src.label), sound.tick()) : UI.cursor.hide(); canvas.style.cursor = hit ? "pointer" : ""; }
    else if (hit && hit.src.move) hit.src.move(hit.hit, hit.src);
    st.spot = hit ? hit.hit.point : null;
  };

  /* ---------- panels ---------- */
  const goTo = (id, p, now) => { const i = sets.findIndex((s) => s.id === id), y = placeOf(i + p); window.LENIS ? window.LENIS.scrollTo(y, now ? { immediate: true, force: true } : { duration: 1.1 }) : scrollTo({ top: y, behavior: now ? "auto" : "smooth" }); };
  const LAND = { top: 0, work: 0.33, stills: 0.16, web: 0.11, web2: 0.42, about: 0.14, instagram: tall ? 0.26 : 0.3, contact: 0.46 };      // where a menu link or a timeline clip puts you
  const ALSO = { genres: "instagram", grade: "about", services: "about", brands: "about", faq: "contact" };      // parts of the flat page that live inside another set here
  const go = (name) => { const id = ALSO[name] || name, i = sets.findIndex((s) => s.id === id); if (i < 0 || st.phase !== "on") return false; if (Math.abs(st.u - i - LAND[id]) < 1.15) goTo(id, LAND[id]); else st.cut = { id, p: LAND[id] }; return true; };
  UI.go = go; $$("[data-to]").forEach((b) => b.addEventListener("click", () => go(b.dataset.to)));
  const project = (v) => { const q = v.clone().project(camera); return { x: ((q.x + 1) / 2) * world.size.w, y: ((1 - q.y) / 2) * world.size.h }; };
  const by = Object.fromEntries(sets.map((s) => [s.id, s])), after = [];
  if (by.work) after.push(filmPanel(by.work, { goTo, project }));
  if (by.stills) shotPanel(by.stills, { goTo });
  sitePanels();
  if (by.about) aboutPanel(by.about, { goTo });
  if (by.instagram) reelPanel();
  if (by.contact) briefPanel(by.contact, { goTo });

  /* ---------- text over the picture ---------- */
  const notes = $$("[data-cue]").map((el) => { const [id, a, b] = el.dataset.cue.split(" "); return { el, i: sets.findIndex((s) => s.id === id), a: +a, b: +b, on: false }; });
  const showNotes = () => notes.forEach((n) => { const p = st.u - n.i, on = n.i >= 0 && st.phase === "on" && p >= n.a && p <= n.b; if (on !== n.on) { n.on = on; n.el.classList.toggle("on", on); n.el.inert = !on; } });

  /* ---------- every frame ---------- */
  let last = performance.now();
  const loop = (now) => { try { frame(now); } catch (err) { console.error(err); if (!TEST) flat(err.message); } };       // a mistake in the show must never leave a frozen screen
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000), t = now / 1000; last = now;
    if (document.hidden) return requestAnimationFrame(loop);
    st.t += dt;
    for (let i = 0; i < cues.length; i++) if (cues[i][0] <= st.t) { const [c] = cues.splice(i--, 1); c[1](); }
    if (st.phase === "wait" && st.t > 6) roll();
    st.u = progress(scrollY); st.uSoft = damp(st.uSoft, st.u, 14, dt); if (Math.abs(st.u - st.uSoft) > 1.5) st.uSoft = st.u;
    const u = st.phase === "on" ? st.uSoft : 0;

    /* camera */
    let c = path(u);
    if (st.phase !== "on") c = introCam(st.phase === "roll" ? st.t : -Math.max(0, 1 - st.t / 6));
    camP.set(c[0], c[1], c[2]); camQ.set(c[3], c[4], c[5]); let fov = c[6];
    const free = st.phase === "on" ? 1 : 0.35;
    ptr.sx = damp(ptr.sx, fine ? ptr.x : 0, 3.2, dt); ptr.sy = damp(ptr.sy, fine ? ptr.y : 0, 3.2, dt);
    st.yaw = damp(st.yaw, st.yawTo || 0, st.drag ? 9 : 2.4, dt); st.pitch = damp(st.pitch, st.pitchTo || 0, st.drag ? 9 : 2.4, dt);
    tmp.copy(camP).sub(camQ); const r = tmp.length(), az = Math.atan2(tmp.x, tmp.z) + st.yaw + ptr.sx * 0.05 * free, el = Math.asin(clamp(tmp.y / r, -1, 1)) + st.pitch - ptr.sy * 0.022 * free;
    camP.set(camQ.x + Math.sin(az) * Math.cos(el) * r, Math.max(0.22, camQ.y + Math.sin(el) * r), camQ.z + Math.cos(az) * Math.cos(el) * r);
    st.shake = Math.max(0, st.shake - dt * 2.6); const sh = st.shake * st.shake * 0.07, still = 0.012;
    camP.x += Math.sin(t * 0.61) * still * 2 + Math.sin(t * 71) * sh; camP.y += Math.sin(t * 0.83 + 1) * still * 1.4 + Math.sin(t * 83 + 2) * sh;
    camera.position.copy(camP); camera.up.set(Math.sin(t * 0.47) * 0.0016 + Math.sin(t * 64) * sh * 0.12, 1, 0); camera.lookAt(camQ);
    const wide = tall ? 0.5 : 1.62, k = Math.max(1, wide / world.size.aspect), e = fit.t < 1.2 ? 1 - smooth(clamp((fit.t += dt) / 1.2)) : 0; camera.fov = (2 * Math.atan(Math.tan((fov * Math.PI) / 360) * Math.min(k, 2.1) * lerp(1, 1 / fit.from, e)) * 180) / Math.PI; camera.updateProjectionMatrix();
    if (e) { camera.projectionMatrix.elements[9] += e * (fit.from - 1); camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); } camera.updateMatrixWorld();
    const at_ = sets[clamp(Math.floor(u), 0, sets.length - 1)], aim = st.phase === "on" && at_.focusAt && at_.focusAt(u - at_.i);
    look.focus = damp(look.focus, aim ? camP.distanceTo(aim.getWorldPosition(tmp)) : c[8] * (r ? camP.distanceTo(camQ) / r : 1), aim ? 4.2 : 6, dt); look.aperture = c[7] * 0.62;
    const H = (world.size.h * world.size.dpr) / (2 * Math.tan((camera.fov * Math.PI) / 360));

    /* sets and light */
    const now_ = clamp(Math.floor(u), 0, sets.length - 1), p = u - now_, cur = sets[now_];
    const fade = st.phase === "on" ? (now_ ? smooth(inv(0, 0.13, p)) : 1) * (now_ < sets.length - 1 ? 1 - smooth(inv(cur.fadeOut ?? 0.88, 1, p)) : 1) : st.level;
    st.lit = damp(st.lit ?? 0, fade, st.phase === "on" ? 12 : 16, dt);
    sets.forEach((s) => { const q = u - s.i, on = (s.group.visible = q > -0.13 && q < 1.12); if (on !== !!s.group.parent) on ? scene.add(s.group) : (scene.remove(s.group), s.rest && s.rest()); const glow = s.early && st.phase === "on" && q < 0.2 ? s.early * smooth(inv(-0.07, -0.015, q)) : 0; if (on) s.update(t, dt, H, Math.max(s === cur ? st.lit : 0, glow), clamp(q, 0, 1), st); });      // some sets already glow while you are on your way
    const kx = st.key.step(dt); st.key.to = fine ? ptr.x : Math.sin(t * 0.4) * 0.5;
    if (st.phase === "wait" || (st.phase === "roll" && st.level === 0)) applyRig(studio.dark(t), 0, st.phase === "wait" ? smooth(clamp(st.t / 0.9)) : 1); else applyRig(cur.rig(p, kx, t, st), cur.z, st.lit);
    st.flash = Math.max(0, st.flash - dt * 3.4); film.uFlash.value = st.flash * st.flash; film.uFade.value = damp(film.uFade.value, st.phase === "load" || st.cut ? 0 : 1, st.cut ? 13 : 4, dt);
    if (st.cut && film.uFade.value < 0.03) { const c = st.cut; st.cut = null; goTo(c.id, c.p, true); st.u = st.uSoft = c.p + sets.findIndex((s) => s.id === c.id); st.lit = 0; }

    /* Rec */
    hover();
    camera.getWorldDirection(tmp2); world.ndc.set(ptr.x, -ptr.y); world.ray.setFromCamera(world.ndc, camera);
    const near = Math.max(2, camP.distanceTo(rec.s.pos) * 0.7), since = (now - ptr.at) / 1000;
    if (st.idle < 0 && st.gaze) { st.idle += dt; rec.lookAt(st.gaze); }
    else if (st.phase === "on" && fine && ptr.in && since < 5) rec.lookAt(st.spot || tmp.copy(world.ray.ray.origin).addScaledVector(world.ray.ray.direction, near));
    else rec.lookAt(tmp.copy(camP).addScaledVector(tmp2, 0.2));
    rec.size(st.phase === "on" && cur.recScale ? cur.recScale(p) : 1);
    if (cur.carry3) rec.carry(...cur.carry3);                  // standing on something that moves
    if (st.phase === "on" && cur.recAt) { const g = cur.recAt(p); rec.goTo(g[0], g[2] + cur.z, g[1]); rec.s.face = g[3] ?? 0; }
    rec.update(t, dt);

    /* Rec's lamp lights the way in the dark */
    const dark = 1 - st.lit, hl = st.phase === "on" ? smooth(inv(0.35, 0.9, dark)) : 0; rec.light(hl); L.beam.intensity = hl * 46; if (hl > 0.01) { rec.eyeWorld(L.beam.position); L.beam.target.position.copy(L.beam.position).add(rec.head.getWorldDirection(tmp).multiplyScalar(4)); L.beam.color.set(0xffe9c8); }
    showNotes();
    after.forEach((f) => f());
    world.render(t, dt);
    if (st.photo) develop();
    requestAnimationFrame(loop);
  };

  /* ---------- go ---------- */
  // your place in the show survives a resized window, a turned phone and a refresh
  const hold = (u) => { const y = placeOf(u); if (window.LENIS) { window.LENIS.resize(); window.LENIS.scrollTo(y, { immediate: true, force: true }); } else scrollTo(0, y); st.u = st.uSoft = u; };
  let leaving = false; const keep = () => { if (leaving) return; leaving = true; try { st.phase === "on" ? sessionStorage.setItem("place", st.u.toFixed(4)) : sessionStorage.removeItem("place"); } catch (_) {} };
  addEventListener("pagehide", keep); addEventListener("pageshow", () => (leaving = false));
  addEventListener("resize", () => {
    if (!fine && document.activeElement && document.activeElement.matches("textarea, input")) return;      // only the phone keyboard
    const w = canvas.clientWidth, h = canvas.clientHeight, was = spans, u = st.u;
    if (leaving) return; if (isTall() !== tall) { keep(); return location.reload(); }                  // the sets are built for upright or wide: build them again
    world.resize(w, h); measure();
    if (st.phase === "on" && was.some((s, i) => Math.abs(s[0] - spans[i][0]) > 2)) hold(u);
  });
  addEventListener("hashchange", () => go(location.hash.slice(1)));
  new ResizeObserver(measure).observe($("main")); measure();
  setTake(0, true); rec.place(...studio.markRec, studio.recFace); studio.power(0);
  let place = NaN; try { const nav = performance.getEntriesByType("navigation")[0]; if (nav && nav.type !== "navigate") place = parseFloat(sessionStorage.getItem("place")); } catch (_) {}
  { const name = location.hash.slice(1), id = ALSO[name] || name; if (!(place >= 0 && place <= sets.length) && LAND[id] !== undefined) place = sets.findIndex((s) => s.id === id) + LAND[id]; }
  const u0 = place >= 0 ? place : progress(scrollY), first = sets[clamp(Math.floor(u0), 0, sets.length - 1)];
  { const c = path(first.i ? u0 : 0); camera.position.set(c[0], c[1], c[2]); camera.lookAt(c[3], c[4], c[5]); applyRig(first.rig(u0 - first.i, 0, 0, st), first.z, 1); scene.add(first.group); first.group.updateMatrixWorld(true); first.update(0, 0.016, 900, 1, clamp(u0 - first.i), st); }
  step(0.92); await world.compile(scene); step(0.96); await breathe(); world.calibrate(); step(1); await breathe();
  let seen = false; try { seen = !!sessionStorage.getItem("intro"); sessionStorage.setItem("intro", "1"); } catch (_) {}
  if (LOCAL) Object.assign(window, { STAGE: { world, st, sets, rec, roll, skip, clap, shoot, setTake, progress, placeOf, measure } });
  if (seen || u0 > 0.02) { st.phase = "wait"; done(); st.lit = 0; }
  else { lock(true); studio.hang(); rec.visible(false); st.phase = "wait"; st.t = 0; html.classList.replace("s-load", "s-wait"); }
  if (place >= 0 && st.phase === "on") hold(place);
  requestAnimationFrame((n) => { last = n; loop(n); });
  // the other sets get ready behind the curtain: never while the opening plays, nearest set first
  const nap = (ms) => new Promise((r) => setTimeout(r, ms)), ready = async () => { while (st.phase === "roll" || st.cut) await nap(80); }, left = sets.filter((s) => s !== first);
  const take = () => { left.sort((a, b) => Math.abs(a.i - st.u - 0.2) - Math.abs(b.i - st.u - 0.2)); return left.shift(); };
  await nap(300); for (const s of left) { await ready(); await world.compile(s.group, true); }
  await world.upload(first.group, ready); for (let s; (s = take()); ) { await world.upload(s.group, ready); s.warm = true; }
};

if (html.classList.contains("is3d")) boot().catch((e) => { console.error(e); if (!TEST) flat(e.message); });
