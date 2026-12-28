/* ==========================================================================
   SCROLL MOTION - every effect here is scrubbed by scroll position (no timers),
   so it plays forward and backward with the scroll and with the timeline bar.
   With "reduce motion" switched on, this file does nothing and the page is static.
   ========================================================================== */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const ease = (t) => 1 - Math.pow(1 - t, 3);
  const easeIn = (t) => t * t;
  const smooth = (t) => t * t * (3 - 2 * t);
  const lerp = (a, b, t) => a + (b - a) * t;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  document.documentElement.classList.add("motion");

  /* ---------- smooth scroll (Lenis) ---------- */
  if (window.Lenis) {
    const lenis = (window.LENIS = new window.Lenis({ duration: 1.05, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true }));
    const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
    document.addEventListener("click", (e) => {
      const a = e.target.closest('a[href^="#"]');
      if (!a || e.defaultPrevented) return;
      const id = a.getAttribute("href");
      const target = id === "#" || id === "#top" ? 0 : $(id);
      if (target === null) return;
      e.preventDefault();
      if (window.SITE_UI && SITE_UI.go && SITE_UI.go(id === "#" ? "top" : id.slice(1))) return;      // 3D: the camera goes there
      lenis.scrollTo(target, { duration: 1.6 });
    });
    new MutationObserver(() => (document.body.style.overflow === "hidden" ? lenis.stop() : lenis.start()))
      .observe(document.body, { attributes: true, attributeFilter: ["style"] });
    if (document.body.style.overflow === "hidden") lenis.stop();
  }

  if (document.documentElement.classList.contains("is3d")) return;     // in 3D the scroll moves a camera instead (stage/main.js)

  const tl = $("[data-tl]");
  let H = innerHeight, V = H - tl.offsetHeight, W = innerWidth, phone = W <= 700;     // V = visible height above the timeline
  addEventListener("resize", () => { H = innerHeight; V = H - tl.offsetHeight; W = innerWidth; phone = W <= 700; });
  // 0 when the element's top is at the bottom of the screen, 1 when its top reaches `to` (fraction of the screen)
  const enter = (r, to = 0) => clamp01((V - r.top) / (V * (1 - to)));

  const hero = $(".hero"), heroContent = $(".hero__content"), heroSides = $$(".hero__role, .hero__loc");
  const ring = $(".ring"), ringSticky = $(".ring__sticky"), ringStage = $(".ring__stage");
  const grade = $("[data-grade-stage]");
  let gradeTouched = false;
  grade && grade.addEventListener("pointerdown", () => (gradeTouched = true));
  const web = $("[data-web]"), worlds = $$("[data-world]"), webTitle = $(".web__title");
  const heads = $$(".h2:not(.web__title), .about__lead");
  const services = $$(".service__name");
  const big = $(".contact__big"), handle = $(".insta__handle");
  const parEls = $$(".reel__media > *");

  const frame = () => {
    requestAnimationFrame(frame);
    const y = scrollY;

    // hero: the monitor shrinks back while the orbit flies open, the page slides over it
    const h = clamp01(y / V);
    const covered = y > V * 1.3;
    hero.classList.toggle("is-covered", covered);
    if (!covered) {
      const e = ease(h);
      hero.style.transform = phone ? "" : `scale(${lerp(1, 0.86, e)})`;
      hero.style.borderRadius = phone ? "" : `${lerp(0, 24, e)}px`;
      hero.style.filter = h > 0.001 ? `brightness(${lerp(1, 0.6, h)})` : "";
      const ny = lerp(0, -V * 0.14, e);
      heroContent.style.translate = `0 ${ny}px`;
      heroSides.forEach((el) => (el.style.opacity = h > 0.001 ? 1 - h * 2.2 : ""));
      if (window.HERO) { window.HERO.p = h; window.HERO.nameY = ny; }
    }

    // behind the lens: a black window opens in the page, then closes into a card
    let r = ring.getBoundingClientRect();
    if (r.bottom > -V && r.top < V * 1.5) {
      const o = smooth(enter(r)), c = easeIn(clamp01(1 - r.bottom / V));
      ringSticky.style.clipPath = `inset(${lerp(24, 0, o) + c * 8}% ${lerp(phone ? 14 : 30, 0, o) + c * 6}% round ${lerp(28, 0, o) + c * 28}px)`;
      ringStage.style.transform = `scale(${lerp(0.72, 1, o) * lerp(1, 0.92, c)})`;
      ringSticky.style.setProperty("--fade", (clamp01(o * 5 - 4) * (1 - c)).toFixed(3));
    }

    if (grade) {
      r = grade.getBoundingClientRect();
      if (r.bottom > 0 && r.top < V && r.height) {
        const g = ease(enter(r, 0.4));
        grade.style.transform = `scale(${lerp(0.86, 1, g)})`;
        if (!gradeTouched) grade.style.setProperty("--pos", `${lerp(92, 8, clamp01((V * 0.9 - r.top) / (V * 1.1)))}%`);
      }
    }

    // websites: the first one opens through an arch, the next ones slide over like a new page
    r = web.getBoundingClientRect();
    if (r.bottom > 0 && r.top < V) {
      const q = -r.top / V;                                       // screens scrolled inside the section
      webTitle.style.opacity = 1 - clamp01((q - 0.1) / 0.25);
      webTitle.style.transform = `translateY(${lerp(40, 0, ease(enter(r, 0.3))) - clamp01(q) * 80}px)`;
      worlds.forEach((w, i) => {
        const at = i ? i * 1.5 : 0, o = clamp01((q - at) / (i ? 0.8 : 0.75)), s = smooth(o);
        const next = i + 1 < worlds.length ? smooth(clamp01((q - (i + 1) * 1.5) / 0.8)) : 0;
        const on = i ? o > 0 : q > -1.2;
        const show_ = on && next < 1;
        w.style.visibility = show_ ? "visible" : "hidden";
        if (w._on !== show_) {                                     // only the site on screen plays its recordings
          w._on = show_;
          $$("video", w).forEach((v) => (show_ ? v.src && v.play().catch(() => {}) : v.pause()));
        }
        if (!on || next >= 1) return;
        if (!i) {
          const side = lerp(phone || W < H ? 24 : 38, 0, s), rad = (W * (1 - side / 50)) / 2 * (1 - Math.pow(s, 3));
          w.style.clipPath = s >= 1 ? "none" : `inset(${lerp(phone ? 34 : 38, 0, s)}% ${side}% ${lerp(phone ? 14 : 7, 0, s)}% ${side}% round ${rad}px ${rad}px 0 0)`;
          const win = $(".world__window", w);
          if (win) { win.style.opacity = 1 - clamp01((o - 0.62) / 0.38); win.style.transform = `scale(${lerp(1, 1.12, s)})`; win.style.visibility = o >= 1 ? "hidden" : "visible"; }
        } else {
          w.style.transform = `translateY(${(1 - s) * 100}%)`;
          w.style.borderRadius = `${(1 - s) * 28}px ${(1 - s) * 28}px 0 0`;
        }
        const inn = i ? s : smooth(clamp01((o - 0.55) / 0.45)), drift = clamp01((q - at - 0.6) / 0.9);
        const box = $(".world__in", w), show = $(".world__show", w), ph = $(".screen--phone", w), tx = $(".world__text", w);
        box.style.transform = next ? `scale(${1 - next * 0.07})` : "none";
        box.style.opacity = 1 - next * 0.6;
        show.style.transform = `perspective(1600px) rotateY(${lerp(phone ? 0 : -26, -3 + drift * 3, inn)}deg) rotateX(${lerp(10, 0, inn)}deg) translateY(${lerp(90, -drift * 10, inn)}px)`;
        ph.style.transform = `translate3d(0, ${lerp(160, -drift * 34, inn)}px, 60px)`;
        tx.style.transform = `translateY(${lerp(50, 0, inn)}px)`;
        tx.style.opacity = i ? 1 : inn;
      });
    }

    // headings glide in and are in place well before you read them
    heads.forEach((el, i) => {
      r = el.getBoundingClientRect();
      if (r.bottom < -50 || r.top > V + 80 || !r.height) return;
      const e = ease(enter(r, 0.45));
      el.style.transform = phone ? `translateY(${(1 - e) * 30}px)` : `translateX(${(1 - e) * 9 * (i % 2 ? -1 : 1)}vw)`;
      el.style.opacity = lerp(0.1, 1, e).toFixed(3);
    });
    services.forEach((el) => {
      r = el.getBoundingClientRect();
      if (r.bottom < -50 || r.top > V + 50) return;
      el.style.translate = `${(1 - ease(enter(r, 0.45))) * (phone ? 10 : 22)}vw 0`;
    });
    r = handle.getBoundingClientRect();
    if (r.bottom > 0 && r.top < V && !phone) handle.style.translate = `${(1 - ease(enter(r, 0.4))) * 16}vw 0`;
    r = big.getBoundingClientRect();
    if (r.bottom > -50 && r.top < V + 50) big.style.transform = `scale(${lerp(0.55, 1, ease(enter(r, 0.5)))})`;
    parEls.forEach((el) => {
      r = el.parentElement.getBoundingClientRect();
      if (r.bottom < 0 || r.top > V) return;
      el.style.translate = `0 ${(-((r.top + r.height / 2 - V / 2) / (V / 2 + r.height / 2)) * 6).toFixed(2)}%`;
    });
  };
  requestAnimationFrame(frame);
})();
