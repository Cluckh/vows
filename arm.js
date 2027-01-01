/* ============================================================================
   ORDO — Спортвідсік (тренування) і Бібліотека (книжки, ігри, фільми, серіали, вистави).
   Спортвідсік: вправи з робочими вагами (останні / найкращі), план наступного залу від брата Кофі
   (спліт A/B, графік нд · вт · пт, пауза плечей 5 днів, після 7+ днів — ваги −25%, поганий сон — без прогресії,
   ніч з тривогою: доспав — легкий зал (−10%), короткий сон — відпочинок (−15%); «Сила є» — звичайні ваги, +50 % досвіду; одна прогресія на сесію), місяць проти мети, історія з червня.
   Бібліотека: що читаю (полиця Дня), прочитане, черга; пройдені ігри — статуетки (кинуте не заносимо);
   «Екран і сцена» (1.01.2027) — фільми, серіали, вистави, інше: діорами; підсумок року.
   Стартові дані — у зашифрованому вмісті (D.ARMORY, D.LIBRARY); правки власника — ordo.arm / ordo.lib (синхронізуються).
   ========================================================================== */
(function () {
  "use strict";
  const LS = {
    get(k, f) { try { const v = localStorage.getItem(k); return v == null ? f : JSON.parse(v); } catch (e) { return f; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const D = () => window.ORDO_DATA || {}, DY = () => window.ORDO_DAY, API = () => window.ORDO_API || {}, GD = () => window.ORDO_GOLD;
  const AR = () => D().ARMORY || { ex: [], hist: {}, goal: {}, days: [], split: {}, groups: {}, rules: [] };
  const p2 = (n) => String(n).padStart(2, "0");
  const keyOf = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const dt = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); };
  const today = () => keyOf(new Date());
  const add = (k, n) => { const d = dt(k); d.setDate(d.getDate() + n); return keyOf(d); };
  const diff = (a, b) => Math.round((dt(b) - dt(a)) / 864e5);
  const wd = (k) => (dt(k).getDay() + 6) % 7 + 1;
  const MG = ["січня", "лютого", "березня", "квітня", "травня", "червня", "липня", "серпня", "вересня", "жовтня", "листопада", "грудня"];
  const MN = ["Січень", "Лютий", "Березень", "Квітень", "Травень", "Червень", "Липень", "Серпень", "Вересень", "Жовтень", "Листопад", "Грудень"];
  const WDN = ["", "понеділок", "вівторок", "середа", "четвер", "пʼятниця", "субота", "неділя"];
  const WDS = ["", "пн", "вт", "ср", "чт", "пт", "сб", "нд"];
  const human = (k) => { const d = dt(k); return `${d.getDate()} ${MG[d.getMonth()]}`; };
  const exW = (n) => { const a = n % 100, b = n % 10; return a > 10 && a < 20 ? "вправ" : b === 1 ? "вправа" : b > 1 && b < 5 ? "вправи" : "вправ"; };
  const fmtN = (v) => v == null || isNaN(v) ? "—" : Number(v).toLocaleString("uk-UA", { maximumFractionDigits: 1 });
  const fx = (s, b) => { const A = API(); if (A.FX) { if (s && A.FX.play) A.FX.play(s, true); if (A.FX.buzz) A.FX.buzz(b || "light"); } };
  const art = (key) => { const G = GD(); return G && G.art ? G.art(key) : null; };
  const want = (keys) => { const G = GD(); if (G && G.want) G.want(keys); };

  /* правки власника (синхронізуються): вправи — ручні ваги / прихована; ігри; книжки бібліотеки (прочитане до корабля й черга) */
  let ARM = LS.get("ordo.arm", null) || {}; ARM.ex = ARM.ex || {};
  let LIB = LS.get("ordo.lib", null) || {}; LIB.games = LIB.games || {}; LIB.books = LIB.books || {}; LIB.watch = LIB.watch || {};
  const saveA = () => LS.set("ordo.arm", ARM), saveL = () => LS.set("ordo.lib", LIB);
  function reload() { ARM = LS.get("ordo.arm", null) || {}; ARM.ex = ARM.ex || {}; LIB = LS.get("ordo.lib", null) || {}; LIB.games = LIB.games || {}; LIB.books = LIB.books || {}; LIB.watch = LIB.watch || {}; }

  /* ============================================================= СПОРТВІДСІК == */
  const NORM = new Map(), norm = (s) => { s = String(s || ""); let v = NORM.get(s); if (v == null) { v = s.toLowerCase().replace(/[^a-zа-яіїєґ0-9]/g, ""); if (NORM.size > 2000) NORM.clear(); NORM.set(s, v); } return v; };      // назви ті самі тисячі разів за один план
  const same = (a, b) => { const x = norm(a), y = norm(b); return !!x && !!y && (x === y || (x.length >= 6 && y.length >= 6 && (x.includes(y) || y.includes(x)))); };
  /* вправи: стартові (з логу) + нові, які ти вписав у таблицю залу (група «Інші», день — за тим, з чим їх робив) */
  function customEx() {
    const Y = DY(), seed = AR().ex || [], out = {}; if (!Y || !Y.sessions) return [];
    Y.sessions().forEach((s) => {
      const known = (s.ex || []).map((x) => seed.find((e) => same(e.n, x.n))).filter(Boolean);
      const cnt = {}; known.forEach((e) => { if (e.day && e.day !== "*") cnt[e.day] = (cnt[e.day] || 0) + 1; }); const day = topDay(cnt) || "*";
      (s.ex || []).forEach((x) => { if (!x.n || seed.some((e) => same(e.n, x.n))) return; const id = "c:" + norm(x.n); if (!out[id]) out[id] = { id, n: x.n.trim(), g: "other", day, step: 2.5, custom: true }; else if (day !== "*") out[id].day = day; });
    });
    return Object.values(out);
  }
  function catalog() {
    return (AR().ex || []).concat(customEx()).map((e) => { const o = ARM.ex[e.id] || {}; return Object.assign({}, e, o.day != null ? { day: o.day } : {}, { manual: o.last || null, hide: !!o.hide }); }).filter((e) => !e.hide);
  }
  const findEx = (name, cat) => (cat || catalog()).find((e) => same(e.n, name)) || null;
  /* 16.12.2026 (Каллі, ядро; побажання з доповіді 15.12: «дисків по 2,5 у залі мало — простіше кратні 5»): у вправах з дисками
     (кг на сторону, крок 2,5) від 20 кг на сторону план ставить ваги, кратні 5; легші — як раніше, кроком 2,5 (там +5 — завеликий стрибок) */
  const stepAt = (e, w) => (e.per && (e.step || 2.5) === 2.5 && w >= 20 ? 5 : e.step || 2.5);
  const snapW = (e, w) => { const st = stepAt(e, w); return Math.round(w / st) * st; };
  const upW = (e, w) => { const st = stepAt(e, w); return Math.floor(w / st + 1e-9) * st + st; };
  /* спліт: дні (A, B, C…) і назви — стартові з логу, далі — твої (ordo.arm.split) */
  /* 1.01.2027: день удома (ARMORY.home, зараз C) — у списку днів є завжди, навіть якщо спліт уже збережено без нього; прибрав його сам — ARM.split.off */
  const homeDay = () => { const H = AR().home; return H && H.day && !((ARM.split && ARM.split.off) || []).includes(H.day) ? H.day : null; };
  const isHome = (d) => !!d && d === homeDay();
  const days = () => { const L = ARM.split && ARM.split.order && ARM.split.order.length ? ARM.split.order : Object.keys(AR().split || { A: "", B: "" }), h = homeDay(); return h && !L.includes(h) ? L.concat([h]) : L; };
  const rota = () => { const L = days().filter((d) => !isHome(d)); return L.length ? L : days(); };      // черга спліту: день удома її не зсуває
  const dayLabel = (d) => { const L = (ARM.split && ARM.split.labels) || {}; return L[d] != null ? L[d] : (AR().split || {})[d] || ""; };
  const restDay = (d) => catalog().some((e) => e.day === d && e.g === "shoulders");          // плечі в цьому дні — 5 днів паузи
  const topDay = (cnt) => { const L = Object.entries(cnt).sort((a, b) => b[1] - a[1]); return L.length && L[0][1] > 0 && (!L[1] || L[0][1] > L[1][1]) ? L[0][0] : null; };
  /* підходи з таблиць залу: [{ k, w, reps }] — w найбільша робоча вага, reps — повтори підходів із цією вагою (для компенсації — найменша) */
  function hist(e) {
    const Y = DY(); if (!Y || !Y.sessions) return [];
    const out = [];
    Y.sessions().forEach((s) => (s.ex || []).forEach((x) => {
      if (!same(x.n, e.n)) return;
      const sets = (x.sets || []).filter((z) => z.r > 0); if (!sets.length) return;
      const ws = sets.map((z) => +z.w || 0), w = e.inv ? Math.min(...ws) : Math.max(...ws);
      out.push({ k: s.k, w, reps: sets.filter((z) => (+z.w || 0) === w).map((z) => +z.r) });
    }));
    return out.sort((a, b) => (a.k < b.k ? -1 : 1));
  }
  const better = (e, a, b) => { if (!b) return true; if (a.w !== b.w) return e.inv ? a.w < b.w : a.w > b.w; return a.reps.reduce((s, r) => s + r, 0) > b.reps.reduce((s, r) => s + r, 0); };
  /* останнє й найкраще: таблиці залу новіші за стартові дані (з логу до 21.10); ручна правка — новіша за все до неї */
  function stats(e) {
    const H = hist(e), seedK = AR().seedTo || "2026-10-21";
    let last = e.last ? Object.assign({ k: seedK, seed: 1 }, e.last) : null;
    if (e.manual && (!last || e.manual.k >= last.k)) last = e.manual;
    H.forEach((h) => { if (!last || h.k >= last.k) last = h; });
    let best = e.best ? Object.assign({ k: seedK, seed: 1 }, e.best) : null, prs = 0;
    [e.manual].concat(H).filter(Boolean).forEach((h) => { if (better(e, h, best)) { if (best && !h.seed && h.k > seedK) prs++; best = h; } });
    return { last, best, prs, H };
  }
  const unit = (e) => (e.body ? "" : e.inv ? " кг компенс." : e.per ? " кг/стор" : " кг");
  const setsTxt = (x, e) => !x ? "—" : `${e.body || (!x.w && !e.inv) ? "" : fmtN(x.w) + unit(e) + " · "}${x.reps.every((r) => r === x.reps[0]) ? `${x.reps.length}×${x.reps[0]}` : x.reps.join("+")}${e.u || ""}`;
  const typeOf = (exs, cat) => { const cnt = {}; (exs || []).forEach((x) => { const e = findEx(x.n, cat); if (e && e.day && e.day !== "*") cnt[e.day] = (cnt[e.day] || 0) + 1; }); return topDay(cnt); };

  /* план наступного залу */
  function plan() {
    const Y = DY(), A = AR(), t0 = today(); if (!Y || !Y.trainDays) return null;
    const td = Y.trainDays(add(t0, -70), t0), gym = td.gym, ss = Y.sessions ? Y.sessions() : [], cat = catalog();      // каталог — один на план: збирати його на кожну вправу кожного залу до літа 2027 зависало б
    const typed = ss.filter((s) => s.ex && s.ex.length && !s.custom).map((s) => ({ k: s.k, type: typeOf(s.ex, cat) })).filter((x) => x.type);     // довільний день не зсуває черги спліту
    const lastK = gym.length ? gym[gym.length - 1] : A.seedTo || null;
    /* тренування вдома — не зал із вагами: черга A/B і відлік паузи (−25 % після 7 діб) його не бачать */
    const homeKs = new Set(homeDay() ? ss.filter((s) => s.ex && s.ex.length && isHome(typeOf(s.ex, cat))).map((s) => s.k) : []), iron = gym.filter((g) => !homeKs.has(g)), lastIron = iron.length ? iron[iron.length - 1] : A.seedTo || null;
    const turn = typed.filter((x) => !isHome(x.type)), lastT = turn.length ? turn[turn.length - 1] : null, DS = rota();
    const doneToday = gym.includes(t0);
    /* ручний вибір A/B діє, доки після нього не було залу (обрав уже після сьогоднішнього — на наступний) */
    const N = ARM.next, g2 = N && N.from ? gym.filter((g) => g >= N.from) : [], manual = !!(N && N.type && (!g2.length || (N.after && g2.every((g) => g === N.from))));
    let type = manual && days().includes(N.type) ? N.type : lastT && DS.includes(lastT.type) ? DS[(DS.indexOf(lastT.type) + 1) % DS.length] : DS[0];
    const reasons = [], warn = [];
    if (manual) reasons.push("день обрано вручну");
    else if (lastT) reasons.push(`за чергою: минулого разу день ${lastT.type} (${human(lastT.k)})`);
    else reasons.push(`минулий день спліту не записано — почнемо з ${DS[0]} (можна змінити)`);
    /* дата наступного залу — з твоїх справ: найближча справа з міткою «зал» (не виконана й не скасована); нема таких — за графіком із логу */
    let k = null, light = false, lightPct = 0.15, src = "task";
    const siren = !!(Y.nightKind && Y.nightKind(t0) === "siren");
    const ng = Y.nextGym ? Y.nextGym(t0) : null;
    if (ng) k = ng.k;
    else { src = "plan"; for (let i = doneToday ? 1 : 0; i <= 9 && !k; i++) { const c = add(t0, i); if ((A.days || []).includes(wd(c)) && !(lastK && diff(lastK, c) < 2)) k = c; } }
    if (!k) k = add(t0, doneToday ? 1 : 0);
    if (!manual && homeDay() && ((A.home || {}).on || []).includes(k)) { type = homeDay(); reasons[0] = "зал зачинено — день удома"; }
    const home = isHome(type);
    if (home && manual && !doneToday) { k = t0; src = "home"; }                       // удома графік залу не потрібен: обрав — можна сьогодні
    if (k === t0 && siren) {                                                         // ніч з тривогою: зал лишається в плані — легший; короткий сон — порада перенести
      const sm = Y.sleepMin ? Y.sleepMin(t0) : null; light = true; lightPct = sm != null && sm < 330 ? 0.15 : 0.1;     // 24.11, власник: доспав — лише −10 %
      warn.push(sm != null && sm < 330 ? `Ніч з тривогою і лише ${Math.floor(sm / 60)} год ${p2(sm % 60)} сну. Якщо розбитий — перенеси справу «зал» на завтра; підеш — легкий зал: ваги −15%, без рекордів.`
        : sm != null ? `Ніч з тривогою, але ти доспав (${Math.floor(sm / 60)} год ${p2(sm % 60)}) — легкий зал: ваги −10%, без рекордів.` : "Ніч з тривогою — легкий зал: ваги −10%, без рекордів.");
    }
    if (home && warn.length) { warn.length = 0; warn.push("Ніч була важкою — досить двох кіл."); }
    /* плечі — 5 днів паузи: якщо день спліту з плечима випадає зарано — інший день без плечей */
    const lastB = [...typed].reverse().find((x) => restDay(x.type));
    if (!manual && !home && restDay(type) && lastB && diff(lastB.k, k) < 5) { const alt = DS.find((d) => !restDay(d)); if (alt && alt !== type) { reasons.push(`плечам пауза 5 днів після ${human(lastB.k)} — замість дня ${type} день ${alt}`); type = alt; } }
    if (home) reasons.push("черга залу не зсувається");
    else reasons.push(src === "task" ? `дата — з твоєї справи «${(ng && ng.t) || "зал"}»` : `справи з міткою «зал» нема — за графіком ${(A.days || []).map((d) => WDS[d]).join(" · ")}`);
    const loh = k === t0 && Y.lohOn && Y.lohOn();
    if (loh && home) { light = true; warn.length = 0; warn.push("✋ Тривожний протокол: досить двох кіл."); }
    else if (loh) { light = true; lightPct = 0.15; warn.unshift("✋ Тривожний протокол: легкий зал — ваги −15%, по 2 підходи, без рекордів. Зовсім не можеш — перенеси справу «зал»."); }
    if (k !== t0) light = false;
    const pause = lastIron ? diff(lastIron, k) : 0, deload = !home && pause >= 7;
    let rough = k === t0 && Y.roughNight && Y.roughNight(t0) && !light;
    /* «Сила є» (з 24.11.2026): після тривожної чи важкої ночі власник сам каже, що сили вистачає — звичайний план без зниження ваг,
       а справа «зал» того дня дає +50 % досвіду. Не для Тривожний протокол і не для паузи 7+ днів (там зниження — захист суглобів) */
    const soft = k === t0 && (light || rough) && !loh, strong = soft && !!(ARM.strong && ARM.strong[t0]);
    if (strong) { light = false; rough = false; warn.length = 0; reasons.push("«Сила є» — звичайні ваги після важкої ночі, +50 % досвіду за зал"); }
    if (deload) warn.push(`Пауза ${pause} ${API().daysWord ? API().daysWord(pause) : "днів"} — ваги −25%, далі кроками вгору.`);
    if (rough) warn.push(home ? "Ніч була важкою — досить двох кіл." : "Ніч була важкою — тільки закріплені ваги, без прогресії.");
    /* вправи дня: базові — завжди, далі ізоляція за чергою (давно не було — першою); усього 6, прес — фінішер */
    const day = catalog().filter((e) => e.day === type), withS = day.map((e) => ({ e, s: stats(e) }));
    /* ізоляція — по групах по черзі: група з найменшою кількістю вправ у плані (руки — не більше однієї), у групі — що давно не робив */
    const core = withS.filter((x) => x.e.core), pick = core.slice(), cnt = {}, CAP = { arms: 1 };
    const lk = (x) => (x.s.last && x.s.last.k) || "";
    let rest = withS.filter((x) => !x.e.core).sort((a, b) => (lk(a) < lk(b) ? -1 : lk(a) > lk(b) ? 1 : 0));
    core.forEach((x) => { cnt[x.e.g] = (cnt[x.e.g] || 0) + 1; });
    while (pick.length < 6 && rest.length) {
      const gs = [...new Set(rest.map((x) => x.e.g))].filter((g) => (cnt[g] || 0) < (CAP[g] || 9));
      if (!gs.length) break;
      gs.sort((a, b) => (cnt[a] || 0) - (cnt[b] || 0) || rest.filter((x) => x.e.g === b).length - rest.filter((x) => x.e.g === a).length);
      const nx = rest.find((x) => x.e.g === gs[0]); pick.push(nx); cnt[nx.e.g] = (cnt[nx.e.g] || 0) + 1; rest = rest.filter((x) => x !== nx);
    }
    const order = (A.ex || []).map((e) => e.id);
    if (home) pick.splice(0, pick.length, ...withS);                                 // удома — усі вправи дня, за порядком списку
    pick.sort((a, b) => (a.e.core === b.e.core ? order.indexOf(a.e.id) - order.indexOf(b.e.id) : a.e.core ? -1 : 1));
    const abs = catalog().find((e) => e.day === "*"); if (abs && !home) pick.push({ e: abs, s: stats(abs) });
    let prog = null;
    const ex = pick.map(({ e, s }) => {
      const L = s.last || { w: 0, reps: e.plan || [10, 10, 10] }, n = loh || (home && (light || rough)) ? 2 : Math.max(3, L.reps.length);
      let w = L.w, reps = Array.from({ length: n }, (_, i) => L.reps[i] || L.reps[L.reps.length - 1] || 10);
      if (deload && !e.body) { w = Math.max(0, snapW(e, e.inv ? w * 1.25 : w * 0.75)); reps = reps.map(() => 10); }
      else if (light && !e.body) w = Math.max(0, snapW(e, e.inv ? w * (1 + lightPct) : w * (1 - lightPct)));
      return { id: e.id, n: e.n, e, last: s.last, best: s.best, w, reps, prog: null };
    });
    /* 22.11: повернення до робочих ваг — після паузи ваги впали на чверть, а одна прогресія на тренування вела б назад місяцями.
       Вправа нижче 90 % твоєї найкращої ваги, де минулого разу всі підходи ≥ 10 повторів, — одразу +10 % (щонайменше крок), не вище найкращої */
    const ramp = [];
    if (!deload && !rough && !light) ex.forEach((x) => {
      if (x.e.body || !x.best || !x.best.w || !x.last || !(x.reps || []).length || x.reps.some((r) => r < 10)) return;
      const st = x.e.step || 2.5, inv = !!x.e.inv;
      if (inv ? x.w > x.best.w * 1.1 : x.w < x.best.w * 0.9) {
        const to = inv ? Math.max(x.best.w, Math.min(x.w - st, Math.round(x.w * 0.9 / st) * st)) : Math.min(x.best.w, Math.max(upW(x.e, x.w), snapW(x.e, x.w * 1.1)));
        if (to !== x.w) { x.w = to; x.reps = x.reps.map(() => 10); x.prog = "back"; ramp.push(x); }
      }
    });
    if (ramp.length) reasons.push(`повертаємось до робочих ваг: ${ramp.map((x) => x.n.toLowerCase()).join(", ")} — +10 % за тренування, до твого найкращого`);
    if (!deload && !rough && !light) {
      const wcand = ex.find((x) => !x.e.body && !x.prog && (!home || (x.last && x.w)) && x.reps.length >= 3 && x.reps.every((r) => r >= 12));
      if (wcand) { wcand.w = Math.max(0, wcand.e.inv ? wcand.w - (wcand.e.step || 2.5) : upW(wcand.e, wcand.w)); wcand.reps = wcand.reps.map(() => 10); wcand.prog = "w"; prog = wcand; }
      else { const rc = ex.find((x) => !x.e.body && !x.prog && (!home || x.last) && x.reps.some((r) => r < 12)); if (rc) { rc.reps = rc.reps.map((r) => Math.min(12, r + 1)); rc.prog = "r"; prog = rc; } }
    }
    const nc = Y.nextCardio ? Y.nextCardio(t0) : null;
    return { k, type, home, note: home ? (A.home || {}).note || "" : "", label: dayLabel(type), cardio: nc, reasons, warn, ex, prog, deload, rough, light, lightPct, soft, strong, lastK, today: k === t0, doneToday };
  }
  /* план → таблиця для аркуша залу: підходи з цільовими повторами й вагою */
  const planSets = (p) => p.ex.map((x) => ({ n: x.n, sets: x.reps.map((r) => ({ r, w: x.e.body || (x.e.plan && !x.w) ? null : x.w })) }));

  /* місяць: зали й кардіо (до 21.10 — з логу, далі — корабель) */
  function monthCount(key) {
    const Y = DY(), A = AR(), seedTo = A.seedTo || "2026-10-21", h = (A.hist || {})[key] || [0, 0, 0];
    const a = `${key}-01`, end = keyOf(new Date(+key.slice(0, 4), +key.slice(5, 7), 0)), from = a > seedTo ? a : add(seedTo, 1);
    const td = Y && Y.trainDays && from <= end ? Y.trainDays(from, end) : { gym: [], cardio: [] };
    return { gym: (key <= seedTo.slice(0, 7) ? h[0] : 0) + td.gym.length, cardio: (key <= seedTo.slice(0, 7) ? h[1] : 0) + td.cardio.length };
  }
  function months() {
    const A = AR(), out = [], t0 = today(); let k = (A.since || "2026-06-12").slice(0, 7);
    while (k <= t0.slice(0, 7)) { out.push(Object.assign({ key: k }, monthCount(k))); const d = new Date(+k.slice(0, 4), +k.slice(5, 7), 1); k = `${d.getFullYear()}-${p2(d.getMonth() + 1)}`; }
    return out;
  }
  /* для квестів «рекорд»: підхід ≥ w кг (компенсація ≤ w) і ≥ r повторів у вправі між датами */
  function liftHit(L, a, b) {
    const e = findEx(L.ex) || { n: L.ex, inv: /компенс|підтяг/i.test(L.ex) };
    const Y = DY(); if (!Y || !Y.sessions) return null;
    for (const s of Y.sessions()) { if (s.k < a || s.k > b) continue;
      for (const x of s.ex || []) { if (!same(x.n, e.n)) continue;
        if ((x.sets || []).some((z) => z.r >= (L.r || 1) && (e.inv ? (+z.w || 0) <= L.w : (+z.w || 0) >= L.w))) return s.k; } }
    return null;
  }

  /* ============================================================= БІБЛІОТЕКА == */
  /* all — разом із закинутим (з 21.11 закинуте не зникає: окремий розділ «Закинуте» внизу бібліотеки) */
  let dropOpen = false;                                    // розділ «Закинуте» — згорнутий, відкривається кнопкою
  function libBooks(all) {
    const Y = DY(), BK = Y && Y.books ? Y.books() : { list: {} }, seeds = (D().LIBRARY || {}).books || [];
    const bk = Object.values(BK.list || {}), out = [];
    seeds.forEach((s) => {
      const o = LIB.books[s.id] || {};
      if (s.match && bk.some((b) => new RegExp(s.match, "i").test(b.t || ""))) return;          // уже на полиці Дня
      const st = o.st || s.st; if (st === "drop" && !all) return;
      out.push(Object.assign({}, s, o, { st, src: "lib" }));
    });
    bk.forEach((b) => { const s = seeds.find((x) => x.match && new RegExp(x.match, "i").test(b.t || "")) || seeds.find((x) => norm(x.t) === norm(b.t)) || {};
      out.push({ id: b.id, t: b.t, a: s.a || "", art: b.art || s.art || null, st: b.end ? "done" : "read", end: b.end || null, pages: b.pages, src: "bk", knight: s.knight, take: s.take, note: s.note }); });
    Object.keys(LIB.books).filter((id) => !seeds.some((s) => s.id === id) && LIB.books[id].t).forEach((id) => { const o = LIB.books[id]; if (o.st !== "drop" || all) out.push(Object.assign({ id, src: "lib" }, o)); });
    return out;
  }
  /* гра, книжка чи перегляд без картинки — база малює сама (функція art: Gemini вигадує статуетку чи емблему й малює, ~15–30 с), не чекаючи ночі писаря.
     Кожну — не частіше ніж раз на 6 год і не більше трьох за раз; уже намальоване база не малює вдруге */
  let genBusy = false;
  async function genLib() {
    const C = window.ORDO_CLOUD, G = GD(); if (genBusy || !C || !C.active() || !C.call || !G || !G.artRetry) return;
    let tried = {}; try { tried = JSON.parse(localStorage.getItem("ordo.k.artGen") || "{}") || {}; } catch (e) {}
    const todo = libWatch().sort((x, y) => (y.mt || 0) - (x.mt || 0)).map((w) => ({ kind: wk(w), t: w.t, key: wKey(w) })).concat(libGames().filter((g) => !g.art && g.t).map((g) => ({ kind: "game", t: g.t, key: "game:" + g.t.toLowerCase() })))
      .concat(libBooks().filter((b) => !b.art && b.t).map((b) => ({ kind: "book", t: b.t, a: b.a || "", key: "book:" + String(b.t).toLowerCase().trim() })))
      .filter((x) => !art(x.key) && Date.now() - (tried[x.key] || 0) > 6 * 3600e3).slice(0, 3);
    if (!todo.length) return;
    genBusy = true;
    try {
      for (const x of todo) {
        tried[x.key] = Date.now(); try { localStorage.setItem("ordo.k.artGen", JSON.stringify(tried)); } catch (e) {}
        if (await C.call("art", { kind: x.kind, t: x.t, a: x.a })) G.artRetry([x.key]);
      }
    } finally { genBusy = false; }
  }
  function libGames(all) {
    const seeds = (D().LIBRARY || {}).games || [], out = [];
    seeds.forEach((s) => { const o = LIB.games[s.id] || {}; const g = Object.assign({}, s, o); if (g.st !== "drop" || all) out.push(g); });
    Object.keys(LIB.games).filter((id) => !seeds.some((s) => s.id === id) && LIB.games[id].t).forEach((id) => { const g = Object.assign({ id }, LIB.games[id]); if (g.st !== "drop" || all) out.push(g); });
    return out;
  }
  /* ----- Екран і сцена (1.01.2027, Андрій: «додай також інші види контенту — фільми, серіали, театральні постанови, що завгодно що я дивлюсь») -----
     LIB.watch[id] = { t, k, st: queue | play | done | drop, from, d (переглянуто), dd (закинуто), n — частин чи сезонів, p: { номер: день }, pt — назви частин, cm, mt }.
     Трилогія — один запис із частинами: кожна переглянута частина — окремий фільм у підсумку року */
  const WK = { film: { n: "фільм", part: "Частина", parts: "Частин" }, series: { n: "серіал", part: "Сезон", parts: "Сезонів" },
    show: { n: "вистава" }, other: { n: "інше" } };
  const wk = (w) => (WK[w.k] ? w.k : "other"), wKey = (w) => wk(w) + ":" + String(w.t || "").toLowerCase().trim();
  const wSeen = (w) => Object.keys(w.p || {}).filter((i) => w.p[i] && +i <= (w.n || 0)).length, wPart = (w, i) => (w.pt && w.pt[i - 1]) || `${(WK[wk(w)] || {}).part || "Частина"} ${i}`;
  const byD = (f) => (a, b) => (String(f(b) || "") > String(f(a) || "") ? 1 : String(f(b) || "") < String(f(a) || "") ? -1 : 0);
  function libWatch(all) { return Object.keys(LIB.watch).filter((id) => LIB.watch[id] && LIB.watch[id].t && (all || LIB.watch[id].st !== "drop")).map((id) => Object.assign({ id }, LIB.watch[id])); }
  /* усе дочитане, пройдене й переглянуте з датою: [{ k, t, d, id }] — і для підсумку року, і для цілей */
  function seen() {
    const out = [];
    libBooks().forEach((b) => { if (b.st === "done" && b.end) out.push({ k: "book", t: b.t, d: b.end, id: b.id }); });
    libGames().forEach((g) => { if (g.st === "done" && g.d) out.push({ k: "game", t: g.t, d: g.d, id: g.id }); });
    libWatch(true).forEach((w) => { const k = wk(w);
      if (w.n > 1) for (let i = 1; i <= w.n; i++) if ((w.p || {})[i]) out.push({ k: k === "series" ? "season" : k, t: w.pt && w.pt[i - 1] ? w.pt[i - 1] : `${w.t} · ${wPart(w, i).toLowerCase()}`, d: w.p[i], id: w.id });
      if (w.st === "done" && w.d && (k === "series" || !(w.n > 1))) out.push({ k, t: w.t, d: w.d, id: w.id }); });
    return out;
  }
  /* для цілей: «Пройти Elden Ring…» — закривається, коли гру позначено пройденою */
  /* назва гри кирилицею й латиницею — одна гра: «Елден Рінг» = «Elden Ring» */
  const LAT = { а: "a", б: "b", в: "v", г: "g", ґ: "g", д: "d", е: "e", є: "e", ж: "zh", з: "z", и: "y", і: "i", ї: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p", р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "ts", ч: "ch", ш: "sh", щ: "sch", ь: "", ю: "yu", я: "ya" };
  const lat = (s) => norm(s).replace(/[а-яіїєґ]/g, (c) => LAT[c] || "");
  const nextDay = (ds) => "ABCDEFGHIJ".split("").find((x) => !ds.includes(x));      // перша вільна літера: після видалення дня A нова не повторить наявну
  const gameDoneFor = (text) => { const s = norm(text), sl = lat(text); return libGames().find((g) => g.st === "done" && g.d && norm(g.t).length >= 4 && (s.includes(norm(g.t)) || sl.includes(lat(g.t)))) || null; };

  /* лічильники для медалей і цілей */
  let cntAt = 0, cnt = null;
  function counts() {
    if (cnt && Date.now() - cntAt < 1500) return cnt;
    const ms = months(), books = libBooks(), games = libGames(), t0 = today();
    const byYear = {}; books.filter((b) => b.st === "done" && b.end).forEach((b) => { const y = b.end.slice(0, 4); byYear[y] = (byYear[y] || 0) + 1; });
    let prs = 0; catalog().forEach((e) => { prs += stats(e).prs; });
    cnt = { prs, gmon: ms.filter((m) => m.gym >= ((AR().goal || {}).gym || 8)).length,
      gymTotal: ms.reduce((a, m) => a + m.gym, 0), cardioTotal: ms.reduce((a, m) => a + m.cardio, 0),
      games: games.filter((g) => g.st === "done").length, books: books.filter((b) => b.st === "done").length,
      watched: seen().filter((x) => WK[x.k]).length,
      booksYear: Math.max(0, ...Object.values(byYear)), knight: books.filter((b) => b.st === "done" && b.knight).length };
    cntAt = Date.now(); return cnt;
  }
  /* для цілей: джерело «зали», «кардіо», «книжки», «ігри» за період */
  function count(src, a, b) {
    const Y = DY();
    if (src === "gym" || src === "cardio") { let n = 0; months().forEach((m) => { if (`${m.key}-01` > b || `${m.key}-31` < a) return; n += src === "gym" ? m.gym : m.cardio; }); return n; }
    if (src === "books") return libBooks().filter((x) => x.st === "done" && x.end && x.end >= a && x.end <= b).length;
    if (src === "games") return libGames().filter((x) => x.st === "done" && x.d && x.d.length === 10 && x.d >= a && x.d <= b).length;
    const W = { films: "film", series: "series", shows: "show" }[src]; if (W) return seen().filter((x) => x.k === W && x.d.length === 10 && x.d >= a && x.d <= b).length;
    return null;
  }

  /* ========================================================== ЕКРАН ===== */
  const KEEPER = () => { const C = window.ORDO_CREW; return (C && C.lost && C.lost("sobriety") ? C.face("sobriety") : (D().KEEPERS || {}).sobriety) || {}; };      // 31.12.2026: лікаря може вже не бути (hall.js lostAt)
  const exArt = () => art("scene:armory");
  function renderArmory() {
    const box = $("armoryBody"); if (!box) return;
    want(["scene:armory"]);
    const P = plan(), A = AR(), K = KEEPER(), cur = monthCount(today().slice(0, 7)), G = A.goal || {};
    if (!P) { box.innerHTML = `<p class="dy-note">Спортвідсік відчиняється…</p>`; return; }
    const when = P.today ? "сьогодні" : diff(today(), P.k) === 1 ? "завтра" : WDN[wd(P.k)];
    const head = P.warn.length && P.today ? P.warn[0]
      : `${when.charAt(0).toUpperCase() + when.slice(1)} — ${P.home ? "вдома" : "зал"}. День ${P.type}: ${P.label}.${P.ex.some((x) => x.prog === "back") ? ` Повернення до робочих ваг: ${P.ex.filter((x) => x.prog === "back").length} ${exW(P.ex.filter((x) => x.prog === "back").length)} +10 %.` : ""}${P.prog ? ` Одна прогресія: ${P.prog.n.toLowerCase()} — ${P.prog.prog === "w" ? fmtN(P.prog.w) + unit(P.prog.e) : "на повтор більше"}.` : P.rough ? " Без прогресії — тримай закріплене." : ""}`;
    let h = `${exArt() ? `<img class="ar-scene" src="${exArt()}" alt="">` : ""}
      <div class="md md--voice ar-voice"><div class="md__fig"${K.art ? ` data-card="sobriety"` : ""}>${K.art ? `<img class="md__img" src="${esc(K.art)}" alt="">` : ""}</div><div class="md__txt"><div class="md__who">${esc(K.name || "лікар Кофі Менса")} · спортвідсік</div><p class="md__say">${esc(head)}</p></div></div>
      <section class="ar-next"><div class="ar-next__h"><span class="gs-kicker">${P.home ? "Тренування вдома" : "Наступний зал"}</span><b>${esc(when)}${P.today ? "" : `, ${human(P.k)}`}</b>
        <div class="ar-ab" role="group">${days().map((t) => `<button type="button" data-arab="${t}" class="${P.type === t ? "is-on" : ""}">День ${t}</button>`).join("")}</div></div>
        <p class="ar-split">${esc(P.label)}</p>
        ${P.note ? `<p class="ar-note">${esc(P.note)}</p>` : ""}
        ${P.warn.map((w) => `<p class="ar-warn">${esc(w)}</p>`).join("")}
        ${P.soft && !P.strong ? `<button type="button" class="btn btn--line gy-strong" data-arstrong="1">💪 Сила є — ${P.home ? "усі три кола" : "звичайні ваги"} · +50 % досвіду за зал</button>` : P.strong ? `<p class="ar-warn ar-warn--ok">💪 Сила є — ${P.home ? "усі три кола" : "звичайні ваги"}, +50 % досвіду за зал. <button type="button" class="gy-alt" data-arstrong="0">скасувати</button></p>` : ""}
        <ul class="ar-plan">${P.ex.map((x) => `<li class="${x.prog ? "is-prog" : ""}" data-arex="${x.id}"><span class="ar-plan__n">${esc(x.n)}</span>
          <span class="ar-plan__l">${x.last ? esc(setsTxt(x.last, x.e)) : esc(x.e.tip || "—")}</span><span class="ar-plan__t">${x.prog ? "↑ " : "→ "}${esc(setsTxt({ w: x.w, reps: x.reps }, x.e))}</span></li>`).join("")}</ul>
        <p class="ar-why">${P.reasons.map(esc).join(" · ")}</p>
        <div class="ar-alt"><button type="button" class="btn btn--line" data-ar="cardio">Кардіо</button><button type="button" class="btn btn--ghost" data-ar="custom">Довільне</button></div>
        ${P.cardio ? `<p class="ar-cardio">Кардіо — ${P.cardio.k === today() ? "сьогодні" : diff(today(), P.cardio.k) === 1 ? "завтра" : `${WDN[wd(P.cardio.k)]}, ${human(P.cardio.k)}`} <em>(${esc(P.cardio.t)})</em></p>` : ""}
        ${P.today && !P.doneToday ? `<button type="button" class="btn btn--gold" data-ar="start">Почати тренування — таблиця вже заповнена</button>` : P.doneToday ? `<p class="ar-done">Сьогодні зал уже є. Відпочивай — наступний ${human(P.k)}.</p>` : `<button type="button" class="btn btn--line" data-ar="start">Відкрити таблицю на сьогодні</button>`}
      </section>
      <section class="ar-sp"><div class="st-h st-h--sub">Спліт</div><ul class="ar-spl">${days().map((d) => `<li><b>${esc(d)}</b><span>${esc(dayLabel(d) || "—")}</span><em>${catalog().filter((e) => e.day === d).length} впр.</em></li>`).join("")}</ul>
        <button type="button" class="btn btn--line" data-ar="split">Налаштувати спліт</button></section>
      <section class="ar-month"><div class="st-h st-h--sub">${MN[+today().slice(5, 7) - 1]}</div>
        <div class="ar-bars"><div><span>Зали</span><div class="gl-bar"><i style="width:${Math.min(100, Math.round(cur.gym / (G.gym || 8) * 100))}%"></i></div><b>${cur.gym} / ${G.gym || 8}</b></div>
        <div><span>Кардіо</span><div class="gl-bar"><i style="width:${Math.min(100, Math.round(cur.cardio / (G.cardio || 4) * 100))}%"></i></div><b>${cur.cardio} / ${G.cardio || 4}</b></div></div>
        <div class="ar-hist">${months().slice(-12).map((m) => `<div title="${m.key}"><i style="height:${Math.round(6 + 44 * Math.min(1, m.gym / 13))}px" class="${m.gym >= (G.gym || 8) ? "is-ok" : ""}"></i><em>${m.gym}</em><span>${MN[+m.key.slice(5, 7) - 1].slice(0, 3)}</span></div>`).join("")}</div>
      </section>
      <section class="ar-table"><div class="st-h st-h--sub">Робочі ваги <em>останні · найкращі</em></div>`;
    const groups = Object.assign({}, A.groups || {}, { other: "Інші вправи" });
    Object.keys(groups).forEach((g) => {
      const L = catalog().filter((e) => e.g === g); if (!L.length) return;
      h += `<div class="ar-g"><span>${esc(groups[g])}</span><em>${[...new Set(L.map((e) => e.day))].filter((d) => d !== "*").map((d) => "день " + d).join(", ")}</em></div><ul class="ar-ex">`;
      h += L.map((e) => { const s = stats(e); return `<li data-arex="${e.id}"><span class="ar-ex__n">${esc(e.n)}</span><span class="ar-ex__l">${esc(setsTxt(s.last, e))}</span><span class="ar-ex__b">${s.best && s.last && s.best.k === s.last.k && !s.best.seed ? "★ " : ""}${esc(setsTxt(s.best, e))}</span></li>`; }).join("") + `</ul>`;
    });
    h += `</section>
      <section class="ar-info"><div class="st-h st-h--sub">Кардіо й правила</div><p class="dy-note">${esc(A.cardio || "")}</p>
      <div class="st-h st-h--sub">Правила спортвідсіку</div><ul class="ar-rules">${(A.rules || []).map((r) => `<li>${esc(r)}</li>`).join("")}</ul>
      ${A.progress ? `<p class="tr-at">${esc(A.progress)}</p>` : ""}</section>`;
    box.innerHTML = h;
  }

  /* ------------------------------------------------------------ аркуші --- */
  let el = null, mode = null, sel = null;
  function sheet() {
    if (el) return el;
    el = document.createElement("div"); el.className = "sheet dsheet ar-sheet"; el.id = "arSheet"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true");
    document.body.appendChild(el); el.addEventListener("click", onSheet);
    const A = API(); if (A.dragDismiss) A.dragDismiss(el, { target: () => el, close, follow: A.scrimFollow, scroller: () => el, can: (e) => e.target.tagName !== "INPUT" && e.target.tagName !== "TEXTAREA" });
    return el;
  }
  function show(m, arg) { sheet(); mode = m; sel = arg; render(); const sc = $("scrim"); if (sc) { sc.classList.add("open"); sc.onclick = () => { close(); sc.onclick = null; }; } requestAnimationFrame(() => el.classList.add("open")); fx("open"); }
  function close() { if (!el) return;
    if (BOX[mode]) { saveNote(); mode = "lib"; render(); el.classList.add("open"); el.style.transform = ""; el.scrollTop = 0; const sc = $("scrim"); if (sc) { sc.classList.add("open"); sc.onclick = () => { close(); sc.onclick = null; }; } return; }     // з гри чи книги — назад у бібліотеку, не в Журнал
    el.classList.remove("open"); const sc = $("scrim"); if (sc && !document.querySelector(".sheet.open")) sc.classList.remove("open"); refresh(); }
  const grip = `<div class="sheet__grip"></div>`;
  const BOX = { game: "games", book: "books", watch: "watch" };       // картка бібліотеки → де лежить її запис
  /* коментар до гри чи книги: зберігається при виході з картки й по ходу (за паузою) */
  function saveNote() {
    const t = $("lbCm"); if (!t || !sel || !BOX[mode]) return;
    const box = LIB[BOX[mode]], v = t.value.trim(), o = box[sel] = box[sel] || {};
    if ((o.cm || "") === v) return; o.cm = v; o.mt = Date.now(); saveL();
  }
  let noteT = 0; document.addEventListener("input", (e) => { if (e.target && e.target.id === "lbCm") { clearTimeout(noteT); noteT = setTimeout(saveNote, 700); } });
  function render() {
    if (!el) return;
    if ($("lbT")) draft = $("lbT").value;                 // набрана назва переживає перемальовування бібліотеки
    let h = grip;
    if (mode === "ex") {
      const e = catalog().find((x) => x.id === sel) || {}, s = stats(e), H = s.H.slice(-12);
      const mx = Math.max(1, ...H.map((x) => x.w), s.best ? s.best.w : 0);
      h += `<div class="gs-kicker">${esc((AR().groups || {})[e.g] || "Інші")} · ${e.day === "*" ? "кожен день" : e.day ? "день " + esc(e.day) : "не в спліті"}</div><div class="sheet__title dy-sht">${esc(e.n)}</div>
        <div class="ar-lb"><div><span>останнє</span><b>${esc(setsTxt(s.last, e))}</b><em>${s.last ? (s.last.seed ? "з логу" : human(s.last.k)) : ""}</em></div><div><span>найкраще</span><b>${esc(setsTxt(s.best, e))}</b><em>${s.best ? (s.best.seed ? "з логу" : human(s.best.k)) : ""}</em></div></div>
        ${H.length > 1 ? `<div class="ar-spark">${H.map((x) => `<i style="height:${Math.round(8 + 50 * (e.inv ? 1 - x.w / mx + 0.2 : x.w / mx))}px" title="${human(x.k)}: ${fmtN(x.w)}"></i>`).join("")}</div>` : `<p class="dy-note">Графік зʼявиться, коли буде 2+ таблиці залу з цією вправою.</p>`}
        ${e.inv ? `<p class="tr-at">компенсація: менше кілограмів — важче</p>` : ""}
        <div class="gs-h">Записати вручну (якщо робив без таблиці)</div>
        <div class="ar-man"><input class="dy-in" id="arW" inputmode="decimal" placeholder="кг" value="${s.last && !e.body ? s.last.w : ""}"><input class="dy-in" id="arR" inputmode="text" placeholder="повтори: 12 12 10" value="${s.last ? s.last.reps.join(" ") : ""}"></div>
        <button type="button" class="btn btn--line" data-ar="man">Зберегти як останнє</button>
        <div class="gs-h">День спліту</div><div class="ar-ab ar-ab--wrap">${days().concat(["*"]).map((t) => `<button type="button" data-arday="${t}" class="${e.day === t ? "is-on" : ""}">${t === "*" ? "кожен день" : t}</button>`).join("")}</div>
        <button type="button" class="btn btn--ghost" data-ar="hide">Більше не роблю — прибрати з плану</button>
        <button type="button" class="btn btn--ghost" data-ar="close">Закрити</button>`;
    } else if (mode === "split") {
      const DS = days();
      h += `<div class="gs-kicker">Спортвідсік</div><div class="sheet__title dy-sht">Спліт</div>
        <p class="dy-note">Дні йдуть по черзі: ${rota().join(" → ")} → ${rota()[0]}…${homeDay() ? ` День ${homeDay()} — вдома, поза чергою.` : ""} Назва — що тренуєш. Вправи до дня — тап на вправу в списку робочих ваг.</p>
        <ul class="ar-spe">${DS.map((d) => `<li><b>${esc(d)}</b><input class="dy-in" data-spl="${esc(d)}" value="${esc(dayLabel(d))}" placeholder="напр.: груди · спина"><em>${catalog().filter((e) => e.day === d).length} впр.</em>${DS.length > 1 ? `<button type="button" class="gy-x" data-spdel="${esc(d)}" aria-label="Прибрати день">×</button>` : ""}</li>`).join("")}</ul>
        ${DS.length < 6 ? `<button type="button" class="gl-new" data-ar="spadd"><svg><use href="#i-plus"/></svg>День ${nextDay(DS)}</button>` : ""}
        <button type="button" class="btn btn--gold" data-ar="spsave">Зберегти</button><button type="button" class="btn btn--ghost" data-ar="close">Закрити</button>`;
    } else if (mode === "lib") {
      want(libBooks(true).map((b) => "book:" + (b.art || String(b.t || "").toLowerCase().trim())).concat(libGames(true).filter((g) => g.t).map((g) => "game:" + (g.art || g.t.toLowerCase()))).concat(libWatch(true).map(wKey)));   // і закинутим — уже намальоване не пропадає
      setTimeout(genLib, 8000);
      const B = libBooks(), G = libGames(), reading = B.filter((b) => b.st === "read"), done = B.filter((b) => b.st === "done").sort((a, b) => ((b.end || "") > (a.end || "") ? 1 : -1)), q = B.filter((b) => b.st === "queue");
      const gd = G.filter((g) => g.st === "done"), gp = G.filter((g) => g.st === "play");
      const cover = (b) => { const a = art("book:" + (b.art || String(b.t || "").toLowerCase().trim())); return `<span class="lb-cover${a ? " has-art" : ""}">${a ? `<img src="${a}" alt="">` : `<b>${esc((b.t || "?").slice(0, 1))}</b>`}</span>`; };
      const statue = (g) => { const a = art("game:" + (g.art || g.t.toLowerCase())); return `<span class="lb-statue${a ? " has-art" : ""}${g.st === "play" ? " is-play" : ""}">${a ? `<img src="${a}" alt="">` : `<svg viewBox="0 0 40 52"><path d="M20 4a6 6 0 1 1 0 12a6 6 0 0 1 0-12zM12 20h16l3 18H9zM6 42h28v6H6z"/></svg>`}</span>`; };
      const W = libWatch(), wp = W.filter((w) => w.st === "play").sort(byD((w) => w.from)), wd1 = W.filter((w) => w.st === "done").sort(byD((w) => w.d)), wq = W.filter((w) => w.st === "queue");
      const dio = (w, sm) => { const a = art(wKey(w)); return `<span class="lb-statue${sm ? " lb-statue--sm" : ""}${a ? " has-art" : ""}${w.st === "play" ? " is-play" : ""}">${a ? `<img src="${a}" alt="">` : `<svg viewBox="0 0 40 52"><path d="${wk(w) === "show" ? "M4 8h32v4c0 12-3 20-6 24 1-8-1-15-6-20h-8c-5 5-7 12-6 20-3-4-6-12-6-24zM4 42h32v5H4z" : "M4 12h32v24H4zm12 6v12l10-6zM12 41h16v4H12z"}" fill-rule="evenodd"/></svg>`}</span>`; };
      h += `<div class="gs-kicker">Бібліотека корабля</div><div class="sheet__title dy-sht">Прочитане, пройдене, переглянуте</div>${yearHTML()}
        <div class="st-h st-h--sub">Читаю</div>${reading.length ? `<ul class="lb-books">${reading.map((b) => `<li data-lbbook="${esc(b.id)}">${cover(b)}<div><b>${esc(b.t)}</b><span>${esc(b.a || "")}</span></div></li>`).join("")}</ul>` : `<p class="dy-note">Зараз нічого — візьми з черги.</p>`}
        <div class="st-h st-h--sub">Прочитано <em>${done.length}</em></div>${done.length ? `<ul class="lb-books">${done.map((b) => `<li data-lbbook="${esc(b.id)}">${cover(b)}<div><b>${esc(b.t)}</b><span>${esc(b.a || "")}${b.end ? ` · ${human(b.end)}` : ""}</span></div></li>`).join("")}</ul>` : ""}
        ${q.length ? `<div class="st-h st-h--sub">На черзі</div><ul class="lb-books lb-books--q">${q.map((b) => `<li data-lbbook="${esc(b.id)}">${cover(b)}<div><b>${esc(b.t)}</b><span>${esc(b.a || "")}</span></div></li>`).join("")}</ul>` : ""}
        <div class="st-h st-h--sub">Зал трофеїв <em>${gd.length} пройдено</em></div>
        <div class="lb-games">${gp.concat(gd).map((g) => `<button type="button" data-lbgame="${esc(g.id)}">${statue(g)}<b>${esc(g.t)}</b><span>${g.st === "play" ? "у процесі" : esc(g.d && g.d.length === 10 ? human(g.d) : g.d || "")}</span></button>`).join("")}</div>
        <div class="st-h st-h--sub">Екран і сцена <em>${wd1.length} переглянуто</em></div>
        ${wp.length || wd1.length ? `<div class="lb-games">${wp.concat(watchAll ? wd1 : wd1.slice(0, 9)).map((w) => `<button type="button" data-lbwatch="${esc(w.id)}">${dio(w)}<b>${esc(w.t)}</b><span>${w.st === "play" ? (w.n > 1 ? `${WK[wk(w)].n} · ${wSeen(w)} з ${w.n}` : "дивлюсь") : `${WK[wk(w)].n}${w.d ? " · " + human(w.d) : ""}`}</span></button>`).join("")}</div>` : `<p class="dy-note">Фільми, серіали, вистави — усе, що дивишся. Додай нижче.</p>`}
        ${wd1.length > 9 ? `<button type="button" class="dy-more-t lb-drop-t" data-ar="wall">${watchAll ? "‹ згорнути" : `ще ${wd1.length - 9} ›`}</button>` : ""}
        ${wq.length ? `<div class="st-h st-h--sub">Подивитись</div><ul class="lb-books lb-books--q">${wq.map((w) => `<li data-lbwatch="${esc(w.id)}">${dio(w, 1)}<div><b>${esc(w.t)}</b><span>${WK[wk(w)].n}</span></div></li>`).join("")}</ul>` : ""}
        ${(() => { const dropAt = (x) => x.dd || (x.mt ? new Date(x.mt).toLocaleDateString("sv-SE") : "");
          const dg = libGames(true).filter((g) => g.st === "drop" && g.t && g.t.length > 2), db = libBooks(true).filter((b) => b.st === "drop" && b.t), dw = libWatch(true).filter((w) => w.st === "drop");
          if (!dg.length && !db.length && !dw.length) return "";
          const L = dg.map((g) => ({ k: "g", id: g.id, t: g.t, d: dropAt(g), x: g })).concat(db.map((b) => ({ k: "b", id: b.id, t: b.t, d: dropAt(b), x: b }))).concat(dw.map((w) => ({ k: "w", id: w.id, t: w.t, d: dropAt(w), x: w }))).sort((a, b) => (b.d > a.d ? 1 : -1));
          if (!dropOpen) return `<button type="button" class="dy-more-t lb-drop-t" data-ar="dropt">закинуте · ${L.length} ›</button>`;
          return `<button type="button" class="dy-more-t lb-drop-t" data-ar="dropt">закинуте · ${L.length} ‹ сховати</button><ul class="lb-books lb-drop">${L.map((e) => `<li ${{ g: "data-lbgame", b: "data-lbbook", w: "data-lbwatch" }[e.k]}="${esc(e.id)}">${e.k === "g" ? statue(e.x) : e.k === "w" ? dio(e.x) : cover(e.x)}<div><b>${esc(e.t)}</b><span>${e.k === "g" ? "гра" : e.k === "w" ? WK[wk(e.x)].n : "книжка"}${e.d ? ` · закинуто ${human(e.d)}` : ""}</span></div></li>`).join("")}</ul>`; })()}
        <div class="lb-add"><input class="dy-in" id="lbT" placeholder="Назва: фільм, серіал, гра, книжка…" value="${esc(draft)}"><div class="ar-ab lb-add__k">${Object.keys(WK).map((k) => `<button type="button" data-ar="addw" data-k="${k}">+ ${WK[k].n}</button>`).join("")}<button type="button" data-ar="addg">+ гра</button><button type="button" data-ar="addb">+ книжка</button></div></div>
        <button type="button" class="btn btn--ghost" data-ar="close">Закрити</button>`;
    } else if (mode === "game") {
      const g = libGames(true).find((x) => x.id === sel) || {}, a = art("game:" + (g.art || (g.t || "").toLowerCase()));
      const gdd = g.dd || (g.mt ? new Date(g.mt).toLocaleDateString("sv-SE") : "");
      h += `<div class="lb-big">${a ? `<img src="${a}" alt="">` : ""}</div><div class="gs-kicker">${g.st === "play" ? "у процесі" : g.st === "drop" ? "закинуто" + (gdd ? " · " + human(gdd) : "") : "пройдено" + (g.d ? " · " + (g.d.length === 10 ? human(g.d) : g.d) : "")}</div>
        <div class="sheet__title dy-sht">${esc(g.t)}</div>${g.note ? `<p class="dy-note dy-note--t">${esc(g.note)}</p>` : ""}
        <textarea class="dy-in dy-in--note lb-cm" id="lbCm" rows="3" placeholder="Мій коментар: враження, що запамʼяталось, оцінка">${esc((LIB.games[sel] || {}).cm || "")}</textarea>
        ${g.st === "play" ? `<button type="button" class="btn btn--gold" data-ar="gdone">Пройдено!</button><button type="button" class="btn btn--line" data-ar="gdrop">Закинув</button>` : g.st === "drop" ? `<button type="button" class="btn btn--line" data-ar="gundo">Повернутись — знову в процесі</button>` : `<button type="button" class="btn btn--line" data-ar="gundo">Ще не пройдено</button>`}
        <button type="button" class="btn btn--ghost" data-ar="lib">До бібліотеки</button>`;
    } else if (mode === "watch") {
      const w = libWatch(true).find((x) => x.id === sel) || {}, K = WK[wk(w)], a = art(wKey(w)), multi = w.n > 1, n1 = wSeen(w), dd = w.dd || "";
      if (w.t) { want([wKey(w)]); setTimeout(genLib, 1500); }        // щойно додане — діорама малюється одразу, поки дивишся на картку
      h += `<div class="lb-big">${a ? `<img src="${a}" alt="">` : ""}</div><div class="gs-kicker">${K.n} · ${w.st === "play" ? "дивлюсь" + (w.from ? " з " + human(w.from) : "") : w.st === "drop" ? "закинуто" + (dd ? " · " + human(dd) : "") : w.st === "done" ? "переглянуто" : "на черзі"}</div>
        <div class="sheet__title dy-sht">${esc(w.t)}</div>${a ? "" : `<p class="dy-note">Діорама малюється — зʼявиться тут за пів хвилини.</p>`}
        ${multi ? `<div class="gs-h">${K.parts || "Частин"}: ${n1} з ${w.n}</div><ul class="lb-parts">${Array.from({ length: w.n }, (_, j) => j + 1).map((i) => { const d = (w.p || {})[i];
          return `<li class="${d ? "is-on" : ""}"><button type="button" data-wpart="${i}" aria-pressed="${!!d}"><i></i><b>${esc(wPart(w, i))}</b></button>${d ? `<input type="date" class="dy-in" data-wpd="${i}" value="${esc(d)}" max="${today()}" aria-label="Коли переглянув">` : ""}</li>`; }).join("")}</ul>`
          : w.st === "done" ? `<label class="lb-when"><span>Коли</span><input type="date" class="dy-in" data-wd="1" value="${esc(w.d || "")}" max="${today()}"></label>` : ""}
        ${K.parts && w.st !== "done" && w.st !== "drop" ? `<div class="lb-n"><span>${K.parts}</span><button type="button" data-wn="-1" aria-label="Менше"${(w.n || 1) <= Math.max(1, ...Object.keys(w.p || {}).map(Number)) ? " disabled" : ""}>−</button><b>${w.n || 1}</b><button type="button" data-wn="1" aria-label="Більше">+</button></div>` : ""}
        <textarea class="dy-in dy-in--note lb-cm" id="lbCm" rows="3" placeholder="Мій коментар: враження, сцена, що запамʼяталась, оцінка">${esc((LIB.watch[sel] || {}).cm || "")}</textarea>
        ${w.st === "queue" ? `<button type="button" class="btn btn--gold" data-ar="wplay">Починаю дивитись</button>` : ""}
        ${w.st === "queue" || w.st === "play" ? `<button type="button" class="btn ${w.st === "play" ? "btn--gold" : "btn--line"}" data-ar="wdone">${multi ? "Переглянуто все" : "Переглянуто!"}</button><button type="button" class="btn btn--line" data-ar="wdrop">${w.st === "play" ? "Закинув" : "Передумав"}</button>`
          : `<button type="button" class="btn btn--line" data-ar="wplay">${w.st === "drop" ? "Повернутись — знову дивлюсь" : "Ще не додивився"}</button>`}
        <button type="button" class="btn btn--ghost" data-ar="lib">До бібліотеки</button>`;
    } else if (mode === "book") {
      const b = libBooks(true).find((x) => x.id === sel) || {}, a = art("book:" + (b.art || String(b.t || "").toLowerCase().trim()));
      const bdd = b.dd || (b.mt ? new Date(b.mt).toLocaleDateString("sv-SE") : "");
      h += `<div class="lb-big lb-big--book">${a ? `<img src="${a}" alt="">` : ""}</div><div class="gs-kicker">${b.st === "done" ? "прочитано" + (b.end ? " · " + human(b.end) : "") : b.st === "read" ? "читаю" : b.st === "drop" ? "закинуто" + (bdd ? " · " + human(bdd) : "") : "на черзі"}</div>
        <div class="sheet__title dy-sht">${esc(b.t)}</div>${b.a ? `<p class="dy-note">${esc(b.a)}</p>` : ""}${b.note ? `<p class="dy-note dy-note--t">${esc(b.note)}</p>` : ""}
        <textarea class="dy-in dy-in--note lb-cm" id="lbCm" rows="3" placeholder="Мій коментар: думки, цитата, оцінка">${esc((LIB.books[sel] || {}).cm || "")}</textarea>
        ${b.take && b.take.length ? `<div class="gs-h">Що забрав собі</div><ul class="ar-rules">${b.take.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
        ${b.st === "queue" || (b.st === "read" && b.src === "lib") ? `<button type="button" class="btn btn--gold" data-ar="bstart">Почати читати — на полицю Дня</button><button type="button" class="btn btn--line" data-ar="bdrop">Закинув</button>` : b.st === "drop" ? `<button type="button" class="btn btn--line" data-ar="bback">Повернути в чергу</button>` : ""}
        ${b.st === "read" && b.src === "bk" ? `<p class="dy-note">Сторінки й «дочитав» — на полиці в справі читання (День).</p>` : ""}
        <button type="button" class="btn btn--ghost" data-ar="lib">До бібліотеки</button>`;
    }
    el.innerHTML = h;
  }
  /* підсумок року: скільки дочитано, пройдено, переглянуто; тап по числу — що саме */
  let yr = 0, yk = null, watchAll = false, draft = "";
  const YT = [["book", "Книжки"], ["game", "Ігри"], ["film", "Фільми"], ["series", "Серіали"], ["show", "Вистави"], ["other", "Інше"]];
  function yearHTML() {
    const now = +today().slice(0, 4), S = seen(), y = yr || now, min = Math.min(now, ...S.map((x) => +x.d.slice(0, 4) || now)), L = S.filter((x) => x.d.slice(0, 4) === String(y));
    const Y = DY(), pg = Y && Y.periodPages ? Y.periodPages(`${y}-01-01`, `${y}-12-31`) : 0, ss = L.filter((x) => x.k === "season").length;
    const sub = { book: pg ? `${fmtN(pg)} стор.` : "", series: ss ? `сезонів ${ss}` : "" };
    const list = yk ? L.filter((x) => x.k === yk || (yk === "series" && x.k === "season")).sort(byD((x) => x.d)) : [];
    return `<section class="lb-year"><div class="lb-year__h"><button type="button" data-lby="-1" aria-label="Попередній рік"${y <= min ? " disabled" : ""}>‹</button><b>${y}</b><button type="button" data-lby="1" aria-label="Наступний рік"${y >= now ? " disabled" : ""}>›</button></div>
      <div class="lb-year__g">${YT.map(([k, n]) => { const c = L.filter((x) => x.k === k).length; return `<button type="button" data-lbyk="${k}" class="${yk === k ? "is-on" : ""}${c ? "" : " is-0"}" aria-expanded="${yk === k}"><b>${c}</b><span>${n}</span>${sub[k] ? `<em>${sub[k]}</em>` : ""}</button>`; }).join("")}</div>
      ${yk ? (list.length ? `<ul class="lb-year__l">${list.map((x) => `<li><b>${esc(x.t)}</b><span>${x.d.length === 10 ? human(x.d) : esc(x.d)}</span></li>`).join("")}</ul>` : `<p class="dy-note">${y === now ? "Поки порожньо — рік ще пише." : "Того року нічого не записано."}</p>`) : ""}</section>`;
  }
  /* правка запису «Екран і сцена»; частини вирішують стан самі: усі є — переглянуто останнього дня, бракує — знову дивлюсь */
  function wSet(f) {
    const o = LIB.watch[sel]; if (!o) return; saveNote(); f(o);
    if (o.n > 1) { const all = wSeen(o) >= o.n, ds = Object.values(o.p || {}).filter(Boolean).sort();
      if (all) { o.st = "done"; o.d = ds[ds.length - 1]; } else { if (o.st === "done" || (ds.length && o.st === "queue")) o.st = "play"; o.d = null; }
      if (ds.length && (!o.from || o.from > ds[0])) o.from = ds[0]; }
    o.mt = Date.now(); saveL(); cnt = null;
  }
  document.addEventListener("change", (e) => { const t = e.target; if (!t || !t.matches || !t.matches("[data-wd],[data-wpd]") || mode !== "watch") return;
    const v = t.value; if (!/^\d{4}-\d\d-\d\d$/.test(v) || v > today()) { render(); return; }
    wSet((o) => { if (t.dataset.wpd) (o.p = o.p || {})[t.dataset.wpd] = v; else { o.d = v; if (o.from > v) o.from = v; } }); render(); });
  async function onSheet(e) {
    const ab = e.target.closest("[data-arday]");
    if (ab) { const o = ARM.ex[sel] = ARM.ex[sel] || {}; o.day = ab.dataset.arday; o.mt = Date.now(); saveA(); fx(null); render(); return; }
    const lb = e.target.closest("[data-lbbook]"); if (lb) { mode = "book"; sel = lb.dataset.lbbook; render(); return; }
    const lg = e.target.closest("[data-lbgame]"); if (lg) { mode = "game"; sel = lg.dataset.lbgame; render(); return; }
    const lw = e.target.closest("[data-lbwatch]"); if (lw) { mode = "watch"; sel = lw.dataset.lbwatch; render(); el.scrollTop = 0; return; }
    const ly = e.target.closest("[data-lby]"); if (ly) { yr = (yr || +today().slice(0, 4)) + +ly.dataset.lby; fx(null); render(); return; }
    const lk = e.target.closest("[data-lbyk]"); if (lk) { yk = yk === lk.dataset.lbyk ? null : lk.dataset.lbyk; fx(null); render(); return; }
    const wp = e.target.closest("[data-wpart]"); if (wp) { const i = wp.dataset.wpart; wSet((o) => { o.p = o.p || {}; if (o.p[i]) delete o.p[i]; else o.p[i] = today(); if (o.st === "drop") { o.st = "play"; o.dd = null; } }); fx(LIB.watch[sel].st === "done" ? "date" : "yes", "medium"); render(); refresh(); return; }
    const wn = e.target.closest("[data-wn]"); if (wn) { wSet((o) => { o.n = Math.min(40, Math.max(1, ...Object.keys(o.p || {}).map(Number), (o.n || 1) + +wn.dataset.wn)); }); fx(null); render(); return; }
    const spd = e.target.closest("[data-spdel]");
    if (spd) { readSplit(); const d = spd.dataset.spdel; if (isHome(d)) ARM.split.off = (ARM.split.off || []).concat([d]); ARM.split.order = ARM.split.order.filter((x) => x !== d); catalog().filter((x) => x.day === d).forEach((x) => { const o = ARM.ex[x.id] = ARM.ex[x.id] || {}; o.day = ""; o.mt = Date.now(); });
      ARM.split.mt = Date.now(); saveA(); render(); return; }
    const b = e.target.closest("[data-ar]"); if (!b) return;
    const a = b.dataset.ar;
    if (a === "split") { show("split"); return; }
    if (a === "spadd") { readSplit(); const d = nextDay(ARM.split.order); ARM.split.order.push(d); ARM.split.labels[d] = ""; ARM.split.mt = Date.now(); saveA(); render(); return; }
    if (a === "spsave") { readSplit(); ARM.split.mt = Date.now(); saveA(); fx("yes", "medium"); close(); return; }
    if (a === "close") { close(); return; }
    if (a === "lib") { saveNote(); mode = "lib"; render(); return; }
    if (a === "hide") { const o = ARM.ex[sel] = ARM.ex[sel] || {}; o.hide = true; o.mt = Date.now(); saveA(); fx(null); close(); return; }
    if (a === "man") {
      const w = parseFloat(($("arW").value || "0").replace(",", ".")) || 0, reps = ($("arR").value || "").split(/[^\d]+/).map(Number).filter((x) => x > 0);
      if (!reps.length) return;
      const o = ARM.ex[sel] = ARM.ex[sel] || {}; o.last = { k: today(), w, reps }; o.mt = Date.now(); saveA(); fx("yes", "medium"); render(); refresh(); return;
    }
    if (a === "gdrop" && window.ORDO_WHY && !(await window.ORDO_WHY({ what: "game", t: (libGames(true).find((x) => x.id === sel) || {}).t, title: "Закинути гру", ok: "Закинути" }))) return;     // «Чому?» — у Журнал
    if (a === "bdrop" && window.ORDO_WHY && !(await window.ORDO_WHY({ what: "book", t: (libBooks(true).find((x) => x.id === sel) || {}).t, title: "Закинути книжку", ok: "Закинути" }))) return;
    if (a === "gdone" || a === "gundo" || a === "gdrop") {
      const o = LIB.games[sel] = LIB.games[sel] || {}; o.st = a === "gdone" ? "done" : a === "gdrop" ? "drop" : "play"; o.d = a === "gdone" ? today() : o.d || null; o.dd = a === "gdrop" ? today() : null; o.mt = Date.now(); saveL();
      fx(a === "gdone" ? "date" : null, "medium"); if (a === "gdrop") { mode = "lib"; } render(); refresh(); return;
    }
    if (a === "bstart") { const bk = libBooks().find((x) => x.id === sel); const Y = DY(); if (bk && Y && Y.bookStart) { Y.bookStart(bk.t, null, bk.art || null); const o = LIB.books[sel] = LIB.books[sel] || {}; o.st = "drop"; o.moved = 1; o.mt = Date.now(); saveL(); fx("yes", "medium"); mode = "lib"; render(); } return; }
    if (a === "wall") { watchAll = !watchAll; render(); return; }
    if (a === "addw") {
      const t = ($("lbT").value || "").trim(); if (!t) { $("lbT").focus(); return; }
      const dup = libWatch(true).find((w) => wk(w) === b.dataset.k && norm(w.t) === norm(t)); $("lbT").value = "";        // уже є — відкриваємо наявне, не плодимо
      if (dup) sel = dup.id; else { sel = "w" + Date.now().toString(36); LIB.watch[sel] = { t, k: b.dataset.k, st: "queue", mt: Date.now() }; saveL(); }
      fx("yes"); mode = "watch"; render(); el.scrollTop = 0; return;                                                // одразу картка: дивлюсь, переглянуто чи хай чекає
    }
    if (a === "wdrop" && (LIB.watch[sel] || {}).st === "play" && window.ORDO_WHY && !(await window.ORDO_WHY({ what: "watch", t: LIB.watch[sel].t, title: "Закинути", ok: "Закинути" }))) return;
    if (a === "wplay" || a === "wdone" || a === "wdrop") {
      saveNote(); const o = LIB.watch[sel]; if (!o) return; const t0 = today();
      if (a === "wplay") { o.st = "play"; o.from = o.from || t0; o.d = null; if (o.n > 1 && wSeen(o) >= o.n) delete o.p[o.n]; }
      else if (a === "wdone") { o.st = "done"; o.from = o.from || t0; if (o.n > 1) { o.p = o.p || {}; for (let i = 1; i <= o.n; i++) o.p[i] = o.p[i] || t0; } o.d = t0; }
      else o.st = "drop";
      o.dd = a === "wdrop" ? t0 : null; o.mt = Date.now(); saveL(); fx(a === "wdone" ? "date" : null, "medium"); if (a === "wdrop") mode = "lib"; render(); refresh(); return;
    }
    if (a === "dropt") { dropOpen = !dropOpen; render(); return; }
    if (a === "bdrop") { const o = LIB.books[sel] = LIB.books[sel] || {}; o.st = "drop"; o.dd = today(); o.mt = Date.now(); saveL(); mode = "lib"; render(); return; }
    if (a === "bback") { const o = LIB.books[sel] = LIB.books[sel] || {}; o.st = "queue"; o.dd = null; o.mt = Date.now(); saveL(); render(); return; }
    if (a === "addg" || a === "addb") {
      const t = ($("lbT").value || "").trim(); if (!t) { $("lbT").focus(); return; }
      const id = (a === "addg" ? "g" : "b") + Date.now().toString(36);
      if (a === "addg") LIB.games[id] = { t, st: "play", mt: Date.now() }; else LIB.books[id] = { t, st: "queue", mt: Date.now() };
      $("lbT").value = ""; saveL(); fx("yes"); render(); return;
    }
  }
  function readSplit() {
    ARM.split = ARM.split || {}; ARM.split.order = days().slice(); ARM.split.labels = Object.assign({}, ...days().map((d) => ({ [d]: dayLabel(d) })));
    if (el) el.querySelectorAll("[data-spl]").forEach((i) => { ARM.split.labels[i.dataset.spl] = i.value.trim(); });
  }
  function refresh() { cnt = null; const A = API(); if (A.tab && A.tab() === "armory") renderArmory(); }

  /* кліки на екрані Спортвідсіку */
  document.addEventListener("click", (e) => {
    if (!e.target.closest) return;
    if (e.target.closest("[data-lib]")) { show("lib"); return; }
    const v = e.target.closest("#armoryBody"); if (!v) return;
    const sb = e.target.closest("[data-arstrong]"); if (sb) { setStrong(sb.dataset.arstrong === "1"); fx(sb.dataset.arstrong === "1" ? "yes" : null); renderArmory(); return; }
    const ab = e.target.closest("[data-arab]");
    if (ab) { const P0 = plan(); ARM.next = { type: ab.dataset.arab, from: today(), at: Date.now(), after: !!(P0 && P0.doneToday) }; saveA(); fx(null); renderArmory(); return; }
    const ex = e.target.closest("[data-arex]"); if (ex) { show("ex", ex.dataset.arex); return; }
    if (e.target.closest('[data-ar="split"]')) { show("split"); return; }
    const st = e.target.closest('[data-ar="start"]');
    if (st) { const P = plan(), Y = DY(); if (P && Y && Y.gymOpen) Y.gymOpen(planSets(P)); return; }
    if (e.target.closest('[data-ar="cardio"]')) { const Y = DY(); if (Y && Y.cardioOpen) Y.cardioOpen(); return; }
    if (e.target.closest('[data-ar="custom"]')) { const Y = DY(); if (Y && Y.gymOpen) Y.gymOpen(null, true); return; }
  });
  window.addEventListener("ordo-art", () => { refresh(); const f = document.activeElement; if (el && el.classList.contains("open") && !(f && el.contains(f) && /^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName))) render(); });     // пише — не перемальовуємо: незбережений текст зник би

  /* для писаря: зведення Спортвідсіку й бібліотеки */
  function writer() {
    const P = plan(), t0 = today();
    return { next: P ? { k: P.k, type: P.type, home: P.home || undefined, label: P.label, warn: P.warn, prog: P.prog ? { n: P.prog.n, kind: P.prog.prog, w: P.prog.w, reps: P.prog.reps } : null,
        ex: P.ex.map((x) => ({ n: x.n, last: x.last ? { w: x.last.w, reps: x.last.reps, d: x.last.seed ? "лог" : x.last.k } : null, target: { w: x.w, reps: x.reps } })) } : null,
      month: monthCount(t0.slice(0, 7)), goal: AR().goal, months: months().map((m) => [m.key, m.gym, m.cardio]),
      lifts: catalog().map((e) => { const s = stats(e); return { n: e.n, day: e.day, last: s.last ? [s.last.w, s.last.reps.join("/")] : null, best: s.best ? [s.best.w, s.best.reps.join("/")] : null }; }),
      counts: counts(),
      books: libBooks().map((b) => ({ t: b.t, st: b.st, end: b.end || null, art: b.art || null, cm: (LIB.books[b.id] || {}).cm || null })), games: libGames().map((g) => ({ t: g.t, st: g.st, d: g.d || null, art: g.art || null, cm: (LIB.games[g.id] || {}).cm || null })),
      watch: libWatch().map((w) => ({ t: w.t, k: wk(w), st: w.st, from: w.from || null, d: w.d || null, parts: w.n > 1 ? `${wSeen(w)}/${w.n}` : undefined, last: w.n > 1 ? Object.values(w.p || {}).sort().pop() : undefined, cm: w.cm || null })),
      cardio: (() => { const Y = DY(); return Y && Y.cardioLog ? Y.cardioLog() : null; })() };   // art — ключ арту: писар бачить, чого бракує
  }
  /* таблиця для аркуша залу з Дня: план Кофі (вправи й ваги) */
  const planTable = () => { try { const P = plan(); return P && P.ex.length ? planSets(P) : null; } catch (e) { return null; } };
  /* звідки медаль (для картки нагороди): що саме її відкрило — особливо те, що було до корабля */
  function achWhy(id) {
    const G = (AR().goal || {}).gym || 8, seedTo = (AR().seedTo || "2026-10-21").slice(0, 7);
    if (id === "gmon") { const L = months().filter((m) => m.gym >= G); return L.length ? "За " + L.map((m) => `${MN[+m.key.slice(5, 7) - 1].toLowerCase()} — ${m.gym} залів${m.key <= seedTo ? " (з логу до корабля)" : ""}`).join(", ") : ""; }
    if (/^gm\d/.test(id)) { const L = libGames().filter((g) => g.st === "done"); return L.length ? `Пройдено: ${L.map((g) => g.t).join(", ")}` : ""; }
    if (id === "bk1" || id === "bk5" || id === "kq" || id === "rd12") { const L = libBooks().filter((b) => b.st === "done" && (id !== "kq" || b.knight)); return L.length ? `Прочитано: ${L.map((b) => `«${b.t}»${b.end ? " · " + human(b.end) : ""}`).join(", ")}` : ""; }
    if (id === "g100" || id === "cd10") { const ms = months(), i = id === "g100" ? "gym" : "cardio"; return `${ms.map((m) => `${MN[+m.key.slice(5, 7) - 1].slice(0, 3).toLowerCase()} ${m[i]}`).join(" · ")} (до ${human(AR().seedTo || "2026-10-21")} — з логу)`; }
    return "";
  }
  const setStrong = (on) => { ARM.strong = ARM.strong || {}; if (on) ARM.strong[today()] = Date.now(); else delete ARM.strong[today()]; ARM.mt = Date.now(); saveA(); };
  const strongOn = (k) => !!(ARM.strong && ARM.strong[k]);
  window.ORDO_ARM = { renderArmory, glance: () => { const P = plan(), c = monthCount(today().slice(0, 7)), G = AR().goal || {};
    return { gym: c.gym, gymN: G.gym || 8, cardio: c.cardio, cardioN: G.cardio || 4, type: P ? P.type : "", home: !!(P && P.home), today: !!(P && P.today), when: P ? (P.today ? "сьогодні" : diff(today(), P.k) === 1 ? "завтра" : human(P.k)) : "" }; }, plan, planTable, setStrong, strongOn, achWhy, months, stats, catalog, counts, count, liftHit, gameDoneFor, libBooks, libGames, libWatch, seen, openLib: () => show("lib"), writer, reload };
})();
