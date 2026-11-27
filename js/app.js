/* Wedding invitation: no dependencies. Content lives in data/content.js, illustrations in js/art.js */
(() => {
  "use strict";
  const W = window.WEDDING;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const $ = (s, r = document) => r.querySelector(s), all = s => document.querySelectorAll(s);

  /* ---------- Language ---------- */
  const pickLang = () => {
    const q = new URLSearchParams(location.search).get("lang");
    if (q && W.i18n[q]) return q;
    try { const s = localStorage.getItem("wedding-lang"); if (s && W.i18n[s]) return s; } catch {}
    return W.i18n[W.defaultLang] ? W.defaultLang : "en";
  };
  let lang = pickLang(), D = W.i18n[lang], T = D.texts, U = D.ui;

  /* ---------- Gallery order: different for every guest ---------- */
  // Shuffle each prewedding concept separately, then alternate them so both concepts are always mixed.
  // The same new order is applied to every language's galleryAlts so captions stay matched.
  if (W.galleryShuffle && W.gallery.length > 1) {
    const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    // spread each concept evenly through the list (e.g. 5 formal among 9 casual), with a random offset per guest
    const groups = {}; W.gallery.forEach((p, i) => (groups[p.concept || "all"] ||= []).push(i));
    const order = Object.values(groups).flatMap(g => { const off = Math.random(); return mix(g).map((i, k) => [(k + off) / g.length, i]); })
      .sort((x, y) => x[0] - y[0]).map(x => x[1]);
    W.gallery = order.map(i => W.gallery[i]);
    Object.values(W.i18n).forEach(L => { if (Array.isArray(L.galleryAlts)) { const o = L.galleryAlts; L.galleryAlts = order.map(i => o[i]); } });
  }

  /* ---------- Helpers ---------- */
  // Safe DOM builder: text always goes through textContent (no HTML injection)
  function h(tag, attrs = {}, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "text") el.textContent = v;
      else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v);
    }
    kids.flat(Infinity).forEach(c => c != null && c !== false && el.append(c));
    return el;
  }
  // Trusted, hard-coded SVG markup from art.js only (never user text)
  const art = (cls, markup) => { const d = h("div", { class: cls, "aria-hidden": "true" }); d.innerHTML = markup; return d; };
  // Photo with automatic extension detection: "assets/images/hero" tries .jpg, .jpeg, .png, .webp
  function photo(base, alt, rec) {
    const cand = /\.\w{3,4}$/.test(base) ? [base] : [".jpg", ".jpeg", ".png", ".webp", ".JPG", ".JPEG", ".PNG"].map(e => base + e);
    const img = h("img", { alt, loading: "lazy", decoding: "async" }); let i = 0;
    img.onerror = () => { if (++i < cand.length) img.src = cand[i]; };
    img.onload = () => { if (rec) rec.url = img.src; };
    img.src = cand[0]; return img;
  }
  const toast = msg => { const t = $("#toast"); t.textContent = msg; t.classList.add("show"); setTimeout(() => t.classList.remove("show"), 1800); };
  const lace = () => { const d = h("div", { class: "lace-rule rv", "aria-hidden": "true" }); d.append(Art.stick("lace-trim")); return d; };
  // Photo frame: finds the hole in the frame image by itself, so any frame file lines up with its photo
  const framed = (name, ph, cls = "") => {
    const F = Art.holes[name], box = h("div", { class: "frm " + cls, style: `aspect-ratio:${F.ar}` }), pb = h("div", { class: "frm-ph" }, ph), img = Art.stick(name, "frm-img");
    const put = (l, t, w, hh) => Object.assign(pb.style, { left: l + "%", top: t + "%", width: w + "%", height: hh + "%" });
    put(F.l - 1, F.t - 1, F.w + 2, F.h + 2);
    const fit = () => { try {
      const W0 = img.naturalWidth, H0 = img.naturalHeight; if (!W0) return; box.style.aspectRatio = W0 + "/" + H0;
      const s = Math.min(1, 180 / W0), w = Math.round(W0 * s), hh = Math.round(H0 * s), c = document.createElement("canvas"); c.width = w; c.height = hh;
      const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(img, 0, 0, w, hh);
      const d = x.getImageData(0, 0, w, hh).data, seen = new Uint8Array(w * hh), st = [(hh >> 1) * w + (w >> 1)], open = i => d[i * 4 + 3] < 40;
      if (!open(st[0])) return; seen[st[0]] = 1; let x0 = w, y0 = hh, x1 = 0, y1 = 0;
      while (st.length) { const i = st.pop(), px = i % w, py = (i / w) | 0; x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py);
        [[px > 0, i - 1], [px < w - 1, i + 1], [py > 0, i - w], [py < hh - 1, i + w]].forEach(([ok, j]) => { if (ok && !seen[j] && open(j)) { seen[j] = 1; st.push(j); } }); }
      put(x0 / w * 100 - .5, y0 / hh * 100 - .5, (x1 - x0 + 1) / w * 100 + 1, (y1 - y0 + 1) / hh * 100 + 1);
    } catch (e) { /* keep the stored measurements */ } };
    img.complete && img.naturalWidth ? fit() : img.addEventListener("load", fit);
    box.append(pb, img); return box; };
  // Simple storybook photo frame: paper mat, double rule and photo corners. The photo keeps its own shape, so nothing is cropped.
  const book = (ph, cls = "") => h("figure", { class: "sbook " + cls }, h("div", { class: "sb-in" }, ph, ["k1", "k2", "k3", "k4"].map(c => h("i", { class: "sb-c " + c, "aria-hidden": "true" }))));
  Art.holes["fr-lace-oval"] = { l: 26.1, t: 20.6, w: 47.4, h: 58.1, ar: 0.7175 };
  const artImg = (n, cls = "") => h("img", { class: cls, src: "assets/art/" + n + ".webp", alt: "", "aria-hidden": "true", decoding: "async" });
  const rule = () => { const d = h("div", { class: "divider rv" }); d.innerHTML = Art.divider(); return d; };
  const head = (eyebrow, whisper, title) => [
    h("p", { class: "eyebrow rv", text: eyebrow }),
    whisper && h("p", { class: "script rv", text: whisper }),
    title && h("h2", { class: "rv", text: title })
  ];
  const quote = q => q && q.text ? h("blockquote", { class: "quote rv" }, q.text, q.by ? h("cite", { text: q.by }) : null) : null;
  const section = (id, cls, ...kids) => h("section", { id, class: "sec " + (cls || ""), "aria-labelledby": id + "-t" }, h("div", { class: "wrap" }, kids));

  async function copy(text) {
    try { await navigator.clipboard.writeText(text); }
    catch { const t = h("textarea", { class: "hp" }); t.value = text; document.body.append(t); t.select(); document.execCommand("copy"); t.remove(); }
    toast(U.copied);
  }

  /* ---------- Personalization: ?to=Dr.%20Rina ---------- */
  const guest = (new URLSearchParams(location.search).get("to") || "").replace(/[\u0000-\u001f\u007f<>"'`\\{}]/g, "").replace(/\s+/g, " ").trim().slice(0, 90);

  /* ---------- Music engine (lives outside the DOM so switching language never interrupts it) ---------- */
  const tracks = (() => {
    const a = [...(W.music.tracks || [])];
    if (W.music.shuffle) for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  })();
  let ti = 0, audio = null;
  const fmt = t => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
  function syncAudio() {
    const on = !!audio && !audio.paused;
    all("#music,.pp").forEach(b => { b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); b.setAttribute("aria-label", on ? U.pause : U.play); });
    all(".vinyl").forEach(v => v.classList.toggle("spin", on));
    all(".sk.bk").forEach(b => b.setAttribute("aria-label", U.prev)); all(".sk.nx").forEach(b => b.setAttribute("aria-label", U.next));
    all(".sg").forEach(b => { const c = +b.dataset.i === ti; b.classList.toggle("cur", c); b.classList.toggle("on", c && on); });
    const tr = tracks[ti];
    if (tr) { all(".np-t").forEach(e => e.textContent = tr.title); all(".np-a").forEach(e => e.textContent = tr.artist); }
  }
  let wantPlay = false;
  const setLoading = on => all("#music,.pp").forEach(b => b.classList.toggle("loading", on));
  const play = () => { if (!audio) return; wantPlay = true; setLoading(audio.readyState < 3);
    audio.play().catch(() => { setLoading(false); toast(U.tapAgain); }); };
  function load(n) {
    if (!audio) return; ti = (n + tracks.length) % tracks.length;
    audio.src = encodeURI(tracks[ti].src); all(".prog i").forEach(i => i.style.width = "0"); all(".tm").forEach(t => t.textContent = "0:00"); syncAudio();
  }
  function go(d) { if (!audio) return; if (d < 0 && audio.currentTime > 3) { audio.currentTime = 0; return; } load(ti + d); play(); }
  const toggle = () => { if (!audio) return toast(U.musicMissing); audio.paused ? play() : (wantPlay = false, setLoading(false), audio.pause()); };
  if (tracks.length) {
    audio = new Audio(); audio.preload = "auto";
    audio.addEventListener("play", syncAudio); audio.addEventListener("pause", syncAudio);
    ["playing", "canplay"].forEach(ev => audio.addEventListener(ev, () => { if (!audio.paused) setLoading(false); }));
    ["waiting", "stalled"].forEach(ev => audio.addEventListener(ev, () => { if (wantPlay && !audio.paused) setLoading(true); }));
    // phones can delay or refuse the first start (slow signal, a call in progress): retry on the next touch
    const retry = () => { if (wantPlay && audio.paused) audio.play().catch(() => {}); else if (!audio.paused) { removeEventListener("touchend", retry); removeEventListener("click", retry); } };
    addEventListener("touchend", retry, { passive: true }); addEventListener("click", retry);
    audio.addEventListener("ended", () => go(1));
    audio.addEventListener("error", () => toast(U.musicMissing));
    audio.addEventListener("timeupdate", () => { const p = audio.duration ? audio.currentTime / audio.duration : 0;
      all(".prog i").forEach(i => i.style.width = p * 100 + "%"); all(".tm").forEach(t => t.textContent = fmt(audio.currentTime)); });
    load(0);
  }

  /* ---------- Components ---------- */
  function Hero() {
    return h("section", { id: "hero", class: "hero", "aria-labelledby": "hero-t" }, art("hero-deco", Art.heroDeco()),
      h("div", { class: "hero-art" },
        h("p", { class: "eyebrow rv", text: T.invite }),
        h("h1", { id: "hero-t", class: "rv" }, W.couple.a, h("span", { class: "amp", text: "&" }), W.couple.b),
        h("p", { class: "meta date rv", text: D.dateLabel })));
  }

  function Verse() {
    const v = D.verse, s = h("section", { id: "verse", class: "sec verse", "aria-label": v.ref }, h("div", { class: "wrap" },
      lace(), h("p", { class: "ar rv", lang: "ar", dir: "rtl", text: W.ayat }),
      h("p", { class: "tr rv", text: v.text }), h("p", { class: "eyebrow ref rv", text: v.ref })));
    s.append(Art.corner("l"), Art.corner("r")); return s;
  }

  function Couple() {
    const P = W.profiles || {};
    const card = (p, src) => h("div", { class: "card person tape rv" },
      src ? framed("fr-lace-oval", photo(src, p.name), "pf-frm lace-pf") : null,
      h("h3", { class: "pname", text: p.name }), h("p", { class: "cap rel", text: p.rel }),
      h("p", { class: "parents" }, p.parents[0], h("br"), "& " + p.parents[1]),
      h("p", { class: "addr", text: p.address }));
    const s = section("couple", "couple", h("p", { id: "couple-t", class: "script rv", text: T.weddingOf }),
      h("div", { class: "people" }, card(D.bride, P.bride), h("p", { class: "amp rv", "aria-hidden": "true", text: "&" }), card(D.groom, P.groom)));
    s.append(Art.corner("l"), Art.corner("r")); return s;
  }

  let cdTimer = null, slideTimer = null;
  // Counting the days: a scrapbook stack (lace envelope, slowly changing polaroid, stamp, date tag, lily) and a paper countdown card
  function Countdown() {
    const s = section("countdown", "dark cdx", h("p", { class: "eyebrow rv", text: T.countdownEyebrow }), h("h2", { id: "countdown-t", class: "rv", text: T.countdownTitle }));
    const pics = W.gallery.map((p, i) => ({ src: p.src, alt: D.galleryAlts[W.gallery.indexOf(p)] || "" })).sort(() => Math.random() - .5);
    const show = h("div", { class: "show" });
    const imgs = pics.map((p, i) => h("img", { alt: p.alt, decoding: "async", "data-src": p.src }));
    const load = i => { const im = imgs[i % imgs.length]; if (!im.src) im.src = im.dataset.src; };
    imgs.forEach(im => show.append(im)); load(0); load(1); if (imgs[0]) imgs[0].classList.add("on");
    let k = 0;
    if (imgs.length > 1) slideTimer = setInterval(() => { if (document.hidden) return;
      imgs[k].classList.remove("on"); k = (k + 1) % imgs.length; imgs[k].classList.add("on"); load(k + 1); }, 4200);
    const scrap = h("div", { class: "scrap rv", "aria-hidden": "true" },
      artImg("doily-oval", "s-doily"), artImg("env-lace-back", "s-eb"),
      h("div", { class: "s-card" }, show), artImg("env-lace-front", "s-ef"), artImg("seal", "s-seal"), artImg("stamp-bird", "s-stamp"),
      h("div", { class: "s-tag", text: W.date.slice(8, 10) + " · " + W.date.slice(5, 7) + " · " + W.date.slice(0, 4) }), artImg("lily-white", "s-lily"));
    const box = h("div", { class: "count", role: "timer", "aria-label": U.timer });
    const cells = U.units.map(l => { const b = h("b", { text: "0" }); box.append(h("div", {}, b, h("span", { text: l }))); return b; });
    $(".wrap", s).append(scrap, h("div", { class: "paper-count rv" }, h("p", { class: "eyebrow", text: T.countdownPaper }), box), calButton(), quote(D.quotes.hero));
    const target = new Date(W.date).getTime();
    const tick = () => {
      let d = Math.max(0, target - Date.now()) / 1000;
      [86400, 3600, 60, 1].forEach((u, i) => { cells[i].textContent = String(Math.floor(d / u)).padStart(2, "0"); d %= u; });
    };
    if (!isNaN(target)) { tick(); cdTimer = setInterval(tick, 1000); }
    return s;
  }

  // Save the date: Apple devices get an .ics file (opens straight in the Calendar app, with reminders);
  // Android and everything else opens Google Calendar (the app on Android phones)
  function calButton() {
    const C = W.calendar; if (!C) return null;
    const utc = d => new Date(d).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
    const st = utc(C.start), en = utc(C.end), ua = navigator.userAgent;
    const apple = /iPhone|iPad|iPod|Macintosh/.test(ua) && !/Android/.test(ua);
    const go = () => {
      // a real .ics file on the site: iOS Safari (and WhatsApp/Instagram's browser) shows "Add to Calendar" straight away
      if (apple) location.href = "assets/calendar/wedding-" + (lang === "id" ? "id" : "en") + ".ics";
      else {
        const q = new URLSearchParams({ action: "TEMPLATE", text: T.calTitle, dates: st + "/" + en, details: T.calDetails, location: C.location, ctz: "Asia/Jakarta" });
        window.open("https://calendar.google.com/calendar/render?" + q, "_blank", "noopener");
      }
    };
    return h("div", { class: "cal rv" }, h("button", { type: "button", class: "btn ghost cal-btn", onclick: go }, h("span", { class: "cal-i", "aria-hidden": "true" }), T.calBtn));
  }

  // Our love story: a closed storybook that opens on tap; pages turn with a flip
  let bookOpen = false, bookPage = 0;
  function Story() {
    const B = T.book, roman = ["I", "II", "III", "IV", "V", "VI"];
    const FR = [["fr-gold", [18, 12, 63.5, 74.9]], ["fr-wood", [12.2, 9.1, 75.8, 81.8]]];
    const framePic = (src, alt, [name, [l, t, w, hh]]) => h("div", { class: "bk-fr" },
      h("div", { class: "bk-ph", style: `left:${l - 1}%;top:${t - 1}%;width:${w + 2}%;height:${hh + 2}%` }, photo(src, alt)), artImg(name, "bk-fi"));
    const pols = (a, b, alt) => h("div", { class: "bk-pols" }, h("div", { class: "bk-pol a" }, photo(a, alt)), h("div", { class: "bk-pol b" }, photo(b, alt)), artImg("lov", "bk-lov"));
    const page = (...kids) => h("article", { class: "page" }, h("div", { class: "pf" }, ...kids), h("div", { class: "pb", "aria-hidden": "true" }));
    const pages = D.story.map((c, i) => { const ph = (W.story[i] || {}).photo;
      const pic = !ph ? null : i < FR.length ? framePic(ph, c.title, FR[i]) : pols(W.hero.photo, ph, c.title);
      return page(h("p", { class: "bk-num", text: B.chapter + " " + (roman[i] || i + 1) }), h("h3", { class: "bk-t", text: c.title }), pic, h("p", { class: "bk-p", text: c.text })); });
    const E = B.epi, orn = () => h("span", { class: "bk-orn", "aria-hidden": "true" }, h("i"), "❦", h("i"));
    pages.push(page(h("div", { class: "bk-epi" }, h("p", { class: "bk-num", text: B.epilogue }), orn(),
      ...E.lines.map(t => h("p", { class: "q1", text: t })), h("p", { class: "q2", text: E.accent }), h("p", { class: "q1", text: E.end }), orn(),
      h("p", { class: "fin", text: "— " + B.ending + " —" }), artImg("lov", "bk-lov2"))));
    pages[pages.length - 1].classList.add("epi");
    pages.forEach((p, i) => p.style.zIndex = pages.length - i);
    const cover = h("button", { type: "button", class: "bk-cover", "aria-label": B.open },
      h("div", { class: "face" }, artImg("book-cover"), h("div", { class: "bk-ct" }, h("small", { text: B.of }),
        h("strong", {}, W.couple.a, h("i", { text: "&" }), W.couple.b), artImg("lov"))), h("i", { class: "ribbon" }));
    const bk = h("div", { class: "book" + (bookOpen ? " open still" : "") }, cover, h("div", { class: "pages" }, pages));
    const pg = h("span", { class: "bk-pg" }), prev = h("button", { type: "button", class: "bk-btn" }), next = h("button", { type: "button", class: "bk-btn", text: B.next + " ›" });
    const nav = h("div", { class: "bk-nav" }, prev, pg, next), tap = h("p", { class: "bk-tap", text: "✦ " + B.tap + " ✦" });
    const paint = () => { pages.forEach((p, i) => { p.classList.toggle("turned", i < bookPage); p.inert = i !== bookPage; });
      pg.textContent = (bookPage + 1) + " / " + pages.length; prev.textContent = "‹ " + (bookPage ? B.back : B.close); next.disabled = bookPage === pages.length - 1;
      s.classList.toggle("bk-open", bookOpen); cover.inert = bookOpen; };
    cover.onclick = () => { bookOpen = true; bookPage = 0; bk.classList.remove("still"); bk.classList.add("open"); paint(); setTimeout(() => next.focus({ preventScroll: true }), 900); };
    next.onclick = () => { if (bookPage < pages.length - 1) { bookPage++; paint(); } };
    prev.onclick = () => { if (bookPage) { bookPage--; paint(); return; }
      bookOpen = false; bk.classList.remove("open"); paint(); bk.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "center" }); cover.focus({ preventScroll: true }); };
    let x0 = 0; bk.addEventListener("touchstart", e => x0 = e.touches[0].clientX, { passive: true });
    bk.addEventListener("touchend", e => { if (!bookOpen) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 60) (dx < 0 ? next : prev).click(); });
    const s = section("story", "storybook", h("h2", { id: "story-t", class: "rv", text: T.storyTitle }), h("p", { class: "eyebrow rv", text: T.storyEyebrow }),
      h("div", { class: "rv" }, bk), tap, nav);
    paint(); return s;
  }

  function Events() {
    const cards = W.events.map((e, i) => { const t = D.events[i] || {};
      return h("div", { class: "card ev tape rv" },
        h("h3", { text: t.name }), h("p", { class: "meta", text: t.date }), ...[].concat(t.time || []).map(x => h("p", { class: "meta", text: x })),
        h("p", { text: e.venue }), h("p", { class: "cap", text: e.address })); });
    const s = section("events", "dark", ...head("", "", T.eventsTitle), cards,
      W.venueMap ? h("div", { class: "map rv" }, h("iframe", { title: U.mapTitle + W.venueMap.name, src: "https://www.google.com/maps?q=" + encodeURIComponent(W.venueMap.query) + "&output=embed", loading: "lazy", referrerpolicy: "no-referrer-when-downgrade" })) : null,
      W.venueMap ? h("a", { class: "btn ghost map-btn rv", href: "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(W.venueMap.query), target: "_blank", rel: "noopener", text: U.viewMap }) : null,
      D.dressCode ? [rule(), h("p", { class: "eyebrow", text: U.dress }), h("p", { class: "rv", text: D.dressCode })] : null);
    $(".wrap", s).prepend(art("way-art rv", Art.way())); $("h2", s).id = "events-t"; return s;
  }

  function Gallery() {
    const n = W.gallery.length;
    const track = h("div", { class: "sl-track", tabindex: "0", role: "region", "aria-roledescription": "carousel", "aria-label": T.galleryTitle },
      W.gallery.map((p, i) => { const alt = D.galleryAlts[i] || "";
        return h("button", { type: "button", class: "sl", "data-n": String(i + 1).padStart(2, "0"), "aria-label": U.openPhoto + alt, onclick: () => LB.open(i) },
          p.src ? photo(p.src, alt, p) : h("div", { class: "ph", text: alt })); }));
    const count = h("p", { class: "sl-count meta", "aria-live": "polite", text: "1 / " + n });
    const dots = h("div", { class: "sl-dots", "aria-hidden": "true" }, W.gallery.map(() => h("i")));
    const cur = () => { const m = track.scrollLeft + track.clientWidth / 2; let b = 0, d = 1e9;
      [...track.children].forEach((c, i) => { const x = Math.abs(c.offsetLeft + c.offsetWidth / 2 - m); if (x < d) { d = x; b = i; } }); return b; };
    const go = i => { const c = track.children[(i + n) % n]; track.scrollTo({ left: c.offsetLeft - (track.clientWidth - c.offsetWidth) / 2, behavior: reduced ? "auto" : "smooth" }); };
    const mark = () => { const i = cur(); count.textContent = (i + 1) + " / " + n; [...dots.children].forEach((d, k) => d.classList.toggle("on", k === i)); };
    let t = 0; track.addEventListener("scroll", () => { cancelAnimationFrame(t); t = requestAnimationFrame(mark); }, { passive: true });
    track.addEventListener("keydown", e => { if (e.key === "ArrowLeft") { e.preventDefault(); go(cur() - 1); } if (e.key === "ArrowRight") { e.preventDefault(); go(cur() + 1); } });
    const nav = (cls, d, lbl, txt) => h("button", { type: "button", class: "sl-nav " + cls, "aria-label": lbl, text: txt, onclick: () => go(cur() + d) });
    const slider = h("div", { class: "slider rv" }, track, nav("prev", -1, U.prevPhoto, "‹"), nav("next", 1, U.nextPhoto, "›"));
    const s = section("gallery", "", art("canopy", Art.px("lily-bouquet", "cb l sway") + Art.px("lily-bouquet", "cb r sway")), h("h2", { id: "gallery-t", class: "rv", text: T.galleryTitle }), h("p", { class: "eyebrow rv", text: T.galleryEyebrow }), slider,
      h("div", { class: "sl-foot rv" }, dots, count, h("p", { class: "swipe", "aria-hidden": "true", text: "← " + T.swipe + " →" })), T.galleryCaption ? h("p", { class: "quote rv", text: T.galleryCaption }) : null);
    // While photos are still loading their sizes change; keep the first photo in view until the guest starts browsing
    let touched = false; ["pointerdown", "keydown", "wheel", "touchstart"].forEach(ev => slider.addEventListener(ev, () => touched = true, { passive: true }));
    track.querySelectorAll("img").forEach(im => im.addEventListener("load", () => { if (!touched) { track.scrollLeft = 0; mark(); } }));
    requestAnimationFrame(mark); return s;
  }

  const LB = (() => {
    const d = $("#lightbox"), img = $("img", d); let i = 0, x0 = 0;
    const list = () => W.gallery.filter(p => p.url);
    const show = n => { const L = list(); if (!L.length) return; i = (n + L.length) % L.length; img.style.opacity = 0;
      setTimeout(() => { img.src = L[i].url; img.alt = D.galleryAlts[W.gallery.indexOf(L[i])] || ""; img.style.opacity = 1; }, reduced ? 0 : 150); };
    $(".lb-x", d).onclick = () => d.close();
    $(".lb-prev", d).onclick = () => show(i - 1); $(".lb-next", d).onclick = () => show(i + 1);
    d.addEventListener("keydown", e => { if (e.key === "ArrowLeft") show(i - 1); if (e.key === "ArrowRight") show(i + 1); });
    d.addEventListener("click", e => { if (e.target === d) d.close(); });
    d.addEventListener("touchstart", e => x0 = e.touches[0].clientX, { passive: true });
    d.addEventListener("touchend", e => { const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 50) show(i + (dx < 0 ? 1 : -1)); });
    return { open(n) { const L = list(); if (!L.length) return toast(U.noPhotos); const src = W.gallery[n].url; d.showModal(); show(src ? L.findIndex(p => p.url === src) : 0); } };
  })();

  const ICON_PREV = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5h2.5v14H6zM20 5v14L9.5 12z"/></svg>';
  const ICON_NEXT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15.5 5H18v14h-2.5zM4 5l10.5 7L4 19z"/></svg>';
  function Playlist() {
    const rec = h("div", { class: "vinyl" }); rec.innerHTML = Art.vinyl();
    const skip = (cls, icon, d) => { const b = h("button", { type: "button", class: "sk " + cls }); b.innerHTML = icon; b.onclick = () => go(d); return b; };
    const pp = h("button", { type: "button", class: "pp", "aria-pressed": "false" }); pp.onclick = toggle;
    const prog = h("div", { class: "prog", role: "presentation" }, h("i"));
    prog.onclick = e => { if (audio && audio.duration) { const r = prog.getBoundingClientRect(); audio.currentTime = audio.duration * (e.clientX - r.left) / r.width; } };
    return section("playlist", "", h("p", { id: "playlist-t", class: "script rv", text: T.songsTitle }),
      h("div", { class: "player rv" }, h("div", { class: "cover" }, photo(W.hero.photo, D.heroAlt)),
        h("div", { class: "ctl" }, h("div", { class: "btns" }, skip("bk", ICON_PREV, -1), pp, skip("nx", ICON_NEXT, 1)),
          prog, h("span", { class: "tm cap", text: "0:00" }),
          h("div", { class: "np-in" }, h("b", { class: "np-t" }), h("i", { class: "np-a" })))),
      rec,
      h("p", { class: "songs-h eyebrow rv", text: U.songsHint }),
      h("ol", { class: "songs rv" }, tracks.map((t, i) => h("li", {}, h("button", { type: "button", class: "sg", "data-i": i, onclick: () => { load(i); play(); } },
        h("span", { class: "n", text: i + 1 }), h("span", { class: "tt" }, h("b", { text: t.title }), h("i", { text: t.artist })))))));
  }

  let rsvpDone = null;
  function saveForm() {
    const f = $("#rsvp-form"); if (!f) return null;
    const at = f.querySelector("input[name=attendance]:checked");
    return { name: f.elements.namedItem("name").value, attendance: at ? at.value : "", guests: f.elements.namedItem("guests").value,
      message: f.elements.namedItem("message").value, pub: true };
  }
  function Rsvp(st) {
    const R = W.rsvp, num = h("input", { id: "r-n", name: "guests", value: "1", readonly: "", class: "num", "aria-label": U.guestsLbl });
    const step = (d, t) => h("button", { type: "button", class: "stp", "aria-label": d > 0 ? U.more : U.fewer, text: t,
      onclick: () => { num.value = Math.min(R.maxGuests, Math.max(1, (+num.value || 1) + d)); } });
    const tick = (type, name, v, t) => h("label", { class: "tick" }, h("input", { type, name, value: v, required: name === "attendance" ? "" : null }), h("i", { "aria-hidden": "true" }), t);
    const count = h("div", { class: "row" }, h("span", { class: "cap", text: U.guestsCap }), h("div", { class: "stepper" }, step(-1, "−"), num, step(1, "+")));
    const f = h("form", { id: "rsvp-form", novalidate: "", class: "reply" },
      h("p", { class: "script", text: U.rsvpScript }),
      R.deadline ? h("p", { class: "cap", text: U.respondBy + R.deadline }) : null,
      h("div", { class: "row name" }, h("label", { for: "r-name", class: "mk", text: U.nameMark }),
        h("input", { id: "r-name", name: "name", type: "text", required: "", maxlength: "90", autocomplete: "name", value: guest }), h("span", { class: "cap", text: U.nameCap })),
      h("div", { class: "row" }, tick("radio", "attendance", "yes", U.yes), tick("radio", "attendance", "no", U.no)),
      count,
      h("div", { class: "row note" }, h("label", { for: "r-m", class: "script sm", text: U.words }), h("textarea", { id: "r-m", name: "message", maxlength: "400" })),
      h("input", { class: "hp", name: "website", tabindex: "-1", autocomplete: "off", "aria-hidden": "true" }),
      h("button", { class: "btn", type: "submit", text: U.send }), h("p", { class: "msg", role: "status" }));
    if (st) { // keep what the guest already typed when the language changes
      f.elements.namedItem("name").value = st.name; num.value = st.guests || "1"; f.elements.namedItem("message").value = st.message;
      const r = st.attendance && f.querySelector(`input[name=attendance][value=${st.attendance}]`); if (r) { r.checked = true; count.hidden = st.attendance === "no"; }
    }
    f.addEventListener("change", e => { if (e.target.name === "attendance") count.hidden = e.target.value === "no"; });
    f.addEventListener("submit", async e => {
      e.preventDefault();
      const msg = $(".msg", f), btn = $(".btn", f), fd = new FormData(f);
      msg.className = "msg";
      if (fd.get("website")) return; // honeypot
      const name = String(fd.get("name")).trim();
      if (!name || !fd.get("attendance")) { msg.textContent = U.errReq; msg.classList.add("err"); return; }
      const n = Math.min(W.rsvp.maxGuests, Math.max(1, parseInt(fd.get("guests"), 10) || 1));
      const payload = { name, attendance: fd.get("attendance"), guests: fd.get("attendance") === "yes" ? n : 0,
        message: String(fd.get("message")).trim().slice(0, 400), public: true, invitedAs: guest };
      if (!W.rsvp.endpoint) { msg.textContent = U.demo; return; }
      btn.disabled = true; msg.textContent = U.sending;
      try {
        const r = await fetch(W.rsvp.endpoint, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(payload) });
        const j = await r.json(); if (!j.ok) throw 0;
        rsvpDone = name; f.replaceWith(h("p", { class: "thanks", text: U.thanks + name }));
      } catch { msg.textContent = U.errSend; msg.classList.add("err"); btn.disabled = false; }
    });
    const body = rsvpDone ? h("p", { class: "thanks", text: U.thanks + rsvpDone }) : f;
    const s = section("rsvp", "", ...head(W.rsvp.deadline, "", T.rsvpTitle), h("div", { class: "reply-wrap rv" }, h("div", { class: "reply-card" }, body, art("vine-wrap", Art.vine())), Art.stick("seal", "rseal")));
    $("h2", s).id = "rsvp-t"; return s;
  }

  let giftOpen = false;
  function Gift() {
    const g = W.gifts, G = D.gifts, groups = [];
    const copyCard = (title, line1, line2, val) => h("div", { class: "card" }, h("p", { class: "meta", text: title }),
      h("p", { class: "acct", text: line1 }), h("p", { class: "cap", text: line2 }), h("button", { class: "link", type: "button", onclick: () => copy(val), text: U.copyNum }));
    const grp = (title, note, cards) => cards.length ? h("div", { class: "ggrp" }, h("p", { class: "eyebrow", text: title }), note ? h("p", { class: "gnote2", text: note }) : null, h("div", { class: "cards" }, cards)) : null;
    const money = [...g.banks.map(b => copyCard(b.bank, b.number, b.name, b.number)), ...g.ewallets.map(w => copyCard(w.name, w.number, w.holder, w.number))];
    if (g.qr) money.push(h("div", { class: "card" }, h("p", { class: "meta", text: U.qr }),
      g.qr.src ? h("img", { class: "qr", src: g.qr.src, alt: g.qr.alt, loading: "lazy" }) : h("div", { class: "qr ph", text: U.qrPh }), h("p", { class: "cap", text: g.qr.caption })));
    groups.push(grp(G.moneyTitle, G.moneyNote, money));
    if (G.addressText) groups.push(grp(G.sendTitle, G.sendNote, [h("div", { class: "card" }, h("p", { class: "meta", text: G.addressLabel }),
      h("p", { class: "cap addr-t", text: G.addressText }), h("button", { class: "link", type: "button", onclick: () => copy(G.addressText), text: U.copyAddr }))]));
    groups.push(grp(G.wishTitle, G.wishNote, W.registry.map((r, i) => { const t = D.registry[i] || {};
      return h("div", { class: "card" }, h("h3", { text: t.name }), t.note ? h("p", { class: "cap", text: t.note }) : null,
        // opens the live wishlist from registry.js (status comes from the Google Sheet); falls back to a plain link if registry.js is missing
        window.RegistryGift ? h("button", { type: "button", class: "btn ghost wish-open", "data-open-registry": "", text: U.wishBtn })
          : r.url ? h("a", { class: "btn ghost", href: r.url, target: "_blank", rel: "noopener noreferrer", text: U.wishBtn }) : h("p", { class: "cap", text: U.linkSoon })); })));
    const tg = h("button", { type: "button", class: "btn ghost gtoggle", "aria-controls": "gift-body" });
    const body = h("div", { class: "gbody", id: "gift-body" }, h("div", { class: "gin" }, groups));
    const s = section("gift", "dark gift" + (giftOpen ? " open" : ""), ...head(T.giftEyebrow || "", "", T.giftTitle),
      h("div", { class: "gift-note rv" }, h("p", { text: T.giftIntro })), h("div", { class: "rv" }, tg), body);
    const paint = () => { s.classList.toggle("open", giftOpen); body.inert = !giftOpen; tg.setAttribute("aria-expanded", String(giftOpen)); tg.textContent = giftOpen ? T.giftClose : T.giftOpen; };
    tg.onclick = () => { giftOpen = !giftOpen; paint(); }; paint();
    $("h2", s).id = "gift-t"; return s;
  }

  let guideOpen = false;
  function CityGuide() {
    const C = D.guide, mapq = p => p.url || "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(/cepu/i.test(p.name) ? p.name : p.name + " Cepu");
    const place = p => h("div", { class: "card gplace rv" }, h("h3", { text: p.name }), h("p", { text: p.text }),
      p.extra ? h("p", { class: "gextra", text: p.extra }) : null, h("a", { class: "link gmap", href: mapq(p), target: "_blank", rel: "noopener", text: U.openMap }));
    // Train tickets: vintage ticket artwork, details in the main part, destination on the stub, note underneath
    const ticket = r => h("div", { class: "tix rv" },
      h("div", { class: "tix-t" }, artImg("ticket", "tix-bg"),
        h("div", { class: "tix-main" }, h("p", { class: "tix-from", text: r.from }), h("h3", { class: "tix-name", text: r.train }),
          h("div", { class: "tix-tm" }, h("div", {}, h("small", { text: U.dep }), h("b", { text: r.dep.replace(/\s*WIB/i, "") })),
            h("span", { class: "tix-arr", "aria-hidden": "true", text: "→" }),
            h("div", {}, h("small", { text: U.arr }), h("b", { text: r.arr.replace(/\s*WIB/i, "") }))),
          h("p", { class: "tix-wib", text: "WIB" })),
        h("div", { class: "tix-stub", "aria-hidden": "true" }, h("span", { text: "Cepu" }))),
      r.note ? h("p", { class: "tix-note", text: r.note }) : null);
    const grp = (title, ...kids) => h("div", { class: "ggroup" }, h("p", { class: "eyebrow", text: title }), ...kids);
    const ttl = h("div", { class: "gtitle rv" }, Art.stick("banner"), h("h2", { id: "guide-t", text: C.title }));
    const mk = cls => h("button", { type: "button", class: "btn ghost gtoggle " + cls, "aria-expanded": String(guideOpen), "aria-controls": "guide-body" });
    const top = mk("top"), bot = mk("bot");
    const body = h("div", { class: "gbody", id: "guide-body" }, h("div", { class: "gin" }, h("p", { class: "gnote", text: C.note }),
      grp(C.aboutTitle, h("p", { class: "gtxt", text: C.about })), grp(C.trainTitle, h("p", { class: "gsub", text: C.trainSub }), h("p", { class: "gtxt", text: C.trainIntro }), C.routes.map(ticket), h("p", { class: "cap gret", text: C.returnNote })),
      grp(C.eatTitle, C.eats.map(place)),
      grp(C.stayTitle, C.stays.map(place)),
      h("div", { class: "gend" }, bot)));
    const s = section("guide", "guide" + (guideOpen ? " open" : ""), ttl, h("p", { class: "gteaser rv", text: C.teaser }), top, body);
    const paint = () => { s.classList.toggle("open", guideOpen); body.inert = !guideOpen;
      [top, bot].forEach(b => { b.setAttribute("aria-expanded", String(guideOpen)); b.textContent = guideOpen ? C.close : C.open; }); };
    const flip = () => { guideOpen = !guideOpen; paint(); if (!guideOpen) s.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" }); };
    top.onclick = bot.onclick = flip; paint(); return s;
  }

  let wishData = null;
  function Wishes() {
    const list = h("div", { class: "wishes", "aria-live": "polite" });
    const s = section("wishes", "", ...head("", "", T.wishesTitle), list);
    $("h2", s).id = "wishes-t";
    const paint = ws => ws.slice(0, 50).forEach(w => list.append(h("div", { class: "wish" }, h("b", { text: String(w.name).slice(0, 60) }), h("p", { text: String(w.message).slice(0, 400) }))));
    if (wishData) paint(wishData);
    else if (W.rsvp.endpoint) fetch(W.rsvp.endpoint + "?action=wishes").then(r => r.json()).then(j => { wishData = j.wishes || []; paint(wishData); }).catch(() => {});
    else list.append(h("div", { class: "wish" }, h("b", { text: U.wishName }), h("p", { text: U.wishPh })));
    return s;
  }

  function Closing() {
    const fam = (label, p) => h("div", { class: "fam rv" }, h("p", { class: "eyebrow", text: label }),
      h("p", { class: "pn", text: p.parents[0] }), h("p", { class: "pn", text: "& " + p.parents[1] }), h("p", { class: "addr", text: p.address }));
    return h("section", { id: "closing", class: "sec dark closing", "aria-labelledby": "closing-t" }, h("div", { class: "wrap" },
      h("div", { class: "cl-msg rv" }, Art.stick("lace-trim", "lt"), h("p", { id: "closing-t", class: "msg-c", text: T.closing }), Art.stick("lace-trim", "lt b")), quote(D.quotes.close),
      h("p", { class: "script joy rv", text: U.joy }),
      fam(U.brideLbl, D.bride), h("p", { class: "fam-sep rv", "aria-hidden": "true", text: "&" }), fam(U.groomLbl, D.groom),
      art("scene-c rv", Art.px("elephant"))), h("p", { class: "cl-date", text: D.dateLabel }));
  }

  // Small credit line at the very end of the invitation
  const Credit = () => T.madeBy ? h("footer", { class: "credit" }, h("p", { class: "script sm", text: W.couple.monogram }), h("p", { text: T.madeBy })) : null;

  /* ---------- Page assembly ---------- */
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: .15 });
  function render(st, instant) {
    clearInterval(cdTimer); clearInterval(slideTimer);
    $("#main").replaceChildren(Hero(), Verse(), Couple(), Playlist(), Countdown(), Story(), Events(), Gallery(), Rsvp(st), Gift(), Wishes(), CityGuide(), Closing(), Credit());
    ["events", "gift"].forEach(id => $("#" + id).append(Art.corner("l"), Art.corner("r")));
    all("#main .rv").forEach((el, i) => { if (instant) el.classList.add("in"); else { el.style.transitionDelay = (i % 4) * 80 + "ms"; io.observe(el); } });
    const DECO = {
      verse: [["stamp-flower", "p-tr w2 rot2 float"], ["hummer", "p-bl w2 fly"]], couple: [["dove", "p-tr w3 float"], ["stamp-bird", "p-bl w2 rot1 float2"]],
      playlist: [["rosette", "p-tl w2 float"], ["fan-batik2", "p-br w2 rot2 float2"]], countdown: [["lamp", "p-tl w2 swing"], ["lamp", "p-tr w2 swing flip"]],
      story: [["lily-white", "p-tr w3 sway"], ["stamp-tulip", "p-bl w2 rot1 float"]], events: [["parasol", "p-tr w3 rot2 sway"], ["stamp-bird", "p-bl w2 rot2 float2"]],
      gallery: [["stamp-flower", "p-tl w2 rot1 float"], ["key", "p-br w2 rot2 float2"]], rsvp: [["butterfly", "p-tr w2 fly"], ["tag", "p-tl w2 rot1 swing"]],
      gift: [["locket", "p-tr w1 float"], ["rings", "p-bl w2 rot1 float2"]],
      guide: [["tampah", "p-tr w2 rot2 float"], ["rosette", "p-bl w2 sway"]], wishes: [["dove", "p-tl w3 float"], ["lov", "p-br w2 sway"]], closing: [["lily-white", "p-bl w4 sway"], ["lily-pink", "p-br w4 sway flip"], ["fan-batik2", "p-tr w3 float"]]
    };
    Object.entries(DECO).forEach(([id, l]) => { const s = $("#" + id); if (s) l.forEach(([n, c]) => s.append(Art.stick(n, "dk " + c))); });
    syncAudio();
  }

  /* ---------- Chrome: language switch, opening envelope, side panel ---------- */
  // Envelope address: long names wrap and shrink so they always stay inside the space below the seal
  function fitGuest() {
    const box = $(".e-to"), n = $("#open-guest"); if (!box || !n) return;
    const used = () => [...box.children].reduce((t, c) => t + c.offsetHeight, 0) + 2;
    n.style.fontSize = ""; let fs = parseFloat(getComputedStyle(n).fontSize);
    while (fs > 12 && used() > box.clientHeight) { fs -= 0.5; n.style.fontSize = fs + "px"; }
  }
  addEventListener("resize", fitGuest);
  if (document.fonts) document.fonts.ready.then(fitGuest);

  const langSwitch = () => h("div", { class: "langsw", role: "group", "aria-label": "Language / Bahasa" },
    Object.keys(W.i18n).map(k => h("button", { type: "button", "data-l": k, text: k.toUpperCase(), onclick: () => setLang(k) })));

  function applyChrome() {
    document.documentElement.lang = lang; document.title = D.seoTitle;
    $("#open-wo").textContent = T.weddingOf; $("#open-invite").textContent = W.couple.a + " & " + W.couple.b;
    $("#open-to").textContent = T.dear; $("#open-guest").textContent = guest || T.fallbackGuest; fitGuest();
    $("#open-hint").textContent = T.openHint; $("#open-date").textContent = W.date.slice(8, 10) + " · " + W.date.slice(5, 7) + " · " + W.date.slice(0, 4); $("#seal-mono").textContent = W.couple.monogram;
    $("#seal").setAttribute("aria-label", U.openInvite); $(".skip").textContent = U.skip;
    all(".langsw button").forEach(b => { const on = b.dataset.l === lang; b.setAttribute("aria-pressed", on); if (on) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); });
    $(".side-in").replaceChildren(art("side-top", Art.px("parasol", "sp sp1 sway") + Art.px("rosette", "sp sp2 float") + Art.px("butterfly", "sp sp3 fly")),
      h("div", { class: "side-txt" }, h("p", { class: "eyebrow", text: T.weddingOf }), h("p", { class: "script", text: W.couple.a + " & " + W.couple.b }), h("p", { class: "meta", text: D.dateLabel })),
      art("side-bt", Art.px("lily-bouquet", "sb a sway") + Art.px("fan-batik2", "sb b float") + Art.px("lily-white", "sb c sway")));
  }
  function setLang(l) {
    if (l === lang || !W.i18n[l]) return;
    const st = saveForm(), y = scrollY;
    lang = l; D = W.i18n[l]; T = D.texts; U = D.ui;
    try { localStorage.setItem("wedding-lang", l); } catch {}
    applyChrome(); render(st, true); scrollTo({ top: y, behavior: "instant" });
  }

  // The seal is wired up first, so the invitation always opens even if a later step fails
  $("#seal").addEventListener("click", () => {
    $("#envelope").classList.add("opened"); $("#seal").disabled = true;
    if (audio) { play(); setTimeout(() => { if (audio.paused || audio.readyState < 3) toast(U.musicLoading); }, 3500); } // starts from a tap, so browsers allow it
    setTimeout(() => { $("#opening").classList.add("gone"); document.body.classList.remove("locked"); scrollTo(0, 0); }, reduced ? 200 : 1900);
    setTimeout(() => $("#opening").setAttribute("hidden", ""), reduced ? 700 : 2900);
  });
  const music = $("#music"); music.hidden = false; music.onclick = toggle;

  // js/art.js must be the matching version (artwork from assets/art/, no line-drawn janur)
  if (!window.Art || Art.version !== 16) {
    const b = h("div", { style: "position:fixed;z-index:999;left:0;right:0;top:0;padding:12px;font:14px sans-serif;color:#fff;background:#A4513F",
      text: "js/art.js is an old version. Replace it with the art.js from this update." });
    document.body.append(b);
  }
  const safe = (fn, label) => { try { fn(); } catch (e) { console.error(label, e); } };
  safe(() => { $("#deco").innerHTML = Art.backdrop(); }, "backdrop");
  safe(() => { $("#lang-open").append(langSwitch()); $("#lang-top").replaceWith(langSwitch()); }, "language switch");
  safe(applyChrome, "envelope text");
  safe(() => render(null, false), "page");


  if (!reduced) {
    const bg = $("[data-parallax]"); let tk = false;
    if (bg) addEventListener("scroll", () => { if (!tk) { tk = true; requestAnimationFrame(() => { bg.style.transform = `translateY(${Math.min(scrollY, 900) * .03}px)`; tk = false; }); } }, { passive: true });
  }
  // Open the site with ?check=1 to list any artwork file that is missing from the server
  if (/[?&]check\b/.test(location.search)) Promise.all(["banner", "bg-twill", "butterfly", "cartouche", "dove", "elephant", "env-back", "env-front", "env-liner", "fan-batik2", "frame-flowers2", "frame-oval", "gold-flora", "gunungan", "hummer", "janur", "joglo", "key", "lace-edge", "lace-fan", "lace-trim", "lamp", "lily-bouquet", "lily-pink", "lily-white", "locket", "lov", "paper", "parasol", "rings", "roses-bg", "rosette", "seal", "stamp-bird", "stamp-flower", "stamp-tulip", "tag", "tampah", "vinyl"].map(n => fetch("assets/art/" + n + ".webp", { method: "HEAD" }).then(r => r.ok ? null : n).catch(() => n)))
    .then(m => { m = m.filter(Boolean); const b = h("div", { style: "position:fixed;z-index:999;left:0;right:0;top:0;padding:12px;font:14px sans-serif;color:#fff;background:" + (m.length ? "#A4513F" : "#56603F") },
      m.length ? "Missing in assets/art/: " + m.join(".webp, ") + ".webp" : "All artwork files found."); document.body.append(b); });
  window.WEDDING_READY = true;
})();
