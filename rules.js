/* ============================================================================
   ORDO_RULES — правила корабля одним місцем (з 23.12.2026).
   Чисті функції без екрана, сховища й мережі: дати, повтори справ, стан справи, рідкості й ціни, переноси,
   стріки, вікна протоколів, рівні, джерела цілей. Їх беруть і застосунок (day.js, app.js), і конектор для Claude
   (vows-private/tools/life-core.mjs → функція бази mcp). До того правила жили двічі й потроху розходились.
   Стан завжди приходить параметром: S — ordo.day, LOG — ordo.log, today — «РРРР-ММ-ДД».
   Перевірка — vows-private: node tools/test.mjs.
   ========================================================================== */
(function (root) {
  "use strict";
  /* ------------------------------------------------------------- дати --- */
  const p2 = (n) => String(n).padStart(2, "0");
  const dt = (k) => new Date(k + "T12:00:00Z");
  const add = (k, n) => { const d = dt(k); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const diff = (a, b) => Math.round((dt(b) - dt(a)) / 864e5);             // днів від a до b
  const wd = (k) => dt(k).getUTCDay() || 7;                               // 1 — понеділок … 7 — неділя
  const dim = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();         // m — 1..12
  const endOfMonth = (k) => { const [y, m] = k.split("-").map(Number); return `${y}-${p2(m)}-${p2(dim(y, m))}`; };
  const wkKey = (k) => add(k, 1 - wd(k));                                 // понеділок тижня
  const WD = ["", "пн", "вт", "ср", "чт", "пт", "сб", "нд"];
  const MG = ["січня", "лютого", "березня", "квітня", "травня", "червня", "липня", "серпня", "вересня", "жовтня", "листопада", "грудня"];
  const human = (k) => typeof k === "string" ? `${+k.slice(8)} ${MG[+k.slice(5, 7) - 1]}` : "інший день";     // 1.01.2027: один кривий запис не має гасити весь екран
  const pl = (n, f) => { const a = Math.abs(n) % 100, b = a % 10; return n % 1 ? f[1] : a > 10 && a < 20 ? f[2] : b === 1 ? f[0] : b > 1 && b < 5 ? f[1] : f[2]; };      // 1 кредит, 2 кредити, 5 кредитів
  const many = (n, few, lot) => n % 10 > 1 && n % 10 < 5 && !(n % 100 > 11 && n % 100 < 15) ? few : lot;

  /* =============================================== ЕКОНОМІКА КОРАБЛЯ =====
     одна таблиця досвіду й кредитів за все (її ж знає Каллі — WRITER.md): [досвід, кредити].
     21.11.2026, власник: «ідеальний місяць ≈ 5 тис., середній ≈ 3, слабкий ≈ 1»; цілі важать більше за місії тієї ж рідкості */
  const ECON = {
    task: { common: [8, 3], rare: [15, 5], legend: [30, 8], myth: [60, 15], sing: [60, 15] },              // справа дня
    month: { common: [60, 75], rare: [120, 125], legend: [240, 250], myth: [480, 500], sing: [480, 500] },        // ціль місяця
    year: { common: [200, 250], rare: [400, 500], legend: [800, 1000], myth: [1600, 2000], sing: [4000, 5000] },   // ціль року; сингулярна — одна на рік
    quest: { rare: [150, 50], legend: [400, 125], myth: [1200, 300], sing: [3000, 750] },                         // місія; сингулярні — до 5 на рік, лише від Каллі
    day: { pd: [25, 20], pw: [100, 80], gy: [20, 8], jr: [10, 4], st: [10, 4], er: [5, 3], sl: [10, 0], nw: [5, 0], rt: [3, 0] },   // ідеальний день, тиждень, зал, доповідь, кроки, підйом, сон, варта, повернення
    hold: [[15, 10], [10, 6], [5, 3]],                                                        // «герметизація»: решту дня втримано після першого зриву, другого, третього
    vowDay: [4, 1],                                                                           // день протоколу: досвід 4–10 (росте зі стріком), кредити 1
    milestone: { 10: [60, 15], 25: [120, 40], 75: [250, 100], 180: [500, 225], 365: [1000, 500], 500: [1300, 625], 730: [1800, 875], 1000: [2500, 1250] },
    ach: [0, 0], achGold: () => 0, review: { m: [2, 1], y: [6, 3] },                           // медалі й рівні — без кредитів
    lvGold: () => 0
  };
  const RK = { common: 0, rare: 1, legend: 2, myth: 3, sing: 4 };
  const rarOf = (t) => ({ easy: "common", normal: "rare", hard: "legend" })[t && t.diff] || (t && ECON.task[t.diff] ? t.diff : "rare");
  /* вища рідкість діє з наступного дня: rarAt — відколи, rarPrev — що було */
  const effRar = (t, k) => t.rarAt && k < t.rarAt ? (t.rarPrev || "rare") : rarOf(t);

  const XP_START_DAY = "2026-12-01";
  const RANKS = [[1, "Кадет"], [3, "Стажер"], [5, "Енсин"], [7, "Лейтенант"], [10, "Старший лейтенант"], [13, "Капітан-лейтенант"], [16, "Капітан"], [19, "Коммандер"],
    [22, "Коммодор"], [26, "Контрадмірал"], [30, "Адмірал флоту"]].map(([lv, name]) => ({ lv, name }));
  const need = (L) => 400 * (L - 1) + 75 * (L - 1) * (L - 2);              // рівень L → наступний коштує 400 + 150·(L−1)
  function levelOf(xp) {
    let L = 1; while (need(L + 1) <= xp && L < 60) L++;
    const ri = RANKS.reduce((a, r, i) => L >= r.lv ? i : a, 0);
    return { L, xp, from: need(L), to: need(L + 1), rank: RANKS[ri], ri, next: RANKS[ri + 1] || null };
  }

  /* ================================================== СПРАВИ ДНЯ ===== */
  /* версії: зміна числа, розкладу, типу чи складності діє з дня зміни — минулі дні оцінюються за тим, що діяло тоді.
     t.vers = [{ until, snap }] за зростанням until; VKEYS — що саме зберігає зліпок */
  const VKEYS = ["type", "target", "unit", "step", "rep", "diff", "src", "app", "bank", "gym", "rarAt", "rarPrev"];
  function ver(S, t, k) { const V = t && t.vers; let o = t; if (V && V.length && k) { const v = V.find((x) => k <= x.until); if (v) o = Object.assign({}, t, v.snap); } return lohCut(S, o, k); }
  /* Тривожний протокол (S.loh[день]): число справи — половина (крок 500 / 5 / 1; дробове — чесна половина), час у програмі — половина хвилин. lohFrom — що було */
  const lohHalf = (x) => x >= 2000 ? Math.max(500, Math.round(x / 2 / 500) * 500) : x >= 20 ? Math.max(5, Math.round(x / 2 / 5) * 5) : Number.isInteger(x) ? Math.max(1, Math.ceil(x / 2)) : Math.max(0.25, Math.round(x / 2 * 4) / 4);
  function lohCut(S, t, k) {
    if (!t || !k || !S || !S.loh || !S.loh[k] || t.lohFrom != null) return t;
    if (t.type === "count" && t.target > 1) return Object.assign({}, t, { target: lohHalf(t.target), lohFrom: t.target });
    if (t.type !== "count" && t.src === "app" && t.app && !t.app.lim && t.app.min > 1) return Object.assign({}, t, { app: Object.assign({}, t.app, { min: Math.ceil(t.app.min / 2) }), lohFrom: t.app.min, lohUnit: "хв" });
    return t;
  }
  /* rep: { f: none|day|wd|we|week|month|mlast|year, n: кожні n, days: [1..7] } */
  function occurs(S, t, k) {
    if (t.del || k < t.start || (t.end && k > t.end)) return false;
    const r = ver(S, t, k).rep || { f: "none" }, n = Math.max(1, r.n || 1);
    switch (r.f) {
      case "day": return diff(t.start, k) % n === 0;
      case "wd": return wd(k) <= 5;
      case "we": return wd(k) >= 6;
      case "week": {
        const days = r.days && r.days.length ? r.days : [wd(t.start)];
        if (!days.includes(wd(k))) return false;
        return Math.floor(diff(wkKey(t.start), wkKey(k)) / 7) % n === 0;
      }
      case "month": {
        const s = dt(t.start), d = dt(k), months = (d.getUTCFullYear() - s.getUTCFullYear()) * 12 + d.getUTCMonth() - s.getUTCMonth();
        if (months % n) return false;
        return d.getUTCDate() === Math.min(s.getUTCDate(), dim(d.getUTCFullYear(), d.getUTCMonth() + 1));
      }
      case "year": return t.start.slice(5) === k.slice(5);
      case "mlast": return k === endOfMonth(k);
      default: return k === t.start;
    }
  }
  const every = (n, few, lot) => `кожні ${n} ${many(n, few, lot)}`;
  function repText(t) {                                                    // "" — разова
    const r = t.rep || { f: "none" }, n = r.n || 1;
    if (r.f === "day") return n > 1 ? every(n, "дні", "днів") : "щодня";
    if (r.f === "wd") return "у будні";
    if (r.f === "we") return "у вихідні";
    if (r.f === "week") { const ds = (r.days && r.days.length ? r.days : [wd(t.start)]).slice().sort(); return (n > 1 ? every(n, "тижні", "тижнів") + ": " : "") + (ds.length === 7 ? "щодня" : ds.map((d) => WD[d]).join(", ")); }
    if (r.f === "month") return n > 1 ? every(n, "місяці", "місяців") : `щомісяця, ${+t.start.slice(8)}-го`;
    if (r.f === "year") return `щороку, ${human(t.start)}`;
    if (r.f === "mlast") return "в останній день місяця";
    return "";
  }
  const rec = (S, k, id) => (S.log[k] || {})[id] || null;
  /* справи дня: за розкладом + перенесені сюди */
  function items(S, k) {
    const out = [], seen = new Set(), day = S.log[k] || {};
    Object.values(S.tasks).forEach((t) => { if (t && t.id && occurs(S, t, k)) { out.push({ t: ver(S, t, k), r: day[t.id] || null }); seen.add(t.id); } });
    Object.keys(day).forEach((id) => { const r = day[id]; if (!seen.has(id) && r && r.from && S.tasks[id] && !S.tasks[id].del) out.push({ t: ver(S, S.tasks[id], k), r }); });
    return out.sort((a, b) => (a.t.time || "99") < (b.t.time || "99") ? -1 : (a.t.time || "99") > (b.t.time || "99") ? 1 : (a.t.ord || 0) - (b.t.ord || 0));
  }
  /* open | done | fix | part | moved | cancel | miss */
  function stOf(S, t, r, k, today) {
    t = ver(S, t, k);
    if (r && (r.st === "moved" || r.st === "cancel" || r.st === "fix")) return r.st;
    if (t.type === "count") {
      const cur = (r && r.cur) || 0;
      if (t.target && cur >= t.target) return "done";
      if (r && r.st === "part") return "part";
      if (k < today) return cur > 0 ? "part" : "miss";
      return "open";
    }
    if (r && r.st === "done") return "done";
    return k < today ? "miss" : "open";
  }
  /* разові справи, яких не встиг, самі переїжджають на сьогодні: [{ k, id, patch }] — записи журналу, які треба зробити */
  function carryPlan(S, today) {
    const out = [];
    for (let k = add(today, -14); k < today; k = add(k, 1)) items(S, k).forEach(({ t, r }) => {
      if ((t.rep && t.rep.f !== "none") || t.del || t.quest) return;
      const s = stOf(S, t, r, k, today); if (s !== "miss" && s !== "part" && s !== "open") return;
      if ((S.log[today] && S.log[today][t.id]) || out.some((x) => x.id === t.id && x.k === today)) return;
      out.push({ k, id: t.id, patch: { st: "moved", to: today, auto: 1 } }, { k: today, id: t.id, patch: { from: (r && r.from) || k, st: null } });
    });
    return out;
  }
  /* скільки разів поспіль перед днем k справу виконано; spare — скільки пропусків за останній тиждень прощає обладнання */
  function chainBefore(S, t, k, today, spare) {
    if (!t.rep || t.rep.f === "none") return 0;
    let c = 0, d = add(k, -1); spare = spare || 0;
    for (let g = 0; g < 400 && c < 60 && d >= t.start; g++, d = add(d, -1)) {
      if (!occurs(S, t, d)) continue;
      const s = stOf(S, t, rec(S, d, t.id), d, today);
      if (s === "moved" || s === "cancel") continue;
      if (s === "done") c++; else if (spare > 0 && diff(d, k) <= 7) spare--; else break;
    }
    return c;
  }
  /* ПЕРЕНОСИ (з 23.11.2026): ручні переноси рахуються за тижнем дня, З ЯКОГО перенесли, у порядку, як їх робив; понад free — той день не може бути ідеальним.
     Не рахуються: самоперенос разових (auto), «наперед» (early), «причина не від мене» (ext).
     З тижня 28.12.2026 (Андрій 1.01.2027: «хочу більше гнучкості») — 5 на тиждень замість 2, і рахується лише відкладання справи, чий день уже настав:
     перенос на раніше (to < k) і зсув майбутньої справи (pre — ставиться в мить переносу) вільні завжди. Давніші тижні — за старим правилом, щоб історія не змінилась */
  const MOVE_FROM = "2026-11-23", MOVE_NEW = "2026-12-28", moveFree = (k) => (k >= MOVE_NEW ? 5 : 2);
  const moveCounts = (k, r) => !!r && k >= MOVE_FROM && r.st === "moved" && !r.auto && !r.early && !r.ext && !(k >= MOVE_NEW && (r.pre || (r.to && r.to < k)));
  /* extra — скільки безкоштовних додає обладнання */
  function moveIdx(S, extra) {
    const wk = {}, m = { bad: {}, wk: {} };
    Object.keys(S.log).forEach((k) => { if (k < MOVE_FROM) return; const day = S.log[k];
      Object.keys(day).forEach((id) => { const r = day[id]; if (moveCounts(k, r) && S.tasks[id]) (wk[wkKey(k)] || (wk[wkKey(k)] = [])).push({ k, at: r.at || 0 }); }); });
    Object.keys(wk).forEach((w) => { const free = moveFree(w) + (extra || 0), l = wk[w].sort((a, b) => a.at - b.at || (a.k < b.k ? -1 : 1)); m.wk[w] = { n: l.length, free };
      l.forEach((x, i) => { if (i >= free) m.bad[x.k] = (m.bad[x.k] || 0) + 1; }); });
    return m;
  }

  /* звідки справа бере дані; старі справи без поля src — за назвою чи одиницею */
  function srcOf(t) {
    if (!t) return "";
    if (t.src === "duo") return "app";
    if (t.src != null) return t.src;
    if (t.health === "steps") return "steps";
    if (t.type === "count" && /роздач/i.test(t.unit || "")) return "poker";
    if (/медит|meditat|calm/i.test(t.t || "")) return "mind";
    if (/journal|щоденник|сповід|доповід/i.test(t.t || "")) return "journal";
    if (/duolingo|дуолінго/i.test(t.t || "")) return "app";
    if (t.type !== "count" && /зважит|ваг[аиу]\b|weigh/i.test(t.t || "")) return "weight";
    return "";
  }
  const GYM_RE = /(^|[^а-яіїєґ])зал([^а-яіїєґ]|$)|тренуван|кардіо|cardio|gym/i;
  const isGym = (t) => !!(t && t.gym !== false && (t.gym || GYM_RE.test(t.t || "")));
  /* місія рахується сама (без «+»): бюджет, програма, вага, Binance, рекорд у залі або одиниця з автоматичних джерел */
  const qAuto = (q) => q.type === "budget" || !!q.app || !!q.weight || !!q.bn || !!(q.lift && q.lift.ex) || /^bb$|^плюсових днів$|^днів без довгих сесій$|^днів зі стоп-лосом$|^сесій$|^днів клятви$|^днів присяги$/i.test((q.unit || "").trim())
    || /вірн|сповід|доповід|вечор|ранк|тренуван|кардіо|(^|[^а-яіїєґ])зал|крок|^роздач$|по голоду|без перебор|сторін/i.test((q.unit || "").trim());

  /* ==================================================== ПРОТОКОЛИ ===== */
  /* v — { id, start, window?: { limit, gap?, perDay?, multi? } }; start тут — уже чинний старт (STARTS[v.id] або v.start) */
  const r2 = (x) => Math.round(x * 100) / 100;
  const marks = (LOG, v, a, b) => new Set(LOG.filter((e) => e.k === "mark" && e.v === v.id && e.d >= a && e.d < b).map((e) => e.d)).size;
  /* стрік: дні від старту мінус заморожені вікнами (до сьогодні) */
  function streak(LOG, v, start, today) {
    if (!start) return 0;
    const base = Math.max(0, diff(start, today));
    return v.window ? Math.max(0, base - marks(LOG, v, start, today)) : base;
  }
  /* стрік на початок дня k: поточна серія, якщо почалась не пізніше k; інакше — серія, яку обірвав перший зрив після k */
  function streakAt(LOG, v, start, k) {
    if (!start) return 0;
    if (start <= k) return Math.max(0, diff(start, k) - (v.window ? marks(LOG, v, start, k) : 0));
    const b = LOG.filter((e) => e.k === "breach" && e.v === v.id && e.d >= k && e.prev != null).sort((a, c) => (a.d < c.d ? -1 : 1))[0];
    return b ? Math.max(0, b.prev - diff(k, b.d)) : 0;
  }
  /* скільки вікна знімає запис: mark — ціле або частка f (день заморожено); part — частка (жовта зона їжі, день чистий) */
  const winOf = (e) => e.k === "mark" ? (e.f != null ? e.f : 1) : e.k === "part" ? e.f || 0 : 0;
  function windowsUsed(LOG, SPENT, v, mk) {
    if (SPENT && SPENT[`${v.id}|${mk}`]) return v.window ? v.window.limit : 0;
    return r2(LOG.reduce((a, e) => a + (e.v === v.id && (e.d || "").slice(0, 7) === mk ? winOf(e) : 0), 0));
  }
  /* запасний ілюмінатор (31.12.2026, Андрій: «предмет, який може додати вікно в Фільтр або Раціон, за кредити»): запис k: "plus" — ще одне вікно протоколу v
     на календарний місяць запису. Один на місяць на всі протоколи: якщо два пристрої встигли додати обидва — чинний найдавніший */
  const plusIn = (LOG, mk) => LOG.filter((e) => e.k === "plus" && (e.d || "").slice(0, 7) === mk).sort((a, b) => (a.ts || 0) - (b.ts || 0))[0] || null;
  const limitOf = (LOG, v, mk) => { if (!v.window) return 0; const p = plusIn(LOG, mk); return v.window.limit + (p && p.v === v.id ? 1 : 0); };
  const overWin = (LOG, v, mk, used, f) => used + f > limitOf(LOG, v, mk) + 0.001;
  const logOn = (LOG, v, k, d) => LOG.find((e) => e.k === k && e.v === v.id && e.d === d);
  /* ціле вікно на сьогодні поглинає частку, яку вже зняла доповідь */
  const usedToday = (LOG, SPENT, v, today) => { const p = v.window.multi ? null : logOn(LOG, v, "part", today); return r2(windowsUsed(LOG, SPENT, v, today.slice(0, 7)) - (p ? winOf(p) : 0)); };
  const sinceMark = (LOG, v, today) => { const last = LOG.filter((e) => e.k === "mark" && e.v === v.id && e.d < today).map((e) => e.d).sort().pop(); return last ? diff(last, today) : Infinity; };
  /* window.multi (31.12.2026, Андрій про Фільтр: «4 на місяць без правила проміжку, хоч 4 за день») — кожна відмітка дня знімає окреме вікно, день заморожено один раз.
     Зрив прибирає відмітки свого дня; щоб витрачені вікна не повернулись, їх лишає запис part із цією сумою */
  const spentOn = (LOG, v, d) => v.window && v.window.multi ? r2(LOG.reduce((a, e) => a + (e.v === v.id && e.d === d ? winOf(e) : 0), 0)) : 0;
  function markPlan(LOG, SPENT, v, today, n) {
    const W = v.window, ex = logOn(LOG, v, "mark", today);
    if (W.perDay && n > W.perDay) return "breach-count";
    if (W.gap && sinceMark(LOG, v, today) < W.gap) return "breach-gap";
    if (ex && W.perDay) return "update";
    if (ex && !W.multi) return "same";                                                // друга відмітка того ж дня — вікно вдруге не витрачається
    return overWin(LOG, v, today.slice(0, 7), usedToday(LOG, SPENT, v, today), 1) ? "breach-limit" : "mark";
  }
  /* їжа дня: число 0–100, зона й частка вікна Раціону. 80+ — 0; 80→30 — 0…0,5; 30→0 — 0,5…1. Діє з MEAL_FROM.
     З 31.12.2026 число ставлять пʼять відміток FOODS (раніше — слайдер, у доповідях 22–31.12 є й проміжні); ціни — та сама формула: 0 · 0 · 0,3 · 0,5 · 1 */
  const MEAL_FROM = "2027-01-01";
  const FOODS = [
    { n: 0, t: "повний перебір", d: "їв і не міг спинитися" },
    { n: 30, t: "переїв", d: "відчув це тілом: важко, забагато" },
    { n: 50, t: "зайве", d: "зайвий прийом їжі або солодке без міри" },
    { n: 80, t: "дрібниця", d: "одна дрібниця понад голод" },
    { n: 100, t: "по голоду", d: "їв рівно стільки, скільки треба" }];
  const foodMark = (n) => FOODS.find((x) => x.n === n) || null;
  const foodZone = (n) => n == null ? null : n >= 80 ? "g" : n >= 30 ? "y" : "r";
  const mealCost = (n) => n == null || n >= 80 ? 0 : r2(n >= 30 ? (80 - n) / 100 : 0.5 + (30 - n) / 60);

  /* ГЕРМЕТИЗАЦІЯ (до 24.12 — «Перебірки»; назву обрав Андрій) — аварійний режим дня (з 24.12.2026; дані 20.11–22.12: у 13 з 18 діб зі зривом того ж дня падав ще хоч один протокол,
     а Імпульс уже на нулі — решта дня нічого не важила). Зрив записано того ж дня до HOLD_LATE — корабель починає герметизацію:
     закрий HOLD_TASKS справи після удару і дотягни до півночі без нового — нагорода ECON.hold. Новий зрив не вимикає режим: ціна менша,
     справи рахуються від нього; після третього чи пізно ввечері — нагороди нема. Зриви за HOLD_GAP хв один від одного — один удар
     (доповідь одразу за кілька протоколів). clock(ts) → { d: "РРРР-ММ-ДД", min } — місцевий час запису.
     Повертає null або { hits, lost: [id], at, need, done, pay: [досвід, кредити], st: "on" | "won" | "lost" } */
  const HOLD_FROM = "2026-12-24", HOLD_TASKS = 2, HOLD_LATE = 21 * 60, HOLD_GAP = 30 * 60e3;
  function holdOf(S, LOG, k, today, clock) {
    if (k < HOLD_FROM || k > today) return null;
    const all = LOG.filter((e) => e.k === "breach" && e.d === k && e.ts), live = all.filter((e) => clock(e.ts).d === k).sort((a, b) => a.ts - b.ts);
    if (!live.length) return null;
    let hits = 1; live.forEach((e, i) => { if (i && e.ts - live[i - 1].ts > HOLD_GAP) hits++; });
    const at = live[live.length - 1].ts, lost = [...new Set(all.map((e) => e.v))];
    const its = items(S, k).map(({ t, r }) => ({ r, s: stOf(S, t, r, k, today) })).filter((x) => x.s !== "moved" && x.s !== "cancel");
    const full = its.filter((x) => x.s === "done"), before = full.filter((x) => ((x.r && x.r.at) || 0) <= at).length;
    const need = Math.min(HOLD_TASKS, its.length - before), done = full.length - before, pay = ECON.hold[hits - 1];
    const late = clock(at).min >= HOLD_LATE, back = all.length > live.length;             // back — зрив цього дня дописано пізніше: до півночі не втримано
    const st = !pay || late || back ? "lost" : k === today ? "on" : done >= need ? "won" : "lost";
    return { hits, lost, at, need, done, pay: pay || [0, 0], st };
  }

  /* =============================================== СТАВЛЕННЯ ЕКІПАЖУ =====
     Бали — не число, а рахунок подій за датою: розмови й місії (ordo.crew log) і зриви (ordo.log), тож однакові на всіх пристроях.
     Від 1.12.2026: зрив протоколу → його офіцеру −1; −2, якщо за попередні 3 доби вже був або впали обидва його протоколи.
     Від 23.12.2026 (Андрій: «можна, якщо буде логічно»):
     — +1 за КОЖЕН чистий тиждень після зриву (був лише за перший), але тільки доки не повернулось забране зривами:
       чиста доба лагодить те, що зламав зрив; тепліше за це — лише розмови й місії, інакше «близький» приходив би сам за два місяці;
     — межі −10…+10 на кожному кроці, а не лише в підсумку: прихованої ями нижче −10 нема, перший же чистий тиждень видно одразу. */
  const CREW_FROM = "2026-12-01", CREW_MAX = 10;
  const VOW2CREW = { sobriety: "kofi", temperance: "kofi", gambling: "hiro", nicotine: "marta", purity: "marta", dignity: "viss", silence: "viss", treasury: "mateus" };
  const crewLevel = (n) => n >= 6 ? "близький" : n >= 2 ? "тепло" : n <= -6 ? "холодно" : n <= -2 ? "прохолодно" : "рівно";
  /* LOG — без видалених записів; talk — ordo.crew log { ключ: { d, who, v, why } }; name(id) — назва протоколу → { ap: { хто: бали }, ev: [{ d, who, v, why, br? }] } */
  function crewSim(LOG, talk, today, name, to) {
    const by = {}, ev = [];
    (LOG || []).forEach((e) => { const w0 = e && e.k === "breach" && VOW2CREW[e.v]; if (!w0 || !e.d || e.d < CREW_FROM || e.d > today) return; const w = to ? to(w0, e.d) : w0;      // to — хто веде протокол, якщо офіцера вже нема
      ((by[w] = by[w] || {})[e.d] = by[w][e.d] || new Set()).add(e.v); });
    Object.entries(talk || {}).forEach(([key, e]) => { if (e && e.who && +e.v) ev.push(Object.assign({}, e, { v: +e.v, o: 1, key })); });
    Object.entries(by).forEach(([w, days]) => { const ds = Object.keys(days).sort();
      ds.forEach((d, i) => {
        const vs = [...days[d]], prev = i > 0 && ds[i - 1] >= add(d, -3), next = ds[i + 1];
        ev.push({ d, who: w, v: prev || vs.length > 1 ? -2 : -1, why: `зрив: ${vs.map(name || String).join(", ")}${prev ? " — знову" : ""}`, br: 1, o: 2 });
        for (let n = 1, k = add(d, 8); k <= today && (!next || next >= k); n++, k = add(k, 7)) ev.push({ d: k, who: w, v: 1, why: n > 1 ? "ще тиждень чистого курсу" : "тиждень чистого курсу після зриву", br: 1, heal: 1, o: 0 });
      }); });
    ev.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : a.o - b.o || (String(a.key) < String(b.key) ? -1 : 1)));
    const ap = {}, debt = {}, out = [];
    ev.forEach((e) => { const w = e.who, now = ap[w] || 0; if (e.heal && !(debt[w] > 0)) return;
      const to = Math.max(-CREW_MAX, Math.min(CREW_MAX, now + e.v)), v = to - now; ap[w] = to;
      if (e.br) debt[w] = (debt[w] || 0) - v;
      if (!v) return; const x = Object.assign({}, e, { v }); delete x.o; delete x.heal; delete x.key; out.push(x); });
    return { ap, ev: out };
  }

  /* ========================================================= ЦІЛІ ===== */
  /* звідки ціль бере число; старі цілі без поля src — за назвою */
  function goalSrc(it) {
    if (it.src != null) return it.src;
    if (it.link && it.link.length) return "link";
    const s = it.t || "", ty = it.type || "once";
    if (ty === "count") {
      if (/кардіо/i.test(s)) return "cardio";
      if (/(^|[^а-яіїєґ])зал(ів|и|у)?([^а-яіїєґ]|$)|тренуван/i.test(s)) return "gym";
      if (/книж|книг/i.test(s) && !/сторін/i.test(s)) return "books";
      if (/(^|[^а-яіїєґ])ігор|(^|[^а-яіїєґ])ігри|пройти \d+ ігр/i.test(s)) return "games";
      if (/фільм|кінострі/i.test(s)) return "films";
      if (/серіал/i.test(s)) return "series";
      if (/вистав(?!к)|театр/i.test(s)) return "shows";
      if (/сторін/i.test(s)) return "pages";
    }
    return /крок/i.test(s) ? "steps" : /роздач/i.test(s) ? "poker" : /медит|calm/i.test(s) ? "mind" : ty === "measure" && /ваг/i.test(s) ? "weight" : ty === "measure" && /net\s*-?worth|нет\s*-?ворс|чист\S* капітал/i.test(s) ? "worth" : "";
  }

  root.ORDO_RULES = { p2, dt, add, diff, wd, dim, endOfMonth, wkKey, WD, MG, human, many, pl, ECON, RK, rarOf, effRar, XP_START_DAY, RANKS, need, levelOf,
    VKEYS, ver, lohHalf, lohCut, occurs, repText, rec, items, stOf, carryPlan, chainBefore, MOVE_FROM, moveFree, moveCounts, moveIdx, srcOf, isGym, qAuto,
    r2, streak, streakAt, winOf, windowsUsed, plusIn, limitOf, overWin, logOn, usedToday, sinceMark, spentOn, markPlan, MEAL_FROM, FOODS, foodMark, foodZone, mealCost, HOLD_FROM, HOLD_TASKS, HOLD_LATE, holdOf, CREW_FROM, CREW_MAX, VOW2CREW, crewLevel, crewSim, goalSrc };
})(globalThis);
