/* ==========================================================================
   TIMELINE - the bar at the bottom is the site, laid out like an edit.
   Every section with data-clip is a clip. Its width follows its scroll length.
   Play: the page runs by itself. Drag the playhead: scrub. Click a clip: jump.
   Keys: K play / pause, J previous clip, L next clip.
   ========================================================================== */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const tl = $("[data-tl]"), track = $("[data-tl-track]"), clipsEl = $("[data-tl-clips]"), head = $("[data-tl-head]");
  const tc = $("[data-tl-tc]"), nowEl = $("[data-tl-now]"), play = $("[data-tl-play]"), wave = $("[data-tl-wave]");
  const FPS = 24, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const speed = () => innerHeight * 0.36;                       // pixels per second while playing
  let bottom = 1; const maxY = () => bottom;                    // kept, because asking the page for its height on every frame is slow
  const lenis = () => window.LENIS;
  const setY = (y) => (lenis() ? lenis().scrollTo(y, { immediate: true, force: true }) : scrollTo(0, y));
  const goTo = (y) => (lenis() ? lenis().scrollTo(y, { duration: 1.4 }) : scrollTo({ top: y, behavior: "smooth" }));

  const secs = [...document.querySelectorAll("[data-clip]")].filter((s) => !s.hidden && getComputedStyle(s).display !== "none");
  clipsEl.innerHTML = secs.map((s) => `<a class="tl__clip" href="#${s.id}"><span>${s.dataset.clip}</span></a>`).join("");
  const links = [...clipsEl.children];
  let clips = [], TW = 0;

  const measure = () => {
    bottom = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    const M = maxY(), tops = secs.map((s, i) => (i ? clamp(s.getBoundingClientRect().top + scrollY, 0, M) : 0));
    // clip widths follow scroll length, softened so short sections stay clickable
    const len = tops.map((y, i) => Math.max(1, (i + 1 < tops.length ? tops[i + 1] : M) - y));
    const raw = len.map((l) => Math.pow(l, 0.55)), floor = raw.reduce((a, b) => a + b, 0) * 0.085;
    const soft = raw.map((v) => Math.max(v, floor)), sum = soft.reduce((a, b) => a + b, 0);
    TW = track.clientWidth;
    let x = 0;
    clips = secs.map((s, i) => { const w = (soft[i] / sum) * TW, c = { y0: tops[i], y1: tops[i] + len[i], x0: x, x1: x + w }; x += w; return c; });
    links.forEach((a, i) => { a.style.left = clips[i].x0 + "px"; a.style.width = clips[i].x1 - clips[i].x0 - 2 + "px"; });
    drawWave();
  };
  const yToX = (y) => { const c = clips.find((c) => y <= c.y1) || clips[clips.length - 1]; return c.x0 + clamp((y - c.y0) / (c.y1 - c.y0), 0, 1) * (c.x1 - c.x0); };
  const xToY = (x) => { const c = clips.find((c) => x <= c.x1) || clips[clips.length - 1]; return c.y0 + clamp((x - c.x0) / (c.x1 - c.x0), 0, 1) * (c.y1 - c.y0); };

  // the audio track under the clips: played part in yellow
  let peaks = [], painted = -1;
  const drawWave = () => {
    const d = Math.min(2, devicePixelRatio || 1), h = wave.clientHeight;
    wave.width = TW * d; wave.height = h * d;
    const n = Math.floor(TW / 3);
    if (peaks.length !== n) peaks = Array.from({ length: n }, (_, i) => clamp(0.18 + 0.5 * Math.abs(Math.sin(i * 0.11) * Math.sin(i * 0.037 + 1)) + 0.32 * Math.abs(Math.sin(i * 12.9898) * 43758.5453 % 1), 0.1, 1));
    painted = -1;
    paintWave(yToX(scrollY));
  };
  const paintWave = (x) => {
    const upto = Math.round(x / 3); if (upto === painted && wave.dataset.w == TW) return; painted = upto; wave.dataset.w = TW;
    const c = wave.getContext("2d"), d = wave.width / (TW || 1), h = wave.height;
    c.clearRect(0, 0, wave.width, h);
    peaks.forEach((p, i) => { c.fillStyle = i <= upto ? "#ffff00" : "rgba(255,255,255,.28)"; const b = p * h; c.fillRect(i * 3 * d, (h - b) / 2, 1.5 * d, b); });
  };

  /* ---------- play / pause ---------- */
  let playing = false, yf = 0, lastT = 0, started = scrollY > 4;
  const pause = () => { if (!playing) return; playing = false; tl.classList.remove("is-playing"); play.setAttribute("aria-pressed", "false"); play.setAttribute("aria-label", "Play the site"); };
  const start = () => {
    if (!document.body.classList.contains("is-ready") || !$("[data-lightbox]").hidden) return;
    if (scrollY >= maxY() - 4) setY(0);
    yf = scrollY; playing = true; lastT = 0; tl.classList.add("is-playing"); play.setAttribute("aria-pressed", "true"); play.setAttribute("aria-label", "Pause");
  };
  play.addEventListener("click", () => (playing ? pause() : start()));
  ["wheel", "touchstart"].forEach((ev) => addEventListener(ev, (e) => !tl.contains(e.target) && pause(), { passive: true }));
  addEventListener("site:pause", pause);
  addEventListener("keydown", (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest("input, textarea, select") || !$("[data-lightbox]").hidden) return;
    const k = e.key.toLowerCase();
    if (k === "k") return playing ? pause() : start();
    if (k === "j" || k === "l") {
      pause();
      const i = clips.findIndex((c) => scrollY < c.y1 - 2), at = i < 0 ? clips.length - 1 : i;
      const to = k === "l" ? at + 1 : scrollY > clips[at].y0 + (document.documentElement.classList.contains("is3d") ? (clips[at].y1 - clips[at].y0) * 0.5 : 40) ? at : at - 1;
      const n = clamp(to, 0, clips.length - 1);
      return (window.SITE_UI.go && window.SITE_UI.go(secs[n].id)) || goTo(clips[n].y0);
    }
    if (["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End", " "].includes(e.key) && e.target !== play) pause();
  });

  /* ---------- scrub ---------- */
  let scrub = null, dragged = false;
  track.addEventListener("pointerdown", (e) => { if (e.button) return; scrub = e.clientX; dragged = false; });
  addEventListener("pointermove", (e) => {
    if (scrub === null) return;
    if (!dragged && Math.abs(e.clientX - scrub) < 4) return;
    if (!dragged) { dragged = true; pause(); tl.classList.add("is-scrubbing"); }
    setY(xToY(clamp(e.clientX - track.getBoundingClientRect().left, 0, TW)));
  });
  const endScrub = () => { scrub = null; tl.classList.remove("is-scrubbing"); };
  addEventListener("pointerup", endScrub); addEventListener("pointercancel", endScrub);
  track.addEventListener("dragstart", (e) => e.preventDefault());
  track.addEventListener("click", (e) => { if (dragged) { e.preventDefault(); e.stopPropagation(); } else pause(); }, true);

  /* ---------- every frame ---------- */
  const pad = (n) => String(n).padStart(2, "0");
  let cur = -1, shownF = -1;
  const loop = (t) => {
    requestAnimationFrame(loop);
    if (playing) {
      const dt = lastT ? Math.min(0.05, (t - lastT) / 1000) : 0; lastT = t;
      yf += speed() * dt; setY(yf);
      if (yf >= maxY()) pause();
    }
    const y = scrollY, x = yToX(y);
    if (y > 4) started = true;
    head.style.transform = `translateX(${x.toFixed(1)}px)`;
    paintWave(x);
    const f = Math.round((y / speed()) * FPS);
    if (f !== shownF) { shownF = f; const s = Math.floor(f / FPS); tc.textContent = `${pad(Math.floor(s / 60))}:${pad(s % 60)}:${pad(f % FPS)}`; }
    let i = clips.findIndex((c) => y + innerHeight * 0.35 < c.y1); if (i < 0) i = clips.length - 1;
    if (y >= maxY() - 4) i = clips.length - 1;
    const label = !started && !playing ? "Play the site" : secs[i].dataset.clip;
    if (nowEl.textContent !== label) nowEl.textContent = label;
    if (i !== cur) { cur = i; links.forEach((a, j) => { a.classList.toggle("on", j === i); j === i ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current"); }); }
  };
  measure();
  new ResizeObserver(measure).observe(document.querySelector("main"));
  addEventListener("resize", measure); addEventListener("load", measure);
  requestAnimationFrame(loop);
})();
