(() => {
  const S = window.SITE;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (v = "") => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pad = (n, l = 3) => String(n).padStart(l, "0");
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)").matches;

  /* ---------- media helpers ---------- */
  // Image or styled placeholder with a deterministic hue.
  const frame = (src, label = "", seed = 0, alt = "") =>
    src
      ? `<img class="media" src="${esc(src)}" alt="${esc(alt || label)}" loading="lazy" decoding="async">`
      : `<div class="ph" data-label="${esc(label)}" style="--h:${(seed * 47 + 18) % 360};--px:${20 + ((seed * 31) % 60)}%;--py:${15 + ((seed * 17) % 50)}%"></div>`;

  const embedFor = (url) => {
    if (!url) return null;
    let m;
    if ((m = url.match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/)))
      return `<iframe src="https://www.youtube-nocookie.com/embed/${m[1]}?autoplay=1&rel=0" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
    if ((m = url.match(/vimeo\.com\/(?:video\/)?(\d+)/)))
      return `<iframe src="https://player.vimeo.com/video/${m[1]}?autoplay=1" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;
    if ((m = url.match(/drive\.google\.com\/file\/d\/([\w-]+)/)))
      return `<iframe src="https://drive.google.com/file/d/${m[1]}/preview" allow="autoplay; fullscreen" allowfullscreen></iframe>`;
    if (/\.(mp4|webm|mov)(\?|$)/i.test(url)) return `<video src="${esc(url)}" controls autoplay playsinline></video>`;
    return `<iframe src="${esc(url)}" allowfullscreen></iframe>`;
  };

  /* ---------- lightbox ---------- */
  const lb = $("[data-lightbox]");
  const lbFrame = $("[data-frame]");
  const outside = $$("main, .topbar, .tl, .footer");
  let lastFocus;
  const openLightbox = ({ video, image, caption, poster }) => {
    lastFocus = document.activeElement;
    lbFrame.classList.toggle("is-image", !!image);
    lbFrame.classList.toggle("is-vertical", !image && /youtu.*\/shorts\//.test(video || ""));
    destroyYT();
    const yid = !image && ytId(video);
    if (yid) mountYT(yid, poster);
    else
      lbFrame.innerHTML = image
        ? `<img src="${esc(image)}" alt="${esc(caption)}">`
        : embedFor(video) || `<div class="empty">[ video coming soon ]<br><br>Add a link for this project in data.js</div>`;
    $("[data-cap]").textContent = caption || "";
    lb.hidden = false;
    outside.forEach((n) => (n.inert = true));      // Tab stays inside the player
    dispatchEvent(new Event("site:pause"));
    document.body.style.overflow = "hidden";
    $("[data-close]").focus();
  };
  const closeLightbox = () => {
    lb.hidden = true;
    outside.forEach((n) => (n.inert = false));
    destroyYT();
    lbFrame.innerHTML = "";
    document.body.style.overflow = "";
    lastFocus && lastFocus.focus();
  };
  $("[data-close]").addEventListener("click", closeLightbox);
  lb.addEventListener("click", (e) => e.target === lb && closeLightbox());
  addEventListener("keydown", (e) => e.key === "Escape" && !lb.hidden && closeLightbox());

  /* ---------- custom YouTube player: no YouTube play button, title bar or logo ---------- */
  const ytId = (url) => ((url || "").match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/) || [])[1];
  let ytApi = null, ytPlayer = null, vpTick = 0;
  const loadYT = () =>
    ytApi ||
    (ytApi = new Promise((res) => {
      if (window.YT && window.YT.Player) return res(window.YT);
      const prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => { prev && prev(); res(window.YT); };
      const sc = document.createElement("script");
      sc.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(sc);
    }));
  const destroyYT = () => {
    cancelAnimationFrame(vpTick);
    try { ytPlayer && ytPlayer.destroy(); } catch (_) {}
    ytPlayer = null;
  };
  const fmtTime = (t) => { t = Math.max(0, Math.floor(t || 0)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`; };
  const ICON = {
    play: '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/></svg>',
    sound: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    muted: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  };
  const mountYT = (id, poster) => {
    lbFrame.innerHTML = `
      <div class="vp" data-state="loading">
        <div class="vp__crop"><div class="vp__yt"></div></div>
        <div class="vp__hit" aria-hidden="true"></div>
        <div class="vp__poster">${poster ? `<img src="${esc(poster)}" alt="">` : ""}<span class="vp__big">${ICON.play}</span><span class="vp__spin"></span></div>
        <button class="vp__sound mono" hidden>${ICON.muted}<span>Tap for sound</span></button>
        <div class="vp__bar">
          <button class="vp__pp" aria-label="Play / pause">${ICON.pause}</button>
          <div class="vp__track"><div class="vp__fill"></div><input class="vp__seek" type="range" min="0" max="1000" value="0" aria-label="Seek"></div>
          <span class="vp__time mono">0:00 / 0:00</span>
          <button class="vp__mute" aria-label="Mute / unmute">${ICON.sound}</button>
        </div>
      </div>`;
    const vp = $(".vp", lbFrame);
    const el = (c) => $(c, vp);
    const setState = (st) => {
      vp.dataset.state = st;
      el(".vp__pp").innerHTML = st === "playing" || st === "buffering" ? ICON.pause : ICON.play;
    };
    const syncMute = () => {
      const m = ytPlayer && ytPlayer.isMuted && ytPlayer.isMuted();
      el(".vp__mute").innerHTML = m ? ICON.muted : ICON.sound;
      el(".vp__sound").hidden = !m;
    };
    const toggle = () => {
      if (!ytPlayer || !ytPlayer.getPlayerState) return;
      const st = ytPlayer.getPlayerState();
      st === 1 || st === 3 ? ytPlayer.pauseVideo() : ytPlayer.playVideo();
    };
    const unmute = () => { if (!ytPlayer) return; ytPlayer.unMute(); ytPlayer.setVolume(100); setTimeout(syncMute, 60); };
    el(".vp__hit").addEventListener("click", toggle);
    el(".vp__poster").addEventListener("click", toggle);
    el(".vp__pp").addEventListener("click", toggle);
    el(".vp__sound").addEventListener("click", unmute);
    el(".vp__mute").addEventListener("click", () => {
      if (!ytPlayer) return;
      ytPlayer.isMuted() ? unmute() : (ytPlayer.mute(), setTimeout(syncMute, 60));
    });
    let seeking = false;
    const seek = el(".vp__seek");
    seek.addEventListener("input", () => {
      seeking = true;
      const d = ytPlayer && ytPlayer.getDuration ? ytPlayer.getDuration() : 0;
      el(".vp__fill").style.width = seek.value / 10 + "%";
      if (d) ytPlayer.seekTo((d * seek.value) / 1000, true);
    });
    seek.addEventListener("change", () => (seeking = false));
    const tick = () => {
      vpTick = requestAnimationFrame(tick);
      if (!ytPlayer || !ytPlayer.getDuration) return;
      const d = ytPlayer.getDuration() || 0, t = ytPlayer.getCurrentTime() || 0;
      if (!seeking && d) { el(".vp__fill").style.width = (t / d) * 100 + "%"; seek.value = Math.round((t / d) * 1000); }
      el(".vp__time").textContent = `${fmtTime(t)} / ${fmtTime(d)}`;
    };
    loadYT().then((YT) => {
      if (!lbFrame.contains(vp)) return;          // closed before the API arrived
      ytPlayer = new YT.Player(el(".vp__yt"), {
        videoId: id,
        host: "https://www.youtube-nocookie.com",
        playerVars: { autoplay: 1, controls: 0, rel: 0, playsinline: 1, modestbranding: 1, iv_load_policy: 3, disablekb: 1, fs: 0, cc_load_policy: 0 },
        events: {
          onReady: (e) => {
            e.target.playVideo();
            tick();
            // browsers may block autoplay *with sound* - fall back to muted playback + a sound button
            setTimeout(() => {
              if (!ytPlayer || !ytPlayer.getPlayerState) return;
              const st = ytPlayer.getPlayerState();
              if (st !== 1 && st !== 3) { ytPlayer.mute(); ytPlayer.playVideo(); }
              setTimeout(syncMute, 300);
            }, 1200);
          },
          onStateChange: (e) => {
            const st = e.data;
            if (st === 1) setState("playing");
            else if (st === 3) setState(vp.dataset.state === "loading" ? "loading" : "buffering");
            else if (st === 2) setState("paused");
            else if (st === 0) { setState("ended"); ytPlayer.seekTo(0, true); ytPlayer.pauseVideo(); }
            syncMute();
          },
        },
      });
    });
  };
  addEventListener("keydown", (e) => {
    if (lb.hidden || !ytPlayer || !ytPlayer.getPlayerState || e.target.closest("input")) return;
    if (e.code === "Space" || e.key === "k") { e.preventDefault(); const st = ytPlayer.getPlayerState(); st === 1 || st === 3 ? ytPlayer.pauseVideo() : ytPlayer.playVideo(); }
    else if (e.key === "m") ytPlayer.isMuted() ? ytPlayer.unMute() : ytPlayer.mute();
    else if (e.key === "ArrowRight") ytPlayer.seekTo(ytPlayer.getCurrentTime() + 5, true);
    else if (e.key === "ArrowLeft") ytPlayer.seekTo(Math.max(0, ytPlayer.getCurrentTime() - 5), true);
  });

  /* ---------- basics ---------- */
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // play anything: YouTube / Vimeo / mp4 in the lightbox, Instagram on Instagram (it blocks embedding)
  const playItem = (it) => {
    if (it.go) { const a = document.createElement("a"); a.href = it.go; document.body.appendChild(a); a.click(); a.remove(); return; }
    if (/instagram\.com\//.test(it.video || "")) return void window.open(it.video, "_blank", "noopener");
    if (it.video) openLightbox({ video: it.video, poster: it.thumb || it.src, caption: [it.title || it.caption, it.category || it.genre].filter(Boolean).join(" · ") });
    else if (it.src) openLightbox({ image: it.src, caption: it.title || it.caption });
  };
  const isTall = (it) => /\/shorts\/|instagram\.com\//.test(it.video || "");

  // one yellow bubble that follows the pointer: "Play", "Drag", "Open"
  const cursorEl = $(".cursor");
  const cursor = {
    show(text) { if (!finePointer) return; $("[data-cursor]").textContent = text; cursorEl.classList.add("on"); },
    hide() { cursorEl.classList.remove("on"); },
  };
  if (finePointer) {
    let x = 0, y = 0, cx = 0, cy = 0;
    addEventListener("mousemove", (e) => { x = e.clientX; y = e.clientY; }, { passive: true });
    const loop = () => {
      if (cursorEl.classList.contains("on")) {
        cx += (x - cx) * 0.28; cy += (y - cy) * 0.28;
        cursorEl.style.translate = `${cx}px ${cy}px`;
      } else { cx = x; cy = y; }
      requestAnimationFrame(loop);
    };
    loop();
    addEventListener("scroll", () => cursor.hide(), { passive: true });
  }
  window.SITE_UI = { playItem, cursor, isTall };

  // switch between the 3D set and the flat page (menu)
  const viewBtn = $("[data-view]"), is3d = document.documentElement.classList.contains("is3d");
  if (viewBtn) {
    if (document.documentElement.classList.contains("no3d")) viewBtn.remove();
    viewBtn.textContent = is3d ? "Switch to the simple version" : "Switch to the 3D version";
    viewBtn.addEventListener("click", () => {
      try { localStorage.setItem("view", is3d ? "2d" : "3d"); sessionStorage.removeItem("no3d"); } catch (_) {}
      scrollTo(0, 0); location.href = location.pathname;
    });
  }

  $$("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));
  $$("[data-name]").forEach((el) => (el.innerHTML = `${esc(S.name)}<sup>®</sup>`));
  $$("[data-name-plain]").forEach((el) => (el.textContent = S.fullName || S.name));
  $("[data-location]").textContent = S.location;
  $("[data-available]").textContent = S.available ? "Available" : "Booked";
  $(".status").classList.toggle("off", !S.available);

  const clock = $("[data-clock]");
  const gmt = $("[data-gmt]");
  const tick = () => {
    const now = new Date();
    clock.textContent = now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit", timeZone: S.timezone });
    const tz = new Intl.DateTimeFormat("en-GB", { timeZone: S.timezone, timeZoneName: "shortOffset" }).formatToParts(now).find((p) => p.type === "timeZoneName");
    gmt.textContent = tz ? tz.value.toUpperCase() : "";
  };
  tick();
  setInterval(tick, 1000);

  /* ---------- hero (the moving parts are in hero.js) ---------- */
  const portraitSrc = S.portrait;
  $("[data-portrait]").innerHTML = `<img class="hero__gray" src="${esc(portraitSrc)}" alt="Portrait of ${esc(S.name)}" fetchpriority="high">`;
  $("[data-roleline]").innerHTML = S.roles.map((r) => `<span>${esc(r)}</span>`).join("");
  $("[data-locline]").innerHTML = `<span>Based in ${esc(S.location)}</span><span>${S.available ? "Open to freelance" : "Currently booked"}</span>`;
  const nameEl = $("[data-wordmark]");
  nameEl.innerHTML = [...S.name].map((c, i) => `<span aria-hidden="true" style="transition-delay:${0.2 + i * 0.05}s">${c === " " ? "&nbsp;" : esc(c)}</span>`).join("");
  nameEl.setAttribute("aria-label", S.name);
  const fitName = () => {
    nameEl.style.fontSize = "100px";
    nameEl.style.fontSize = (100 * Math.min(innerWidth * 0.94, innerHeight * 1.6)) / nameEl.scrollWidth + "px";
  };
  fitName();
  document.fonts && document.fonts.ready.then(fitName);
  document.fonts && document.fonts.addEventListener && document.fonts.addEventListener("loadingdone", fitName);
  addEventListener("resize", fitName);

  /* ---------- menu ---------- */
  const pill = $("[data-pill]");
  const pillBtn = $(".pill__head", pill);
  const pillMenu = $(".pill__menu", pill);
  const setPill = (open) => {
    pill.classList.toggle("open", open);
    pillBtn.setAttribute("aria-expanded", open);
    pillMenu.inert = !open;                       // closed menu links can't be reached with Tab
  };
  pillBtn.addEventListener("click", () => setPill(!pill.classList.contains("open")));
  pill.addEventListener("click", (e) => e.target.closest(".pill__nav a") && setPill(false));
  document.addEventListener("click", (e) => !pill.contains(e.target) && setPill(false));
  addEventListener("keydown", (e) => { if (e.key === "Escape" && pill.classList.contains("open")) { setPill(false); pillBtn.focus(); } });

  /* ---------- films: a justified wall of frames ---------- */
  const filters = $("[data-filters]");
  const cats = S.categories.filter((c) => S.projects.some((p) => p.category === c));   // no empty filters
  filters.innerHTML = ["All", ...cats]
    .map((c, i) => `<button class="chip" aria-pressed="${!i}" data-cat="${esc(c)}">${esc(c)} <span>${i ? S.projects.filter((p) => p.category === c).length : S.projects.length}</span></button>`)
    .join("");
  $("[data-work-note]").textContent = finePointer ? "Hover a frame to watch it. Click for sound." : "Tap a frame to watch it.";

  const index = $("[data-index]");
  const wall = S.projects;
  const AR = (p) => (isTall(p) ? 9 / 16 : 16 / 9);
  const shots = wall.map((p, i) => {
    const el = document.createElement("div");
    el.className = "shot"; el.setAttribute("role", "listitem"); el.style.setProperty("--ar", AR(p).toFixed(4));
    el.innerHTML = `<button class="shot__btn" data-i="${i}" aria-label="Play ${esc(p.title)}, ${esc(p.category)}">
          <span class="shot__media">${frame(p.thumb, "", i, "")}</span>
          <span class="shot__cap"><b>${esc(p.title)}</b><span>${esc(p.category)}</span></span>
        </button>`;
    return el;
  });
  // Every row fills the full width and all rows end up about the same height:
  // deal the wide frames out one per row, then give each tall frame to the emptiest row.
  let curCat = "All";
  const layoutWall = () => {
    const list = wall.map((p, i) => i).filter((i) => curCat === "All" || wall[i].category === curCat);
    const wide = list.filter((i) => !isTall(wall[i])), tall = list.filter((i) => isTall(wall[i]));
    const bw = index.clientWidth, target = bw < 700 ? 1.125 : bw < 1000 ? 2.6 : 3.6;      // width / height of one row
    const total = list.reduce((n, i) => n + AR(wall[i]), 0), rows = [];
    if (bw < 700) {                                        // phones: one wide, or two tall (an odd one joins the last pair)
      while (wide.length || tall.length) { if (tall.length) rows.push(tall.splice(0, tall.length === 3 ? 3 : 2)); if (wide.length) rows.push(wide.splice(0, 1)); }
    } else {
      const n = Math.max(1, Math.round(total / target));
      for (let r = 0; r < n; r++) rows.push([]);
      const sum = (r) => r.reduce((v, i) => v + AR(wall[i]), 0);
      wide.forEach((i, k) => rows[Math.floor(k / n) % 2 ? n - 1 - (k % n) : k % n].push(i));
      tall.forEach((i) => { const r = rows.reduce((a, b) => (sum(b) < sum(a) - 0.001 ? b : a)); r.push(i); });
      rows.forEach((r, k) => { if (r.length > 1 && k % 3) r.splice(Math.min(k % 3 === 1 ? r.length - 1 : 1, r.length - 1), 0, r.shift()); });   // wide frame changes place row to row
    }
    index.replaceChildren(...rows.filter((r) => r.length).map((r) => {
      const row = document.createElement("div"); row.className = "bin__row"; row.setAttribute("role", "presentation");
      row.append(...r.map((i) => shots[i]));
      const s = r.reduce((v, i) => v + AR(wall[i]), 0);
      if (s < target * 0.8) { const pad = document.createElement("i"); pad.style.flex = `${(target - s).toFixed(3)} 1 0`; row.append(pad); }   // short row: keep normal size
      return row;
    }));
  };
  layoutWall();
  let wallW = innerWidth;
  addEventListener("resize", () => { if (innerWidth !== wallW) { wallW = innerWidth; layoutWall(); } });
  const applyFilter = (cat) => {
    curCat = cat;
    $$(".chip", filters).forEach((c) => c.setAttribute("aria-pressed", c.dataset.cat === cat));
    layoutWall();
  };
  filters.addEventListener("click", (e) => {
    const b = e.target.closest(".chip");
    if (!b || b.getAttribute("aria-pressed") === "true") return;
    if (!document.startViewTransition || reduceMotion) return applyFilter(b.dataset.cat);
    shots.forEach((li, i) => (li.style.viewTransitionName = `shot-${i}`));     // frames fly to their new place
    const vt = document.startViewTransition(() => applyFilter(b.dataset.cat));
    vt.finished.finally(() => shots.forEach((li) => (li.style.viewTransitionName = "")));
  });
  index.addEventListener("click", (e) => {
    const b = e.target.closest(".shot__btn");
    if (b) { stopPreview(); playItem(wall[b.dataset.i]); }
  });

  // hover = the film really plays, muted, inside its own frame. One player serves every frame:
  // the first hover starts it up, after that a film is on screen in about a third of a second.
  const live = document.createElement("div");
  live.className = "live"; live.inert = true;
  live.innerHTML = `<div class="live__film"><div data-pv></div><span class="shot__cap"></span></div><span class="live__dot"><b></b></span>`;
  index.after(live);
  const canPreview = finePointer && !reduceMotion && !(navigator.connection && navigator.connection.saveData);
  let pv = null, pvReady = false, want = "", pvTimer = 0, dotTimer = 0;
  const cue = () => pv.loadVideoById({ videoId: want, startSeconds: 2 });
  const stopPreview = () => {
    clearTimeout(pvTimer); clearTimeout(dotTimer);
    want = ""; live.classList.remove("near", "on", "clear");
    if (pvReady) pv.pauseVideo();
  };
  const pvState = ({ data }) => {
    if (!want) { if (data === 1) pv.pauseVideo(); return; }            // the pointer left while it was loading
    if (data === 0) cue();                                             // loop
    clearTimeout(dotTimer); live.classList.remove("clear");
    if (data !== 1 || !pv.getVideoUrl().includes(want)) return;
    live.classList.add("on");
    dotTimer = setTimeout(() => live.classList.add("clear"), 5000);    // YouTube shows its own pause button first: the yellow dot sits on top of it until it is gone
  };
  const bootPreview = () => {
    const first = want;
    pv = {};                                                           // starting: don't start a second one
    loadYT().then((YT) => {
      pv = new YT.Player($("[data-pv]", live), {
        videoId: first,
        host: "https://www.youtube-nocookie.com",
        playerVars: { autoplay: 1, mute: 1, controls: 0, start: 2, playsinline: 1, rel: 0, iv_load_policy: 3, disablekb: 1, fs: 0 },
        events: {
          onReady: () => {
            pvReady = true; pv.mute(); pv.getIframe().tabIndex = -1;
            if (want === first) pv.playVideo(); else if (want) cue(); else pv.pauseVideo();
          },
          onStateChange: pvState,
          onError: () => live.classList.remove("on", "clear"),
        },
      });
    });
  };
  // plays film p inside .live, wherever .live happens to be (the wall here, or a frame in the 3D version)
  const previewFilm = (p) => {
    const insta = /instagram/.test(p.video || ""), id = !insta && ytId(p.video);
    $(".live__dot b", live).textContent = insta ? "Open" : "Play";
    void live.offsetWidth;                                             // so the dot pops in on every frame
    live.classList.add("near");
    if (id && canPreview) pvTimer = setTimeout(() => { want = id; pvReady ? cue() : pv || bootPreview(); }, 260);
  };
  const startPreview = (btn) => {
    stopPreview();
    const a = btn.getBoundingClientRect(), b = live.parentElement.getBoundingClientRect();
    Object.assign(live.style, { left: a.left - b.left + "px", top: a.top - b.top + "px", width: a.width + "px", height: a.height + "px" });
    $(".shot__cap", live).innerHTML = $(".shot__cap", btn).innerHTML;
    previewFilm(wall[btn.dataset.i]);
  };
  window.SITE_UI.live = { el: live, play: (p) => { stopPreview(); previewFilm(p); }, stop: stopPreview };
  if (finePointer) {
    index.addEventListener("pointerover", (e) => {
      const b = e.target.closest(".shot__btn");
      if (b && !b.contains(e.relatedTarget)) startPreview(b);
    });
    index.addEventListener("pointerout", (e) => {
      const b = e.target.closest(".shot__btn");
      if (b && !b.contains(e.relatedTarget)) stopPreview();
    });
    addEventListener("resize", stopPreview);
  }

  /* ---------- colour grade slider ---------- */
  const stage = $("[data-grade-stage]");
  const before = $("[data-before]");
  const after = $("[data-after]");
  const showGrade = (i) => {
    const g = S.grades[i];
    after.innerHTML = frame(g.after, "", i + 3, `${g.title} graded`);
    before.innerHTML = g.before ? frame(g.before, "", i + 3, `${g.title} LOG`) : frame(g.after, "", i + 3, `${g.title} LOG`);
    before.classList.toggle("auto-log", !g.before);
    $$("[data-grade-tabs] .chip").forEach((c, j) => c.setAttribute("aria-selected", i === j));
  };
  $("[data-grade-tabs]").innerHTML = S.grades
    .map((g, i) => `<button class="chip" aria-selected="${i === 0}" data-g="${i}">${pad(i + 1, 2)} · ${esc(g.title)}</button>`)
    .join("");
  $("[data-grade-tabs]").addEventListener("click", (e) => {
    const b = e.target.closest("[data-g]");
    if (b) showGrade(+b.dataset.g);
  });
  showGrade(0);
  const setPos = (clientX) => {
    const r = stage.getBoundingClientRect();
    const p = Math.min(100, Math.max(0, ((clientX - r.left) / r.width) * 100));
    stage.style.setProperty("--pos", p + "%");
  };
  let dragging = false;
  stage.addEventListener("pointerdown", (e) => { dragging = true; stage.setPointerCapture(e.pointerId); setPos(e.clientX); });
  stage.addEventListener("pointermove", (e) => dragging && setPos(e.clientX));
  stage.addEventListener("pointerup", () => (dragging = false));
  stage.addEventListener("pointercancel", () => (dragging = false));

  if (!S.grades.some((g) => g.after)) $("#grade").hidden = true;

  /* ---------- genre reel: one best video per genre, scroll-driven horizontal ---------- */
  const genreTrack = $("[data-stills]");
  genreTrack.innerHTML = S.stills
    .map(
      (g, i) => `<button class="gcard gcard--vertical" data-s="${i}" aria-label="Play ${esc(g.caption)} (${esc(g.genre || "")})">
        <span class="gcard__frame">${frame(g.src, "", i + 11, g.caption)}</span>
        <span class="gcard__play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg></span>
        <span class="gcard__meta">
          <span>${esc(g.genre || "")}</span>
          <span class="gcard__title">${esc(g.caption)}</span>
        </span>
      </button>`
    )
    .join("");
  genreTrack.addEventListener("click", (e) => {
    const f = e.target.closest(".gcard");
    if (f) playItem(S.stills[f.dataset.s]);
  });

  /* ---------- websites: every site takes over the screen (scroll logic in motion.js) ---------- */
  $("[data-web-intro]").innerHTML = esc(S.webIntro).replace(/(\S+)$/, "<em>$1</em>");
  const hostOf = (u) => u.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const clip = (src, poster, label) => src
    ? `<video muted loop playsinline preload="none" poster="${esc(poster)}" data-src="${esc(src)}" aria-label="${esc(label)}"></video>`
    : `<img src="${esc(poster)}" alt="${esc(label)}" loading="lazy">`;
  $("[data-web-stage]").insertAdjacentHTML("beforeend", S.websites.map((w, i) => {
    const t = w.theme || {};
    return `<article class="world" data-world style="--w-bg:${t.bg};--w-ink:${t.ink};--w-accent:${t.accent};--w-accent-ink:${t.accentInk};--w-font:${esc(t.font)};z-index:${i + 1}">
      <div class="world__in">
        <div class="world__text">
          <h3 class="world__title">${esc(w.title)}</h3>
          <p class="world__about">${esc(w.about)}</p>
          <p class="world__type">${esc(w.type)}, ${esc(w.year)}</p>
          <a class="world__go" href="${esc(w.url)}" target="_blank" rel="noopener">Visit ${esc(hostOf(w.url))} <span aria-hidden="true">↗</span></a>
        </div>
        <a class="world__show" href="${esc(w.url)}" target="_blank" rel="noopener" tabindex="-1" aria-hidden="true">
          <span class="screen screen--desk">
            <span class="screen__bar"><i></i><i></i><i></i><span>${esc(hostOf(w.url))}</span></span>
            <span class="screen__view">${clip(w.video, w.poster, `${w.title} on a computer`)}</span>
          </span>
          <span class="screen screen--phone"><span class="screen__view">${clip(w.phone, w.phonePoster, `${w.title} on a phone`)}</span></span>
        </a>
      </div>
      ${w.window ? `<img class="world__window" src="${esc(w.window)}" alt="" loading="lazy">` : ""}
    </article>`;
  }).join(""));
  $("[data-web]").style.setProperty("--n", S.websites.length);
  if (finePointer) $$(".world__show").forEach((a) => {
    a.addEventListener("pointerenter", () => cursor.show("Visit"));
    a.addEventListener("pointerleave", () => cursor.hide());
  });
  // recordings load and play only while they are on screen
  const vio = new IntersectionObserver((es) => es.forEach((en) => {
    const v = en.target;
    if (en.isIntersecting && !reduceMotion) {
      if (!v.src) v.src = v.dataset.src;
      if (v.closest(".world").style.visibility !== "hidden") v.play().catch(() => {});
    }
    else v.pause();
  }), { rootMargin: "40% 0px" });
  $$(".world video").forEach((v) => vio.observe(v));

  /* ---------- about + stats ---------- */
  $("[data-about]").textContent = S.about;
  $("[data-stats]").innerHTML = S.stats
    .map((s) => `<div class="stat reveal"><div class="stat__val"><span data-count="${s.value}">0</span><sup>${esc(s.suffix)}</sup></div><div class="stat__label">${esc(s.label)}</div></div>`)
    .join("");

  /* ---------- services ---------- */
  $("[data-services]").innerHTML = S.services
    .map((s, i) => `<li class="service reveal"><span class="service__name">${esc(s.name)}</span><span class="service__detail">${esc(s.detail)}</span></li>`)
    .join("");

  /* ---------- brands ---------- */
  $("[data-brands]").innerHTML = S.brands
    .map((b, i) => {
      const tag = b.url ? "a" : "div";
      const link = b.url ? ` href="${esc(b.url)}" target="_blank" rel="noopener"` : "";
      return `<${tag} class="brand reveal"${link}>
        <span class="brand__logo">${b.logo ? `<img src="${esc(b.logo)}" alt="${esc(b.name)} logo" loading="lazy">` : ""}</span>
        <span class="brand__name">${esc(b.name)}</span>
        <span class="brand__kind">${esc(b.kind || "")}${b.url ? " ↗" : ""}</span>
      </${tag}>`;
    })
    .join("");

  /* ---------- instagram ---------- */
  const ig = S.instagram;
  const igUrl = `https://instagram.com/${ig.handle}`;
  $$("[data-insta-link]").forEach((a) => (a.href = igUrl));
  $("[data-insta-handle]").textContent = ig.handle;
  $("[data-insta-blurb]").textContent = ig.blurb;
  const igGrid = $("[data-insta-grid]");
  const reels = (ig.reels || []).filter((r) => r && r.url);
  if (reels.length) {
    igGrid.classList.add("insta__reels");
    igGrid.innerHTML = reels
      .map((r, i) => `<a class="reel reveal" href="${esc(r.url)}" target="_blank" rel="noopener" aria-label="Watch reel ${i + 1} on Instagram: ${esc(r.audio || "")}">
          <span class="reel__media">${frame(r.cover, "", i + 41, "Reel cover")}</span>
          <span class="reel__shade"></span>
          <span class="reel__play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg></span>
          <span class="reel__bottom">
            ${r.likes ? `<span class="reel__likes">${esc(r.likes)}<small>likes</small></span>` : ""}
            ${r.audio ? `<span class="reel__audio">♪ ${esc(r.audio)}</span>` : ""}
          </span>
        </a>`)
      .join("");
  } else {
    igGrid.innerHTML = ig.posts
      .map((p, i) => `<a class="post reveal" href="${esc(p.link || igUrl)}" target="_blank" rel="noopener" aria-label="Instagram post ${i + 1}">${frame(p.thumb, "", i + 37, "Instagram post")}</a>`)
      .join("");
  }

  /* ---------- faq ---------- */
  const faq = $("[data-faq]");
  faq.innerHTML = S.faq
    .map(
      (f, i) => `<div class="faq__item">
        <button class="faq__q" aria-expanded="false" id="fq${i}" aria-controls="fa${i}">
          <span class="faq__text">${esc(f.q)}</span><span class="faq__icon" aria-hidden="true"></span>
        </button>
        <div class="faq__a" id="fa${i}" role="region" aria-labelledby="fq${i}"><div><p>${esc(f.a)}</p></div></div>
      </div>`
    )
    .join("");
  faq.addEventListener("click", (e) => {
    const q = e.target.closest(".faq__q");
    if (!q) return;
    const item = q.parentElement;
    const open = !item.classList.contains("open");
    item.classList.toggle("open", open);
    q.setAttribute("aria-expanded", open);
  });

  /* ---------- contact: quick brief -> WhatsApp or email ---------- */
  $$("[data-email]").forEach((m) => { m.href = `mailto:${S.email}`; m.textContent = S.email; });
  $$("[data-socials]").forEach((n) => (n.innerHTML = S.socials.map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a>`).join("")));
  const brief = $("[data-brief]");
  const mkChips = (list, name, type) => list.map((v) => `<label class="opt"><input type="${type}" name="${name}" value="${esc(v)}"><span>${esc(v)}</span></label>`).join("");
  $("[data-brief-need]").innerHTML = mkChips(S.brief.need, "need", "checkbox");
  $("[data-brief-when]").innerHTML = mkChips(S.brief.when, "when", "radio");
  const briefText = () => {
    const f = new FormData(brief), need = f.getAll("need"), when = f.get("when"), note = $("[data-brief-note]").value.trim();
    return [`Hi ${S.name}!`, need.length ? `I need: ${need.join(", ")}.` : "I have a project in mind.", when ? `Timeline: ${when.toLowerCase()}.` : "", note].filter(Boolean).join("\n");
  };
  const syncMail = () => ($("[data-brief-mail]").href = `mailto:${S.email}?subject=${encodeURIComponent("New project")}&body=${encodeURIComponent(briefText())}`);
  brief.addEventListener("input", syncMail);
  syncMail();
  brief.addEventListener("submit", (e) => {
    e.preventDefault();
    window.open(`https://wa.me/${S.phone.replace(/\D/g, "")}?text=${encodeURIComponent(briefText())}`, "_blank", "noopener");
  });
  const copyBtn = $("[data-copy]");
  copyBtn.addEventListener("click", async () => {
    try { await navigator.clipboard.writeText(S.email); copyBtn.textContent = "Copied"; }
    catch (_) { copyBtn.textContent = "Press Ctrl+C on the address"; }
    setTimeout(() => (copyBtn.textContent = "Copy address"), 1800);
  });

  /* ---------- shared scroll helpers ---------- */
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  // visible height above the timeline bar
  const viewH = () => innerHeight - $("[data-tl]").offsetHeight;
  const progressOf = (el) => {
    const r = el.getBoundingClientRect();
    return clamp01(-r.top / (r.height - viewH()));
  };
  const watch = (el, cb) => {
    let on = false;
    new IntersectionObserver(([en]) => (on = en.isIntersecting)).observe(el);
    const loop = (t) => {
      if (on) cb(t / 1000);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  };

  /* ---------- genre reel animation ---------- */
  (() => {
    const sec = $("[data-genres]");
    const cards = $$(".gcard", genreTrack);
    if (!sec || !cards.length) return;
    const word = $("[data-genre-word]"), idx = $("[data-genre-i]"), bar = $("[data-genre-bar]");
    $("[data-genre-n]").textContent = pad(cards.length, 2);
    // section height: enough scroll to travel the whole track
    // first and last card sit exactly in the centre at the start / end of the scroll
    const size = () => {
      genreTrack.style.paddingLeft = `${Math.max(16, (innerWidth - cards[0].offsetWidth) / 2)}px`;
      genreTrack.style.paddingRight = `${Math.max(16, (innerWidth - cards[cards.length - 1].offsetWidth) / 2)}px`;
      sec.style.height = `${innerHeight + Math.max(0, genreTrack.scrollWidth - innerWidth) + innerHeight * 0.25}px`;
    };
    size();
    addEventListener("resize", size);
    addEventListener("load", size);
    let x = 0, last = 0, cur = -1;
    watch(sec, (t) => {
      const dt = last ? Math.min(0.05, t - last) : 0.016; last = t;
      const p = progressOf(sec);
      const travel = Math.max(0, genreTrack.scrollWidth - innerWidth);
      x += (p * travel - x) * (1 - Math.pow(0.0004, dt));
      genreTrack.style.transform = `translate3d(${(-x).toFixed(1)}px, 0, 0)`;
      bar.style.transform = `scaleX(${p.toFixed(4)})`;
      const mid = innerWidth / 2;
      let best = 0, bestD = 1e9;
      cards.forEach((c, i) => {
        const r = c.getBoundingClientRect();
        const dpx = r.left + r.width / 2 - mid;
        const d = dpx / innerWidth;                       // -1 .. 1 across the screen
        const ad = Math.min(1, Math.abs(d));
        if (Math.abs(dpx) < bestD) { bestD = Math.abs(dpx); best = i; }
        const focus = 1 - Math.min(1, ad * 2.2);          // 1 at centre -> 0 off-centre
        c.style.setProperty("--focus", focus.toFixed(3));
        c.style.transform = `translateY(${(ad * 40).toFixed(1)}px) scale(${(0.82 + focus * 0.18).toFixed(4)}) rotate(${(d * -3).toFixed(2)}deg)`;
        const img = c.querySelector(".gcard__frame > *");
        if (img) img.style.transform = `translateX(${(d * -8).toFixed(2)}%) scale(1.18)`;
      });
      if (best !== cur) {
        cur = best;
        idx.textContent = pad(best + 1, 2);
        word.classList.remove("in"); void word.offsetWidth;
        word.textContent = S.stills[best].genre || "";
        word.style.fontSize = "100px";                                  // always fits the screen, edge to edge
        word.style.fontSize = Math.min((100 * innerWidth * 0.96) / word.offsetWidth, innerHeight * 0.5) + "px";
        word.classList.add("in");
      }
    });
  })();

  /* ---------- Cedar: forward-falling stack of frames ---------- */
  // Cards sit on a line that runs from far/up to near/down. Card s=0 is in focus (centre);
  // s<0 recede up & shrink (slight blur), s>0 come toward the camera, grow & blur heavily.
  const ring = $("[data-ring]");
  const ringTrack = $("[data-ring-track]");
  const ringItems = [...S.cinema.frames];
  while (ringItems.length < 10) ringItems.push(...ringItems.slice(0, 10 - ringItems.length));
  const RN = ringItems.length;
  $("[data-ring-title]").innerHTML = S.cinema.title.map(esc).join("<br>");
  // Cedar blur-in text: every character fades in from a blur
  const ringText = $("[data-ring-text]");
  ringText.setAttribute("aria-label", S.cinema.text);
  let ci = 0;
  ringText.innerHTML = S.cinema.text
    .split(" ")
    .map((w) => `<span class="bw" aria-hidden="true">${[...w].map((c) => `<span class="bc" style="--d:${(ci++ * 0.018).toFixed(3)}s">${esc(c)}</span>`).join("")}</span>`)
    .join(" ");
  new IntersectionObserver(([e]) => e.isIntersecting && ring.classList.add("text-in"), { threshold: 0.25 }).observe(ring);

  ringTrack.innerHTML = ringItems
    .map((it, i) => `<div class="ring__card" data-r="${i}">${frame(it.src, "", i + 5, it.caption)}</div>`)
    .join("");
  const ringCards = $$(".ring__card", ringTrack);
  ringTrack.addEventListener("click", (e) => {
    const c = e.target.closest(".ring__card");
    if (!c) return;
    playItem(ringItems[c.dataset.r]);
  });
  const blurOK = !reduceMotion;
  let ringOff = 0, ringLast = 0, ringDrift = 0, ringHover = -1;
  // hover: the card under the cursor pops forward; the idle drift pauses so it doesn't slide away
  const lift = ringCards.map(() => 0);
  ringTrack.addEventListener("pointerover", (e) => {
    const c = e.target.closest(".ring__card");
    if (c && e.pointerType !== "touch") { ringHover = +c.dataset.r; cursor.show("Play"); }
  });
  ringTrack.addEventListener("pointerout", (e) => {
    const c = e.target.closest(".ring__card");
    if (c && !c.contains(e.relatedTarget)) { ringHover = -1; cursor.hide(); }
  });
  watch(ring, (t) => {
    const dt = ringLast ? Math.min(0.05, t - ringLast) : 0;
    ringLast = t;
    // scroll drives the stack, plus a slow drift so it's alive when idle; eased for smoothness
    if (ringHover < 0 && !reduceMotion) ringDrift += dt * 0.12;
    const target = progressOf(ring) * 7 + ringDrift;
    ringOff += (target - ringOff) * (1 - Math.pow(0.002, dt || 0.016));
    const cw = ringCards[0].offsetWidth, chh = ringCards[0].offsetHeight;
    const gapY = chh * 0.6, gapZ = cw * 0.3;
    ringCards.forEach((c, i) => {
      let s = (((i - ringOff) % RN) + RN) % RN;
      if (s > 3) s -= RN;                       // window: far (-RN+3) ... near (+3)
      const vis = s < -6 ? 0 : clamp01((s + 6) / 1.2) * clamp01((2.9 - s) / 0.7);
      c.style.opacity = vis.toFixed(3);
      c.style.visibility = vis > 0 ? "visible" : "hidden";
      lift[i] += ((ringHover === i ? 1 : 0) - lift[i]) * (1 - Math.pow(0.0005, dt || 0.016));
      const L = lift[i] < 0.002 ? 0 : lift[i];
      const e = L * L * (3 - 2 * L);
      c.style.zIndex = String(e > 0.02 ? 1000 : 100 + Math.round(s * 10));
      c.style.transform =
        `translate3d(0, ${(s * gapY - e * chh * 0.1).toFixed(1)}px, ${(s * gapZ + e * gapZ * 0.55).toFixed(1)}px) ` +
        `rotateX(${(9 * (1 - e)).toFixed(2)}deg) scale(${(1 + e * 0.06).toFixed(4)})`;
      c.style.boxShadow = e > 0.01 ? `0 ${(30 * e).toFixed(1)}px ${(70 * e).toFixed(1)}px rgba(0,0,0,${(0.55 * e).toFixed(3)})` : "";
      if (blurOK) {
        const b = (s > 0.9 ? (s - 0.9) * 7 : 0) * (1 - e);
        c.style.filter = b > 0.05 ? `blur(${Math.min(12, b).toFixed(1)}px)` : "none";
      }
    });
  });

  /* ---------- reveal + counters ---------- */
  const countUp = (el) => {
    const end = +el.dataset.count;
    const t0 = performance.now();
    const step = (t) => {
      const k = Math.min(1, (t - t0) / 1600);
      el.textContent = Math.round(end * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const io = new IntersectionObserver(
    (entries) =>
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        en.target.classList.add("in");
        const c = en.target.querySelector("[data-count]");
        if (c) countUp(c);
        io.unobserve(en.target);
      }),
    { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
  );
  $$(".reveal").forEach((el, i) => {
    el.style.transitionDelay = `${(i % 4) * 0.06}s`;
    io.observe(el);
  });

  /* ---------- loader: take the photo (viewfinder, AF, shutter, sound) ---------- */
  const loader = $(".loader");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let finished = false;
  const finish = () => {
    if (finished) return;
    finished = true;
    document.body.classList.remove("is-loading");
    document.body.style.overflow = "";
    document.body.classList.add("is-ready");
    dispatchEvent(new Event("site:ready"));
    setTimeout(() => loader && loader.remove(), 1200);
  };
  document.body.classList.add("is-loading");
  const scene = $("[data-loader-scene]");
  if (scene) scene.style.backgroundImage = `url("${portraitSrc}")`;
  // the camera intro plays once per visit, and never when a link points at a section
  let seen = false;
  try { seen = !!sessionStorage.getItem("intro"); document.documentElement.classList.contains("is3d") || sessionStorage.setItem("intro", "1"); } catch (_) {}
  if (document.documentElement.classList.contains("is3d")) {   // the 3D version has its own opening (stage/main.js) and calls finish itself
    loader && loader.remove();
    window.SITE_UI.finish = finish;
  } else if (!loader || reduce || seen || location.hash.length > 1) {
    loader && loader.remove();
    finish();
  } else {
    document.body.style.overflow = "hidden";             // also pauses smooth-scroll during the intro

    // --- viewfinder details: AF points + histogram ---
    $("[data-af-points]").innerHTML = Array.from({ length: 28 }, () => `<i style="--d:${(Math.random() * 0.3).toFixed(2)}s"></i>`).join("");
    const hist = $("[data-hist]");
    hist.innerHTML = Array.from({ length: 32 }, () => "<i></i>").join("");
    const bars = $$("i", hist);
    const shapeHist = (spread, jitter) => bars.forEach((b, i) => {
      const x = (i - 13) / spread;
      b.style.setProperty("--h", `${Math.max(4, Math.min(100, Math.exp(-x * x) * 92 + Math.random() * jitter))}%`);
    });
    shapeHist(4, 40);
    const histTimer = setInterval(() => shapeHist(5 + Math.random() * 3, 25), 260);

    // --- sound: synthesised with Web Audio (no files) ---
    let ac = null, master = null;
    const audio = () => {
      if (!ac) {
        try {
          ac = new (window.AudioContext || window.webkitAudioContext)();
          master = ac.createGain(); master.gain.value = 0.7; master.connect(ac.destination);
        } catch (_) { ac = null; }
      }
      return ac;
    };
    const noise = (dur) => {
      const buf = ac.createBuffer(1, Math.ceil(ac.sampleRate * dur), ac.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const src = ac.createBufferSource(); src.buffer = buf; return src;
    };
    const burst = (t, freq, q, gain, decay) => {
      const src = noise(decay + 0.05), f = ac.createBiquadFilter(), g = ac.createGain();
      f.type = "bandpass"; f.frequency.value = freq; f.Q.value = q;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + decay);
      src.connect(f).connect(g).connect(master); src.start(t); src.stop(t + decay + 0.05);
    };
    const tone = (t, f0, f1, dur, gain, type = "sine") => {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(master); o.start(t); o.stop(t + dur + 0.02);
    };
    const sndFocus = (t) => { tone(t, 2730, 2730, 0.05, 0.12); tone(t + 0.07, 2730, 2730, 0.05, 0.12); };
    const sndShutter = (t) => {
      burst(t, 4200, 0.9, 0.9, 0.035);          // shutter curtain
      tone(t, 150, 50, 0.07, 0.45);              // body thump
      tone(t + 0.004, 3800, 3000, 0.03, 0.05, "triangle");
      burst(t + 0.07, 2300, 1.3, 0.7, 0.05);    // mirror returns
      tone(t + 0.07, 110, 45, 0.06, 0.3);
    };
    const sndWind = (t) => {                     // film advance / motor whirr
      const src = noise(0.5), f = ac.createBiquadFilter(), g = ac.createGain(), env = ac.createGain();
      const lfo = ac.createOscillator(), lfoG = ac.createGain();
      f.type = "bandpass"; f.Q.value = 2; f.frequency.setValueAtTime(700, t); f.frequency.exponentialRampToValueAtTime(1600, t + 0.42);
      lfo.type = "square"; lfo.frequency.value = 32; lfoG.gain.value = 0.5; g.gain.value = 0.5;
      lfo.connect(lfoG).connect(g.gain);
      env.gain.setValueAtTime(0.0001, t); env.gain.exponentialRampToValueAtTime(0.35, t + 0.04); env.gain.setValueAtTime(0.35, t + 0.34); env.gain.exponentialRampToValueAtTime(0.0001, t + 0.46);
      src.connect(f).connect(g).connect(env).connect(master);
      src.start(t); src.stop(t + 0.5); lfo.start(t); lfo.stop(t + 0.5);
    };

    // --- 8-blade aperture shutter ---
    const iris = $("[data-iris]");
    const BL = 8;
    iris.innerHTML = Array.from({ length: BL }, () => '<span class="blade"></span>').join("");
    const blades = $$(".blade", iris);
    const far = () => Math.hypot(innerWidth, innerHeight) * 1.25;
    const setR = (r, twist) => blades.forEach((b, i) => (b.style.transform = `rotate(${(i * 360) / BL}deg) translateY(${(-r).toFixed(1)}px) rotate(${twist}deg)`));
    const tween = (from, to, ms, ease, done) => {
      const t0 = performance.now();
      const step = (now) => {
        const k = Math.min(1, (now - t0) / ms), e = ease(k);
        setR(from + (to - from) * e, -18 - 14 * (1 - Math.abs(from + (to - from) * e) / far()));   // blades twist as they close
        k < 1 ? requestAnimationFrame(step) : done && done();
      };
      requestAnimationFrame(step);
    };
    setR(far(), -18);

    // --- the shot ---
    let fired = false;
    const WAIT = 1200;                                    // self-timer: shoots by itself if nobody taps
    loader.style.setProperty("--wait", WAIT / 1000 + "s");
    const shoot = (withSound) => {
      if (fired) return;
      fired = true;
      clearTimeout(autoTimer);
      clearInterval(histTimer);
      const ctx = withSound ? audio() : null;
      const sound = !!ctx && ctx.state === "running";
      loader.classList.add("af");                         // half-press: focus locks + beep
      if (sound) sndFocus(ctx.currentTime + 0.01);
      shapeHist(5, 6);
      setTimeout(() => {                                  // full press: shutter
        if (sound) sndShutter(ctx.currentTime + 0.005);
        tween(far(), -24, 80, (k) => k * k, () => {
          setTimeout(() => {
            loader.classList.add("open", "flash");
            finish();
            if (sound) sndWind(ctx.currentTime + 0.06);
            tween(-24, far(), 500, (k) => 1 - Math.pow(1 - k, 4));
            setTimeout(() => ac && ac.close && ac.close(), 1500);
          }, 30);
        });
      }, 120);
    };
    // a real tap/click/key is needed before a browser allows sound
    const onGesture = (e) => {
      if (fired) return;
      if (e.type === "keydown" && ![" ", "Enter", "Escape"].includes(e.key)) return;
      if (e.type === "keydown") e.preventDefault();
      const ctx = audio();
      if (ctx && ctx.state !== "running") ctx.resume().then(() => shoot(true), () => shoot(false));
      else shoot(true);
    };
    loader.addEventListener("click", onGesture);
    addEventListener("keydown", onGesture);
    loader.addEventListener("wheel", () => shoot(true), { passive: true });   // scrolling also takes the shot
    const autoTimer = setTimeout(() => shoot(true), WAIT);
    $(".vf-shoot", loader).focus({ preventScroll: true });
  }
})();
