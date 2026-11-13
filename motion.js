/* ==========================================================================
   SCROLL MOTION — connects the sections into one continuous, scroll-driven film.
   Every effect is scrubbed by scroll position (no timers), so it plays forward
   and backward with the scroll.
   ========================================================================== */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const ease = (t) => 1 - Math.pow(1 - t, 3);            // easeOutCubic
  const easeIn = (t) => t * t;
  const lerp = (a, b, t) => a + (b - a) * t;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const root = document.documentElement;
  if (reduce) return;
  root.classList.add("motion");

  /* ---------- smooth scroll (Lenis) ---------- */
  let lenis = null;
  if (window.Lenis) {
    lenis = new window.Lenis({ duration: 1.15, easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), smoothWheel: true });
    const raf = (t) => { lenis.raf(t); requestAnimationFrame(raf); };
    requestAnimationFrame(raf);
    // anchor links glide instead of jumping
    document.addEventListener("click", (e) => {
      const a = e.target.closest('a[href^="#"]');
      if (!a) return;
      const id = a.getAttribute("href");
      const target = id === "#" || id === "#top" ? 0 : document.querySelector(id);
      if (target === null) return;
      e.preventDefault();
      lenis.scrollTo(target, { duration: 1.6 });
    });
    // pause smooth scroll while the lightbox / menu lock the page
    new MutationObserver(() => (document.body.style.overflow === "hidden" ? lenis.stop() : lenis.start()))
      .observe(document.body, { attributes: true, attributeFilter: ["style"] });
  }

  const vh = () => innerHeight;
  // 0 when the element's top is at the bottom of the screen, 1 when its top reaches `to` (fraction of vh)
  const enter = (r, to = 0) => clamp01((vh() - r.top) / (vh() * (1 - to)));
  // 0 while the element's bottom is below the screen bottom, 1 when its bottom reaches the top
  const leave = (r) => clamp01(1 - r.bottom / vh());
  // -1 .. 1 : element centre relative to screen centre
  const centre = (r) => ((r.top + r.height / 2) - vh() / 2) / (vh() / 2 + r.height / 2);

  /* ---------- 1 · HERO zooms out, the page slides over it ---------- */
  const hero = $(".hero");
  const heroContent = $(".hero__content");
  /* ---------- 2 · CINEMATOGRAPHY opens from a window, closes into a card ---------- */
  const ring = $(".ring");
  const ringSticky = $(".ring__sticky");
  const ringStage = $(".ring__stage");
  /* ---------- 3 · COLOUR GRADE widens to full bleed; wipe follows scroll ---------- */
  const grade = $("[data-grade-stage]");
  let gradeTouched = false;
  grade && grade.addEventListener("pointerdown", () => (gradeTouched = true));
  /* ---------- 4 · WEB burst explodes in, then we zoom through it ---------- */
  const burst = $("[data-burst]");
  const burstStage = $(".burst__stage");
  const burstLabels = $$(".burst__l, .burst__r, .burst__scroll");
  /* ---------- 5 · type + image motion ---------- */
  const heads = $$(".h2, .about__lead");
  const marqueeHeads = $$(".insta__handle");
  const zoomHeads = $$(".contact__big");
  const services = $$(".service");
  const parallax = () => $$(".still__frame > *, .reel__media > *");
  let parEls = parallax();
  setTimeout(() => (parEls = parallax()), 1500);
  const stats = $(".stats");
  const footer = $(".footer");
  const main = $("main");
  const topbar = $("[data-topbar]");

  // footer curtain: the page lifts off a fixed footer at the very end
  const sizeFooter = () => { main.style.marginBottom = footer.offsetHeight + "px"; };
  sizeFooter();
  addEventListener("resize", sizeFooter);

  const frame = () => {
    const H = vh();

    // footer curtain only exists at the very end — never over the hero or other sections
    const nearEnd = scrollY + H >= document.documentElement.scrollHeight - footer.offsetHeight - H * 0.5;
    footer.style.visibility = nearEnd ? "visible" : "hidden";

    // 1 · hero
    if (hero) {
      const h = clamp01(scrollY / H);
      const e = ease(h);
      // phones: keep the hero full-width (no shrink) so no white strips appear beside it
      const phone = innerWidth <= 640;
      hero.style.transform = phone ? "" : `scale(${lerp(1, 0.86, e)})`;
      hero.style.borderRadius = phone ? "" : `${lerp(0, 28, e)}px`;
      hero.style.filter = h > 0.001 ? `brightness(${lerp(1, 0.55, h)})` : "";
      if (heroContent) [...heroContent.children].forEach((el) => (el.style.translate = `0 ${lerp(0, -H * 0.18, e)}px`));
      const covered = scrollY > H * 1.4;
      hero.classList.toggle("is-covered", covered);
      topbar && topbar.classList.toggle("on-hero", scrollY < H * 0.55);
    }

    // 2 · ring
    if (ring && ringSticky) {
      const r = ring.getBoundingClientRect();
      if (r.bottom > -H && r.top < H * 2) {
        const oe = enter(r, 0); const o = oe * oe * (3 - 2 * oe);   // smoothstep: opening 0..1 while the section rises
        const c = easeIn(leave(r));                  // closing 0..1 while it leaves
        const insetY = lerp(30, 0, o) + c * 9;
        const insetX = lerp(36, 0, o) + c * 7;
        const rad = lerp(28, 0, o) + c * 28;
        ringSticky.style.clipPath = `inset(${insetY}% ${insetX}% round ${rad}px)`;
        ringStage.style.transform = `scale(${lerp(0.72, 1, o) * lerp(1, 0.9, c)})`;
        ringSticky.style.setProperty("--fade", (o * (1 - c)).toFixed(3));
      }
    }

    // 3 · grade
    if (grade) {
      const r = grade.getBoundingClientRect();
      if (r.bottom > 0 && r.top < H) {
        const g = ease(enter(r, 0.15));
        grade.style.transform = `scale(${lerp(0.78, 1, g)})`;
        grade.style.borderRadius = `${lerp(24, 6, g)}px`;
        if (!gradeTouched) {
          const w = clamp01((H * 0.9 - r.top) / (H * 1.1));
          grade.style.setProperty("--pos", `${lerp(92, 8, w)}%`);
        }
      }
    }

    // 4 · burst
    if (burst && burstStage) {
      const r = burst.getBoundingClientRect();
      if (r.bottom > 0 && r.top < H) {
        const inn = ease(enter(r, 0));
        const p = clamp01(-r.top / (r.height - H));
        const z = clamp01((p - 0.68) / 0.32);
        const s = lerp(0.15, 1, inn) * (1 + easeIn(z) * 5.5);
        burstStage.style.transform = `scale(${s}) rotate(${lerp(-35, 0, inn)}deg)`;
        burstStage.style.opacity = (1 - easeIn(z)).toFixed(3);
        burstLabels.forEach((l) => (l.style.opacity = (inn * (1 - z * 1.6)).toFixed(3)));
      }
    }

    // 5a · headings slide in from alternating sides
    heads.forEach((el, i) => {
      const r = el.getBoundingClientRect();
      if (r.bottom < -50 || r.top > H + 50) return;
      const e = ease(enter(r, 0.25));
      const dir = i % 2 ? -1 : 1;
      el.style.transform = `translateX(${(1 - e) * 14 * dir}vw)`;
      el.style.opacity = lerp(0.1, 1, e).toFixed(3);
    });
    // 5b · @frameversee drifts sideways with scroll
    marqueeHeads.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.bottom < -50 || r.top > H + 50) return;
      el.style.transform = `translateX(${centre(r) * 18}vw)`;
    });
    // 5c · "say hello" zooms up to full size
    zoomHeads.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.bottom < -50 || r.top > H + 50) return;
      const e = ease(enter(r, 0.35));
      el.style.transform = `scale(${lerp(0.45, 1, e)})`;
      el.style.letterSpacing = `${lerp(0.04, -0.045, e)}em`;
    });
    // 5d · service rows slide in one after another
    services.forEach((el, i) => {
      const r = el.getBoundingClientRect();
      if (r.bottom < -50 || r.top > H + 50) return;
      const e = ease(enter(r, 0.2));
      el.querySelector(".service__name").style.translate = `${(1 - e) * (24 + i * 4)}vw 0`;
    });
    // 5e · stats rise
    if (stats) {
      const r = stats.getBoundingClientRect();
      if (r.top < H && r.bottom > 0) stats.style.transform = `translateY(${(1 - ease(enter(r, 0.3))) * 80}px)`;
    }
    // 5f · images drift inside their frames
    parEls.forEach((el) => {
      const r = el.parentElement.getBoundingClientRect();
      if (r.bottom < 0 || r.top > H) return;
      el.style.translate = `0 ${(-centre(r) * 7).toFixed(2)}%`;
    });

    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
})();
