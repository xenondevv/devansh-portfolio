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
    document.body.style.overflow = "hidden";
    $("[data-close]").focus();
  };
  const closeLightbox = () => {
    lb.hidden = true;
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
            // browsers may block autoplay *with sound* — fall back to muted playback + a sound button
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
  const year = new Date().getFullYear();
  $$("[data-year]").forEach((el) => (el.textContent = year));
  $$("[data-name]").forEach((el) => (el.innerHTML = `${esc(S.name)}<sup>®</sup>`));
  $$("[data-name-plain]").forEach((el) => (el.textContent = S.name));
  $("[data-location]").textContent = S.location;
  $("[data-available]").textContent = S.available ? "Available for work" : "Currently booked";
  $(".status").classList.toggle("off", !S.available);

  // Titarvl-style clock: 18:14:51 GMT+5:30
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

  /* ---------- hero (Kern) ---------- */
  // Placeholder portrait (in colour, so the Kern colour-reveal still works before a real photo is added)
  const placeholderSVG = `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="1000" viewBox="0 0 1600 1000">
      <defs>
        <radialGradient id="b" cx="50%" cy="35%" r="75%"><stop offset="0" stop-color="#d8c9b4"/><stop offset="1" stop-color="#9c8f80"/></radialGradient>
        <linearGradient id="f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b07a5a"/><stop offset=".55" stop-color="#8a5a40"/><stop offset=".56" stop-color="#2e3a4a"/><stop offset="1" stop-color="#1e2632"/></linearGradient>
      </defs>
      <rect width="1600" height="1000" fill="url(#b)"/>
      <path d="M800 120c-120 0-200 95-200 225 0 95 40 175 95 215v60c-150 30-300 110-340 380h890c-40-270-190-350-340-380v-60c55-40 95-120 95-215 0-130-80-225-200-225z" fill="url(#f)"/>
      <text x="800" y="150" fill="#6b5f52" font-family="monospace" font-size="18" text-anchor="middle" letter-spacing="2">[ YOUR PORTRAIT HERE ]</text>
    </svg>`;
  const portraitSrc = S.portrait || "data:image/svg+xml;charset=utf-8," + encodeURIComponent(placeholderSVG);
  $("[data-portrait]").innerHTML = `<div class="hero__figure"><img class="hero__gray" src="${esc(portraitSrc)}" alt="${S.portrait ? `Portrait of ${esc(S.name)}` : ""}"></div><canvas class="hero__reveal" aria-hidden="true"></canvas>`;

  // Kern colour reveal — a smooth, liquid blob that follows the cursor anywhere on the hero.
  // Mask is drawn at low resolution from soft dots, thresholded into a gooey shape, then upscaled
  // (bilinear) so the edge stays smooth. Through the mask we paint the light "colour" wall + the colour photo.
  (() => {
    const hero = $(".hero");
    const fig = $(".hero__figure");
    const cv = $(".hero__reveal");
    const ctx = cv.getContext("2d");
    const mask = document.createElement("canvas");
    const mctx = mask.getContext("2d", { willReadFrequently: true });
    const colorFig = document.createElement("canvas"); // colour photo with the same side fade as the B&W one
    const img = new Image();
    img.src = portraitSrc;
    const SCALE = 0.25, LIFE = 1.6;
    const WALL = "#cfcdc8";
    let W = 0, H = 0, dpr = 1, visible = true, ready = false;
    let tx = 0, ty = 0, hx = 0, hy = 0, inside = false, primed = false, headR = 0, lastX = -1e4, lastY = -1e4;
    const pts = [];

    const buildColorFig = () => {
      if (!ready) return;
      const fw = Math.round(fig.clientWidth), fh = Math.round(fig.clientHeight);
      if (!fw || !fh) return;
      colorFig.width = fw; colorFig.height = fh;
      const c = colorFig.getContext("2d");
      c.clearRect(0, 0, fw, fh);
      c.drawImage(img, 0, 0, fw, fh);
      if (hero.classList.contains("hero--cutout")) {
        const g = c.createLinearGradient(0, 0, fw, 0);
        g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(0.09, "#000"); g.addColorStop(0.91, "#000"); g.addColorStop(1, "rgba(0,0,0,0)");
        c.globalCompositeOperation = "destination-in";
        c.fillStyle = g; c.fillRect(0, 0, fw, fh);
        c.globalCompositeOperation = "source-over";
      }
    };
    const size = () => {
      dpr = Math.min(2, devicePixelRatio || 1);
      W = hero.clientWidth; H = hero.clientHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      mask.width = Math.max(1, Math.round(W * SCALE)); mask.height = Math.max(1, Math.round(H * SCALE));
      buildColorFig();
    };
    new ResizeObserver(size).observe(hero);
    new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(hero);

    img.onload = () => {
      ready = true;
      fig.style.aspectRatio = `${img.naturalWidth} / ${img.naturalHeight}`;
      try {
        const t = document.createElement("canvas");
        t.width = t.height = 24;
        const tc = t.getContext("2d");
        tc.drawImage(img, 0, 0, 24, 24);
        const d = tc.getImageData(0, 0, 24, 24).data;
        let sum = 0, n = 0, alpha = 0;
        for (let y = 0; y < 24; y++) for (const x of [0, 1, 22, 23]) {
          const i = (y * 24 + x) * 4;
          sum += 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]; alpha += d[i + 3]; n++;
        }
        if (alpha / n > 200) {
          const L = Math.round(sum / n);
          hero.style.setProperty("--hero-bg", `rgb(${L},${L},${L})`);
        } else hero.classList.add("hero--cutout");
      } catch (_) {}
      requestAnimationFrame(size);
    };

    hero.addEventListener("pointermove", (e) => {
      const r = hero.getBoundingClientRect();
      const k = hero.clientWidth / r.width || 1;   // undo the scroll zoom
      tx = (e.clientX - r.left) * k; ty = (e.clientY - r.top) * k;
      if (!primed) { hx = tx; hy = ty; primed = true; }
      inside = true;
    });
    hero.addEventListener("pointerleave", () => (inside = false));

    const nameLayer = document.createElement("canvas");
    const nameEl = $(".hero__name");
    const buildName = () => {
      if (!W) return;
      nameLayer.width = cv.width; nameLayer.height = cv.height;
      const c = nameLayer.getContext("2d");
      const cs = getComputedStyle(nameEl);
      const fs = parseFloat(cs.fontSize);
      const ls = parseFloat(cs.letterSpacing) || 0;
      const hr = hero.getBoundingClientRect(), k = hero.clientWidth / hr.width || 1;
      const spans = [...nameEl.children];
      if (!spans.length) return;
      // read the real baseline from the DOM: a 0x0 inline-block sits on the baseline
      if (baseOff === null) {
        const mark = document.createElement("i");
        mark.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline";
        spans[0].appendChild(mark);
        baseOff = (mark.getBoundingClientRect().bottom - spans[0].getBoundingClientRect().top) * k;
        mark.remove();
      }
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.font = `${cs.fontWeight} ${fs}px ${cs.fontFamily}`;
      c.strokeStyle = cs.color;
      c.lineJoin = "round";
      spans.forEach((sp) => {
        let ch = sp.textContent.replace(/\u00a0/g, " ");
        if (cs.textTransform === "uppercase") ch = ch.toUpperCase();
        if (!ch.trim()) return;
        const r = sp.getBoundingClientRect();
        const x = (r.left - hr.left) * k, y = (r.top - hr.top) * k + baseOff;
        // match the DOM glyph width exactly (CSS uses a wider stretch than canvas can select)
        const sx = Math.max(0.5, (r.width * k - ls) / (c.measureText(ch).width || 1));
        c.setTransform(dpr * sx, 0, 0, dpr, x * dpr, y * dpr);
        c.lineWidth = Math.max(1.5, fs * 0.012) / sx;
        c.strokeText(ch, 0, 0);
      });
      c.setTransform(1, 0, 0, 1, 0, 0);
    };
    let nameDirty = true, baseOff = null, builtY = "";
    addEventListener("resize", () => { nameDirty = true; baseOff = null; });
    document.fonts && document.fonts.ready.then(() => { nameDirty = true; baseOff = null; });
    hero.addEventListener("pointerenter", () => (nameDirty = true));

    const smooth = (x) => x * x * (3 - 2 * x);
    let last = performance.now();
    const loop = (now) => {
      requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!visible || !ready || !W || hero.classList.contains("is-covered")) return;
      const t = now / 1000;

      // eased follower -> fluid motion instead of jittery raw pointer
      // steady head blob that eases in/out; trail points only while actually moving
      headR += ((inside ? 1 : 0) - headR) * (1 - Math.pow(0.004, dt));
      if (inside) {
        const k = 1 - Math.pow(0.0008, dt);
        hx += (tx - hx) * k; hy += (ty - hy) * k;
        if (Math.hypot(hx - lastX, hy - lastY) > 8) { pts.push({ x: hx, y: hy, t }); lastX = hx; lastY = hy; }
      }
      while (pts.length && t - pts[0].t > LIFE) pts.shift();

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, cv.width, cv.height);
      if (!pts.length && headR < 0.01) return;
      // the name moves with the scroll animation -> rebuild the outline whenever its position changes
      const nameKey = nameEl.style.translate + "|" + hero.style.transform;
      if (nameDirty || nameKey !== builtY) { buildName(); nameDirty = false; builtY = nameKey; }

      // 1) soft dots into the low-res mask
      const mw = mask.width, mh = mask.height;
      mctx.clearRect(0, 0, mw, mh);
      mctx.globalCompositeOperation = "lighter";
      const base = Math.max(70, Math.min(W, H) * 0.17) * SCALE;
      const dot = (px, py, r, a) => {
        if (r <= 0.5 || a <= 0.002) return;
        const x = px * SCALE, y = py * SCALE;
        const g = mctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(255,255,255,${a})`);
        g.addColorStop(1, "rgba(255,255,255,0)");
        mctx.fillStyle = g;
        mctx.beginPath(); mctx.arc(x, y, r, 0, Math.PI * 2); mctx.fill();
      };
      for (const p of pts) {
        const life = smooth(Math.max(0, 1 - (t - p.t) / LIFE));
        dot(p.x, p.y, base * (0.35 + 0.65 * life), 0.55 * life);
      }
      dot(hx, hy, base * 1.15, 0.9 * smooth(Math.min(1, headR)));
      mctx.globalCompositeOperation = "source-over";
      // 2) threshold -> liquid blob with a soft, anti-aliased edge
      const im = mctx.getImageData(0, 0, mw, mh), d = im.data;
      for (let i = 0; i < d.length; i += 4) {
        const v = d[i + 3];
        const a = v < 70 ? 0 : v > 110 ? 255 : ((v - 70) / 40) * 255;
        d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = a;
      }
      mctx.putImageData(im, 0, 0);

      // 3) upscale mask, then paint wall tone + colour photo through it
      ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
      ctx.drawImage(mask, 0, 0, cv.width, cv.height);
      ctx.globalCompositeOperation = "source-in";
      if (hero.classList.contains("hero--cutout")) { ctx.fillStyle = WALL; ctx.fillRect(0, 0, cv.width, cv.height); ctx.globalCompositeOperation = "source-atop"; }
      // figure is centred (left:50% + translateX(-50%)); offsetTop is unaffected by transforms
      const fw = fig.offsetWidth, fh = fig.offsetHeight;
      ctx.drawImage(colorFig, ((W - fw) / 2) * dpr, fig.offsetTop * dpr, fw * dpr, fh * dpr);
      // 4) the name turns into a yellow outline inside the blob, the colour photo shows through the letters
      if (nameLayer.width) ctx.drawImage(nameLayer, 0, 0);
      ctx.globalCompositeOperation = "source-over";
    };
    requestAnimationFrame(loop);
  })();
  $("[data-roleline]").textContent = S.roles.join(" · ");
  $("[data-locline]").textContent = `Based in ${S.location} - ${S.available ? "open to freelance" : "currently booked"}`;
  const nameEl = $("[data-wordmark]");
  nameEl.innerHTML = [...S.name].map((c, i) => `<span style="transition-delay:${0.2 + i * 0.05}s">${c === " " ? "&nbsp;" : esc(c)}</span>`).join("");
  nameEl.setAttribute("aria-label", S.name);
  // Fit the name to ~92% of the viewport width (Kern fills the screen edge to edge)
  const fitName = () => {
    nameEl.style.fontSize = "100px";
    const w = nameEl.scrollWidth;
    const target = Math.min(innerWidth * 0.94, innerHeight * 1.6);
    nameEl.style.fontSize = (100 * target) / w + "px";
  };
  document.fonts ? document.fonts.ready.then(fitName) : fitName();
  fitName();
  addEventListener("resize", fitName);

  /* ---------- Kern pill menu ---------- */
  const pill = $("[data-pill]");
  const pillBtn = $(".pill__head", pill);
  const setPill = (open) => {
    pill.classList.toggle("open", open);
    pillBtn.setAttribute("aria-expanded", open);
  };
  pillBtn.addEventListener("click", () => setPill(!pill.classList.contains("open")));
  pill.addEventListener("click", (e) => e.target.closest(".pill__nav a") && setPill(false));
  document.addEventListener("click", (e) => !pill.contains(e.target) && setPill(false));
  addEventListener("keydown", (e) => e.key === "Escape" && setPill(false));


  /* ---------- work index + filters ---------- */
  // section chips: exactly one section is shown at a time (starts on the first section that has videos)
  const filters = $("[data-filters]");
  const firstCat = S.categories.find((c) => S.projects.some((p) => p.category === c)) || S.categories[0];
  filters.innerHTML = S.categories
    .map((c) => {
      const n = S.projects.filter((p) => p.category === c).length;
      return `<button class="chip${n ? "" : " chip--empty"}" aria-pressed="${c === firstCat}" data-cat="${esc(c)}">${esc(c)}<sup>${n}</sup></button>`;
    })
    .join("");

  const index = $("[data-index]");
  index.innerHTML = S.projects
    .map(
      (p, i) => `
      <li class="index__item reveal" data-cat="${esc(p.category)}">
        <button class="index__btn" data-i="${i}" data-sub="${[p.category, p.year].filter(Boolean).map(esc).join(" · ")}">
          <span class="index__thumb">${frame(p.thumb, "", i, p.title)}</span>
          <span class="index__num">${pad(i + 1)}</span>
          <span class="index__title">${esc(p.title)}</span>
          <span class="index__meta">${esc(p.category)}</span>
          <span class="index__meta index__meta--role">${esc(p.role)}</span>
          <span class="index__year">${esc(p.year)}</span>
        </button>
      </li>`
    )
    .join("") + `<li class="index__empty" hidden><span class="mono">[ new work coming soon ]</span></li>`;

  const showSection = (cat) => {
    $$(".chip", filters).forEach((c) => c.setAttribute("aria-pressed", c.dataset.cat === cat));
    let shown = 0;
    $$(".index__item", index).forEach((li) => {
      li.hidden = li.dataset.cat !== cat;
      if (!li.hidden) {
        shown++;
        li.querySelector(".index__num").textContent = pad(shown);   // numbering restarts per section
        li.classList.add("in");
      }
    });
    $(".index__empty", index).hidden = shown > 0;
  };
  filters.addEventListener("click", (e) => {
    const b = e.target.closest(".chip");
    if (b) showSection(b.dataset.cat);
  });
  showSection(firstCat);

  index.addEventListener("click", (e) => {
    const b = e.target.closest(".index__btn");
    if (!b) return;
    const p = S.projects[b.dataset.i];
    // Instagram doesn't allow its reels to play inside other sites -> open the reel on Instagram
    if (/instagram\.com\//.test(p.video || "")) return window.open(p.video, "_blank", "noopener");
    openLightbox({ video: p.video, poster: p.thumb, caption: [p.title, p.category, p.role].filter(Boolean).join(" · ") });
  });

  // Cursor bubble + floating preview on desktop
  if (finePointer) {
    const cursor = $(".cursor");
    const prev = $(".hover-preview");
    const prevInner = $(".hover-preview__inner");
    let x = 0, y = 0, cx = 0, cy = 0, px = 0, py = 0;
    addEventListener("mousemove", (e) => { x = e.clientX; y = e.clientY; }, { passive: true });
    const loop = () => {
      cx += (x - cx) * 0.25; cy += (y - cy) * 0.25;
      px += (x - px) * 0.12; py += (y - py) * 0.12;
      cursor.style.translate = `${cx}px ${cy}px`;
      prev.style.translate = `${px}px ${py}px`;
      requestAnimationFrame(loop);
    };
    loop();
    index.addEventListener("mouseover", (e) => {
      const b = e.target.closest(".index__btn");
      if (!b) return;
      const i = +b.dataset.i;
      prevInner.innerHTML = frame(S.projects[i].thumb, S.projects[i].category, i);
      prev.classList.toggle("is-vertical", /\/shorts\/|instagram\.com\//.test(S.projects[i].video || ""));
      prev.classList.add("on");
      cursor.classList.add("on");
    });
    index.addEventListener("mouseleave", () => { prev.classList.remove("on"); cursor.classList.remove("on"); });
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
    .map((g, i) => `<button class="chip" aria-selected="${i === 0}" data-g="${i}">${pad(i + 1, 2)} — ${esc(g.title)}</button>`)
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
          <span class="mono">[${pad(i + 1, 2)}] ${esc(g.genre || "")}</span>
          <span class="gcard__title">${esc(g.caption)}</span>
        </span>
      </button>`
    )
    .join("");
  genreTrack.addEventListener("click", (e) => {
    const f = e.target.closest(".gcard");
    if (!f) return;
    const g = S.stills[f.dataset.s];
    if (g.video && /instagram\.com\//.test(g.video)) return window.open(g.video, "_blank", "noopener");
    if (g.video) openLightbox({ video: g.video, poster: g.src, caption: [g.caption, g.genre].filter(Boolean).join(" · ") });
    else if (g.src) openLightbox({ image: g.src, caption: g.caption });
  });

  /* ---------- websites ---------- */
  $("[data-sites]").innerHTML = S.websites
    .map((w, i) => {
      const host = w.url && w.url !== "#" ? w.url.replace(/^https?:\/\//, "").replace(/\/$/, "") : "yoursite.com";
      return `<a class="site reveal" href="${esc(w.url || "#")}" ${w.url && w.url !== "#" ? 'target="_blank" rel="noopener"' : ""}>
        <div class="site__browser">
          <div class="site__bar"><i></i><i></i><i></i><span class="site__url">${esc(host)}</span></div>
          <div class="site__shot">${frame(w.thumb, "Website screenshot", i + 23, w.title)}</div>
        </div>
        <div class="site__info">
          <div><div class="site__title">${esc(w.title)}<span>↗</span></div><div class="site__meta">${esc(w.type)}</div></div>
          <span class="mono dim">${[w.stack, w.year].filter(Boolean).map(esc).join(" · ")}</span>
        </div>
      </a>`;
    })
    .join("");

  /* ---------- about + stats ---------- */
  $("[data-about]").textContent = S.about;
  $("[data-stats]").innerHTML = S.stats
    .map((s) => `<div class="stat reveal"><div class="stat__val"><span data-count="${s.value}">0</span><sup>${esc(s.suffix)}</sup></div><div class="stat__label">${esc(s.label)}</div></div>`)
    .join("");

  /* ---------- services ---------- */
  $("[data-services]").innerHTML = S.services
    .map((s, i) => `<li class="service reveal"><span class="service__num">${pad(i + 1, 2)}</span><span class="service__name">${esc(s.name)}</span><span class="service__detail">${esc(s.detail)}</span></li>`)
    .join("");

  /* ---------- brands ---------- */
  $("[data-brands]").innerHTML = S.brands
    .map((b, i) => {
      const tag = b.url ? "a" : "div";
      const link = b.url ? ` href="${esc(b.url)}" target="_blank" rel="noopener"` : "";
      return `<${tag} class="brand reveal"${link}>
        <span class="brand__num mono">${pad(i + 1, 2)}</span>
        <span class="brand__logo">${b.logo ? `<img src="${esc(b.logo)}" alt="${esc(b.name)} logo" loading="lazy">` : ""}</span>
        <span class="brand__name">${esc(b.name)}</span>
        <span class="brand__kind mono">${esc(b.kind || "")}${b.url ? " ↗" : ""}</span>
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
          <span class="reel__top mono"><span>[${pad(i + 1, 2)}]</span><span>Reel</span></span>
          <span class="reel__play" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg></span>
          <span class="reel__bottom">
            ${r.likes ? `<span class="reel__likes">${esc(r.likes)}<small>likes</small></span>` : ""}
            ${r.audio ? `<span class="reel__audio mono">♪ ${esc(r.audio)}</span>` : ""}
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
          <span class="faq__num">[${pad(i + 1, 2)}]</span><span class="faq__tag">${esc(f.tag)}</span>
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

  /* ---------- contact + footer ---------- */
  $$("[data-email]").forEach((m) => { m.href = `mailto:${S.email}`; m.textContent = S.email; });
  $$("[data-socials]").forEach((n) => (n.innerHTML = S.socials.map((s) => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.label)}</a>`).join("")));

  /* ---------- shared scroll helpers ---------- */
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const progressOf = (el) => {
    const r = el.getBoundingClientRect();
    return clamp01(-r.top / (r.height - innerHeight));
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
      sec.style.height = `${innerHeight + Math.max(0, genreTrack.scrollWidth - innerWidth) + innerHeight * 0.6}px`;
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
        word.classList.add("in");
      }
    });
  })();

  /* ---------- Cedar: forward-falling stack of frames ---------- */
  // Cards sit on a line that runs from far/up to near/down. Card s=0 is in focus (centre);
  // s<0 recede up & shrink (slight blur), s>0 come toward the camera, grow & blur heavily.
  const ring = $("[data-ring]");
  const ringTrack = $("[data-ring-track]");
  const ringItems = (S.cinema.frames && S.cinema.frames.length
    ? S.cinema.frames.map((f) => ({ src: f.src, label: f.caption, video: f.video, caption: f.caption }))
    : [
        ...S.stills.map((s) => ({ src: s.src, label: s.caption, image: s.src })),
        ...S.projects.map((p) => ({ src: p.thumb, label: p.title, video: p.video, caption: p.title })),
      ]);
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
    .map((it, i) => `<div class="ring__card" data-r="${i}">${frame(it.src, "", i + 5, it.label)}</div>`)
    .join("");
  const ringCards = $$(".ring__card", ringTrack);
  ringTrack.addEventListener("click", (e) => {
    const c = e.target.closest(".ring__card");
    if (!c) return;
    const it = ringItems[c.dataset.r];
    it.image ? openLightbox({ image: it.image, caption: it.label }) : openLightbox({ video: it.video, poster: it.src, caption: it.caption });
  });
  const blurOK = !reduceMotion;
  let ringOff = 0, ringLast = 0, ringDrift = 0, ringHover = -1;
  // hover: the card under the cursor pops forward; the idle drift pauses so it doesn't slide away
  const lift = ringCards.map(() => 0);
  ringTrack.addEventListener("pointerover", (e) => {
    const c = e.target.closest(".ring__card");
    if (c && e.pointerType !== "touch") ringHover = +c.dataset.r;
  });
  ringTrack.addEventListener("pointerout", (e) => {
    const c = e.target.closest(".ring__card");
    if (c && !c.contains(e.relatedTarget)) ringHover = -1;
  });
  watch(ring, (t) => {
    const dt = ringLast ? Math.min(0.05, t - ringLast) : 0;
    ringLast = t;
    // scroll drives the stack, plus a slow drift so it's alive when idle; eased for smoothness
    if (ringHover < 0 && !reduceMotion) ringDrift += dt * 0.12;
    const target = progressOf(ring) * 9 + ringDrift;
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
        const b = (s > 0.25 ? (s - 0.25) * 9 : s < -0.6 ? (-s - 0.6) * 1.6 : 0) * (1 - e);
        c.style.filter = b > 0.05 ? `blur(${Math.min(22, b).toFixed(1)}px)` : "none";
      }
    });
  });

  /* ---------- Titarvl: cards fanned 360° around one diagonal spine ---------- */
  // Every card shares one hinge edge on a tilted spine (like pages of a book opened all the way round).
  // All cards are the same size; each one is a different film (front and back), and clicking plays it.
  const burst = $("[data-burst]");
  const burstRot = $("[data-burst-rot]");
  const films = S.projects.filter((p) => p.thumb && p.category !== "Documentary");
  const BN = Math.max(1, Math.min(10, Math.floor(films.length / 2)));
  const rnd = (i, k) => { const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
  const pages = Array.from({ length: BN }, (_, i) => ({
    ang: (i * 360) / BN + (rnd(i, 1) - 0.5) * 14,   // spacing round the spine
    slide: (rnd(i, 3) - 0.5) * 0.3,                  // slight shift up/down the spine
  }));
  // fronts = even films, backs = odd films -> 2 x BN different films, no repeats
  const film = (k) => films[k % films.length];
  burstRot.innerHTML = pages.map((pg, i) => {
    const f = film(i * 2), bk = film(i * 2 + 1);
    return `<div class="burst__card" role="button" tabindex="-1" aria-label="Play ${esc(f.title)}">
      <span class="burst__face" data-film="${films.indexOf(f)}">${frame(f.thumb, "", i * 3 + 2, f.title)}</span>
      <span class="burst__face burst__face--back" data-film="${films.indexOf(bk)}">${frame(bk.thumb, "", i * 3 + 5, bk.title)}</span>
    </div>`;
  }).join("");
  burstRot.addEventListener("click", (e) => {
    const face = e.target.closest("[data-film]");
    if (!face) return;
    const p = films[face.dataset.film];
    if (/instagram\.com\//.test(p.video || "")) return window.open(p.video, "_blank", "noopener");
    openLightbox({ video: p.video, poster: p.thumb, caption: [p.title, p.category].filter(Boolean).join(" · ") });
  });
  const burstCards = $$(".burst__card", burstRot);
  let burstSpin = 0, burstLast = 0;
  watch(burst, (t) => {
    const dt = burstLast ? Math.min(0.05, t - burstLast) : 0.016;
    burstLast = t;
    const p = progressOf(burst);
    const target = p * 260 + (reduceMotion ? 0 : t * 10);
    burstSpin += (target - burstSpin) * (1 - Math.pow(0.002, dt));
    // spine leans "\" ~24°, viewed obliquely from slightly above; spin happens around the spine
    burstRot.style.transform = `rotateZ(-24deg) rotateX(${(-28 + p * 12).toFixed(2)}deg) rotateY(${burstSpin.toFixed(2)}deg)`;
    const H = burstCards[0].offsetHeight;
    burstCards.forEach((c, i) => {
      const pg = pages[i];
      c.style.transform = `translateY(${(pg.slide * H).toFixed(1)}px) rotateY(${pg.ang.toFixed(2)}deg)`;
    });
  });
  $("[data-web-intro]").innerHTML = esc(S.webIntro).replace(/(\S+)$/, "<em>$1</em>");

  /* ---------- top bar theme + dock ---------- */
  const topbar = $("[data-topbar]");
  const light = $("[data-light]");
  const dock = $("[data-dock]");
  const glider = $(".dock__glider", dock);
  const dockLinks = $$("a", dock);
  const moveGlider = (a) => {
    dockLinks.forEach((l) => l.classList.toggle("active", l === a));
    glider.style.width = a.offsetWidth + "px";
    glider.style.transform = `translateX(${a.offsetLeft}px)`;
  };
  const secs = dockLinks.map((a) => document.getElementById(a.dataset.sec)).filter(Boolean);
  const onScroll = () => {
    const r = light.getBoundingClientRect();
    if (!document.documentElement.classList.contains("motion")) topbar.classList.toggle("on-hero", $(".hero").getBoundingClientRect().bottom > 40);
    const rr = ring.getBoundingClientRect();
    topbar.classList.toggle("on-dark", rr.top <= 40 && rr.bottom >= 40);
    dock.classList.toggle("show", scrollY > innerHeight * 0.5);
    let cur = secs[0];
    for (const s of secs) if (s.getBoundingClientRect().top <= innerHeight * 0.4) cur = s;
    const link = dockLinks.find((a) => a.dataset.sec === cur.id);
    if (link && !link.classList.contains("active")) moveGlider(link);
  };
  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", () => { const a = $(".active", dock); a && moveGlider(a); });
  onScroll();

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
    setTimeout(() => loader && loader.remove(), 1200);
  };
  document.body.classList.add("is-loading");
  const scene = $("[data-loader-scene]");
  if (scene) scene.style.backgroundImage = `url("${portraitSrc}")`;
  if (!loader || reduce) {
    loader && loader.remove();
    finish();
  } else {
    document.body.style.overflow = "hidden";             // also pauses smooth-scroll during the intro

    // --- viewfinder details: AF points + histogram ---
    $("[data-af-points]").innerHTML = Array.from({ length: 28 }, () => `<i style="--d:${(Math.random() * 0.9).toFixed(2)}s"></i>`).join("");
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
    const sndFocus = (t) => { tone(t, 2730, 2730, 0.07, 0.12); tone(t + 0.11, 2730, 2730, 0.07, 0.12); };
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
    const WAIT = 5000;                                    // self-timer: shoots by itself if nobody taps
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
        tween(far(), -24, 130, (k) => k * k, () => {
          setTimeout(() => {
            loader.classList.add("open", "flash");
            finish();
            if (sound) sndWind(ctx.currentTime + 0.06);
            tween(-24, far(), 820, (k) => 1 - Math.pow(1 - k, 4));
            setTimeout(() => ac && ac.close && ac.close(), 1500);
          }, 70);
        });
      }, 300);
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
    const autoTimer = setTimeout(() => shoot(true), WAIT + 200);
    $(".vf-shoot", loader).focus({ preventScroll: true });
  }
})();
