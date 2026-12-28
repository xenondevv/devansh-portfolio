/* ==========================================================================
   The few words and buttons that lie over each set. Real HTML, so they can be
   read, tabbed to and clicked like on any page.
   ========================================================================== */
const $ = (s, r = document) => r.querySelector(s);
const esc = (v = "") => String(v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const SITE = window.SITE, UI = window.SITE_UI;

// CSS matrix that lays a w x h box exactly over four points on screen (top-left, top-right, bottom-right, bottom-left)
export const quadMatrix = (w, h, [a, b, c, d]) => {
  const x1 = b.x - c.x, x2 = d.x - c.x, x3 = a.x - b.x + c.x - d.x, y1 = b.y - c.y, y2 = d.y - c.y, y3 = a.y - b.y + c.y - d.y, k = x1 * y2 - x2 * y1 || 1e-6;
  const g = (x3 * y2 - x2 * y3) / k, i = (x1 * y3 - x3 * y1) / k;
  return `matrix3d(${(b.x - a.x + g * b.x) / w},${(b.y - a.y + g * b.y) / w},0,${g / w},${(d.x - a.x + i * d.x) / h},${(d.y - a.y + i * d.y) / h},0,${i / h},0,0,1,0,${a.x},${a.y},0,1)`;
};

/* ---------- films: title, play, previous / next, filters, playback on hover ---------- */
export const filmPanel = (films, { goTo, project }) => {
  const title = $("[data-film-title]"), meta = $("[data-film-meta]"), cats = $("[data-film-cats]"), live = UI.live, S = SITE;
  let film = null, at = 0, shown = -1;
  films.onFrame = (p, k) => { film = p; at = k; title.textContent = p.title; meta.textContent = [p.category, p.role, p.year].filter(Boolean).join(" · "); };
  $("[data-film-play]").addEventListener("click", () => film && UI.playItem(film));
  const step = (d) => { const n = films.s.seq.length, k = (at + d + n) % n; goTo("work", films.pOf(k)); };
  $("[data-film-prev]").addEventListener("click", () => step(-1)); $("[data-film-next]").addEventListener("click", () => step(1));
  const list = S.categories.filter((c) => S.projects.some((p) => p.category === c));
  cats.innerHTML = ["All", ...list].map((c, i) => `<button type="button" class="key" aria-pressed="${!i}" data-cat="${esc(c)}">${esc(c)} <i>${i ? S.projects.filter((p) => p.category === c).length : S.projects.length}</i></button>`).join("");
  cats.addEventListener("click", (e) => {
    const b = e.target.closest("[data-cat]"); if (!b || films.s.spin > 0) return;
    cats.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); films.recut(b.dataset.cat);
  });
  films.onCut = () => goTo("work", films.T0 + 0.001, true);

  /* the hovered frame: YouTube is laid over the picture, corner by corner */
  if (live) { document.querySelector(".on3d").append(live.el); live.el.classList.add("live--3d"); }
  const W = 640, box = (p) => (UI.isTall(p) ? [360, 640] : [W, 360]);
  const over = (h) => { if (films.s.hover === h.n) return; films.s.hover = h.n; const p = films.all[films.s.items[h.n].i], [w, k] = box(p); if (live) { live.el.style.width = w + "px"; live.el.style.height = k + "px"; live.play(p); } shown = h.n; };
  const out = () => { films.s.hover = -1; shown = -1; live && live.stop(); };
  films.picks.push({ test: films.hit, on: () => films.s.spin <= 0 && films.s.level > 0.5, label: "", hover: over, move: over, leave: out, click(h) { live && live.stop(); UI.playItem(films.all[films.s.items[h.n].i]); } });
  return () => { if (shown >= 0 && live) { const [w, h] = box(films.all[films.s.items[shown].i]); live.el.style.transform = quadMatrix(w, h, films.quad(shown).map(project)); } };
};

/* ---------- stills: name of the one in focus ---------- */
export const shotPanel = (lens, { goTo }) => {
  const title = $("[data-shot-title]"), count = $("[data-shot-count]"); let now = null, at = 0;
  $("[data-lens-title]").textContent = SITE.cinema.title.join(" "); $("[data-lens-text]").textContent = SITE.cinema.text;
  lens.onShot = (f, i, n) => { now = f; at = i; title.textContent = f.caption; count.textContent = `${i + 1} of ${n}`; };
  lens.onShot(lens.list[0], 0, lens.list.length);
  $("[data-shot-play]").addEventListener("click", () => UI.playItem({ title: now.caption, video: now.video, thumb: now.src }));
  const step = (d) => { const n = lens.list.length; goTo("stills", lens.uOf((at + d + n) % n)); };
  $("[data-shot-prev]").addEventListener("click", () => step(-1)); $("[data-shot-next]").addEventListener("click", () => step(1));
};

/* ---------- websites: name, what it is, link ---------- */
export const sitePanels = () => {
  $("[data-web-title]").textContent = SITE.webIntro;
  document.querySelectorAll("[data-site]").forEach((el) => {
    const s = SITE.websites[+el.dataset.site]; if (!s) return;
    el.innerHTML = `<h3 class="cue__title" style="font-family:${esc(s.theme.font)}">${esc(s.title)}</h3><p class="cue__meta">${esc([s.type, s.year].filter(Boolean).join(" · "))}</p><p class="cue__text">${esc(s.about)}</p><div class="cue__row"><a class="key key--go" href="${esc(s.url)}" target="_blank" rel="noopener">Visit the site</a></div>`;
  });
};

/* ---------- about: who, for whom, and what is in the open case ---------- */
export const aboutPanel = (set, { goTo }) => {
  $("[data-about-text]").textContent = SITE.about;
  const B = SITE.brands.map((b) => `<a href="${esc(b.url)}" target="_blank" rel="noopener">${esc(b.name)}</a>`);
  $("[data-about-brands]").innerHTML = `Worked with ${B.slice(0, -1).join(", ")} and ${B[B.length - 1]}`;
  const title = $("[data-job-title]"), text = $("[data-job-text]"); let at = 0;
  set.onJob = (j, i) => { at = i; title.textContent = j.name; text.textContent = j.detail; }; set.onJob(set.jobs[0], 0);
  const step = (d) => { const n = set.jobs.length; goTo("about", set.uOf((at + d + n) % n)); };
  $("[data-job-prev]").addEventListener("click", () => step(-1)); $("[data-job-next]").addEventListener("click", () => step(1));
};

/* ---------- darkroom: the account, and links for keyboard and screen readers ---------- */
export const reelPanel = () => {
  const I = SITE.instagram, url = `https://www.instagram.com/${I.handle}/`, home = $("[data-reel-home]");
  home.textContent = `@${I.handle}`; home.href = $("[data-reel-follow]").href = url; $("[data-reel-text]").textContent = I.blurb;
  $("[data-reel-links]").innerHTML = I.reels.map((r) => `<li><a href="${esc(r.url)}" target="_blank" rel="noopener">Reel with ${esc(r.likes)} likes, ${esc(r.audio)}</a></li>`).join("");
};

/* ---------- finale: the real brief form and the questions move into the picture ---------- */
export const briefPanel = (set) => {
  const slot = (n) => $(`[data-slot="${n}"]`), brief = $("[data-brief]"), tabs = [...document.querySelectorAll("[data-tab]")];
  slot("brief").append(brief, $(".contact__direct")); slot("faq").append($("[data-faq]"));
  const show = (n) => tabs.forEach((b) => { const on = b.dataset.tab === n; b.setAttribute("aria-pressed", String(on)); slot(b.dataset.tab).hidden = !on; });
  tabs.forEach((b) => b.addEventListener("click", () => show(b.dataset.tab)));
  brief.addEventListener("submit", () => set.send()); $("[data-brief-mail]").addEventListener("click", () => set.send());
};
