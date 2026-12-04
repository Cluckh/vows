/* «СТАЛА» — сюжет експедиції (з 30.11.2026).
   Маршрут на рік (етапи з картою й віхами-місяцями), сюжетні місії етапу (gate: need з items, рахує застосунок сам),
   анімована заставка на початку етапу (раз на етап, один показ на всі пристрої через claim бази).
   Вміст — window.ORDO_DATA.STORY (content/data.js у приватному сховищі). */
(() => {
  const D = () => window.ORDO_DATA || {}, S = () => D().STORY || null, DY = () => window.ORDO_DAY || {};
  const p2 = (x) => String(x).padStart(2, "0"), keyOf = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const today = () => keyOf(new Date());
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const fmt = (n) => Math.round(n).toLocaleString("uk-UA").replace(/,/g, " ");
  const MON = ["січня", "лютого", "березня", "квітня", "травня", "червня", "липня", "серпня", "вересня", "жовтня", "листопада", "грудня"];
  const human = (k) => `${+k.slice(8)} ${MON[+k.slice(5, 7) - 1]}`;
  const days = (a, b) => Math.round((Date.parse(b + "T12:00:00") - Date.parse(a + "T12:00:00")) / 864e5);
  const LS = { get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };

  /* --- поточний етап і місце корабля на маршруті --- */
  function period(k) { const St = S(); if (!St) return null; k = k || today(); return St.periods.find((p) => k >= p.from && k <= p.to) || (k < St.periods[0].from ? St.periods[0] : St.periods[St.periods.length - 1]); }
  function progress(p, k) {          // 0..stops-1 (дробове): де корабель між віхами
    k = k || today(); const st = p.stops; if (k <= st[0].d) return 0; if (k >= st[st.length - 1].d) return st.length - 1;
    for (let i = 0; i < st.length - 1; i++) if (k >= st[i].d && k <= st[i + 1].d) return i + days(st[i].d, k) / Math.max(1, days(st[i].d, st[i + 1].d));
    return 0;
  }

  /* --- сюжетні місії: що зараховано --- */
  function metric(g, it) {
    const A = DY(), end = g.to < today() ? g.to : today();
    try {
      if (it.k === "train") { const td = A.trainDays ? A.trainDays(g.from, end) : null; return td ? new Set(td.gym.concat(td.cardio)).size : 0; }
      if (it.k === "hands") { const h = A.periodHands ? A.periodHands(g.month) : null; return h ? h.hands || 0 : 0; }
      if (it.k === "stepsAvg") { const s = A.periodSteps ? A.periodSteps(g.month) : null; return s && s.avg ? s.avg : 0; }
      if (it.k === "journal") return A.journalCount ? A.journalCount(g.from, g.to) : 0;
      if (it.k === "mind") { const m = A.periodMind ? A.periodMind(g.month) : null; return m ? m.steps || 0 : 0; }
    } catch (e) {}
    return 0;
  }
  function gate(id) {
    const St = S(); if (!St) return null; const g = St.gates.find((x) => x.id === id); if (!g) return null;
    const items = g.items.map((it) => { const v = today() < g.from ? 0 : metric(g, it); return Object.assign({}, it, { v, ok: v >= it.n }); });
    const done = items.filter((x) => x.ok).length;
    return Object.assign({}, g, { items, done, passed: done >= g.need, open: today() >= g.from && today() <= g.to, over: today() > g.to, left: Math.max(0, days(today(), g.to)) });
  }
  const gateOf = (p) => { const St = S(); const g = St && St.gates.find((x) => x.period === p.id); return g ? gate(g.id) : null; };
  /* старт відбувся: передстартова умова виконана й настав день старту */
  function launched() { const St = S(); if (!St) return false; const g = gate(St.gates[0].id); return !!(g && g.passed && today() >= St.start); }

  /* --- карта маршруту: SVG поверх арту --- */
  function mapSVG(p, anim) {         // координати віх — у відсотках карти (x, y: 0–100), однаково для телефона, ПК і заставки
    const st = p.stops, pr = progress(p), i0 = Math.floor(pr), f = pr - i0, a = st[i0], b = st[Math.min(i0 + 1, st.length - 1)];
    const sx = a.x + (b.x - a.x) * f, sy = a.y + (b.y - a.y) * f;
    const path = st.map((s, i) => `${i ? "L" : "M"}${s.x} ${s.y}`).join(" ");
    const done = st.slice(0, i0 + 1).map((s, i) => `${i ? "L" : "M"}${s.x} ${s.y}`).join(" ") + ` L${sx} ${sy}`;
    return `<div class="sty-map__ov${anim ? " is-anim" : ""}"><svg class="sty-map__svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <path class="sty-route" vector-effect="non-scaling-stroke" d="${path}"/><path class="sty-route sty-route--done" pathLength="1" vector-effect="non-scaling-stroke" d="${done}"/></svg>
      ${st.map((s, i) => `<div class="sty-pin${s.d <= today() ? " is-past" : ""}${s.x > 66 ? " is-r" : ""}" style="left:${s.x}%;top:${s.y}%;--i:${i}"><i></i><b>${esc(s.t)}</b><em>${esc(human(s.d))}</em></div>`).join("")}
      <div class="sty-ship" style="left:${sx}%;top:${sy}%"><i></i><svg viewBox="-3 -3 6 6"><path d="M0 -2.6 L1.6 1.8 L0 1 L-1.6 1.8 Z"/></svg></div></div>`;
  }

  /* 3.12.2026: картина точки маршруту (бібліотека art/s/lib) — лише коли корабель уже там: майбутнє не підглянеш. Тап — на весь екран */
  const artOf = (s) => s.lib && s.d <= today() ? `<button type="button" class="sty-tl__art" data-sty-art="art/s/lib/${esc(s.lib)}.webp" aria-label="Картина: ${esc(s.t)}"><img src="art/s/lib/${esc(s.lib)}.webp" alt="" loading="lazy"></button>` : "";
  /* --- картка для «Курсу» (і коротка для «Доби») --- */
  function gateHTML(g) {
    if (!g) return "";
    const state = g.passed ? (g.over || today() >= S().start ? "Старт підтверджено" : "Умову виконано — старт 31 грудня") : g.over ? "Не встигли — етап зсувається" : `${g.done} з ${g.need} · лишилось ${g.left} ${g.left === 1 ? "доба" : g.left < 5 ? "доби" : "діб"}`;
    return `<div class="sty-gate${g.passed ? " is-ok" : ""}"><div class="sty-gate__h"><span class="sty-tag">СЮЖЕТ</span><b>${esc(g.t)}</b><em>${esc(state)}</em></div>
      <p class="sty-gate__sub">${esc(g.sub)}</p>
      <ul class="sty-gate__list">${g.items.map((it) => { const pct = Math.min(100, Math.round(100 * it.v / it.n)); const K = (D().KEEPERS || {})[it.who] || (it.who === "chronicler" ? D().CHRONICLER : null) || {};
        return `<li class="${it.ok ? "is-ok" : ""}">${K.art ? `<img src="${esc(K.art)}" alt="">` : ""}<div><b>${it.ok ? "✓ " : ""}${esc(it.t)}</b><span>${esc(it.d)}</span><i class="sty-bar"><i style="width:${pct}%"></i></i><em>${fmt(it.v)} / ${fmt(it.n)}</em></div></li>`; }).join("")}</ul></div>`;
  }
  function cardHTML() {
    const p = period(); if (!p) return "";
    const St = S(), idx = St.periods.indexOf(p);
    return `<div class="sty-card" data-sty="1"><div class="sty-map" style="background-image:url(${esc(p.map)})">${mapSVG(p, false)}
        <div class="sty-map__cap"><span class="sty-kicker">Маршрут «Сталої» · ${idx === 0 ? "передстарт" : `етап ${idx} з ${St.periods.length - 1}`}</span><b>${esc(p.t)}</b><em>${esc(p.sub)}</em></div>
        <ol class="sty-legs">${St.periods.map((q, i) => `<li class="${q === p ? "is-on" : q.to < today() ? "is-past" : ""}" title="${esc(q.t)}"><i></i></li>`).join("")}</ol></div>
      ${p.stops.some((s) => s.ev || s.lib) ? `<ol class="sty-tl">${p.stops.map((s) => `<li class="${s.d < today() ? "is-past" : s.d === today() ? "is-on" : ""}">${artOf(s)}<b>${esc(human(s.d))} · ${esc(s.t)}</b><span>${esc(s.ev || "")}</span></li>`).join("")}</ol>` : ""}
      ${gateHTML(gateOf(p))}${arcsHTML()}</div>`;
  }
  /* 4.12.2026: «Історії на борту» — сюжетні арки писаря, зібрані по частинах (лише вже побачене); тап по частині — перечитати */
  function arcsHTML() {
    const DY = window.ORDO_DAY, L = DY && DY.arcs ? DY.arcs() : []; if (!L.length) return "";
    const dm = (k) => { const [, m, d] = String(k || "").split("-"); return d ? `${+d}.${m}` : ""; };
    return `<div class="sty-arcs"><div class="sty-arcs__h"><span class="sty-tag">ІСТОРІЇ</span><b>Історії на борту</b></div>
      ${L.map((a, i) => `<details class="sty-arc${a.done ? " is-done" : ""}"${i === 0 && !a.done ? " open" : ""}><summary><b>${esc(a.t)}</b><em>${a.parts.length} ${a.parts.length === 1 ? "частина" : a.parts.length < 5 ? "частини" : "частин"} · ${a.done ? "завершено" : "триває"}</em></summary>
        <ol>${a.parts.map((x, j) => `<li><button type="button" class="sty-arc__p rar-${esc(x.rar)}" data-arc-play="${esc(x.key)}">${x.art ? `<img src="${esc(x.art)}" alt="">` : ""}<span><i>${j + 1} · ${esc(dm(x.d))}${x.who ? " · " + esc(x.who) : ""}</i>${esc(x.title)}</span></button></li>`).join("")}</ol></details>`).join("")}</div>`;
  }
  function miniHTML() {
    const p = period(), g = p && gateOf(p); if (!g || g.over) return "";
    return `<button type="button" class="sty-mini${g.passed ? " is-ok" : ""}" data-sty-go="1"><span class="sty-tag">СЮЖЕТ</span><b>${esc(g.t)}</b><em>${g.done}/${g.need} місій · до старту ${Math.max(0, days(today(), S().start))} діб</em></button>`;
  }

  /* --- анімована заставка етапу: раз на етап (спільно для всіх пристроїв) --- */
  let busy = false;
  async function intro(force) {
    const p = period(); if (!p || busy) return;
    const key = "ordo.k.story.seen." + p.id; if (!force && LS.get(key, 0)) return;
    if (!force) { const C = window.ORDO_CLOUD; try { if (C && C.claimStrict && C.active && C.active()) { const w = await C.claimStrict("story:" + p.id); if (w === false) { LS.set(key, 1); return; } if (w == null) return; } } catch (e) { return; } }
    LS.set(key, 1); busy = true;
    const St = S(), idx = St.periods.indexOf(p), el = document.createElement("div");
    el.className = "sty-intro"; el.setAttribute("role", "dialog");
    el.innerHTML = `<div class="sty-intro__bg" style="background-image:url(${esc(p.map)})"></div>${mapSVG(p, true)}
      <div class="sty-intro__txt"><span class="sty-kicker">${idx === 0 ? "Нова епоха · експедиція 2027" : `Етап ${idx} з ${St.periods.length - 1}`}</span><h2>${esc(p.t)}</h2><p>${esc(p.sub)}</p>
      <em>${esc(human(p.from))} — ${esc(human(p.to))}</em></div><button type="button" class="sty-intro__go">${idx === 0 ? "На борт" : "Продовжити політ"}</button>`;
    document.body.appendChild(el); requestAnimationFrame(() => el.classList.add("in"));
    await new Promise((r) => { const close = () => { el.classList.remove("in"); setTimeout(() => { el.remove(); r(); }, 700); }; el.querySelector(".sty-intro__go").addEventListener("click", close); });
    busy = false;
  }

  document.addEventListener("click", async (e) => { const b = e.target.closest && e.target.closest("[data-arc-play]"); if (!b) return;
    const DY = window.ORDO_DAY, H = window.ORDO_HALL; if (!DY || !DY.replayArchive || (H && H.isOpen())) return;
    await DY.replayArchive(b.dataset.arcPlay); if (H && H.isOpen()) H.close(); });
  document.addEventListener("click", (e) => { const a = e.target.closest && e.target.closest("[data-sty-art]"); if (!a) return;
    const el = document.createElement("div"); el.className = "sty-view"; el.innerHTML = `<img src="${esc(a.dataset.styArt)}" alt="">`;
    el.addEventListener("click", () => { el.classList.remove("in"); setTimeout(() => el.remove(), 300); }); document.body.appendChild(el); requestAnimationFrame(() => el.classList.add("in")); });
  document.addEventListener("click", (e) => { const b = e.target.closest && e.target.closest("[data-sty-go]"); if (b) { const t = document.querySelector('[data-tab="goals"]'); if (t) t.click(); } });
  window.ORDO_STORY = { period, gate, launched, cardHTML, miniHTML, intro, progress };
})();
/* заставка етапу: коли ранковий брифінг і сцени вже позаду (сторінка спокійна) */
(() => { let n = 0; const t = setInterval(() => { n++; if (n > 300) return clearInterval(t);
  const intro = document.getElementById("intro"), calm = (!intro || intro.hasAttribute("hidden")) && !document.querySelector(".rite:not([hidden]), .sty-intro") && !(window.ORDO_HALL && window.ORDO_HALL.isOpen && window.ORDO_HALL.isOpen()) && !document.body.classList.contains("in-rite");
  if (calm && window.ORDO_DATA && window.ORDO_DATA.STORY && window.ORDO_DAY && window.ORDO_STORY.onbDone && window.ORDO_STORY.onbDone()) { clearInterval(t); setTimeout(() => window.ORDO_STORY.intro(), 1500); } }, 2000); })();
/* 30.11.2026 (v2): ВСТУП нової епохи — як історія й туторіал у грі, раз (спільно для всіх пристроїв):
   брифінг (дата, етап, порада дня) → Оповідач → карта етапу → екіпаж по черзі (що змінилось) → лише тоді цілі на грудень (Командор). */
(() => {
  const LS = { get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const KEY = "ordo.k.onb.s2", wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const calm = () => { const it = document.getElementById("intro"); return (!it || it.hasAttribute("hidden")) && !document.querySelector(".rite.show, #riteEntry.show, .sty-intro") && !(window.ORDO_HALL && window.ORDO_HALL.isOpen && window.ORDO_HALL.isOpen()); };
  const untilCalm = async (ms) => { let ok = 0; for (let i = 0; i < 600 && ok < (ms || 2) ; i++) { await wait(1000); ok = calm() ? ok + 1 : 0; } };
  let busy = false;
  async function onboarding(force) {
    const O = window.ORDO_DATA && window.ORDO_DATA.STORY && window.ORDO_DATA.STORY.onboarding; if (!O || busy) return;
    if (!force && LS.get(KEY, 0)) return;
    if (!force) { const C = window.ORDO_CLOUD; try { if (C && C.claimStrict && C.active && C.active()) { const w = await C.claimStrict("onb:s2"); if (w === false) { LS.set(KEY, 1); return; } if (w == null) return; } } catch (e) { return; } }    // база мовчить — не показуємо (вступ уже міг бути на іншому пристрої)
    busy = true;
    await untilCalm(2);
    const rp = document.getElementById("replay"); if (rp) { rp.click(); await wait(1500); await untilCalm(2); }        // 1. брифінг: дата, етап, порада дня
    const H = window.ORDO_HALL;
    for (const st of O) {
      if (st.map) { try { await window.ORDO_STORY.intro(true); } catch (e) {} await wait(800); continue; }
      if (!H) continue; H.stage(st.who); await wait(400); await H.runDialog(st); if (H.isOpen()) H.close(); await wait(1100);
    }
    LS.set(KEY, 1); LS.set("ordo.k.story.seen.p0", 1); busy = false;
    document.dispatchEvent(new Event("visibilitychange"));                                                          // далі — Рада з Командором і цілі на грудень
  }
  window.ORDO_STORY.onboarding = onboarding; window.ORDO_STORY.onbDone = () => !!LS.get(KEY, 0) && !busy;
  let n = 0; const t = setInterval(() => { if (++n > 60) return clearInterval(t); if (window.ORDO_DATA && window.ORDO_DATA.STORY && window.ORDO_HALL && window.ORDO_DAY) { clearInterval(t); setTimeout(() => onboarding(), 2500); } }, 2000);
})();
