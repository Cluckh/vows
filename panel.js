/* ORDO — панель приладів (з 23.12.2026, Андрій: «щоб чітко було на кожній вкладці видно, що там»).
   1) ряд показників у шапці кожної вкладки (.hud[data-hud]): 3–4 числа, тап веде до потрібного блока й розгортає його;
   2) живе меню: кільце навколо іконки вкладки (телефон) чи число праворуч (ПК) — стан усього корабля з будь-якого екрана.
   Лише читає зведення (glance) модулів; у дані нічого не пише. */
(() => {
  const $ = (id) => document.getElementById(id), A = () => window.ORDO_API, DY = () => window.ORDO_DAY, GO = () => window.ORDO_GOLD, TR = () => window.ORDO_TREASURY, AR = () => window.ORDO_ARM, ST = () => window.ORDO_STORY;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const num = (n) => Math.round(n).toLocaleString("uk-UA");
  const pl = (n, f) => { const a = Math.abs(n) % 100, b = a % 10; return a > 10 && a < 20 ? f[2] : b === 1 ? f[0] : b > 1 && b < 5 ? f[1] : f[2]; };
  const days = (to) => { const t = A().todayKey(); return Math.max(0, Math.round((Date.parse(to + "T12:00:00") - Date.parse(t + "T12:00:00")) / 864e5)); };
  const safe = (f, d) => { try { const v = f(); return v == null ? d : v; } catch (e) { return d; } };
  const gate = () => safe(() => { const S = ST(), p = S && S.period(), g = p && S.gateOf(p); return g && g.open && !g.over ? { g, p } : null; }, null), gateOn = () => { const x = gate(); return x && !x.g.pending ? x : null; };      // gateOn — лише коли набір сюжетних місій уже є

  /* показник: v — число, l — підпис, p — частка (смужка знизу), go — куди веде, t — тон */
  const HUD = {
    day() {
      const d = DY().glance(), g = gateOn(), o = [{ v: `${d.done}/${d.all}`, l: "справи", p: d.all ? d.done / d.all : 0, go: "#vDay .dy-tasks" },
        { v: d.quests, l: pl(d.quests, ["місія", "місії", "місій"]), go: "#vDay .dy-qsec" },
        { v: d.valor ? `+${d.valor}%` : "0%", l: "імпульс", p: d.valor / (DY().valorMax || 80), go: "tab:stats" }];
      if (g) { const n = days(g.g.to); o.push({ v: `${g.g.done}/${g.g.need}`, l: n ? `${g.p.id === "p0" ? "старт за" : "сюжет, ще"} ${n} д` : "сюжет, сьогодні", p: g.g.done / g.g.need, go: "tab:goals", t: g.g.passed ? "ok" : "sty" }); }
      return o;
    },
    armory() {
      const a = AR().glance(); return [{ v: a.when || "—", l: a.type ? `${a.home ? "вдома" : "зал"}, день ${a.type}` : "зал", go: "#armoryBody .ar-next", w: 1, t: a.today ? "hot" : "" },
        { v: `${a.gym}/${a.gymN}`, l: "зали місяця", p: a.gym / a.gymN, go: "fold:armory:ar-month" }, { v: `${a.cardio}/${a.cardioN}`, l: "кардіо", p: a.cardio / a.cardioN, go: "fold:armory:ar-month" }];
    },
    stats() {
      const d = DY().glance(), g = A().glance(); return [{ v: d.lv, l: d.rank.toLowerCase(), p: d.lvp, go: "fold:stats:імпульс" }, { v: `${d.d30}/${d.n30}`, l: "чисті доби", p: d.n30 ? d.d30 / d.n30 : 0, go: "fold:stats:імпульс" },
        { v: g.breaches, l: pl(g.breaches, ["зрив", "зриви", "зривів"]), go: "fold:stats:протоколи періоду", t: g.breaches ? "bad" : "ok" }, { v: g.honor, l: "діб разом", go: "fold:stats:протоколи періоду" }];
    },
    goals() {
      const g = A().glance(), s = gate(), o = [];
      if (s) { const n = days(s.g.to); if (!s.g.pending) o.push({ v: `${s.g.done}/${s.g.need}`, l: "сюжетні", p: s.g.done / s.g.need, go: "#goalsBody .sty-gate", t: s.g.passed ? "ok" : "sty" }); o.push({ v: n ? `${n} д` : "сьогодні", l: s.p.id === "p0" ? "до старту" : "до кінця етапу", go: "#goalsBody .sty-card" }); }
      o.push({ v: g.m.all ? `${g.m.done}/${g.m.all}` : "—", l: "цілі місяця", p: g.m.all ? g.m.done / g.m.all : 0, go: '#goalsBody [data-fold^="m:"]' }, { v: g.y.all ? `${g.y.done}/${g.y.all}` : "—", l: `цілі ${g.Y}`, p: g.y.all ? g.y.done / g.y.all : 0, go: '#goalsBody [data-fold^="y:"]' });
      return o;
    },
    treasury() {
      const o = [{ v: num(GO().balance()), l: "кредити", go: "fold:treasury:gd", t: GO().balance() < 0 ? "bad" : "" }], w = safe(() => TR().worth(), null), s = safe(() => TR().spentNow(), null), r = safe(() => GO().gearCount(), null);
      if (w && w.total) o.push({ v: `${num(w.total / 100)} €`, l: "капітал", go: "fold:treasury:tr-nw", w: 1 });
      if (s != null) o.push({ v: `${num(s / 100)} ₴`, l: "витрачено", go: "#treasuryBody .tr-big", w: 1 });
      if (r) o.push({ v: `${r.own}/${r.all}`, l: "обладнання", p: r.own / r.all, go: "fold:treasury:rl" });
      return o;
    }
  };
  /* меню: [частка кільця | null, число] */
  const NAV = {
    board: () => { const g = A().glance(); return [g.held / g.vows, `${g.held}/${g.vows}`]; },
    day: () => { const d = DY().glance(); return [d.all ? d.done / d.all : 0, `${d.done}/${d.all}`]; },
    armory: () => { const a = AR().glance(); return [a.gym / a.gymN, `${a.gym}/${a.gymN}`]; },
    stats: () => { const d = DY().glance(); return [d.lvp, `рів. ${d.lv}`]; },
    goals: () => { const g = A().glance(); return [g.m.all ? g.m.done / g.m.all : 0, g.m.all ? `${g.m.done}/${g.m.all}` : ""]; },
    treasury: () => [null, num(GO().balance())]
  };
  const last = {};
  function put(el, key, html) { if (last[key] !== html) { last[key] = html; el.innerHTML = html; } }
  function draw() {
    if (!A() || !DY()) return;
    const tab = A().tab();
    document.querySelectorAll(".hud").forEach((el) => { const k = el.dataset.hud; if (k !== tab || !HUD[k]) return;
      const L = safe(HUD[k], null); if (!L) return;
      put(el, k, L.map((x) => `<button type="button" class="hud__i${x.w ? " is-w" : ""}${x.t ? " is-" + x.t : ""}" data-hudgo="${esc(x.go)}"><b>${esc(x.v)}</b><span>${esc(x.l)}</span>${x.p != null ? `<i><u style="width:${Math.round(100 * Math.max(0, Math.min(1, x.p)))}%"></u></i>` : ""}</button>`).join("")); });
    document.querySelectorAll("#tabs .tab").forEach((t) => { const f = NAV[t.dataset.tab], r = f && safe(f, null); if (!r) return;
      let v = t.querySelector(".tab__v"); if (!v) { v = document.createElement("em"); v.className = "tab__v"; v.setAttribute("aria-hidden", "true"); t.appendChild(v); }
      if (v.textContent !== r[1]) v.textContent = r[1];
      t.classList.toggle("has-ring", r[0] != null); if (r[0] != null) { const p = Math.max(0, Math.min(1, r[0])); t.style.setProperty("--p", (100 * p).toFixed(1)); t.classList.toggle("is-full", p >= 1); } });
  }
  let q = 0; const soon = () => { if (!q) q = setTimeout(() => { q = 0; draw(); }, 60); };

  /* тап по показнику: інша вкладка або блок цієї (згорнутий — розгорнути, не змінюючи збереженого вибору) */
  function go(to) {
    const F = window.ORDO_FOLD; let el = null;
    if (to.startsWith("tab:")) { A().showTab(to.slice(4)); return; }
    if (to.startsWith("fold:")) el = F && F.open(to.slice(5)); else el = document.querySelector(to);
    if (!el) return;
    const s = el.closest(".gl-sec.is-shut, .sty-card.is-shut"); if (s) s.classList.remove("is-shut");
    const rm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ block: "start", behavior: rm ? "auto" : "smooth" });
    el.classList.remove("hud-hit"); void el.offsetWidth; el.classList.add("hud-hit"); setTimeout(() => el.classList.remove("hud-hit"), 1300);
    if (A().FX) A().FX.buzz("light");
  }
  document.addEventListener("click", (e) => { if (!e.target.closest) return;
    const b = e.target.closest("[data-hudgo]"); if (b) { go(b.dataset.hudgo); return; }
    if (e.target.closest("[data-stytl]")) { const v = $("vGoals"); v.classList.toggle("is-tl"); return; } });
  function start() {
    if (!A() || !DY()) return setTimeout(start, 400);
    const mo = new MutationObserver(soon);
    ["oaths", "dayBody", "armoryBody", "statsBody", "goalsBody", "treasuryBody"].forEach((id) => { const el = $(id); if (el) mo.observe(el, { childList: true, subtree: true }); });
    document.addEventListener("visibilitychange", () => { if (!document.hidden) soon(); }); setInterval(() => { if (!document.hidden) draw(); }, 60000); draw();
  }
  start();
  window.ORDO_PANEL = { draw, HUD, NAV };
})();
