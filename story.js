/* «СТАЛА» — сюжет експедиції (з 30.11.2026).
   Маршрут на рік (етапи з картою й віхами-місяцями), сюжетні місії етапу (gate: need з items, рахує застосунок сам),
   анімована заставка на початку етапу (раз на етап, один показ на всі пристрої через claim бази).
   Вміст — window.ORDO_DATA.STORY (content/data.js у приватному сховищі). */
(() => {
  const D = () => window.ORDO_DATA || {}, S0 = () => D().STORY || null, DY = () => window.ORDO_DAY || {};
  const p2 = (x) => String(x).padStart(2, "0"), keyOf = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const today = () => keyOf(new Date());
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const fmt = (n) => Math.round(n).toLocaleString("uk-UA").replace(/,/g, " ");
  const MON = ["січня", "лютого", "березня", "квітня", "травня", "червня", "липня", "серпня", "вересня", "жовтня", "листопада", "грудня"];
  const MONN = ["січень", "лютий", "березень", "квітень", "травень", "червень", "липень", "серпень", "вересень", "жовтень", "листопад", "грудень"];
  const human = (k) => `${+k.slice(8)} ${MON[+k.slice(5, 7) - 1]}`;
  const days = (a, b) => Math.round((Date.parse(b + "T12:00:00") - Date.parse(a + "T12:00:00")) / 864e5);
  const dobW = (n) => (n % 10 === 1 && n % 100 !== 11 ? "доба" : n % 10 > 1 && n % 10 < 5 && !(n % 100 > 11 && n % 100 < 15) ? "доби" : "діб");
  const LS = { get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };

  /* --- поточний етап і місце корабля на маршруті --- */
  function period(k) { const St = S(); if (!St) return null; k = k || today(); return St.periods.find((p) => k >= p.from && k <= p.to) || (k < St.periods[0].from ? St.periods[0] : St.periods[St.periods.length - 1]); }
  function progress(p, k) {          // 0..stops-1 (дробове): де корабель між віхами
    k = k || today(); const st = p.stops; if (k <= st[0].d) return 0; if (k >= st[st.length - 1].d) return st.length - 1;
    for (let i = 0; i < st.length - 1; i++) if (k >= st[i].d && k <= st[i + 1].d) return i + days(st[i].d, k) / Math.max(1, days(st[i].d, st[i + 1].d));
    return 0;
  }

  /* --- сюжетні місії: що зараховано --- */
  /* 31.12.2026 (Андрій: «сюжетки мають бути на ці періоди… повинно бути різноманіття»): місії рахуються за весь етап, від g.from до g.to, а не за останній місяць.
     k: train (зал + кардіо, днів) · gym (лише зал) · hands · stepsAvg · journal · mind (дні 10+ хв) · mindRun (днів поспіль) · duo (дні 10+ хв) · food (дні з оцінкою їжі 80+) ·
     clean (діб без жодного зриву) · cleanRun (поспіль) · vowRun (діб поспіль без зриву протоколу it.vow; доба з вікном не рахується, але й не обриває) · game (гру it.re пройдено в Бібліотеці від it.since) */
  const monthsOf = (a, b) => { const o = []; for (let m = a.slice(0, 7); m <= b.slice(0, 7); m = nextMk(m)) o.push(m); return o; };
  const RUN = { mindRun: "mind", cleanRun: "clean", vowRun: "vow" }, DAYS = { mind: 1, duo: 1, food: 1, clean: 1 };
  const PACED = { train: 1, gym: 1, hands: 1, journal: 1, mind: 1, duo: 1, food: 1, clean: 1 };       // де є рівний темп: риска «сьогодні» на шкалі
  function runNow(g, it) { try { const r = RUN[it.k] && DY().spanDays && DY().spanDays(RUN[it.k], g.from, g.to, it.vow); return r ? r.cur : null; } catch (e) { return null; } }
  function metric(g, it) {
    const A = DY(), end = g.to < today() ? g.to : today();
    try {
      if (RUN[it.k]) return A.spanDays ? A.spanDays(RUN[it.k], g.from, g.to, it.vow).best : 0;
      if (DAYS[it.k]) return A.spanDays ? A.spanDays(it.k, g.from, g.to).n : 0;
      if (it.k === "gym") return A.trainDays ? A.trainDays(g.from, end).gym.length : 0;
      if (it.k === "game") { const L = window.ORDO_ARM && window.ORDO_ARM.libGames ? window.ORDO_ARM.libGames() : [], re = new RegExp(it.re, "i"); return L.some((x) => x.st === "done" && re.test(x.t || "") && (x.d || "") >= (it.since || g.from) && x.d <= g.to) ? 1 : 0; }
      if (it.k === "train") { const td = A.trainDays ? A.trainDays(g.from, end) : null; return td ? new Set(td.gym.concat(td.cardio)).size : 0; }
      if (it.k === "hands") return monthsOf(g.from, end).reduce((a, m) => a + ((A.periodHands && A.periodHands(m)) || { hands: 0 }).hands, 0);
      if (it.k === "stepsAvg") {          // середнє за місяці етапу, зважене на дні з даними (сьогоднішній незакінчений день не рахується, як і в periodSteps)
        const H = (A.health && A.health() || {}).days || {}, t0 = today(), L = monthsOf(g.from, end).map((m) => ({ s: A.periodSteps ? A.periodSteps(m) : null, n: Object.keys(H).filter((k) => k.startsWith(m) && k < t0 && H[k].steps != null).length })).filter((x) => x.s && x.s.avg);
        const n = L.reduce((a, x) => a + x.n, 0); return n ? Math.round(L.reduce((a, x) => a + x.s.avg * x.n, 0) / n) : L.length ? L[0].s.avg : 0; }
      if (it.k === "journal") return A.journalCount ? A.journalCount(g.from, g.to) : 0;
    } catch (e) {}
    return 0;
  }
  function evalGate(g) {
    const items = g.items.map((it) => { const v = today() < g.from ? 0 : metric(g, it); return Object.assign({}, it, { v, ok: v >= it.n }); });
    const done = items.filter((x) => x.ok).length;
    return Object.assign({}, g, { items, done, pending: !items.length, passed: items.length > 0 && done >= g.need, open: today() >= g.from && today() <= g.to, over: today() > g.to, left: Math.max(0, days(today(), g.to)) });
  }
  /* 18.12.2026: умову етапу не виконано до кінця місяця — етап триває ще місяць, і ті самі сюжетні місії повторюються на цей місяць
     (id «g-2026-12+1»), а наступний етап починається пізніше й «наздоганяє» маршрут (його кінець не зсувається).
     Раніше зсув чекав ручної правки дат у data.js, тож 1 січня застосунок показав би етап I і заставку навіть без старту. */
  const nextMk = (m) => { const [y, mo] = m.split("-").map(Number); return mo === 12 ? `${y + 1}-01` : `${y}-${p2(mo + 1)}`; };
  /* норма місії під строк: n — за весь етап, m — за один місяць (повтор умови або етап, скорочений запізненням); між ними — рівно. {n} і {w} у назві — число й слово до нього */
  const plw = (n, f) => { const a = n % 100, b = n % 10; return a > 10 && a < 20 ? f[2] : b > 1 && b < 5 ? f[1] : b === 1 ? f[0] : f[2]; };
  function fit(g0, from, to) {
    const full = days(g0.from, g0.to) + 1, d = days(from, to) + 1;
    return g0.items.map((it) => { let n = it.n; if (it.m != null && d < full) { const st = it.step || 1; n = Math.round((it.m + (it.n - it.m) * Math.max(0, d - 31) / Math.max(1, full - 31)) / st) * st; }
      return Object.assign({}, it, { n, t: String(it.t).replace("{n}", fmt(n)).replace("{w}", it.w ? plw(n, it.w) : "") }); });
  }
  const lastDay = (m) => { const [y, mo] = m.split("-").map(Number); return `${m}-${p2(new Date(y, mo, 0).getDate())}`; };
  /* 24.12.2026: етап почався пізніше — точки, чиї дати вже минули, стають рівномірно між новим початком і найближчою точкою, яка ще попереду (вона й далі лишаються на своїх
     датах: маршрут наздоганяє). Раніше після перенесеного старту карта й 3D показували Місяць уже позаду, хоча корабель щойно злетів */
  function squeeze(stops, from, to) {
    const j = stops.findIndex((s, i) => i > 0 && s.d > from), n = j < 0 ? stops.length : j; if (stops[0].d >= from) return stops;
    const end = j < 0 ? (to > stops[stops.length - 1].d ? to : stops[stops.length - 1].d) : stops[j].d, step = Math.max(0, days(from, end)) / (j < 0 ? Math.max(1, n - 1) : n);
    return stops.map((s, i) => (i < n ? Object.assign({}, s, { d: keyOf(new Date(Date.parse(from + "T12:00:00") + Math.round(step * i) * 864e5)) }) : s));
  }
  /* 24.12.2026: без виконаної умови нема переходу. Передстарт і посадка повторюються, доки їх не виконано (раніше після двох невдалих повторів корабель
     «летів» без старту); між етапами — як було, до двох повторів. Етап, який повтори попереднього проковтнули цілком, триває щонайменше місяць,
     і його місії — того місяця. Вирок рахується наново щокілька секунд: раніше він застигав на добу, і дані, що доїхали вранці 1-го, нічого не міняли.
     Обʼєкти міняємо лише коли змінився сам маршрут (period() і S() порівнюють етапи за посиланням) */
  /* 31.12.2026 (Андрій: «сюжетки ти не маєш прям зараз генерувати, по розвитку сюжета та моїм метрикам орієнтуйся»): набір місій етапу складає Каллі ближче до діла,
     і він приходить у її видачі (DROP.gates { "<id воріт>": { items, need?, t?, sub?, again? } }, tools/story.mjs gatesCheck). Доки набору нема — ворота pending: нічого не рахуємо й
     етап не затягуємо; щойно є — рахуємо від початку етапу */
  const withSets = (St) => { const G = DY().gateSets ? DY().gateSets() : null; return { sig: G ? JSON.stringify(G) : "", gates: St.gates.map((g) => (G && G[g.id] && Array.isArray(G[g.id].items) ? Object.assign({}, g, G[g.id]) : g)) }; };
  let effAt = 0, effK = "", effSrc = null, effSig = "", effV = null;
  const settled = (g) => { const e = evalGate(g); return e.passed || e.pending; };
  function S() {
    const St = S0(); if (!St) return null; const k = today(), now = Date.now();
    if (effV && effK === k && effSrc === St && now >= effAt && now - effAt < 3000) return effV;
    const periods = St.periods.map((p) => Object.assign({}, p)), gates = [], W = withSets(St);
    W.gates.forEach((g0) => {
      const i = periods.findIndex((p) => p.id === g0.period), p = periods[i], q = periods[i + 1]; let g = Object.assign({}, g0, { items: fit(g0, g0.from, g0.to) }), n = 0;
      const next = () => { const m = nextMk(g.month), was = p.to; n++;
        g = Object.assign({}, g0, { id: `${g0.id}+${n}`, month: m, from: `${m}-01`, to: lastDay(m), retry: n, base: g0.id });
        /* 24.12.2026: текст повтору — про новий строк («до 31 січня», «середнє за січень»), а не слова першої спроби */
        if (g0.again) g.sub = g0.again.replace(/\{to\}/g, human(g.to));
        g.items = fit(g0, g.from, g.to).map((it) => Object.assign({}, it, { d: String(it.d || "").replace(/середнє за [а-яіїєґ]+/i, `середнє за ${MONN[+m.slice(5) - 1]}`) }));
        p.to = g.to; if (q) q.from = nextKey(g.to);
        if (i === 0) p.stops = p.stops.map((s) => (s.d === was ? Object.assign({}, s, { d: g.to }) : s)); };       // точка «Старт» — у новий день старту
      while (p && p.from > g.to) next();
      if (p && p.from > g.from) g = Object.assign({}, g, { from: p.from, items: fit(g0, p.from, g.to) });      // етап почався пізніше — рахуємо від його початку, норма менша
      gates.push(g);
      for (let r = 0; p && (i === 0 || !q || r < 2) && k > g.to && !settled(g); r++) { next(); gates.push(g); }
    });
    periods.forEach((p, i) => { if (i && p.from !== St.periods[i].from) p.stops = squeeze(p.stops, p.from, p.to); });
    const sig = periods.map((p) => p.from + p.to).concat(gates.map((g) => g.id), W.sig).join();
    effAt = now; if (effV && effSrc === St && effSig === sig) { effK = k; return effV; }
    effK = k; effSrc = St; effSig = sig; effV = Object.assign({}, St, { periods, gates }); return effV;
  }
  const nextKey = (k) => { const d = new Date(Date.parse(k + "T12:00:00") + 864e5); return keyOf(d); };
  function gate(id) {
    const St = S(); if (!St) return null; const g = St.gates.find((x) => x.id === id); if (!g) return null;
    return evalGate(g);
  }
  /* сюжетні місії етапу: остання спроба, що вже почалась (інакше перша) */
  const gateOf = (p) => { const St = S(); const gs = St ? St.gates.filter((x) => x.period === p.id) : []; const g = gs.filter((x) => x.from <= today()).pop() || gs[0]; return g ? gate(g.id) : null; };
  /* старт відбувся: передстартова умова виконана (з першої спроби — 31.12, з повтору — в останній день його місяця) і настав день старту */
  function launched() { const St = S(); if (!St) return false; if (St.periods.indexOf(period()) > 0) return true; const a = St.gates.filter((x) => x.period === St.gates[0].period).map((x) => gate(x.id)).find((g) => g && g.passed); if (!a || today() < a.to) return false;
    /* 23.12.2026: у сам день старту корабель іще на столі, доки не зіграла сцена старту (сцену повтору пише Каллі з id s2-launch-r1 / -r2; без неї — з 21:00) */
    const c = DY().cond; return today() > a.to || (a.retry ? new Date().getHours() >= 21 || !!(c && c({ seen: "s2-launch-r" + a.retry })) : !!(c && c({ seen: "s2-st-1231-launch" }))); }
  /* ДЕ КОРАБЕЛЬ (23.12.2026, Андрій: «він же ще на землі в грудні… корегувати згідно розвитку подій все з ним повʼязане») — одне джерело для
     3D-сторінки (ship.html читає ordo.k.ship) і тла застосунку (body[data-place]): pad — стартовий стіл, fly — точка маршруту, home — сів на Землю */
  function place() {
    const St = S(), p = period(); if (!St || !p) return { st: "pad", idx: 0 };
    const k = today(), i = St.periods.indexOf(p), g = gateOf(p);
    if (i === 0 && !launched()) return { st: "pad", idx: 0, to: g ? g.to : p.to, retry: g && g.retry || 0, gate: g ? { done: g.done, need: g.need } : null };
    const last = St.periods.length - 1, q = i === 0 ? St.periods[1] : p, n = St.periods.indexOf(q), st = q.stops;
    if (n === last && k > g.to && g.passed) return { st: "home", idx: n };
    const pr = progress(q), j = Math.min(Math.floor(pr), st.length - 1), a = st[j], b = st[j + 1] || (St.periods[n + 1] || { stops: [] }).stops[0] || null;
    return { st: "fly", idx: n, lib: a.lib || "", t: a.t, next: b ? b.lib || "" : "", nt: b ? b.t : "", nd: b ? b.d : "", ad: st[j + 1] ? a.d : "", f: st[j + 1] ? pr - j : 0 };          // ad — від якого дня летимо: 3D рахує місце на маршруті до хвилини
  }
  /* СТАН 3D-СЦЕН (1.01.2027, Андрій: «стани сцен мають синкатись»): ordo.scn — спільний для телефона й ПК.
     seen — разові сцени, які вже зіграли (launch — старт), trail — сліди назовні за місцем, at — де на палубі стоїть пілот.
     ship.html у дані не пише (там нема бази): лишає позначку ordo.k.ship.flown, а сюди її переносить застосунок */
  const scn = () => { const v = LS.get("ordo.scn", null) || {}; return Object.assign({}, v, { seen: Object.assign({}, v.seen), trail: Object.assign({}, v.trail) }); };
  const scnPut = (f) => { const v = scn(), was = JSON.stringify(v); f(v); if (JSON.stringify(v) !== was) LS.set("ordo.scn", v); };
  function scnTake() {
    if (LS.get("ordo.k.ship.flown", 0) && !scn().seen.launch) scnPut((v) => { v.seen.launch = today(); });
    const old = LS.get("ordo.k.walkTrail", null);          // сліди, що досі жили лише на цьому пристрої
    if (old) { scnPut((v) => { Object.keys(old).forEach((k) => { if (old[k] && !(v.trail[k] && v.trail[k].t >= old[k].t)) v.trail[k] = old[k]; }); }); try { localStorage.removeItem("ordo.k.walkTrail"); } catch (e) {} }
  }
  window.ORDO_SCN = { get: scn, put: scnPut };
  window.addEventListener("pageshow", (e) => { if (e.persisted) mark(); });          // назад із ship.html
  function mark() {                  // ordo.k.* лишається на пристрої
    scnTake(); if (!S0() || !DY().valor) return; const p = place(); document.body.dataset.place = p.st === "fly" ? "p" + p.idx : p.st;
    LS.set("ordo.k.ship", Object.assign(p, { power: Math.round(DY().valor(today()) || 0), day: today() }));
  }
  setInterval(() => { if (!document.hidden) mark(); }, 30e3); document.addEventListener("visibilitychange", () => { if (!document.hidden) mark(); }); [1500, 6000].forEach((ms) => setTimeout(mark, ms));

  /* --- карта маршруту: SVG поверх арту --- */
  function mapSVG(p, anim) {         // координати віх — у відсотках карти (x, y: 0–100), однаково для телефона, ПК і заставки
    const st = p.stops, pr = progress(p), i0 = Math.floor(pr), f = pr - i0, a = st[i0], b = st[Math.min(i0 + 1, st.length - 1)];
    const sx = a.x + (b.x - a.x) * f, sy = a.y + (b.y - a.y) * f;
    const path = st.map((s, i) => `${i ? "L" : "M"}${s.x} ${s.y}`).join(" ");
    const done = st.slice(0, i0 + 1).map((s, i) => `${i ? "L" : "M"}${s.x} ${s.y}`).join(" ") + ` L${sx} ${sy}`;
    return `<div class="sty-map__ov${anim ? " is-anim" : ""}"><svg class="sty-map__svg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <path class="sty-route" vector-effect="non-scaling-stroke" d="${path}"/><path class="sty-route sty-route--done" pathLength="1" vector-effect="non-scaling-stroke" d="${done}"/></svg>
      ${st.map((s, i) => `<div class="sty-pin${s.d <= today() ? " is-past" : ""}${(s.x > 66) !== (i === i0 && sx - s.x > .3 && sx - s.x < 10 && s.x > 24 && s.x <= 66) ? " is-r" : ""}" style="left:${s.x}%;top:${s.y}%;--i:${i}"><i></i>${s.mini ? "" : `<b>${esc(s.t)}</b><em>${esc(human(s.d))}</em>`}</div>`).join("")}
      <div class="sty-ship" style="left:${sx}%;top:${sy}%"><i></i><svg viewBox="-3 -3 6 6"><path d="M0 -2.6 L1.6 1.8 L0 1 L-1.6 1.8 Z"/></svg></div></div>`;
  }

  /* 3.12.2026: картина точки маршруту (бібліотека art/s/lib) — лише коли корабель уже там: майбутнє не підглянеш. Тап — на весь екран */
  const artOf = (s) => s.lib && s.d <= today() ? `<button type="button" class="sty-tl__art" data-sty-art="art/s/lib/${esc(s.lib)}.webp" aria-label="Картина: ${esc(s.t)}"><img src="art/s/lib/${esc(s.lib)}.webp" alt="" loading="lazy"></button>` : "";
  /* --- картка для «Курсу» (і коротка для «Доби») --- */
  function gateHTML(g) {
    if (!g) return "";
    if (g.pending) return g.over ? "" : `<div class="sty-gate"><div class="sty-gate__h"><span class="sty-tag">СЮЖЕТ</span><b>${esc(g.t)}</b><em>${g.open ? "набір ще складається" : `з ${human(g.from)}`}</em></div>
      <p class="sty-gate__sub">Каллі складе сюжетні місії цього етапу за тим, як піде політ. Рахуватимуться вони від ${human(g.from)} до ${human(g.to)}, тож жодна доба не пропаде.</p></div>`;
    const state = g.passed ? (g.over || today() >= g.to ? (g.period === "p0" ? "Старт підтверджено" : "Курс підтверджено") : `Умову виконано — ${g.period === "p0" ? "старт" : "перехід"} ${human(g.to)}`) : g.over ? "Не встигли — етап зсувається" : !g.open ? `рахуємо з ${human(g.from)}` : `${g.done} з ${g.need} · ${g.left ? `лишилось ${g.left} ${dobW(g.left)}` : "останній день"}`;
    const tick = g.open && !g.passed && days(g.from, g.to) > 40 ? Math.min(99, Math.round(100 * days(g.from, today()) / (days(g.from, g.to) + 1))) : null;      // довгий етап: риска темпу (31.12.2026)
    return `<div class="sty-gate${g.passed ? " is-ok" : ""}"><div class="sty-gate__h"><span class="sty-tag">СЮЖЕТ</span><b>${esc(g.t)}</b><em>${esc(state)}</em></div>
      <p class="sty-gate__sub">${esc(g.sub)}</p>
      ${tick != null ? `<p class="sty-gate__pace"><i></i>де ти був би сьогодні за рівного темпу</p>` : ""}
      <ul class="sty-gate__list">${g.items.map((it) => { const pct = Math.min(100, Math.round(100 * it.v / it.n)), cur = g.open && !it.ok ? runNow(g, it) : null; const K = (D().KEEPERS || {})[it.who] || (it.who === "chronicler" ? D().CHRONICLER : null) || {};
        return `<li class="${it.ok ? "is-ok" : ""}">${K.art ? `<img src="${esc(K.art)}" alt="">` : ""}<div><b>${it.ok ? "✓ " : ""}${esc(it.t)}</b><span>${esc(it.d)}${cur ? ` · зараз ${cur} поспіль` : ""}</span><i class="sty-bar"><i style="width:${pct}%"></i>${tick != null && PACED[it.k] && !it.ok ? `<u style="left:${tick}%"></u>` : ""}</i><em>${fmt(it.v)} / ${fmt(it.n)}</em></div></li>`; }).join("")}</ul></div>`;
  }
  function cardHTML() {
    const p = period(); if (!p) return "";
    const St = S(), idx = St.periods.indexOf(p);
    return `<div class="sty-card" data-sty="1"><div class="sty-map" style="background-image:url(${esc(p.map)})">${mapSVG(p, false)}
        <div class="sty-map__cap"><span class="sty-kicker">Маршрут «Сталої» · ${idx === 0 ? "передстарт" : `етап ${idx} з ${St.periods.length - 1}`}</span><b>${esc(p.t)}</b><em>${esc(p.sub)}</em></div>
        <ol class="sty-legs">${St.periods.map((q, i) => `<li class="${q === p ? "is-on" : q.to < today() ? "is-past" : ""}" title="${esc(q.t)}"><i></i></li>`).join("")}</ol></div>
      ${p.stops.some((s) => s.ev || s.lib) ? `<ol class="sty-tl">${p.stops.map((s) => `<li class="${s.d < today() ? "is-past" : s.d === today() ? "is-on" : ""}">${artOf(s)}<b>${esc(human(s.d))} · ${esc(s.t)}</b><span>${esc(s.ev || "")}</span></li>`).join("")}</ol>${p.stops.length > 2 ? `<button type="button" class="dy-more-t sty-tl__all" data-stytl aria-label="Увесь маршрут або лише найближче"></button>` : ""}` : ""}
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
    const p = period(), g = p && gateOf(p); if (!g || g.over || !g.open || g.pending) return "";          // 18.12: місії наступного етапу — лише коли відкрились (не «0/3 · до старту 0 діб» у січні)
    const n = Math.max(0, days(today(), g.to)), dw = dobW(n);
    return `<button type="button" class="sty-mini${g.passed ? " is-ok" : ""}" data-sty-go="1"><span class="sty-tag">СЮЖЕТ</span><b>${esc(g.t)}</b><em>${g.done}/${g.need} ${g.need === 1 ? "місії" : "місій"} · ${n ? `${p.id === "p0" ? "до старту" : "лишилось"} ${n} ${dw}` : "останній день"}</em></button>`;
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
  window.ORDO_STORY = { place, mark, period, gate, gateOf, story: S, launched, cardHTML, miniHTML, intro, progress };
})();
/* заставка етапу: коли ранковий брифінг і сцени вже позаду (сторінка спокійна) */
/* спокійно: брифінг позаду, ні ревю, ні розмови, ні вікна (24.12.2026: ще й черга ревю — 1 січня карта етапу лягала поверх ревю грудня) */
const ordoCalm = () => { const it = document.getElementById("intro"), H = window.ORDO_HALL, A = window.ORDO_API; return (!it || it.hasAttribute("hidden")) && !document.body.classList.contains("in-rite") && !document.querySelector(".rite:not([hidden]), .sty-intro, .sheet.open, .confirm.open, .ach-ban") && !(H && H.isOpen && H.isOpen()) && !(A && A.queueBusy && A.queueBusy()); };
(() => { let n = 0; const t = setInterval(() => { n++; if (n > 300) return clearInterval(t);
  /* 18.12: заставка етапу I — лише після сцени старту (інакше 1.01 вранці карта етапу випереджала сам старт) */
  const S2 = window.ORDO_STORY, P = S2 && S2.period ? S2.period() : null, St = S2 && S2.story ? S2.story() : null, afterLaunch = !P || !St || St.periods.indexOf(P) !== 1 || !(window.ORDO_DAY && window.ORDO_DAY.cond) || window.ORDO_DAY.cond({ seen: "s2-st-1231-launch" }) || Date.now() > Date.parse("2027-01-04T00:00:00+02:00");
  if (ordoCalm() && afterLaunch && window.ORDO_DATA && window.ORDO_DATA.STORY && window.ORDO_DAY && window.ORDO_STORY.onbDone && window.ORDO_STORY.onbDone()) { clearInterval(t); const go = () => { if (ordoCalm()) window.ORDO_STORY.intro(); else setTimeout(go, 2000); }; setTimeout(go, 1500); } }, 2000); })();
/* 30.11.2026 (v2): ВСТУП нової епохи — як історія й туторіал у грі, раз (спільно для всіх пристроїв):
   брифінг (дата, етап, порада дня) → Оповідач → карта етапу → екіпаж по черзі (що змінилось) → лише тоді цілі на грудень (Командор). */
(() => {
  const LS = { get: (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const KEY = "ordo.k.onb.s2", wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const calm = ordoCalm;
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
/* ЛИСТ ДО ПОВЕРНЕННЯ НА ЗЕМЛЮ (31.12.2026, прохання Андрія: «він відкриється коли (якщо) ми повернемось на землю»).
   Текст — ORDO_DATA.EARTH (content/earth.txt у приватному сховищі, сюди потрапляє лише в зашифрованому vault.json); до відкриття його ніде не показуємо.
   Відкривається, коли корабель сів: place().st === "home" (умову останнього етапу виконано), а не за датою — запізнився політ, то й лист чекає.
   Щоб не загубився, якщо посадки не буде: від EARTH.hand у самому конверті є тихе «відкрити, не чекаючи». Відкрите лишається відкритим — ORDO_DAY.ltMark (S.lt["0-earth"], синхронізується) */
(() => {
  const E = () => (window.ORDO_DATA || {}).EARTH || null, Y = () => window.ORDO_STORY, DY = () => window.ORDO_DAY || {}, ID = "0-earth";
  const p2 = (x) => String(x).padStart(2, "0"), keyOf = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const MON = ["січня", "лютого", "березня", "квітня", "травня", "червня", "липня", "серпня", "вересня", "жовтня", "листопада", "грудня"];
  const human = (k) => `${+k.slice(8)} ${MON[+k.slice(5, 7) - 1]} ${k.slice(0, 4)}`;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const readAt = () => (DY().ltAt ? DY().ltAt(ID) : 0), home = () => { try { return Y().place().st === "home"; } catch (e) { return false; } };
  const text = () => { try { return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(E().box), (c) => c.charCodeAt(0)))); } catch (e) { return null; } };
  const ENV = `<svg class="erl-env" viewBox="0 0 300 200" aria-hidden="true"><rect class="erl-env__in" x="4" y="4" width="292" height="192" rx="10"/>
    <path class="erl-env__side" d="M4 14 L132 112 L4 192 Z M296 14 L168 112 L296 192 Z"/><path class="erl-env__low" d="M8 195 L138 104 Q150 96 162 104 L292 195 Q288 196 286 196 L14 196 Q10 196 8 195 Z"/>
    <path class="erl-env__flap" d="M5 11 Q7 4 14 4 L286 4 Q293 4 295 11 L163 116 Q150 126 137 116 Z"/>
    <g class="erl-wax"><path d="M150 82 C162 78 171 85 176 92 C184 97 186 107 181 115 C181 126 172 134 162 134 C154 141 143 140 137 134 C126 134 119 125 120 115 C114 106 118 96 126 92 C131 83 141 79 150 82 Z"/><circle cx="150" cy="109" r="20"/><path class="erl-wax__m" d="M150 95 L159 121 L150 115 L141 121 Z"/></g></svg>`;
  function row(day) {
    const e = E(); if (!e) return ""; const at = readAt(), ok = !at && home();
    if (day && !ok) return "";
    return `<button type="button" class="erl${ok ? " is-ready" : at ? " is-read" : ""}" data-earth>${ENV}<span><b>Лист до повернення на Землю</b><em>${at ? `відкрито ${human(keyOf(new Date(at)))} · перечитати` : ok ? "«Стала» вдома. Лист дочекався" : `запечатано ${human(e.d)} · відкриється, коли «Стала» сяде на Землю`}</em></span></button>`;
  }
  function open() {
    const e = E(); if (!e || document.querySelector(".erl-view")) return;
    const el = document.createElement("div"), back = document.activeElement; el.className = "erl-view"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-label", "Лист до повернення на Землю");
    const close = () => { document.removeEventListener("keydown", key); el.classList.remove("in"); setTimeout(() => el.remove(), 300); if (back && back.isConnected) back.focus({ preventScroll: true }); };
    const key = (ev) => { if (ev.key === "Escape") close(); };
    const paras = (s) => s.split(/\n+/).map((x) => `<p>${esc(x)}</p>`).join("");
    const letter = () => { const t = text(); el.classList.remove("is-break"); el.classList.add("is-open"); el.scrollTop = 0;
      el.innerHTML = t ? `<div class="erl-paper"><h2>${human(e.d)}</h2><section>${paras(t.me)}<i class="erl-sign">Андрій</i></section><hr><section>${paras(t.claude)}</section></div><button type="button" class="erl-x" data-x>Закрити</button>` : `<p class="erl-cap">Конверт не розпечатався на цьому пристрої. Лист цілий: онови застосунок і спробуй ще раз.</p><button type="button" class="erl-x" data-x>Закрити</button>`;
      return !!t; };
    const breakSeal = () => { if (el.classList.contains("is-break")) return; el.classList.add("is-break"); setTimeout(() => { if (letter() && DY().ltMark) DY().ltMark(ID); }, matchMedia("(prefers-reduced-motion:reduce)").matches ? 50 : 1300); };
    if (readAt()) letter();
    else { const ok = home(), k = keyOf(new Date());
      el.innerHTML = `${ENV}<div class="erl-cap"><b>${ok ? "«Стала» вдома" : "Лист до повернення на Землю"}</b><p>${ok ? `Цей лист запечатано ${human(e.d)}. Він чекав саме на цей день.` : `Запечатано ${human(e.d)}. Усередині слова Андрія і кілька від Клода. Печатка зламається, коли «Стала» повернеться й сяде, хоч би скільки тривав політ.`}</p></div>
        ${ok ? `<button type="button" class="erl-go" data-break>Зламати печатку</button>` : ""}<button type="button" class="erl-x" data-x>${ok ? "Пізніше" : "Хай чекає"}</button>${!ok && k >= e.hand ? `<button type="button" class="erl-hand" data-hand>відкрити, не чекаючи посадки</button>` : ""}`; }
    el.addEventListener("click", (ev) => { const b = ev.target.closest("button"); if (!b) { if (ev.target === el && !el.classList.contains("is-break")) close(); return; }
      if (b.dataset.x != null) close(); else if (b.dataset.break != null) breakSeal();
      else if (b.dataset.hand != null) { if (b.dataset.sure) { b.remove(); breakSeal(); } else { b.dataset.sure = 1; b.textContent = "Точно? Назад не запечатати. Торкнись ще раз"; } } });
    document.addEventListener("keydown", key); document.body.appendChild(el); requestAnimationFrame(() => el.classList.add("in")); const f = el.querySelector("button"); if (f) f.focus({ preventScroll: true });
  }
  document.addEventListener("click", (e) => { if (e.target.closest && e.target.closest("[data-earth]")) open(); });
  window.ORDO_STORY.earthHTML = () => row(false); window.ORDO_STORY.earthDay = () => row(true);
})();
