/* ============================================================================
   ORDO — кредити й реліквії корабля.
   Кредити нараховується з книги досвіду (ідеальні дні, квести, віхи, цілі, зал…) — рахується саме й однаково
   на всіх пристроях; плюс бонуси реліквій, благословення (кредити ×2) і здобич зі контейнерів.
   Витрачається у крамниці Інтенданта (контейнери, жетони) або виводиться 1:1 на білу картку — корабель бачить
   поповнення у виписці банку й закриває виведення сам. Реліквії: каталог — у зашифрованому вмісті (D.RELICS),
   три активні; бонуси діють лише на кредити й квести — стріки протоколів не захищає жодна.
   ========================================================================== */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const LS = { get: (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const fmtN = (n) => Math.round(n).toLocaleString("uk-UA");
  const CRED = (n) => window.ORDO_RULES.pl(Math.round(n), ["кредит", "кредити", "кредитів"]);
  const roll = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 10000) / 10000; };
  const DAY = () => window.ORDO_DAY, T = () => window.ORDO_TREASURY, API = () => window.ORDO_API || {}, D = () => window.ORDO_DATA || {};
  const p2 = (n) => String(n).padStart(2, "0");
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
  const addDay = (k, n) => { const d = new Date(k + "T12:00:00"); d.setDate(d.getDate() + n); const p2 = (x) => String(x).padStart(2, "0"); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
  const weekKey = (k) => { const d = new Date(k + "T12:00:00"); const t = new Date(d); t.setDate(d.getDate() + 3 - ((d.getDay() + 6) % 7)); const w1 = new Date(t.getFullYear(), 0, 4);
    return `${t.getFullYear()}-W${p2(1 + Math.round(((t - w1) / 864e5 - 3 + ((w1.getDay() + 6) % 7)) / 7))}`; };
  const fx = (s) => { const A = API(); if (A.FX) { if (A.FX.play) A.FX.play(s); if (A.FX.buzz) A.FX.buzz(s === "yes" ? "medium" : "light"); } };

  const START = "2026-12-01";                                  // нова епоха «Сталої» (30.11.2026): кредити, жетони, обладнання й виведення — з нуля від 1 грудня (раніше: 21.11, 8.11)
  const START_T = Date.parse(START + "T00:00:00+02:00") / 1000;
  const RN = { common: "звичайна", rare: "рідкісна", legend: "легендарна", myth: "міфічна", sing: "сингулярна" };
  const RN_O = (rar) => (RN[rar] || RN.common).replace(/а$/, "е");      // «рідкісне обладнання»
  const DROP = { rare: 0.15, legend: 0.4, myth: 1, sing: 1 };          // шанс обладнання за виконаний квест
  const TOKEN_Q = { rare: 0.2, legend: 0.35, myth: 0.6, sing: 1 };      // шанс жетона (перекидання, відстрочка, друге дихання, пломба) чи еліксиру за виконаний квест
  const BLESS = 0.05;
  /* контейнери (19.11): не частіше ніж 2 на тиждень (пн–нд) з усіх джерел, і кредитів з однієї — не більше 40 (з 21.11; було 150) */
  const CHEST_WEEK = 2, CHEST_GOLD = 40;
  const CHEST_Q = 0.12;                                        // шанс несподіваної контейнери за виконаний квест (писар може дати й напевно: chest: true)                                          // базовий шанс благословення
  /* місця для реліквій: 3, далі — за званням (D.PERKS.slots: Лицар Хреста — 4-те, Маршал — 5-те) */
  const rankIdx = () => { const Dy = DAY(), lv = Dy && Dy.levelOf ? Dy.levelOf() : null; return lv ? lv.ri : 0; };
  const slots = () => 5;                                                          // обладнання: 5 слотів (шолом, скафандр, меч, щит, реліквія)
  const rankName = (i) => { const Dy = DAY(), R = Dy && Dy.ranks ? Dy.ranks() : []; return (R[i] || {}).name || ""; };
  /* крамниця: базові товари + те, що відкриває звання (D.PERKS.shop) */
  const shopItems = () => SHOP.concat(((D().PERKS || {}).shop || []).map((x) => Object.assign({ perk: 1 }, x)));
  const SHOP = [
    /* кредити = гривні білої картки: у крамниці — лише дешеві корисні дрібниці, ціна — частка того, що вони рятують. Контейнерів за гроші нема:
       контейнери — тільки нагорода (рівень, недільна, від офіцерів, зрідка за квест) */
    { id: "reroll", n: "Жетон перекидання", p: 15, d: "Не твоя місія? Офіцер запропонує іншу." },
    { id: "extend", n: "Жетон відстрочки", p: 30, d: "+1 доба до активної місії — щоб не втратити 50–300 кредитів за добу." },
    { id: "scroll", n: "Наказ Командора", p: 50, d: "Командор одразу дає легендарну місію (125 кредитів, якщо виконаєш). Раз на тиждень." },
    { id: "win", n: "Запасний ілюмінатор", p: 500, d: "+1 вікно Раціону або Фільтра на цей місяць — обираєш сам. Один на місяць; записаний зрив не скасовує." }
  ];
  /* ЗАПАСНИЙ ІЛЮМІНАТОР (31.12.2026, Андрій: «якийсь предмет (недешевий в магазині), який може додати вікно в Фільтр або Раціон», «щоб він міг випасти з квестів»).
     Ціна 500 ≈ сьома частина місячного заробітку (грудень — 3376). Лежить жетоном (G.tk kind "win"), доки не додаси; додане вікно — запис "plus" в ordo.log
     (rules.js plusIn/limitOf): один на календарний місяць на обидва протоколи, з кінцем місяця згорає. Купити можна, лише коли запасного нема й цього місяця ще не додавав */
  const WIN_Q = { rare: 0.01, legend: 0.06, myth: 0.15, sing: 0.5 };
  const plusNow = () => (API().plusIn ? API().plusIn() : null), winReady = () => tokens("win") > 0 && !plusNow();
  const winVows = () => (D().VOWS || []).filter((v) => v.window), vowName = (id) => ((D().VOWS || []).find((v) => v.id === id) || {}).name || id;
  function useWin(id) {
    if (!winReady() || !API().addWindow || !API().addWindow(id)) return false;
    G.tk["t" + Date.now().toString(36)] = { kind: "win", d: -1, at: Date.now() }; save();
    const w = winVows().find((v) => v.id === id), i = API().winInfo(w); toast(`${tkIc("win")} «${esc(w.name)}»: вікон цього місяця тепер <b>${i.limit}</b>`); return true;
  }
  /* чому товар зараз не продається ("" — продається) */
  const lockOf = (it) => it.perk && rankIdx() < it.rank ? `відкриється зі званням «${rankName(it.rank)}»` : it.id === "scroll" && G.scroll === weekKey(today()) ? "цього тижня вже взято — знову з понеділка"
    : it.id === "win" && tokens("win") > 0 ? "один уже лежить у Трюмі" : it.id === "win" && plusNow() ? `цього місяця вже додано до протоколу «${vowName(plusNow().v)}» — знову з 1-го числа` : "";

  /* G синхронізується між пристроями (boot.js обʼєднує кожен розділ):
     out — виведення й покупки, inc — здобич зі контейнерів, bon — бонуси реліквій і благословення, proc — уже оброблені записи досвіду,
     own — реліквії, eq — активні (eqAt — коли змінено), tk — жетони (+1 куплено / −1 використано), use — використання бонусів реліквій */
  let G = LS.get("ordo.gold", null) || {};
  ["out", "inc", "bon", "proc", "own", "tk", "use", "uns"].forEach((k) => { G[k] = G[k] || {}; });
  const START_MS = Date.parse(START + "T00:00:00+02:00"), fresh = (x) => ((x && x.at) || 0) >= START_MS;      // запис нової економіки
  G.eq = G.eq || [];
  const save = () => LS.set("ordo.gold", G);
  /* 26.10: покупки в крамниці й здобич зі контейнерів під час тестів — не рахуються. Чиститься на кожному пристрої й при кожному злитті (boot.js), тож не воскресне */
  const TEST_CUT = 1793040399831;
  const REFUND_AT = 1793116200000;      // 27.10, 17:50 за Києвом: власник попросив повернути невикористані куплені жетони кредитами
  function purge(g) {
    const old = (o) => !!o && (o.at || 0) < TEST_CUT; let n = 0;
    /* відкат 27.10: реліквія, бонуси й скриня за закритий квест «Не міняти Орден»; рівень і його нагороди, яких тепер нема */
    const Dy = DAY(), rw = Dy && Dy.rwAt ? Dy.rwAt() : 0;
    if (rw) {
      const st = Dy._state ? Dy._state() : null, QL = st && st.Q ? st.Q.list : [], ids = QL.filter((q) => q.pid === "w-m-no-change" && q.st === "void").map((q) => q.id);
      Object.keys(g.own || {}).forEach((k) => { const o = g.own[k]; if (/Не міняти Орден/.test(o.src || "") && (o.at || 0) < rw) { delete g.own[k]; n++; if (g.eq) g.eq = g.eq.filter((x) => x !== k); } });
      ids.forEach((id) => { ["proc", "bon"].forEach((b) => Object.keys(g[b] || {}).forEach((k) => { if (k.includes("q:" + id)) { delete g[b][k]; n++; } }));
        ["inc", "tk"].forEach((b) => Object.keys(g[b] || {}).forEach((k) => { if (k.includes("q:" + id) && (g[b][k].at || 0) < rw) { delete g[b][k]; n++; } })); });
      const rw2 = Dy.rwAt2 ? Dy.rwAt2() : 0;
      if (rw2) ["use", "tk"].forEach((b) => Object.keys(g[b] || {}).forEach((k) => { const o = g[b][k]; if (o.kind === "extend" && (o.at || 0) >= rw && (o.at || 0) < rw2 && (b === "use" || o.d < 0)) { delete g[b][k]; n++; } }));   // відстрочки на протоколи-квесті — назад
      const lv = Dy.levelOf ? Dy.levelOf() : null;
      if (lv && g.lv > lv.L) {
        for (let L = lv.L + 1; L <= g.lv; L++) {
          if (g.inc && g.inc["lv:" + L] && (g.inc["lv:" + L].at || 0) < rw) delete g.inc["lv:" + L];
          if (g.tk && g.tk["lv:" + L] && (g.tk["lv:" + L].at || 0) < rw) delete g.tk["lv:" + L];
          if (g.proc) delete g.proc["chest:lv:" + L];
          ["inc", "tk"].forEach((b) => { if (g[b] && g[b]["gc:lv:" + L] && (g[b]["gc:lv:" + L].at || 0) < rw) delete g[b]["gc:lv:" + L]; });
          Object.keys(g.own || {}).forEach((k) => { const o = g.own[k]; if ((o.src === "дарована контейнер" || o.src === "дарований контейнер") && (o.at || 0) < rw && (o.at || 0) > rw - 6 * 3600e3) { delete g.own[k]; if (g.eq) g.eq = g.eq.filter((x) => x !== k); } });
        }
        g.lv = lv.L; g.ri = lv.ri; n++;
      }
    }
    Object.keys(g.out || {}).forEach((k) => { if (g.out[k].kind === "shop" && old(g.out[k])) { delete g.out[k]; n++; } });
    /* повернення жетонів 27.10: куплені до REFUND_AT і не витрачені — покупку скасовано, кредити назад.
       Витрачені рахуємо спершу з дарованих (рівні, контейнери). Лише дані до REFUND_AT — тож на всіх пристроях і після злиття однаково */
    const kindOf = {}; shopItems().forEach((it) => { if (it.id !== "chest" && it.id !== "cmdchest") kindOf[it.n] = it.id; }); kindOf["Пергамент доручення"] = "scroll";      // 3.12.2026: стара назва (покупки до перейменування)
    const TK = g.tk || {}, OUT = g.out || {}, pre = (o) => (o.at || 0) < REFUND_AT && !old(o);
    [...new Set(Object.values(kindOf))].forEach((kind) => {
      const buys = Object.keys(OUT).filter((k) => OUT[k].kind === "shop" && kindOf[OUT[k].item] === kind && pre(OUT[k])).sort((x, y) => OUT[y].at - OUT[x].at);
      const got = Object.keys(TK).filter((k) => k[0] === "t" && TK[k].kind === kind && TK[k].d > 0 && pre(TK[k])).sort((x, y) => TK[y].at - TK[x].at);
      if (!buys.length || !got.length) return;
      const used = Object.values(TK).filter((o) => o.kind === kind && o.d < 0 && pre(o)).length;
      const free = Object.keys(TK).filter((k) => k[0] !== "t" && TK[k].kind === kind && TK[k].d > 0 && pre(TK[k])).length;
      const r = Math.min(buys.length, got.length) - Math.max(0, used - free);
      for (let i = 0; i < r; i++) { delete OUT[buys[i]]; delete TK[got[i]]; n++; }
    });
    /* одне поповнення білої — одне виведення: пристрій без кнопкового запиту (ще не синхронізований) записав його як «поповнив сам»,
       а інший — як виконаний запит; після злиття було два записи на ту саму транзакцію */
    const O = g.out || {};
    Object.keys(O).filter((k) => O[k].auto && O[k].tx).forEach((k) => {
      const w = O[k], j = Object.keys(O).find((x) => x !== k && !O[x].auto && O[x].kind === "white" &&
        ((O[x].tx === w.tx && O[x].st === "done") || (O[x].st === "pending" && !O[x].tx && O[x].amt === w.amt && O[x].at <= w.at + 60e3)));
      if (!j) return;
      if (!O[j].tx) Object.assign(O[j], { st: "done", tx: w.tx, done: w.at });
      delete O[k]; n++;
    });
    Object.keys(g.inc || {}).forEach((k) => { if (/^(c|dup:)/.test(k) && old(g.inc[k])) { delete g.inc[k]; n++; } });
    Object.keys(g.tk || {}).forEach((k) => { if (/^[tc]/.test(k) && old(g.tk[k])) { delete g.tk[k]; n++; } });
    const gone = Object.keys(g.own || {}).filter((k) => g.own[k].src === "контейнер Інтенданта" && old(g.own[k]));
    gone.forEach((k) => { delete g.own[k]; n++; }); if (gone.length && g.eq) g.eq = g.eq.filter((x) => !gone.includes(x));
    return n;
  }
  if (purge(G)) save();

  /* жетони й контейнер — іконками, не емодзі */
  const TKN = { reroll: "reroll", extend: "hourglass", chest: "chest", breath: "breath", rest: "moon", cmdchest: "chest", elixir: "breath", scroll: "scroll", win: "porthole" };
  const tkIc = (kind, cls) => { const a = ART["shop:" + kind];                      // арт товару (якщо вже є), інакше — іконка
    return a ? `<span class="gd-tk gd-tk--art gd-tk--${kind}${cls ? " " + cls : ""}"><img src="${a}" alt=""></span>` : `<span class="gd-tk gd-tk--${kind}${cls ? " " + cls : ""}"><svg><use href="#i-${TKN[kind] || kind}"/></svg></span>`; };
  const coin = (cls) => `<svg class="gd-coin${cls ? " " + cls : ""}" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6.5"/><path d="M12 8.5v7M9.5 12h5"/></svg>`;
  const gem = (r, cls) => `<svg class="rl-gem rl-gem--${r}${cls ? " " + cls : ""}" viewBox="0 0 48 48" aria-hidden="true"><path class="rl-g1" d="M24 4 41 16 34 42H14L7 16Z"/><path class="rl-g2" d="M7 16h34M24 4l-7 12 7 26 7-26-7-12M14 42l3-26M34 42l-3-26"/></svg>`;
  const relics = () => D().RELICS || [];
  const MK = (h) => (window.ORDO_MARK ? window.ORDO_MARK(h) : h);                // слова рідкості — кольором
  const relic = (id) => relics().find((r) => r.id === id);

  /* ------------------------------------------------------------- нарахування */
  /* кредити за запис книги досвіду — за таблицею window.ORDO_ECON (day.js) */
  function goldOf(id, e, Q, S) {
    const E = window.ORDO_ECON, p = id.split(":")[0];
    if (!E) return 0;
    if (e.gold != null) return e.gold;                                          // ціль місяця / року — ціна вже в записі
    if (p === "t") {                                                             // справа дня: пропорційно досвіду (ланцюжок, «з поправкою», частково)
      const t = S.tasks[id.split(":")[1]], DY = window.ORDO_DAY, k = e.d || id.split(":")[2];
      /* 18.12: рідкість, що діяла того дня (зліпок версії + rarAt), а не нинішня — зміна рідкості не переписує минулі кредити */
      const r = (t && DY && DY.rarAt && k && DY.rarAt(t.id, k)) || ({ easy: "common", normal: "rare", hard: "legend" })[t && t.diff] || (t && E.task[t.diff] ? t.diff : "rare");
      const [xp, g] = E.task[r]; return e.xp > 0 ? Math.max(1, Math.round(e.xp * g / xp)) : 0;
    }
    if (E.day[p]) return Math.round(E.day[p][1] * (e.mul || 1));          // ×0,5 у день Тривожний протокол, ×1,5 — Відродження                                           // ідеальний день, зал, доповідь, кроки, підйом
    if (p === "v") return E.vowDay[1];                                          // чистий день протоколу
    if (p === "a") return E.achGold ? E.achGold(e.xp0 || e.xp, e.d) : E.ach[1];         // медаль: з 21.11 без кредитів
    if (p === "mo") return e.gold || 0;                                           // нагорода за момент від писаря
    if (p === "g") return e.xp >= 400 ? 75 : 20;                                 // старі записи цілей без ціни
    if (p === "gm") return Math.round(e.xp / 8);                                // ревю: відсоток виконаного
    if (p === "vm") { const m = +id.split(":")[2], v = E.milestone[m]; return v ? v[1] : Math.round(m * 1.5); }
    if (p === "q") { const q = Q.list.find((x) => "q:" + x.id === id), b = (E.quest[q && q.rar] || E.quest.rare)[1]; return q && q.st === "part" ? Math.round(b * Math.min(1, (q.cur || 0) / (q.target || 1)) * 0.6) : b; }     // частково — як і досвід: частка прогресу × 0.6
    return 0;
  }
  const CAT = { hl: "vow", mo: "day", pd: "day", jr: "day", t: "day", gy: "body", st: "body", er: "body", q: "quest", vm: "vow", v: "vow", g: "goal", gm: "goal" };
  function ledger() {
    const Dy = DAY(); if (!Dy || !Dy._state) return [];
    const { X, Q, S } = Dy._state();
    /* Імпульс: усе кредити дня × (1 + ланцюг ідеальних днів без зривів до нього / 100) — day.js valor() */
    /* з 24.11.2026: бонус Імпульсу — не множник на кожен запис (3 кредитів × 1,02 = 3,06 → 3: малі бонуси губились в округленні),
       а окремий рядок дня «vl:<день>» = сума кредитів дня × відсоток; дробові залишки накопичуються з дня в день, тож нічого не пропадає */
    const vp = (d) => ((Dy.valor ? Dy.valor(d) : 0) || 0) / 100;
    const L = Object.entries(X.e || {}).filter(([, e]) => e.d >= START).map(([id, e]) => { const b = goldOf(id, e, Q, S); return { id, d: e.d, why: e.why, g: Math.round(b), vm: b > 0 ? 1 + vp(e.d) : 1 }; }).filter((x) => x.g > 0);
    const bv = (k) => { const v = G.bon[k]; return typeof v === "number" ? v : (v && v.amt) || 0; };       // бонус обладнання й благословення — теж кредити дня
    const base = {}; L.forEach((x) => { base[x.d] = (base[x.d] || 0) + x.g + bv("rb:" + x.id) + bv("bl:" + x.id); });
    let acc = 0, paid = 0;
    Object.keys(base).sort().forEach((d) => { const p = vp(d); if (!p) return; acc += base[d] * p; const g = Math.round(acc) - paid; paid += g;
      if (g > 0) L.push({ id: "vl:" + d, d, why: `Імпульс +${Math.round(p * 100)} % до кредитів дня`, g, vm: 1 + p }); });
    return L;
  }
  const sum = (o) => Object.values(o).reduce((a, x) => a + (typeof x === "number" ? x : x.amt || 0), 0);
  const earned = () => { const L = ledger(), ids = new Set(L.map((x) => x.id));
    const bon = Object.entries(G.bon).filter(([k]) => ids.has(k.replace(/^(rb|bl):/, ""))).reduce((a, [, v]) => a + (typeof v === "number" ? v : v.amt || 0), 0);
    return L.reduce((a, x) => a + x.g, 0) + bon + Object.values(G.inc).filter(fresh).reduce((a, x) => a + (x.amt || 0), 0); };
  const VOID = new Set(["Dgfr0npIMXPwnwND1g", "V3fxyJBNAJgM_mQqIg"]);   // тестові перекази 26.10 (3 ₴ і 1 ₴) — до старту кредитів, не рахуються
  const live = (o) => o.st !== "cancel" && !VOID.has(o.tx);
  const spent = () => Object.values(G.out).filter((o) => live(o) && fresh(o)).reduce((a, o) => a + o.amt, 0);
  const balance = () => earned() - spent();
  const pending = () => Object.values(G.out).filter((o) => o.kind === "white" && o.st === "pending");
  /* ГОТІВКОЮ (29.12.2026, Андрій: «механізм виводу кредитів в готівку, а не тільки на білу картку»): kind "cash", одразу done — банк тут нічого не підтверджує.
     src: "atm" — знімає з монобанку: готівка ₴ у Трюмі росте операцією (treasury.js cashIn, gd — id виведення), а функція bank не рахує те зняття витратою й не питає;
     src: "home" — бере зі своєї готівки: залишок Трюму той самий, доки не запише «витратив». Скасування (доба) повертає кредити й операцію */
  const CASHOUT = "ordo.k.goldOut", wayOf = () => Object.assign({ to: "white", src: "atm" }, LS.get(CASHOUT, {}) || {});
  const cashBal = () => (T() && T().cashUah ? T().cashUah() : 0);
  const cashWhat = (o) => o.src === "home" ? "готівкою · зі своєї" : "готівкою · з банкомата";
  const canUndo = (o) => o && o.kind === "cash" && o.st === "done" && Date.now() - o.at < 24 * 3600e3;
  function cashOut(v, src) {
    const id = "c" + Date.now().toString(36);
    G.out[id] = { at: Date.now(), amt: v, kind: "cash", st: "done", src, item: "готівкою" }; save();
    if (src === "atm" && T() && T().cashIn) T().cashIn(v * 100, id);
    return id;
  }
  /* fromOp — операцію вже скасовано в Трюмі, лишилось повернути кредити */
  function cashOff(id, fromOp) {
    const o = G.out[id]; if (!o || o.kind !== "cash" || o.st === "cancel") return false;
    o.st = "cancel"; o.x = Date.now(); save();
    if (!fromOp && T() && T().cashUndo) T().cashUndo(id);
    return true;
  }
  /* яке виведення закриває поповнення білої (як bank-core pickWhite у базі, 19.12.2026): та сама сума — найстаріше з нею;
     кілька, що разом дають суму (вивів 500 і 394 — переказав 894 одним разом), — усі, кожне зі своєю сумою; інакше — найстаріше */
  function pickWhite(L0, amt) {
    const L = L0.slice().sort((a, b) => a.at - b.at), same = L.find((o) => o.amt === amt); if (same) return [same];
    const P = L.slice(-10); let best = null;
    for (let m = 1; m < 1 << P.length; m++) { let s = 0, k = 0; P.forEach((o, i) => { if (m & (1 << i)) { s += o.amt || 0; k++; } }); if (k > 1 && s === amt && (!best || k < best.k)) best = { m, k }; }
    return best ? P.filter((_, i) => best.m & (1 << i)) : L.length ? [L[0]] : null;
  }

  /* ---------------------------------------------------------------- реліквії */
  const equipped = () => G.eq.map(relic).filter(Boolean);
  /* обладнання (з 8.11): 5 слотів — у кожному один предмет; fx — список ефектів (старі записи — bonus) */
  const effects = (r) => (r && (r.fx || (r.bonus ? [r.bonus] : []))) || [];
  const SLOTS = () => D().SLOTS || [{ id: "helm", n: "Шолом" }, { id: "armor", n: "Скафандр" }, { id: "sword", n: "Гаджет" }, { id: "shield", n: "Модуль" }, { id: "trinket", n: "Талісман" }];
  const slotOf = (r) => (r && r.slot) || "trinket";
  const inSlot = (s) => equipped().find((r) => slotOf(r) === s) || null;
  /* РАЗОВІ ДІЇ (31.12.2026, Андрій: «ці предмети зняті як правило; якщо випадає якась місія, я їх не можу поміняти»): перекинути — раз на тиждень, місія на рідкість
     вища — раз на тиждень (один на всі такі предмети), відстрочка — раз на місяць. Працюють прямо з Колекції: досить мати предмет, вдягати не треба; кнопки — на самій
     місії (day.js gearHTML). Кожен предмет — свій заряд; використане лягає на предмети по черзі. Слоти — лише для того, що діє саме (пасивне й «під акцент») */
  const CD = { reroll: "з понеділка", questUp: "з понеділка", extend: "з 1-го числа" };
  const owned = () => relics().filter((r) => G.own[r.id]);
  const perOf = (kind) => (kind === "extend" ? today().slice(0, 7) : weekKey(today()));
  const usedOf = (kind) => Object.values(G.use).filter((u) => u.kind === kind && u.per === perOf(kind) && fresh(u)).length;
  const chargeOf = (r, kind) => effects(r).filter((e) => e.type === kind).reduce((a, e) => a + (e.v || 0), 0);
  const actCap = (kind) => { const n = owned().reduce((a, r) => a + chargeOf(r, kind), 0); return kind === "questUp" ? Math.min(1, n) : n; };
  const actOnly = (r) => { const E = effects(r); return !!E.length && E.every((x) => CD[x.type]); };      // лише разова дія — слот такому предмету не потрібен
  function cdOf(r) {
    const b = effects(r).find((x) => CD[x.type]); if (!b) return null;
    const v = chargeOf(r, b.type), O = owned(), i = O.findIndex((x) => x.id === r.id), before = O.slice(0, i < 0 ? O.length : i).reduce((a, x) => a + chargeOf(x, b.type), 0);
    const left = b.type === "questUp" ? (usedOf("questUp") ? 0 : 1) : Math.max(0, Math.min(v, v + before - usedOf(b.type)));
    return { type: b.type, v, left, renew: CD[b.type], cls: left > 0 ? " is-ready" : " is-cd" };
  }
  const cdCls = (r) => (cdOf(r) || { cls: "" }).cls;
  const cdText = (r) => { const c = cdOf(r); return !c ? "" : `<em class="rl-cdt">${c.left > 0 ? "готове" : `знову ${c.renew}`}</em>`; };
  function cdNote(r) {                                          // рядок в аркуші предмета
    const c = cdOf(r); if (!c) return "";
    const per = c.type === "extend" ? "цього місяця" : "цього тижня", rest = actOnly(r) ? "" : " Решта ефектів — лише вдягненим.";
    if (c.left <= 0) return `<p class="dy-note rl-note is-cd">Дію вже використано ${per}, знову ${c.renew}.${rest}</p>`;
    return `<p class="dy-note rl-note is-ready">Готове, вдягати не треба: кнопка — на самій місії${c.v > 1 ? ` · ще ${c.left} з ${c.v} ${per}` : ""}.${rest}</p>`;
  }
  /* ПІД АКЦЕНТ (31.12.2026, Андрій: «з заточкою на різні аспекти… щоб вдягати, якщо акцент на покер, або навпаки на кроки… щоб був стимул»): fx type "focus" (content/relics.js).
     Набір доби — те, що на пілоті опівдні: перевдягтися ввечері під уже зроблене не вийде, а зняте по обіді ще рахується. Плата — наступного дня, коли доба відома,
     записом G.inc «fo:<предмет>:<день>» (однаковий на всіх пристроях); дані за добу доїхали пізніше — до 10 діб доплачується, назад не забирається.
     Два вдягнені предмети одного акценту (set) — обидва ×1,5. Покер — лише за дисципліну, ніколи за виграш */
  const FOCUS_FROM = "2026-12-31", PAIR = 1.5;
  const focusOf = (r) => effects(r).find((x) => x.type === "focus") || null;
  const noon = (d) => Date.parse(`${d}T12:00:00`);
  /* журнал переодягань (лише предмети під акцент): час → «id,id» */
  function logEq() {
    const ids = G.eq.filter((id) => relic(id) && focusOf(relic(id))).sort().join(","), L = G.eql = G.eql || {}, last = Object.keys(L).sort((a, b) => a - b).pop();
    if ((last ? L[last] : "") !== ids) L[Date.now()] = ids || "-";
  }
  function focusSet(d) {
    if (d === today() && Date.now() < noon(d)) return equipped().filter(focusOf);
    const L = G.eql || {}, k = Object.keys(L).filter((t) => +t <= noon(d)).sort((a, b) => a - b).pop();
    return k && L[k] !== "-" ? L[k].split(",").map(relic).filter(Boolean) : [];
  }
  const pairOn = (r, set) => !!r.set && set.filter((x) => x.set === r.set).length > 1;
  const stepsOn = (d) => { const H = (DAY() && DAY().health && DAY().health()) || LS.get("ordo.k.health", {}) || {}; return +(((H.days || {})[d] || {}).steps) || 0; };
  /* скільки варта доба d для предмета: [кредити, за що] */
  function focusWorth(r, d) {
    const f = focusOf(r), Dy = DAY(); if (!f || !Dy) return [0, ""];
    if (f.k === "steps") { const n = stepsOn(d); return [Math.min(f.max || Infinity, Math.max(0, Math.floor((n - f.from) / f.per)) * f.v), `${fmtN(n)} кроків`]; }
    if (f.k === "gym") return [(Dy._state().X.e || {})[`gy:${d}`] ? f.v : 0, "тренування"];
    if (f.k === "pages") { const n = Dy.pagesOn ? Dy.pagesOn(d) : 0; return [Math.min(f.max || Infinity, Math.floor(n / f.per) * f.v), `${fmtN(n)} стор.`]; }
    if (f.k === "clean" || f.k === "stop") {
      const p = ((LS.get("ordo.k.poker", {}) || {}).days || {})[d], b = T() && T().freedom ? (T().freedom() || {}).poker : null;
      if (!p || !b || (+p.hands || 0) < (f.min || 1) || (b.bad || []).includes(d)) return [0, ""];
      if ((LS.get("ordo.log", []) || []).some((e) => e.k === "breach" && e.v === "gambling" && e.d === d)) return [0, ""];
      if (f.k === "clean") return [f.v, `${fmtN(p.hands)} роздач у своїх межах`];
      const ss = (p.sess || []).filter((x) => x.s).slice().sort((a, c) => (a.s < c.s ? -1 : 1)), last = ss[ss.length - 1];
      return [last && last.bb < 0 ? f.v : 0, "зупинився після мінуса"];
    }
    return [0, ""];
  }
  /* пробіг одометра: кроки всіх діб у предметі (без сьогоднішньої) */
  function odoRun(r) { let n = 0; for (let d = FOCUS_FROM; d < today(); d = addDay(d, 1)) if (focusSet(d).some((x) => x.id === r.id)) n += stepsOn(d); return n; }
  const focusPaid = (r) => Object.entries(G.inc).filter(([k]) => k.startsWith(`fo:${r.id}:`)).reduce((a, [, x]) => ({ g: a.g + (x.amt || 0), n: a.n + 1 }), { g: 0, n: 0 });
  function focusPay() {
    const news = []; let ch = false;
    const put = (r, key, g, why, set) => { if (!(g > 0)) return; const pr = pairOn(r, set), amt = Math.round(g * (pr ? PAIR : 1)), k = `fo:${r.id}:${key}`, o = G.inc[k]; if (o && o.amt >= amt) return;
      G.inc[k] = { at: o ? o.at : Date.now(), amt, why: `${r.n}: ${why}${pr ? " · пара ×1,5" : ""}` }; ch = true; news.push({ r, g: amt - (o ? o.amt : 0) }); };
    for (let i = 10; i >= 1; i--) { const d = addDay(today(), -i); if (d < FOCUS_FROM) continue;
      const set = focusSet(d); set.forEach((r) => { const [g, why] = focusWorth(r, d); put(r, d, g, why, set); }); }
    owned().filter((r) => (focusOf(r) || {}).k === "odo").forEach((r) => { const f = focusOf(r), n = Math.floor(odoRun(r) / f.per), set = focusSet(addDay(today(), -1));
      for (let j = 1; j <= n; j++) if (!G.inc[`fo:${r.id}:${j}`]) put(r, String(j), f.v, `${fmtN(j * f.per)} кроків дороги`, set); });
    if (news.length) setTimeout(() => toast(`${coin()} Обладнання: <b>+${fmtN(news.reduce((a, x) => a + x.g, 0))}</b> · ${[...new Set(news.map((x) => `«${esc(x.r.n)}»`))].join(", ")}`), 2200);
    return ch;
  }
  /* стан предмета під акцент: для слота й аркуша */
  function focusNote(r) {
    const f = focusOf(r); if (!f) return "";
    const on = G.eq.includes(r.id), now = focusSet(today()), act = now.some((x) => x.id === r.id), late = Date.now() >= noon(today()), paid = focusPaid(r), mate = relics().find((x) => x.set && x.set === r.set && x.id !== r.id);
    const st = act ? (on ? "Діє сьогодні. Кредити прийдуть завтра." : "Знято, але сьогодні ще рахується.") : on ? "Вдягнуто після полудня — діятиме з завтра." : late ? "Вдягни — діятиме з завтра: набір доби — те, що на тобі опівдні." : "Вдягни до полудня — діятиме вже сьогодні.";
    return `${mate ? `<p class="rl-bonus rl-pair${pairOn(r, act ? now : equipped()) ? " is-on" : ""}">разом із «${esc(mate.n)}» — обидва ×1,5</p>` : ""}<p class="dy-note rl-note${act ? " is-ready" : ""}">${st}</p>${f.k === "odo" && G.own[r.id] ? `<p class="dy-note">Дорога до наступної виплати: <b>${fmtN(odoRun(r) % f.per)}</b> з ${fmtN(f.per)} кроків.</p>` : ""}${paid.n ? `<p class="dy-note">Уже принесло: <b>${fmtN(paid.g)}</b> ${CRED(paid.g)}.</p>` : ""}`;
  }
  const focusText = (r) => { if (!focusOf(r)) return ""; const act = focusSet(today()).some((x) => x.id === r.id), p = focusPaid(r); return `<em class="rl-cdt${act ? " is-act" : ""}">${act ? "діє сьогодні" : "діятиме з завтра"}${p.g ? ` · принесло ${fmtN(p.g)}` : ""}</em>`; };
  const bonusOf = (type, src) => equipped().reduce((a, r) => a + effects(r).filter((b) => b.type === type && (!src || b.src === "all" || b.src === src)).reduce((s, b) => s + (b.v || 0), 0), 0);
  function grant(id, src, cap) {
    if (!relic(id)) return null;
    if (G.own[id]) {                                           // дублікат — переплавка в кредити (зі контейнери — не більше CHEST_GOLD)
      const g = Math.min(cap || Infinity, { common: 25, rare: 60, legend: 150, myth: 375 }[relic(id).rar]);
      G.inc["dup:" + id + ":" + Date.now()] = { at: Date.now(), amt: g, why: `переплавлено: ${relic(id).n}` };
      return { dup: true, id, g };
    }
    G.own[id] = { at: Date.now(), src };
    if (!inSlot(slotOf(relic(id))) && !actOnly(relic(id))) { G.eq.push(id); G.eqAt = Date.now(); logEq(); }       // слот порожній — вдягається сам
    return { id };
  }
  /* випадкова реліквія з тих, яких ще нема (без таємних — ті тільки за подвиги); рідкість не вища за maxR, частіше — саме maxR */
  function randomRelic(maxR, seed, minR) {
    const order = ["common", "rare", "legend", "myth"], top = order.indexOf(maxR), low = minR ? order.indexOf(minR) : 0;
    const pool = relics().filter((r) => !r.secret && !G.own[r.id] && order.indexOf(r.rar) <= top && order.indexOf(r.rar) >= low);
    if (!pool.length) return null;
    const w = pool.map((r) => (order.indexOf(r.rar) === top ? 3 : 1)), tot = w.reduce((a, x) => a + x, 0);
    let x = (seed != null ? roll(seed) : Math.random()) * tot;
    for (let i = 0; i < pool.length; i++) { x -= w[i]; if (x <= 0) return pool[i].id; }
    return pool[pool.length - 1].id;
  }
  /* таємні подвиги — зі свіжих записів досвіду (від початку кредитів) та даних «Здоровʼя» й покеру */
  function secrets() {
    const Dy = DAY(); if (!Dy || !Dy._state) return [];
    const E = Object.entries(Dy._state().X.e || {}).filter(([, e]) => e.d >= START), ids = E.map(([id]) => id);
    const n = (p) => ids.filter((i) => i.startsWith(p + ":")).length;
    const HL = (window.ORDO_DAY && window.ORDO_DAY.health && window.ORDO_DAY.health()) || LS.get("ordo.k.health", {}) || {}, PK = LS.get("ordo.k.poker", {}) || {};
    const byMonth = {}; ids.filter((i) => i.startsWith("gy:")).forEach((i) => { const m = i.slice(3, 10); byMonth[m] = (byMonth[m] || 0) + 1; });
    const er = ids.filter((i) => i.startsWith("er:")).map((i) => i.slice(3)).sort();
    const early5 = er.some((k, i) => i >= 4 && (Date.parse(k) - Date.parse(er[i - 4])) / 864e5 <= 6);
    const ok = {
      night: n("nw") > 0,
      valor25: !!(DAY() && DAY().valor && DAY().valor(today()) >= 25),
      steps15: Object.entries(HL.days || {}).some(([k, d]) => k >= START && d.steps >= 15000),
      journal10: n("jr") >= 10,
      hands2000: Object.entries(PK.days || {}).some(([k, d]) => k >= START && d.hands >= 2000),
      perfect7: n("pd") >= 7,
      gym8: Object.values(byMonth).some((c) => c >= 8),
      early5,
      year365: ids.some((i) => /^vm:[^:]+:365:/.test(i))
    };
    return relics().filter((r) => r.secret && ok[r.secret] && !G.own[r.id]).map((r) => r.id);
  }

  /* ----------------------------------------------------------- щоденний обхід */
  const reveals = [];
  /* ще тягнемо копію з іншого пристрою (або вона вже тут, а памʼять стара) — нагороди, подвиги й контейнери не рахуємо: інакше видамо вдруге те, що вже видано там */
  const held = () => !!(window.ORDO_VAULT && window.ORDO_VAULT.hold && window.ORDO_VAULT.hold());
  let heldT = null;
  /* 25.11.2026: контейнери, рівні, таємні предмети — лише на свіжих даних. Комп, відкритий зранку, перевіряв контейнери ще до того,
     як отримав з бази «цей контейнер вже відкрито на телефоні», — і відкривав її вдруге. Тепер спершу дозапит у базу (ORDO_VAULT.fresh,
     як для банерів медалей), а після повернення до вкладки — знову */
  let freshOk = false, freshBusy = false, bootAt = Date.now();
  const cloudSt = () => { const C = window.ORDO_CLOUD; try { return C && C.status ? C.status().status : "none"; } catch (e) { return "none"; } };
  document.addEventListener("visibilitychange", () => { if (!document.hidden) freshOk = false; });
  /* бази нема чи не увійшов — одразу; база ще під'єднується — чекаємо (≤ 10 с); під'єднана — свіжий дозапит (прийшло нове — буде
     перезапуск, і нарахування підуть уже на свіжому стані; boot.js перезапускає й тоді, коли нове прийшло ще до старту) */
  function freshGate() {
    if (freshOk) return true;
    if (freshBusy) return false;
    const st = cloudSt();
    if ((st === "off" || st === "sync") && Date.now() - bootAt < 10e3) { freshBusy = true; setTimeout(() => { freshBusy = false; process(); if (reveals.length) setTimeout(nextReveal, 1500); }, 400); return false; }
    if ((st !== "ok" && st !== "saving") || !(window.ORDO_VAULT && window.ORDO_VAULT.fresh)) { freshOk = true; return true; }
    freshBusy = true;
    window.ORDO_VAULT.fresh().then((ok) => { freshBusy = false; if (ok) { freshOk = true; process(); if (reveals.length) setTimeout(nextReveal, 1500); refreshViews(); } }).catch(() => { freshBusy = false; });
    return false;
  }
  function process() {
    if (!freshGate()) return;
    const Dy = DAY(); if (!Dy || !Dy._state || !relics().length) return false;
    if (held()) { clearTimeout(heldT); heldT = setTimeout(() => { if (process()) { save(); refreshViews(); setTimeout(nextReveal, 600); } }, 2000); return false; }
    const { Q } = Dy._state(); let ch = false;
    if (purge(G)) ch = true;                                     // відкат 27.10 — коли День уже порахував рівень
    if (!G.v2 && relics().some((r) => r.slot)) {                // 8.11: реліквії → обладнання тієї ж рідкості; усе знято — вдягаєш сам
      const MV = D().RELIC_MOVE || {};
      Object.keys(G.own).forEach((id) => { const to = MV[id]; if (to && relic(to)) { if (!G.own[to]) G.own[to] = { at: Date.now(), src: `перековано: ${id}` }; delete G.own[id]; } else if (!relic(id)) delete G.own[id]; });
      const had = Object.keys(G.own || {}).length > 0; G.eq = []; G.eqAt = had ? Date.now() : 0; G.v2 = 1; G.starter = 1; ch = true;     // 26.11: порожній пристрій — eqAt 0, щоб не «зняти» обладнання на інших
    }
    /* 30.11.2026: нова епоха «Сталої» — рівні з нуля (досвід з 1.12), обладнання знято; старі предмети лишаються в даних, але їх нема серед нових (RELICS) */
    if (!G.s2) { G.s2 = 1; G.lv = 1; G.ri = 0; G.eq = []; G.eqAt = Date.now(); G.starter = 1; ch = true; }
    if (!G.starter) { G.starter = 1; const r = grant("ring", "зарахування до екіпажу"); if (r) reveals.push(Object.assign(r, { why: "Дар Командора Сольвейг — на початок польоту" })); ch = true; }
    ledger().forEach((x) => {
      if (G.proc[x.id] || x.id.startsWith("vl:")) return;               // рядок Імпульсу — без бонусів обладнання й благословень (лише відсоток від уже нарахованого)
      G.proc[x.id] = 1; ch = true;
      const cat = CAT[x.id.split(":")[0]], pct = bonusOf("gold", cat);
      /* 31.12.2026: дробова частка — шансом (однаковим на всіх пристроях), а не заокругленням: +20 % від чистого дня протоколу (1 кредит) завжди давало 0 */
      if (pct > 0) G.bon["rb:" + x.id] = Math.floor(x.g * pct + 1e-9 + roll("rb" + x.id));                                     // бонус активних реліквій
      if ((cat === "day" && x.id.startsWith("pd:")) || cat === "quest") {
        if (roll("bless" + x.id) < BLESS + bonusOf("luck")) { G.bon["bl:" + x.id] = x.g; reveals.push({ bless: true, g: x.g, why: x.why }); }   // благословення: кредити ×2
      }
      if (cat === "quest") {
        const q = Q.list.find((y) => "q:" + y.id === x.id);
        if (q && q.st === "done" && (q.chest || roll("chest" + x.id) < CHEST_Q)) freeChest("q:" + q.id, `За місію «${q.t}»`, q.chest ? "Контейнер за місію" : "Несподіваний контейнер", !!q.chest);
        if (q && q.st === "done" && roll("tok" + x.id) < (TOKEN_Q[q.rar] || 0)) {        // зрідка — жетон чи еліксир (той самий на всіх пристроях)
          const y = roll("tokk" + x.id), t = y < 0.3 ? "reroll" : y < 0.6 ? "extend" : y < 0.75 ? "breath" : y < 0.9 ? "rest" : "elixir";
          if (t === "elixir") G.elix = Object.assign({}, G.elix, { [addDay(today(), 1)]: Date.now() }); else G.tk["qt:" + x.id] = { kind: t, d: 1, at: Date.now() };
          reveals.push({ loot: { kind: "token", t }, kicker: `За місію «${q.t}»` });
        }
        if (q && q.st === "done" && roll("win" + x.id) < (WIN_Q[q.rar] || 0)) { G.tk["qw:" + x.id] = { kind: "win", d: 1, at: Date.now() }; reveals.push({ loot: { kind: "token", t: "win" }, kicker: `За місію «${q.t}»` }); }
        if (q && q.st === "done" && roll("relic" + x.id) < (DROP[q.rar] || 0)) { const id = randomRelic(q.rar, "pick" + x.id); if (id) { const r = grant(id, `місія «${q.t}»`); if (r) reveals.push(Object.assign(r, { why: `За місію «${q.t}»` })); } }
      }
    });
    /* Імпульс — віхи ланцюга: 10 — контейнер Інтенданта, 25 — обладнання до легендарного, 50 і 80 — до міфічного (кожна — раз) */
    { const vn = Dy.valor ? Dy.valor(today()) : 0;
      [[10, "chest"], [25, "legend"], [50, "myth"], [80, "myth"]].forEach(([m, w]) => {
        if (vn < m || G.proc["valor:" + m]) return; G.proc["valor:" + m] = today(); ch = true;
        if (w === "chest") freeChest("valor:10", "Імпульс — десять днів поспіль", "Контейнер Імпульсу", true);
        else { const id = randomRelic(w, "valor" + m, m >= 50 ? "legend" : "rare"); if (id) { const r = grant(id, `Імпульс ${m}`); if (r) reveals.push(Object.assign(r, { why: `Імпульс — ${m} днів поспіль` })); } }
      }); }
    if (focusPay()) ch = true;
    secrets().forEach((id) => { const r = grant(id, "таємний подвиг"); if (r) reveals.push(Object.assign(r, { why: relic(id).hint })); ch = true; });
    /* церемонія рівня: жетон або контейнер, за нове звання — ще й обладнання (кредитів за рівень з 21.11 нема — ECON.lvGold = 0) */
    const lv = Dy.levelOf ? Dy.levelOf() : null;
    if (lv) {
      if (G.lv == null) { G.lv = lv.L; G.ri = lv.ri; ch = true; }
      else if (lv.L > G.lv) {
        for (let L = G.lv + 1; L <= lv.L; L++) {
          const g = window.ORDO_ECON && window.ORDO_ECON.lvGold ? window.ORDO_ECON.lvGold(L) : 100 + 20 * L; if (g) G.inc["s2lv:" + L] = { at: Date.now(), amt: g, why: `рівень ${L}` };
          const up = { level: L, rank: L === lv.L ? lv.rank.name : "", g, newRank: L === lv.L && lv.ri > (G.ri || 0), page: L <= 30 ? L : null };
          if (L % 2 === 1) { const kd = L % 4 === 1 ? "reroll" : "extend"; G.tk["s2lv:" + L] = { kind: kd, d: 1, at: Date.now() }; up.token = kd; } else up.lvChest = true;   // непарний — жетон, парний — контейнер
          if (up.newRank) { const id = randomRelic(lv.ri >= 6 ? "legend" : "rare", "rank" + lv.ri); if (id) { const r = grant(id, `звання «${lv.rank.name}»`); if (r && !r.dup) up.relic = id; } }
          reveals.push(up);
          if (up.lvChest) freeChest("s2lv:" + L, `За ${L}-й рівень`, "Контейнер рівня", true);
        }
        G.lv = lv.L; G.ri = lv.ri; ch = true;
      }
    }
    /* недільна контейнер: 5+ ідеальних днів за тиждень (пн–нд) — відкривається в неділю або пізніше */
    const pds = ledger().filter((x) => x.id.startsWith("pd:")).map((x) => x.d);
    G.wk = G.wk || {};
    for (let i = 0; i < 3; i++) {
      const sun = new Date(); sun.setDate(sun.getDate() - ((sun.getDay() + 7) % 7) - 7 * i); const sk = `${sun.getFullYear()}-${p2(sun.getMonth() + 1)}-${p2(sun.getDate())}`;
      const mon = new Date(sun); mon.setDate(sun.getDate() - 6); const mk = `${mon.getFullYear()}-${p2(mon.getMonth() + 1)}-${p2(mon.getDate())}`;
      if (sk > today() || sk < START || G.wk[sk]) continue;
      const n = pds.filter((d) => d >= mk && d <= sk).length; if (n < 5) continue;
      if (chestsWeek() >= CHEST_WEEK) continue;                 // цього тижня контейнерів уже досить — недільна почекає наступного
      G.wk[sk] = Date.now(); ch = true;
      const x = roll("wk" + sk), g = Math.min(CHEST_GOLD, 25 + Math.round(roll("wkg" + sk) * 8) + (n - 5) * 3);
      G.inc["wk:" + sk] = { at: Date.now(), amt: g, why: `недільний контейнер · ${n} ідеальних днів` };
      const loot = { weekChest: true, n, g };
      if (x < 0.4) { const rr = roll("wkr" + sk), id = randomRelic(rr < 0.03 ? "myth" : rr < 0.2 ? "legend" : rr < 0.55 ? "rare" : "common", "wkp" + sk); if (id) { const r = grant(id, "недільний контейнер"); if (r && !r.dup) loot.relic = id; } }
      else if (x < 0.7) { const t = roll("wkt" + sk) < 0.5 ? "reroll" : "extend"; G.tk["wk:" + sk] = { kind: t, d: 1, at: Date.now() }; loot.token = t; }
      reveals.push(loot);
    }
    if (ch) save();
    return ch;
  }

  /* --------------------------------------------------- біла картка: звірка з банком */
  const dayOf = (ms) => { const d = new Date(ms), p2 = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`; };
  /* поповнення білої, про які ще не спитали (не частіше ніж раз на 6 год, якщо відклав) */
  /* «звідки?» — лише про поповнення, не звʼязане з жодним виведенням (запізніле звʼязування від бази прибирає питання) */
  const unsealed = () => { const linked = new Set(Object.values(G.out).map((o) => o.tx).filter(Boolean));
    /* і не раніше ніж за 2 год після переказу: база за цей час звʼяже навіть виведення, натиснуте вже після переказу, — питання лише про справді незрозумілі гроші */
    return Object.entries(G.uns).filter(([id, u]) => u.st === "ask" && !linked.has(id) && Date.now() - (u.at || 0) > 2 * 3600e3 && Date.now() - (u.later || 0) > 6 * 3600e3).map(([id, u]) => Object.assign({ id }, u)).sort((a, b) => a.at - b.at); };
  function setUnsealed(id, st) { const u = G.uns[id]; if (!u) return; if (st === "later") u.later = Date.now(); else { u.st = st; u.ans = Date.now(); } save(); }
  function reconcile() {
    const W = T() && T().white && T().white(); if (!W) return false;
    let ch = false;
    const linked = new Set(Object.values(G.out).map((o) => o.tx).filter(Boolean));
    /* з 20.11.2026, коли увійшов у базу, «виведення ↔ поповнення» звіряє сама база (функція bank) — один раз і однаково для всіх пристроїв;
       тут — лише повернення кредитів за виведення, що за добу так і не прийшло */
    const CL = window.ORDO_CLOUD && window.ORDO_CLOUD.active();
    if (!CL) (W.in || []).filter((t) => t.t >= START_T && !linked.has(t.id) && !G.uns[t.id]).sort((a, b) => a.t - b.t).forEach((t) => {
      const amt = Math.round(t.a / 100);
      const ps = pickWhite(pending(), amt);
      if (ps) ps.forEach((p) => Object.assign(p, { st: "done", amt: ps.length > 1 ? p.amt : amt, tx: t.id, done: t.t * 1000 }));   // очікуване виведення прийшло (можна й іншою сумою; кілька — одним переказом)
      /* поповнення без виводу кредитів: 8.11 — стартові 10 000 (останні власні); далі — Скарбник спитає (кешаут покеру, повернення чи зрив Трюму) */
      else G.uns[t.id] = { at: t.t * 1000, amt, st: dayOf(t.t * 1000) === "2026-11-08" ? "seed" : "ask" };
      ch = true;
    });
    pending().forEach((p) => { if (Date.now() - p.at > 24 * 3600e3) { p.st = "cancel"; ch = true; } });   // доба без поповнення — кредити повертається
    if (ch) save();
    return ch;
  }

  /* ------------------------------------------------- жетони й бонуси квестів */
  const tokens = (kind) => Object.values(G.tk).filter((t) => t.kind === kind && fresh(t)).reduce((a, t) => a + t.d, 0);
  const relicLeft = (kind) => Math.max(0, actCap(kind) - usedOf(kind));      // скільки разів ще можна цього тижня (перекидання, рідкість) чи місяця (відстрочка)
  const can = (kind) => relicLeft(kind) > 0 || tokens(kind) > 0;
  /* звідки візьметься наступне перекидання / відстрочка — видно ще до натискання: реліквія (поки не вичерпано тижня / місяця), потім жетон */
  function srcInfo(kind) {
    const rs = owned().filter((r) => effects(r).some((b) => b.type === kind)), left = relicLeft(kind), tk = tokens(kind);
    return { relics: rs.map((r) => r.n), cap: actCap(kind), left, tk, from: left > 0 ? "relic" : tk > 0 ? "token" : null,
      per: kind === "extend" ? "цього місяця" : "цього тижня", renew: CD[kind] || CD.extend };
  }
  const actFrom = (kind) => owned().find((r) => { const c = cdOf(r); return c && c.type === kind && c.left > 0; }) || null;      // чий заряд піде наступним
  /* кнопка дії на місії (day.js gearHTML): обличчя предмета чи жетон, скільки лишилось; null — ні предмета, ні жетона */
  function act(kind) {
    const s = srcInfo(kind); if (!s.cap && !s.tk) return null;
    const r = actFrom(kind) || owned().find((x) => chargeOf(x, kind)), tok = s.from === "token" || !r; if (!tok) needFace(r);
    return { ok: !!s.from, face: tok ? tkIc(kind) : face(r, "ac-img"), n: tok ? "жетон" : r.n, rar: tok ? "common" : r.rar, left: tok ? s.tk : s.left, renew: s.renew };
  }
  const srcShort = (kind) => { const s = srcInfo(kind); return s.from === "relic" ? "обладнання" : s.from === "token" ? `жетон ×${s.tk}` : ""; };
  function srcLabel(kind) {
    const s = srcInfo(kind), nm = s.relics.map((n) => `«${n}»`).join(", ");
    if (s.from === "relic") return `Обладнання ${nm}: ще ${s.left} з ${s.cap} ${s.per}. Жетони не витрачаються.`;
    if (s.relics.length) return `Обладнання ${nm}: ${s.per} вже використано — знову ${s.renew}.${s.tk ? ` Зараз піде жетон (у тебе ${s.tk}).` : ""}`;
    return s.tk ? `Піде жетон (у тебе ${s.tk}).` : "";
  }
  /* повертає текст «чим заплачено» (truthy) або false; quiet — без власного тосту (викликач покаже його разом зі своїм) */
  function use(kind, quiet) {
    const w = { reroll: "перекидання", questUp: "вищу рідкість", rest: "день відпочинку", breath: "друге дихання" }[kind] || "відстрочку", s = srcInfo(kind); let m;
    if (s.left > 0) { const by = actFrom(kind); G.use["u" + Date.now().toString(36)] = { kind, per: perOf(kind), at: Date.now() };
      m = `«${esc(by ? by.n : s.relics[0])}»: ${w} використано${s.left > 1 ? ` · ще ${s.left - 1} ${s.per}` : ` · знову ${s.renew}`}`; }
    else if (s.tk > 0) { G.tk["t" + Date.now().toString(36)] = { kind, d: -1, at: Date.now() }; m = `Жетон: ${w} використано · лишилось ${s.tk - 1}`; }
    else return false;
    save(); if (!quiet) toast(`${tkIc(kind)} ${m}`); return m;
  }

  /* ----------------------------------------------------------------- відгук */
  function toast(html) { let el = $("dyToast"); if (!el) { el = document.createElement("div"); el.id = "dyToast"; document.body.appendChild(el); } el.className = "dy-toast dy-toast--gold"; el.innerHTML = html; void el.offsetWidth; el.classList.add("on"); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove("on"), 2600); }
  /* після дій «Дня»: обробити нове (бонуси, благословення, реліквії), показати приріст кредитів й відкриття */
  /* МАНЕВР (з 21.11.2026): квест-застава. Прийняв — заморожено V кредитів (G.out kind "stake", st "hold");
     виконав — застава вертається подвоєною (G.inc 2V) плюс звичайне кредити квесту; не виконав, відмовився — застава згоріла */
  function stake(q) {
    const V = (q && q.stake) | 0, k = "stake:" + (q && q.id);
    if (!V || G.out[k] || balance() < V) return false;
    G.out[k] = { kind: "stake", amt: V, st: "hold", at: Date.now(), q: q.id, item: `Застава: ${q.t}` }; save(); return true;
  }
  function settleStakes() {
    const Dy = DAY(); if (!Dy || !Dy._state) return;
    const QL = (Dy._state().Q || {}).list || []; let ch = false;
    Object.values(G.out).filter((o) => o.kind === "stake" && o.st === "hold").forEach((o) => {
      const q = QL.find((x) => x.id === o.q); if (!q || q.st === "active") return;
      if (q.st === "done") {
        G.inc["stake:" + o.q] = G.inc["stake:" + o.q] || { at: Date.now(), amt: o.amt * 2 + Math.round(o.amt * bonusOf("stakeWin")), why: `Маневр виграно: ${q.t}` }; o.st = "won";
        /* виграна маневр — 35 % на обладнання рідкості виклику */
        if (roll("stakeR" + o.q) < 0.35) { const id = randomRelic(q.rar, "stakeP" + o.q); if (id) { const r = grant(id, `маневр «${q.t}»`); if (r) reveals.push(Object.assign(r, { why: `За виграний Маневр «${q.t}»` })); } }
      }
      else { o.st = "lost"; setTimeout(() => toast(`${coin()} Застава ${fmtN(o.amt)} згоріла — «${esc(q.t)}»`), 2600); }
      o.end = Date.now(); ch = true;
    });
    if (ch) save();
  }
  function tick() {
    settleStakes();
    process();
    /* «+N кредитів» показуємо раз: позначка — у спільному стані (G.seenE), тож зароблене на телефоні не «приходить» удруге на компі */
    const e = earned(), seen = G.seenE ? G.seenE.v : LS.get("ordo.k.goldSeen", null), setSeen = () => { G.seenE = { v: e, at: Date.now() }; save(); };
    if (seen === null) setSeen();
    else if (e > seen) { setSeen(); if (!(window.ORDO_VAULT && window.ORDO_VAULT.hold && window.ORDO_VAULT.hold())) setTimeout(() => toast(`${coin()}<b>+${fmtN(e - seen)}</b> ${CRED(e - seen)}`), 1900); }
    else if (e < seen) setSeen();
    if (reveals.length) setTimeout(nextReveal, 3200);
  }

  /* ------------------------------------------------------------------ вигляд */
  const chip = () => `<span class="gd-chip">${coin()}<b>${fmtN(balance())}</b></span>`;
  /* 23.12.2026: старі підписи контейнерів у записах («зі контейнери», «недільна контейнер») — виправляємо на показі, дані не чіпаємо */
  const whyFix = (s) => s && String(s).replace("скарб зі контейнери", "скарб із контейнера").replace("зі контейнери", "з контейнера").replace("дарована контейнер", "дарований контейнер").replace("недільна контейнер", "недільний контейнер").replace(/^Маневр виграна:/, "Маневр виграно:");
  const bonusText = (b) => !b ? "" : b.type === "gold" ? `+${Math.round(b.v * 100)}% кредитів ${({ all: "за все", day: "за справи, ідеальні дні й доповіді", body: "за зал, кроки й ранні підйоми", quest: "за місії", vow: "за дні й віхи протоколів", goal: "за цілі місяця й року" })[b.src] || ""}`
    : b.type === "luck" ? `+${Math.round(b.v * 100)}% до шансу квантового стрибка` : b.type === "reroll" ? `перекинути місію, нову чи активну, ${b.v > 1 ? b.v + " рази" : "раз"} на тиждень` : b.type === "extend" ? `+1 доба до місії ${b.v > 1 ? b.v + " рази" : "раз"} на місяць`
    : b.type === "nightGuard" ? "після тривожної ночі ідеальний день прощає одну справу" : b.type === "chainGuard" ? `пропуск не рве ланцюжок справи — ${b.v > 1 ? b.v + " рази" : "раз"} на тиждень`
    : b.type === "questUp" ? "раз на тиждень — замінити місію на рідкість вищу" : b.type === "lohMul" ? `Тривожний протокол платить ${Math.round((0.5 + b.v) * 100)}% навіть без відновлення`
    : b.type === "rebirth" ? `Перезапуск ×${String(1.5 + b.v).replace(".", ",")}` : b.type === "chest" ? "контейнери щедріші: здобич частіше рідкісніша"
    : b.type === "valorGuard" ? `Імпульс: неідеальний день не забирає −10 — ${b.v > 1 ? b.v + " рази" : "раз"} на тиждень` : b.type === "valorCap" ? `стеля Імпульсу +${b.v} % (до ×${String((180 + b.v) / 100).replace(".", ",")})`
    : b.type === "focus" ? ({ clean: () => `покер: +${b.v} кредитів за добу від ${b.min} роздач без порушень BRM і стоп-лосу`, stop: () => `покер: +${b.v} кредитів, якщо після мінусової сесії того дня більше не сів`,
      steps: () => `кроки: +${b.v} ${CRED(b.v)} за кожну тисячу понад ${fmtN(b.from)}, до ${b.max} за добу`, odo: () => `кроки: +${b.v} кредитів за кожні ${fmtN(b.per)} пройдених у ньому`,
      gym: () => `спортвідсік: +${b.v} кредитів за добу з тренуванням`, pages: () => `читання: +${b.v} ${CRED(b.v)} за кожні ${b.per} сторінок, до ${b.max} за добу` }[b.k] || (() => ""))()
    : b.type === "stakeWin" ? `виграний Маневр: ще +${Math.round(b.v * 100)} % від застави`
    : b.type === "moveGuard" ? `ще ${b.v > 1 ? b.v + " переноси" : "один перенос"} на тиждень без втрати ідеального дня` : "";
  const fxText = (r) => effects(r).map(bonusText).filter(Boolean).join(" · ");
  /* арти реліквій: art/sealed/<хеш>.json (зашифровані, з непрозорими назвами — щоб і список файлів нічого не підказував);
     розшифровані кешуються на пристрої (Cache Storage), відсутні — не питаємо частіше ніж раз на 6 год */
  const ART = {};
  /* медалі-нагороди артом: Журнал просить ті, що на екрані; вантажаться у фоні й лягають у кеш (256 px — легкі) */
  /* будь-який арт за ключем «вид:id» (ach, rank, chron, shop, game, book, scene): екран просить — вантажиться у фоні, далі подія ordo-art */
  const WANT = new Set(); let wantT = null;
  const artKey = (key) => ART[key] || null;
  /* повторний запит — наверх черги: те, що екран показує зараз, вантажиться першим */
  function want(keys) { let n = 0; keys.forEach((k) => { if (k && !ART[k]) { if (WANT.has(k)) WANT.delete(k); else n++; WANT.add(k); } }); if (n) askArts(500); }
  function askArts(ms) { clearTimeout(wantT); const go = () => { if (artBusy) wantT = setTimeout(go, 800); else loadArts(); }; wantT = setTimeout(go, ms); }
  /* 30.11.2026: нова епоха — арти медалей, звань, хроніки, крамниці, сцен і обладнання в стилі «Сталої» (ключ «s2…»);
     медалі, отримані до 1.12 (Feats of Strength сезону Ордену), лишаються зі старим артом («ach0» → давній «ach») */
  const S2K = new Set(["ach", "rank", "chron", "shop", "scene", "relic"]);
  const pastAch = (id) => { const A = LS.get("ordo.ach", {}) || {}; return !!(A[id] && A[id] < "2026-12-01"); };
  const achArt = (id) => ART[(pastAch(id) ? "ach0:" : "ach:") + id] || null;
  const wantAch = (ids) => want(ids.map((id) => (pastAch(id) ? "ach0:" : "ach:") + id));
  const artName = (kind0, id) => { const kind = kind0 === "ach0" ? "ach" : S2K.has(kind0) ? "s2" + kind0 : kind0; let h = 2166136261; const av = ((window.ORDO_DATA || {}).ART_V || {})[kind0 + ":" + id], s = kind + ":" + id + (av ? "#" + av : ""); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16).padStart(8, "0"); };
  let artBusy = false, shopSeen = false;                          // shopSeen — крамницю відкривали: тягнемо арти предметів, що продаються
  const SCENES = ["chest", "chestc", "shop", "treasury", "levelup", "night", "weekchest", "fp", "fpx", "leap"];     // seal / sealx — ціла й розбита пломба присяги (з 24.11)
  const scene = (n) => ART["scene:" + n] || null;
  /* звідки арти: з бази (Storage, з 20.11.2026); без входу в базу — зашифровані файли приватного сховища на GitHub, як раніше */
  const CLA = () => window.ORDO_CLOUD && window.ORDO_CLOUD.active() && window.ORDO_CLOUD.artBlob ? window.ORDO_CLOUD : null;
  const artSrc = () => !!CLA();
  async function fetchArt(n) { const C = CLA(); return C ? C.artBlob(n) : undefined; }
  /* щойно намальоване (бібліотека): забути «не знайдено» й підтягнути знову */
  function artRetry(keys) { const miss = LS.get("ordo.k.artMiss", {}); keys.forEach((k) => { const i = k.indexOf(":"); delete miss[artName(k.slice(0, i), k.slice(i + 1))]; WANT.delete(k); }); LS.set("ordo.k.artMiss", miss); want(keys); }
  /* арт за запитом (ілюстрації моментів писаря): той самий кеш «ordo-art», що й для реліквій */
  async function artFor(kind, id) {
    const k = kind + ":" + id; if (ART[k]) return ART[k];
    const n = artName(kind, id), req = new Request(`${location.origin}/__art/${n}`);
    let cache = null, blob = null; try { cache = await caches.open("ordo-art"); const r = await cache.match(req); if (r) blob = await r.blob(); } catch (e) {}
    if (!blob) { try { blob = await fetchArt(n); } catch (e) {} if (blob && cache) { try { await cache.put(req, new Response(blob, { headers: { "Content-Type": blob.type } })); } catch (e) {} } }
    return blob ? (ART[k] = URL.createObjectURL(blob)) : null;
  }
  /* 1.01.2027: без звʼязку з базою — усе одно з кешу. Раніше старт (600 мс) випереджав вхід у базу, виходив ні з чим,
     і обладнання в місіях стояло самоцвітами, доки не відкриєш Трюм. Мережеве — коли база озветься (ordo-cloud-on) */
  let faceAt = 0;
  const needFace = (r) => { if (!ART[r.id] && Date.now() - faceAt > 20e3) { faceAt = Date.now(); askArts(300); } };      // екран показує предмет без арту
  async function loadArts() {
    if (artBusy) return;
    const want = relics().filter((r) => !ART[r.id] && (G.own[r.id] || (shopSeen && showcase().includes(r)))).map((r) => r.id).map((id) => ["relic", id]).concat(SCENES.filter((x) => !ART["scene:" + x]).map((x) => ["scene", x]))
      .concat([...WANT].filter((k) => !ART[k]).map((k) => [k.slice(0, k.indexOf(":")), k.slice(k.indexOf(":") + 1)]));
    if (!want.length) return;
    artBusy = true; let ch = false;
    const notify = () => {
      const A = API(); if (want.some(([k]) => k !== "relic" && k !== "scene") && A.tab && A.tab() === "stats" && A.renderStats) A.renderStats(); if (A.tab && A.tab() === "medals" && DAY() && DAY().renderMedals) DAY().renderMedals(); try { window.dispatchEvent(new Event("ordo-art")); } catch (e) {}
      if (el && el.classList.contains("open") && mode === "shop") render("shop");
      { const lp = el && el.classList.contains("open") && el.querySelector(".gd-leap:not(.has-art)"); if (lp && scene("leap")) { lp.classList.add("has-art"); lp.insertAdjacentHTML("afterbegin", `<img src="${scene("leap")}" alt="">`); } }
      swapFaces(); refreshViews(); if (el && el.classList.contains("open") && mode === "relic") { const t = el.querySelector("[data-rleq]"); if (t) render("relic", t.dataset.rleq); }
    };
    try {
      let cache = null; try { cache = await caches.open("ordo-art"); } catch (e) {}
      const miss = LS.get("ordo.k.artMiss", {}), reqOf = (n) => new Request(`${location.origin}/__art/${n}`);
      const items = want.map(([kind, id0]) => ({ id: kind === "relic" ? id0 : kind + ":" + id0, n: artName(kind, id0) }));
      /* 1) з кешу — усе разом і одразу на екран */
      const hits = await Promise.all(items.map(async (it) => { if (!cache) return null; try { const r = await cache.match(reqOf(it.n)); return r ? await r.blob() : null; } catch (e) { return null; } }));
      items.forEach((it, i) => { if (hits[i]) { ART[it.id] = URL.createObjectURL(hits[i]); ch = true; } });
      if (ch) notify();
      /* 2) чого нема — зі сховища, по чотири паралельно, і в кеш; що екран попросить тим часом — на початок черги */
      if (!artSrc()) return;
      const net = items.filter((it, i) => !hits[i] && !(miss[it.n] && Date.now() - miss[it.n] < 1800e3));
      const seen = new Set(items.map((it) => it.id)); let got = false, shown = Date.now();
      /* наступна — реліквія, далі те, що екран попросив найостанніше (порядок WANT живий: want() піднімає ключ наверх) */
      const next = () => {
        [...WANT].filter((k) => !ART[k] && !seen.has(k)).forEach((k) => { seen.add(k); net.push({ id: k, n: artName(k.slice(0, k.indexOf(":")), k.slice(k.indexOf(":") + 1)), late: 1 }); });
        if (!net.length) return null;
        const order = [...WANT], rank = (it) => it.id.indexOf(":") < 0 ? 1e9 : order.indexOf(it.id);
        let bi = 0; net.forEach((it, j) => { if (rank(it) > rank(net[bi])) bi = j; }); return net.splice(bi, 1)[0];
      };
      const worker = async () => { for (let it = next(); it; it = next()) { let blob;
        if (it.late && cache) { try { const r = await cache.match(reqOf(it.n)); if (r) blob = await r.blob(); } catch (e) {} }
        if (!blob && !(it.late && miss[it.n] && Date.now() - miss[it.n] < 1800e3)) {
          try { blob = await fetchArt(it.n); } catch (e) {}
          if (blob) { delete miss[it.n]; if (cache) { try { await cache.put(reqOf(it.n), new Response(blob, { headers: { "Content-Type": blob.type } })); } catch (e) {} } } else if (blob === null) miss[it.n] = Date.now();
        }
        if (blob) { ART[it.id] = URL.createObjectURL(blob); got = true; if (Date.now() - shown > 800) { shown = Date.now(); notify(); } }     // показуємо поступово, не чекаючи всієї черги
      } };
      await Promise.all([0, 1, 2, 3].map(worker));
      LS.set("ordo.k.artMiss", miss);
      if (got) { ch = true; notify(); }
    } finally { artBusy = false; }
    if (ch && Object.keys(G.own).some((id) => !ART[id] && relic(id))) setTimeout(loadArts, 300);     // реліквія, що зʼявилась посеред завантаження, — наступним колом
  }
  const face = (r, cls) => ART[r.id] ? `<img class="rl-img${cls ? " " + cls : ""}" src="${ART[r.id]}" alt="">` : gem(r.rar, cls).replace("<svg ", `<svg data-rlf="${r.id}" data-rlc="${cls || ""}" `);
  /* арт, що доїхав, коли вікно вже відкрите (контейнер, здобич, новий предмет), — підставляємо на місце самоцвіта (з 24.11.2026) */
  const swapFaces = () => document.querySelectorAll("svg[data-rlf]").forEach((n) => { const id = n.dataset.rlf; if (!ART[id]) return;
    const im = document.createElement("img"); im.className = "rl-img" + (n.dataset.rlc ? " " + n.dataset.rlc : ""); im.src = ART[id]; im.alt = ""; n.replaceWith(im); });
  function html() {
    reconcile(); process(); setTimeout(loadArts, 50);
    const b = balance(), L = ledger(), mk = today().slice(0, 7);
    let month = L.filter((x) => x.d.startsWith(mk)).reduce((a, x) => a + x.g, 0) + Object.entries(G.bon).filter(([k]) => { const id = k.replace(/^(rb|bl):/, ""); const x = L.find((y) => y.id === id); return x && x.d.startsWith(mk); }).reduce((a, [, v]) => a + v, 0);
    const inMk = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}` === mk; };
    month += Object.values(G.inc).filter((v) => fresh(v) && inMk(v.at)).reduce((a, v) => a + (v.amt || 0), 0);   // рівні, контейнери, недільна контейнер, переплавлене — теж заробіток місяця
    const W = T() && T().white && T().white(), pd = pending();
    const full = L.map((x) => ({ d: x.d, t: x.why, g: x.g + (G.bon["rb:" + x.id] || 0) + (G.bon["bl:" + x.id] || 0), bl: !!G.bon["bl:" + x.id] }));
    const small = {}; full.filter((x) => x.g < 10 && !x.bl).forEach((x) => { const o = small[x.d] = small[x.d] || { d: x.d, t: "справи й протоколи дня", g: 0, n: 0 }; o.g += x.g; o.n++; });
    const feed = full.filter((x) => x.g >= 10 || x.bl).concat(Object.values(small))
      .concat(Object.entries(G.inc).filter(([, v]) => fresh(v)).map(([, v]) => ({ d: dayOf(v.at), t: v.why, g: v.amt })))
      .sort((a, c) => (c.d > a.d ? 1 : c.d < a.d ? -1 : 0)).slice(0, 5);
    const outs = Object.entries(G.out).map(([id, o]) => Object.assign({ id }, o)).filter((o) => live(o) && fresh(o)).sort((a, c) => c.at - a.at).slice(0, 4);
    const cashM = Object.values(G.out).filter((o) => o.kind === "cash" && live(o) && inMk(o.at)).reduce((a, o) => a + o.amt, 0);
    const tkR = tokens("reroll"), tkE = tokens("extend"), tkW = tokens("win");
    let h = `<section class="st-sec gd"><div class="st-h">Кредити корабля</div>${scene("treasury") ? `<img class="gd-scene" src="${scene("treasury")}" alt="">` : ""}
      <div class="gd-big">${coin("gd-coin--big")}<b>${fmtN(Math.abs(b))}</b><span>${b < 0 ? "кредитів боргу" : "кредитів"}</span></div>
      ${b < 0 ? `<p class="gd-wait">на білу картку прийшло більше, ніж зароблено, — борг закриється наступними кредитами</p>` : ""}
      <div class="tr-row"><span>цього місяця зароблено <b>${fmtN(month)}</b></span>${W && W.bal != null ? `<span>біла картка <b>${fmtN(W.bal / 100)} ₴</b></span>` : ""}${cashM ? `<span>готівкою цього місяця <b>${fmtN(cashM)} ₴</b></span>` : ""}</div>
      ${pd.length ? `<p class="gd-wait">в дорозі на білу картку — <b>${fmtN(pd.reduce((a, p) => a + p.amt, 0))} ₴</b> · чекаю на поповнення у виписці</p>` : ""}
      ${tkR || tkE || tkW ? `<div class="gd-tks">${tkR ? `<span>${tkIc("reroll")}перекидання <b>${tkR}</b></span>` : ""}${tkE ? `<span>${tkIc("extend")}відстрочки <b>${tkE}</b></span>` : ""}${tkW ? `<button type="button" class="gd-win ${winReady() ? "is-ready" : "is-cd"}" data-gd="win">${tkIc("win")}<span>запасний ілюмінатор${tkW > 1 ? ` <b>${tkW}</b>` : ""}<em class="rl-cdt">${winReady() ? "готовий · додати вікно" : "знову з 1-го числа"}</em></span></button>` : ""}</div>` : ""}
      <div class="dy-acts gd-acts"><button type="button" class="btn btn--gold" data-gd="shop">Крамниця Інтенданта</button><button type="button" class="btn btn--line" data-gd="out" ${b > 0 ? "" : "disabled"}>Вивести кредити</button></div>
      <button type="button" class="gd-sync" data-gd="sync" ${syncing ? "disabled" : ""}>${syncing ? "оновлюю виписку… (до хвилини)" : `↻ оновити виписку${T() && T().at ? ` · ${(() => { const B = LS.get("ordo.k.bank", {}); return B && B.at ? new Date(B.at).toLocaleTimeString("uk-UA", { hour: "2-digit", minute: "2-digit" }) : ""; })()}` : ""}`}</button>
      ${feed.length ? `<div class="st-h st-h--sub">Нещодавно</div><ul class="tr-top gd-list">${feed.map((x) => `<li><span>${x.bl ? "✦ " : ""}${esc(x.t)}</span><b>+${fmtN(x.g)}</b></li>`).join("")}</ul>` : ""}
      <button type="button" class="gd-sync gd-histbtn" data-gd="hist">уся історія кредитів ›</button>
      ${outs.length ? `<div class="st-h st-h--sub">Виведено й витрачено</div><ul class="tr-top gd-list">${outs.map((o) => `<li><span>${o.kind === "white" ? (o.st === "pending" ? "на білу картку · чекаю" : "на білу картку") : o.kind === "cash" ? cashWhat(o) : esc(o.item || "крамниця")}</span><b>−${fmtN(o.amt)}</b>${canUndo(o) ? `<button type="button" class="nw-ops__x${armOut === o.id ? " is-arm" : ""}" data-gdx="${o.id}" aria-label="скасувати вивід">${armOut === o.id ? "скасувати?" : "✕"}</button>` : ""}</li>`).join("")}</ul>` : ""}
      <p class="tr-at">кредити — за ідеальні доби, місії, віхи протоколів, цілі, зал. 1 кредит = 1 ₴ — на білій картці чи готівкою</p></section>`;
    if (relics().length) {
      const own = relics().filter((r) => G.own[r.id]);
      h += `<section class="st-sec rl"><div class="st-h">Обладнання</div>
        <div class="rl-slots rl-slots--5">${SLOTS().map((s) => { const r = inSlot(s.id); return r ? `<button type="button" class="rl-slot is-on rl--${r.rar}${cdCls(r)}" data-rl="${r.id}"><em class="rl-sn">${esc(s.n)}</em>${face(r)}<b>${esc(r.n)}</b><span>${esc(fxText(r))}${cdText(r)}${focusText(r)}</span></button>` : `<div class="rl-slot"><em class="rl-sn">${esc(s.n)}</em><i>порожньо</i></div>`; }).join("")}</div>
        <div class="st-h st-h--sub">Колекція <em>${own.length} / ${relics().length}</em></div>
        ${own.some(cdOf) ? `<p class="rl-key"><span class="is-ready">дія готова, без вдягання</span><span class="is-cd">перезаряджається</span></p>` : ""}
        ${SLOTS().map((s) => { const L = relics().filter((r) => slotOf(r) === s.id); return `<div class="rl-gh">${esc(s.n)}</div><div class="rl-grid">${L.map((r) => G.own[r.id] ? `<button type="button" class="rl-cell rl--${r.rar}${G.eq.includes(r.id) ? " is-eq" : ""}${cdCls(r)}" data-rl="${r.id}" title="${esc(r.n)}${cdCls(r) ? (cdOf(r).left > 0 ? " · готове" : ` · знову ${cdOf(r).renew}`) : ""}">${face(r)}</button>`
          : `<button type="button" class="rl-cell is-locked rl--${r.rar}" data-rlx="${r.id}" title="${r.secret ? "таємне" : "ще не знайдене"}"><span>${r.secret ? "?" : ""}</span></button>`).join("")}</div>`; }).join("")}
        <p class="tr-at">обладнання випадає за місії, з контейнерів і за таємні подвиги. По одному предмету в кожному слоті</p></section>`;
    }
    return h;
  }

  /* ------------------------------------------------------------- аркуші */
  let el = null, amt = 0, polls = [], mode = "", lastCash = "", armOut = "";
  function sheet() {
    if (el) return el;
    el = document.createElement("div"); el.className = "sheet dsheet gd-sheet"; el.id = "gdSheet"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true");
    document.body.appendChild(el);
    el.addEventListener("click", onSheet);
    el.addEventListener("input", (e) => { if (e.target.id === "gdAmt") { amt = Math.max(0, Math.floor(+e.target.value.replace(/\D/g, "") || 0)); const ok = $("gdOk"); if (ok) ok.disabled = !(amt > 0 && amt <= balance()); const n = $("gdCash"); if (n) n.innerHTML = cashNote(wayOf().src); } });
    el.addEventListener("change", (e) => { const n = e.target.name; if (n !== "gdTo" && n !== "gdSrc") return;
      LS.set(CASHOUT, Object.assign(wayOf(), n === "gdTo" ? { to: e.target.value } : { src: e.target.value }));
      const w = wayOf(); if (w.to === "cash" && w.src !== "home" && amt >= 100) amt -= amt % 100;               // банкомат видає сотнями
      render("out"); });
    const A = API(); if (A.dragDismiss) A.dragDismiss(el, { target: () => el, close, follow: A.scrimFollow, scroller: () => el, can: (e) => e.target.tagName !== "INPUT" });
    return el;
  }
  function show(m, arg) {
    sheet(); mode = m; render(m, arg);
    const sc = $("scrim"); if (sc) { sc.classList.add("open"); sc.onclick = () => { close(); sc.onclick = null; }; }
    requestAnimationFrame(() => el.classList.add("open"));
    fx("open");
  }
  function close() { if (!el) return; armId = null; clearTimeout(armT); el.classList.remove("open"); const sc = $("scrim"); if (sc && !document.querySelector(".sheet.open")) sc.classList.remove("open"); refreshViews(); if (reveals.length) setTimeout(nextReveal, 600); }
  const grip = `<div class="sheet__grip"></div>`;
  /* повна історія кредитів: кожен запис книги досвіду з кредитами (з бонусами обладнання й благословення), надходження (рівні, контейнери, медалі,
     переплавлене, недільна контейнер) і витрати (вивід на білу, крамниця). Нічого не групується — щоб без плутанини, звідки кожна монета */
  const KIND = { pd: "ідеальний день", pw: "ідеальний тиждень", gy: "зал", jr: "доповідь", st: "10 000 кроків", er: "ранній підйом", sl: "сон", nw: "нічна вахта", rt: "повернення", hl: "герметизація",
    t: "справа дня", vl: "імпульс", v: "чистий день протоколу", a: "медаль", mo: "слово офіцера", g: "ціль", gm: "ревю", vm: "віха протоколу", q: "місія" };
  function history() {
    const rows = [];
    ledger().forEach((x) => {
      const p = x.id.split(":")[0], rb = G.bon["rb:" + x.id] || 0, bl = G.bon["bl:" + x.id] || 0, e = ((DAY() && DAY()._state && DAY()._state().X.e) || {})[x.id] || {};
      rows.push({ d: x.d, at: e.at || 0, g: x.g + (typeof rb === "number" ? rb : rb.amt || 0) + (typeof bl === "number" ? bl : bl.amt || 0), k: KIND[p] || "інше", t: x.why || KIND[p] || x.id,
        x: [e.mul && e.mul !== 1 ? (e.mul < 1 ? `Тривожний протокол ×${e.mul}` : `Перезапуск ×${e.mul}`) : "", x.id.startsWith("vl:") ? "бонус дня" : "", rb ? "обладнання" : "", bl ? "квантовий стрибок" : ""].filter(Boolean).join(" · ") });
    });
    Object.entries(G.inc).filter(([, v]) => fresh(v)).forEach(([k, v]) => rows.push({ d: new Date(v.at).toLocaleDateString("sv-SE"), at: v.at, g: v.amt || 0, k: (k.startsWith("lv:") || k.startsWith("s2lv:")) ? "рівень" : k.startsWith("stake:") ? "маневр" : k.startsWith("dup:") ? "переплавлено" : k.startsWith("fo:") ? "обладнання під акцент" : k.startsWith("wk:") ? "недільний контейнер" : "контейнер", t: whyFix(v.why) || k, x: "" }));
    Object.values(G.out).filter((o) => live(o) && fresh(o)).forEach((o) => rows.push({ d: new Date(o.at).toLocaleDateString("sv-SE"), at: o.at, g: -o.amt, k: o.kind === "white" || o.kind === "cash" ? "вивід" : o.kind === "stake" ? (o.st === "lost" ? "застава згоріла" : o.st === "won" ? "застава" : "застава · чекає") : "крамниця",
      t: o.kind === "white" ? (o.st === "pending" ? "на білу картку · чекаю виписку" : "на білу картку") : o.kind === "cash" ? cashWhat(o) : (o.item || "покупка"), x: "" }));
    return rows.filter((r) => r.g).sort((a, c) => (c.d > a.d ? 1 : c.d < a.d ? -1 : (c.at || 0) - (a.at || 0)));
  }
  /* що станеться з готівкою в Трюмі — під вибором, оновлюється, поки вводиш суму */
  function cashNote(src) {
    const c = cashBal(), kr = (k) => `${fmtN(Math.round(k / 100))} ₴`;
    if (src === "home") return `У Трюмі готівкою записано <b>${kr(c)}</b>. Ця сума вже твоя на забаганки; залишок зменшиш, коли запишеш «витратив».${amt * 100 > c ? " <i>Записано менше, ніж виводиш, — онови залишок, якщо грошей більше.</i>" : ""}`;
    return `Зніми рівно <b>${fmtN(amt)} ₴</b> з монобанку: готівка в Трюмі стане <b>${kr(c + amt * 100)}</b>, а зняття не піде у витрати.${amt % 100 ? " <i>Банкомат видає сотнями — краще кругла сума.</i>" : ""}`;
  }
  /* ВІТРИНА ТИЖНЯ (31.12.2026, Андрій: «лише до 3 штук, і асортимент мінятиметься щотижня… може бути 1 предмет, може 3 максимум, легендарні і міфічні рідше»): з понеділка по неділю
     1–3 предмети з усього обладнання, крім таємних (ті — лише за подвиги). Черга тижня — від ключа тижня, однакова на всіх пристроях; наявне пропускаємо, куплене цього тижня тримає
     своє місце (нового замість нього нема). Решта випадає з місій і контейнерів за шансами рідкості */
  const PRICE = { common: 60, rare: 120, legend: 220, myth: 700 }, SHOW_W = { common: 5, rare: 5, legend: 1, myth: 0.25 };      // ціна — вище за переплавку дубліката; вага — шанс одного предмета
  const boughtWk = (id, wk) => Object.values(G.out).some((o) => o.kind === "shop" && o.rl === id && live(o) && weekKey(new Date(o.at).toLocaleDateString("sv-SE")) === wk);
  function showcase(d) {
    const wk = weekKey(d || today()), x = roll(`${wk}|скільки`), n = x < 0.35 ? 1 : x < 0.75 ? 2 : 3;
    /* предмети кожної рідкості діляться на дві половини, що чергуються: той самий предмет не стоїть два тижні поспіль (не залежить від того, що вже маєш, тож вітрина не «перестрибує» посеред тижня) */
    const half = Math.round((Date.parse((d || today()) + "T00:00:00Z") - 4 * 864e5) / 864e5 / 7 - 0.4999), nth = {};
    const q = relics().filter((r) => !r.secret).map((r) => { const i = nth[r.rar] = (nth[r.rar] || 0) + 1; return { r, on: (i + half) % 2 === 0, k: Math.pow(roll(`${wk}|${r.id}|вітрина`) + 1e-5, 1 / (SHOW_W[r.rar] || 1)) }; }).sort((a, b) => b.k - a.k || (a.r.id < b.r.id ? -1 : 1));
    const free = q.filter(({ r }) => !G.own[r.id] || boughtWk(r.id, wk)), now = free.filter((y) => y.on); let top = 0;      // легендарний чи міфічний — не більше одного на тиждень
    return (now.length ? now : free).map((y) => y.r).filter((r) => (r.rar !== "legend" && r.rar !== "myth") || !top++).slice(0, n);
  }
  const nextMon = () => addDay(today(), 7 - ((new Date().getDay() + 6) % 7));
  const showHTML = (b) => { const L = showcase(), mon = new Date(nextMon() + "T12:00:00").toLocaleDateString("uk-UA", { day: "numeric", month: "long" });
    return `<div class="st-h st-h--sub">Вітрина тижня</div><p class="dy-note">Новий асортимент — у понеділок, ${mon}. Решта обладнання випадає з місій і контейнерів.</p>
        <ul class="gd-shop gd-shop--rl">${L.map((r) => { const mate = r.set && relics().find((x) => x.set === r.set && x.id !== r.id), pr = PRICE[r.rar];
          return `<li class="rl--${r.rar}"><button type="button" class="gd-rl" data-rl2="${r.id}" aria-label="${esc(r.n)}">${face(r)}</button><div><b>${esc(r.n)}</b><span>${esc(fxText(r))}${mate ? ` · пара з «${esc(mate.n)}» ×1,5` : ""}</span></div>${G.own[r.id] ? `<button type="button" class="btn btn--line" disabled>✓ є</button>`
            : armId === r.id ? `<button type="button" class="btn btn--gold gd-arm" data-rlbuy="${r.id}">Купити?</button>` : `<button type="button" class="btn btn--line${b < pr ? " is-off" : ""}" data-rlbuy="${r.id}">${coin()} ${pr}</button>`}</li>`; }).join("") || "<li><div><span>Усе обладнання вже твоє.</span></div></li>"}</ul>`; };
  function render(m, arg) {
    mode = m; const b = balance();
    if (m === "hist") {
      const rows = history(), days = []; rows.forEach((r) => { const l = days[days.length - 1]; if (l && l.d === r.d) l.r.push(r); else days.push({ d: r.d, r: [r] }); });
      const tot = (L) => L.reduce((a, r) => a + r.g, 0), plus = rows.filter((r) => r.g > 0), minus = rows.filter((r) => r.g < 0);
      const by = {}; plus.forEach((r) => { by[r.k] = (by[r.k] || 0) + r.g; });
      const dd = (d) => { const x = new Date(d + "T12:00:00"); return x.toLocaleDateString("uk-UA", { day: "numeric", month: "long", weekday: "short" }); };
      el.innerHTML = `${grip}<div class="gs-kicker">Кредити корабля</div><div class="sheet__title dy-sht">Історія кредитів</div>
        <p class="dy-note">Зараз ${coin()}<b>${fmtN(b)}</b> = зароблено <b>${fmtN(tot(plus))}</b> − виведено й витрачено <b>${fmtN(-tot(minus))}</b> (з ${dd(START)})</p>
        <div class="st-h st-h--sub">Звідки</div><ul class="tr-top gd-list">${Object.entries(by).sort((a, c) => c[1] - a[1]).map(([k, v]) => `<li><span>${esc(k)}</span><b>+${fmtN(v)}</b></li>`).join("")}</ul>
        ${days.map((D) => `<div class="st-h st-h--sub gd-hd"><span>${esc(dd(D.d))}</span><b class="${tot(D.r) < 0 ? "is-neg" : ""}">${tot(D.r) > 0 ? "+" : tot(D.r) < 0 ? "−" : ""}${fmtN(Math.abs(tot(D.r)))}</b></div>
          <ul class="tr-top gd-list gd-hist">${D.r.map((r) => `<li><span>${esc(r.t)}<em>${esc(r.k)}${r.x ? " · " + esc(r.x) : ""}</em></span><b class="${r.g < 0 ? "is-neg" : ""}">${r.g > 0 ? "+" : "−"}${fmtN(Math.abs(r.g))}</b></li>`).join("")}</ul>`).join("")}
        <button type="button" class="btn btn--ghost" data-gd="close">Закрити</button>`;
      return;
    }
    if (m === "sent") {
      el.innerHTML = `${grip}<div class="gs-kicker">Кредити корабля</div><div class="sheet__title dy-sht">Переведи ${fmtN(amt)} ₴ на білу картку</div>
        ${pending().length > 1 ? `<p class="dy-note">Разом у дорозі <b>${fmtN(pending().reduce((a, p) => a + p.amt, 0))} ₴</b> — можна одним переказом, Інтендант розбере.</p>` : ""}
        <p class="dy-note dy-note--t">У монобанку: з чорної картки на білу <b>…9467</b>. Кредити вже відкладено; щойно поповнення зʼявиться у виписці (зазвичай 1–2 хв), Інтендант закриє виведення. Не прийде за добу — кредити повернуться.</p>
        <a class="btn btn--gold" href="https://send.monobank.ua/">Відкрити монобанк</a><button type="button" class="btn btn--ghost" data-gd="close">Готово</button>`;
    } else if (m === "cashed") {
      const o = G.out[lastCash] || {}, c = cashBal();
      el.innerHTML = `${grip}<div class="gs-kicker">Кредити корабля</div><div class="sheet__title dy-sht">${fmtN(o.amt || amt)} ₴ готівкою — твої</div>
        <p class="dy-note dy-note--t">${o.src === "home" ? "Відклади їх зі своєї готівки. Залишок у Трюмі зменшиш, коли запишеш «витратив»." : `Зніми <b>${fmtN(o.amt || amt)} ₴</b> у банкоматі впродовж трьох діб. Готівка в Трюмі вже <b>${fmtN(Math.round(c / 100))} ₴</b>, саме зняття витратою не рахується.`} Забаганки за ці гроші — чесні, як з білої.</p>
        <button type="button" class="btn btn--gold" data-gd="close">Готово</button><button type="button" class="btn btn--ghost" data-gd="uncash">Скасувати вивід</button>`;
    } else if (m === "out") {
      const w = wayOf(), cash = w.to === "cash", atm = cash && w.src !== "home", hund = Math.floor(b / 100) * 100;
      amt = Math.min(b, amt || Math.min(atm && hund ? hund : b, 500));
      const top = atm && hund ? hund : b, seg = (n, v, on, t, sub) => `<label><input type="radio" name="${n}" value="${v}"${on ? " checked" : ""}><span>${t}${sub ? `<em>${sub}</em>` : ""}</span></label>`;
      el.innerHTML = `${grip}<div class="gs-kicker">Кредити корабля</div><div class="sheet__title dy-sht">Вивести кредити</div>
        <p class="dy-note">Є ${coin()}<b>${fmtN(b)}</b>. 1 кредит = 1 ₴.</p>
        <div class="nw-seg gd-way">${seg("gdTo", "white", !cash, "на білу картку")}${seg("gdTo", "cash", cash, "готівкою")}</div>
        <div class="dy-f dy-f--row"><label>Скільки</label><input class="dy-in dy-in--n" id="gdAmt" inputmode="numeric" value="${amt}"><span class="dy-unit">₴</span></div>
        <div class="dy-chips">${[100, 300, 500].filter((v) => v < top).map((v) => `<button type="button" data-gdv="${v}">${v}</button>`).join("")}<button type="button" data-gdv="${top}">${top < b ? "" : "усе · "}${fmtN(top)}</button></div>
        ${cash ? `<div class="nw-seg gd-way">${seg("gdSrc", "atm", atm, "зніму в банкоматі", "з монобанку")}${seg("gdSrc", "home", !atm, "візьму зі своєї", "вже маю готівкою")}</div><p class="dy-note" id="gdCash">${cashNote(w.src)}</p>` : ""}
        <button type="button" class="btn btn--gold" id="gdOk" data-gd="ok" ${amt > 0 ? "" : "disabled"}>Вивести ${coin()}</button><button type="button" class="btn btn--ghost" data-gd="close">Скасувати</button>`;
    } else if (m === "shop") {
      want(shopItems().map((it) => "shop:" + it.id)); if (!shopSeen) { shopSeen = true; setTimeout(loadArts, 50); }
      el.innerHTML = `${grip}<div class="gs-kicker">Крамниця Інтенданта</div>${ART["scene:shop"] ? `<img class="gd-scene" src="${ART["scene:shop"]}" alt="">` : ""}<div class="sheet__title dy-sht">«Чесно зароблене — чесно й витрачай»</div>
        <p class="dy-note">У тебе ${coin()}<b>${fmtN(b)}</b></p>
        ${showHTML(b)}
        <div class="st-h st-h--sub">Завжди є</div>
        <ul class="gd-shop">${shopItems().map((it) => { const lock = lockOf(it);
          return `<li class="${lock ? "is-lock" : ""}">${tkIc(it.id)}<div><b>${esc(it.n)}</b><span>${esc(lock || it.d)}</span></div>${boughtId === it.id ? `<button type="button" class="btn btn--line" disabled>✓ куплено</button>`
            : armId === it.id ? `<button type="button" class="btn btn--gold gd-arm" data-gdbuy="${it.id}">Купити?</button>`
            : `<button type="button" class="btn btn--line${lock || b < it.p ? " is-off" : ""}" data-gdbuy="${it.id}">${lock ? `<svg class="gd-lock"><use href="#i-lock"/></svg>` : `${coin()} ${it.p}`}</button>`}</li>`; }).join("")}</ul>
        <button type="button" class="btn btn--ghost" data-gd="close">Закрити</button>`;
    } else if (m === "win") {
      want(["shop:win"]); const p = plusNow(), rdy = winReady(), N = (x) => String(x).replace(".", ",");
      el.innerHTML = `${grip}<div class="gs-kicker">Обладнання корабля</div><div class="gd-tkbig">${tkIc("win", "gd-tk--big")}</div><div class="sheet__title dy-sht">Запасний ілюмінатор</div>
        ${rdy ? `<p class="rl-bonus">+1 вікно до кінця місяця</p><p class="dy-note dy-note--t">Обери протокол. Змінити вибір потім не можна, а невикористане вікно згорає з кінцем місяця. Уже записаний зрив воно не скасовує.</p>
          ${winVows().map((v) => { const i = API().winInfo(v), left = Math.max(0, Math.round((i.limit - i.used) * 100) / 100), on = armId === "win:" + v.id; return `<button type="button" class="btn ${on ? "btn--gold" : "btn--line"}" data-gdwin="${v.id}">${on ? `Точно «${esc(v.name)}»?` : `«${esc(v.name)}» · лишилось ${N(left)}/${i.limit}`}</button>`; }).join("")}
          <button type="button" class="btn btn--ghost" data-gd="close">Приберегти</button>`
        : `<p class="dy-note dy-note--t">${p ? `Цього місяця вікно вже додано до протоколу «${esc(vowName(p.v))}». Наступне — з 1-го числа.` : "У Трюмі його зараз нема: крамниця інтенданта або рідкісна знахідка за місію."}</p><button type="button" class="btn btn--gold" data-gd="close">Добре</button>`}`;
    } else if (m === "chest") {
      el.innerHTML = `${grip}<div class="gs-kicker">${esc((arg && arg.kicker) || "Контейнер Інтенданта")}</div><div class="gd-chest${ART["scene:chestc"] ? " has-art" : ""}">${ART["scene:chestc"] ? `<img src="${ART["scene:chestc"]}" alt=""><i class="gd-chest__light"></i>` : ""}<svg viewBox="0 0 64 64" aria-hidden="true"><path class="ch-b" d="M8 30h48v24H8z"/><path class="ch-l" d="M8 30c0-12 10-18 24-18s24 6 24 18z"/><path class="ch-s" d="M8 30h48M30 26h4v10h-4z"/></svg></div><p class="dy-note dy-note--t gd-chest__why">${esc((arg && arg.why) || "Інтендант відмикає замок…")}</p>`;
    } else if (m === "loot") {
      el.innerHTML = `${grip}<div class="gs-kicker">${esc(arg.kicker || "Контейнер Інтенданта")}</div>${lootHTML(arg)}<button type="button" class="btn btn--gold" data-gd="close">Забрати</button>${arg.t === "win" && winReady() ? `<button type="button" class="btn btn--line" data-gd="win">Додати вікно зараз</button>` : ""}`;
    } else if (m === "relic") {
      const r = relic(arg), on = G.eq.includes(r.id), cur = inSlot(slotOf(r)), sn = (SLOTS().find((x) => x.id === slotOf(r)) || {}).n || "";
      el.innerHTML = `${grip}<div class="gs-kicker rl-k--${r.rar}">${RN[r.rar]} · ${esc(sn.toLowerCase())}</div><div class="rl-big rl--${r.rar}">${face(r, "rl-face")}</div>
        <div class="sheet__title dy-sht">${esc(r.n)}</div>${effects(r).map((b) => `<p class="rl-bonus">${esc(bonusText(b))}</p>`).join("")}${cdNote(r)}${focusNote(r)}<p class="dy-note dy-note--t rl-lore">${esc(r.lore)}</p>
        ${cdOf(r) && cdOf(r).left > 0 ? `<button type="button" class="btn ${actOnly(r) ? "btn--gold" : "btn--line"}" data-gd="toq">До місій</button>` : ""}
        ${on ? `<button type="button" class="btn btn--line" data-rleq="${r.id}">Зняти</button>` : actOnly(r) ? "" : `<button type="button" class="btn btn--gold" data-rleq="${r.id}">${cur ? `Вдягнути замість «${esc(cur.n)}»` : "Вдягнути"}</button>`}
        <button type="button" class="btn btn--ghost" data-gd="close">Закрити</button>`;
    } else if (m === "peek") {                                    // предмет із крамниці, ще не куплений
      const r = relic(arg), mate = relics().find((x) => x.set && x.set === r.set && x.id !== r.id);
      el.innerHTML = `${grip}<div class="gs-kicker rl-k--${r.rar}">${RN[r.rar]} · ${esc(((SLOTS().find((x) => x.id === slotOf(r)) || {}).n || "").toLowerCase())}</div><div class="rl-big rl--${r.rar}">${face(r, "rl-face")}</div>
        <div class="sheet__title dy-sht">${esc(r.n)}</div>${effects(r).map((x) => `<p class="rl-bonus">${esc(bonusText(x))}</p>`).join("")}${actOnly(r) ? `<p class="dy-note">Діє прямо з Колекції, вдягати не треба.</p>` : ""}${mate ? `<p class="rl-bonus rl-pair">разом із «${esc(mate.n)}» — обидва ×1,5</p>` : ""}<p class="dy-note dy-note--t rl-lore">${esc(r.lore)}</p>
        <button type="button" class="btn btn--gold${b < PRICE[r.rar] ? " is-off" : ""}" data-rlbuy="${r.id}">${armId === r.id ? "Купити?" : `${coin()} ${PRICE[r.rar]}`}</button><button type="button" class="btn btn--ghost" data-gd="shop2">Назад до крамниці</button>`;
    } else if (m === "locked") {
      const r = relic(arg);
      el.innerHTML = `${grip}<div class="gs-kicker rl-k--${r.rar}">${RN_O(r.rar)} обладнання</div><div class="rl-big is-locked rl--${r.rar}"><span>?</span></div>
        <div class="sheet__title dy-sht">${r.secret ? "Засекречене обладнання" : "Ще не знайдене"}</div><p class="dy-note dy-note--t">${r.secret ? esc(r.hint) : "Випадає за місії або з контейнерів, зрідка зʼявляється на вітрині тижня в крамниці."}</p>
        <button type="button" class="btn btn--ghost" data-gd="close">Закрити</button>`;
    } else if (m === "reveal") {
      if (arg.level) { el.innerHTML = `${grip}<div class="gs-kicker">Церемонія корабля</div>${scene("levelup") ? `<img class="gd-scene gd-scene--tall" src="${scene("levelup")}" alt="">` : ""}
        <div class="lv-big">${arg.level}</div><div class="sheet__title dy-sht">${arg.newRank ? `Нове звання — «${esc(arg.rank)}»` : `Рівень ${arg.level}`}</div>
        <p class="dy-note dy-note--t">${arg.newRank ? "Рада екіпажу вписує нове звання в книгу корабля. Слово тримав — і слово тримає тебе." : "Корабель відзначає ще одну сходинку."}</p>
        ${arg.g ? `<div class="gd-big">${coin("gd-coin--big")}<b>+${fmtN(arg.g)}</b></div>` : ""}${arg.relic ? `<p class="rl-bonus">${arg.g ? "і " : ""}обладнання — <span class="rw rw--${relic(arg.relic).rar}">«${esc(relic(arg.relic).n)}»</span></p>` : ""}
        ${arg.token ? `<p class="rl-bonus">${arg.g || arg.relic ? "і " : ""}${tkIc(arg.token)} жетон ${arg.token === "reroll" ? "перекидання" : "відстрочки"}</p>` : arg.lvChest ? `<p class="rl-bonus">${arg.g || arg.relic ? "і " : ""}${tkIc("chest")} контейнер — відкриється слідом</p>` : ""}
        ${arg.newRank ? perkLine(rankIdx()) : ""}
        ${arg.page ? `<button type="button" class="btn btn--line" data-gd="chron" data-l="${arg.page}">Нова сторінка хроніки корабля</button>` : ""}
        <button type="button" class="btn btn--gold" data-gd="close">${arg.relic ? "Подивитися обладнання" : "Прийняти"}</button>`;
        if (arg.relic) reveals.unshift({ id: arg.relic, why: `За звання «${arg.rank}»` });
        return; }
      if (arg.weekChest) { el.innerHTML = `${grip}<div class="gs-kicker">Недільний контейнер</div>${scene("weekchest") ? `<img class="gd-scene gd-scene--tall" src="${scene("weekchest")}" alt="">` : ""}
        <div class="sheet__title dy-sht">${arg.n} ідеальних днів за тиждень</div><p class="dy-note dy-note--t">Інтендант сам приносить контейнер: «За такий тиждень — заслужено».</p>
        <div class="gd-big">${coin("gd-coin--big")}<b>+${fmtN(arg.g)}</b></div>${arg.relic ? `<p class="rl-bonus">і обладнання — <span class="rw rw--${relic(arg.relic).rar}">«${esc(relic(arg.relic).n)}»</span></p>` : arg.token ? `<p class="rl-bonus">і ${tkIc(arg.token)} жетон ${arg.token === "reroll" ? "перекидання" : "відстрочки"}</p>` : ""}
        <button type="button" class="btn btn--gold" data-gd="close">${arg.relic ? "Подивитися обладнання" : "Забрати"}</button>`;
        if (arg.relic) reveals.unshift({ id: arg.relic, why: "З недільного контейнера" });
        return; }
      if (arg.bless && arg.demo) el.innerHTML = `${grip}<div class="gs-kicker">Квантовий стрибок · показ</div>${leapHTML()}<div class="sheet__title dy-sht">Кредити ×2</div><p class="dy-note dy-note--t">Так виглядатиме квантовий стрибок, коли він випаде (шанс 5 % на місію чи ідеальну добу). Це лише показ — кредити не нараховано.</p><button type="button" class="btn btn--gold" data-gd="close">Ясно</button>`;
      else if (arg.bless) el.innerHTML = `${grip}<div class="gs-kicker">Квантовий стрибок</div>${leapHTML()}<div class="sheet__title dy-sht">Кредити ×2</div><p class="dy-note dy-note--t">«${esc(arg.why)}» — флуктуація на користь корабля, нагорода подвоїлась: <b>+${fmtN(arg.g)}</b> ${CRED(arg.g)} понад звичне.</p><button type="button" class="btn btn--gold" data-gd="close">Дякую</button>`;
      else if (arg.dup) el.innerHTML = `${grip}<div class="gs-kicker">Обладнання</div><div class="sheet__title dy-sht">${esc(relic(arg.id).n)} — уже є</div><p class="dy-note dy-note--t">Інтендант переплавив дублікат: <b>+${fmtN(arg.g)}</b> ${CRED(arg.g)}.</p><button type="button" class="btn btn--gold" data-gd="close">Добре</button>`;
      else { const r = relic(arg.id); el.innerHTML = `${grip}<div class="gs-kicker rl-k--${r.rar}">нове обладнання · ${RN[r.rar]}</div><div class="rl-big rl--${r.rar} is-new">${face(r, "rl-face")}</div>
        <div class="sheet__title dy-sht">${esc(r.n)}</div>${effects(r).map((b) => `<p class="rl-bonus">${esc(bonusText(b))}</p>`).join("")}<p class="dy-note dy-note--t rl-lore">${esc(r.lore)}</p>${arg.why ? `<p class="tr-at">${esc(arg.why)}</p>` : ""}
        <p class="dy-note">${actOnly(r) ? "Діє прямо з Колекції: кнопка — на самій місії." : G.eq.includes(r.id) ? "Слот був порожній — уже на тобі." : `Слот «${esc(((SLOTS().find((x) => x.id === slotOf(r)) || {}).n || "").toLowerCase())}» зайнятий — замінити можна у Трюмі.`}</p><button type="button" class="btn btn--gold" data-gd="close">Прийняти</button>`; }
    }
  }
  /* квантовий стрибок (7.12.2026): замість ромбика — сцена. Корабель «мерехтить» у варп-лініях, спалах — і кредит розщеплюється на два
     заплутані (гойдаються в протифазі, між ними хвиля). Тло — арт scene:leap (Gemini), без нього — глибокий космос */
  function leapHTML() {
    const C = (c) => `<g class="lp-c ${c}"><g class="lp-cb"><circle class="lp-cg" r="34"/><circle r="22"/><circle r="14.3"/><path d="M0-7.7v15.4M-5.5 0h11"/></g></g>`;
    const W = Array.from({ length: 18 }, (_, i) => { const a = i * 20 + (i % 3) * 7, r = Math.PI / 180, r0 = 26 + (i % 4) * 9, r1 = 150 + (i % 5) * 14;
      return `<line x1="${(160 + Math.cos(a * r) * r0).toFixed(1)}" y1="${(100 + Math.sin(a * r) * r0).toFixed(1)}" x2="${(160 + Math.cos(a * r) * r1).toFixed(1)}" y2="${(100 + Math.sin(a * r) * r1).toFixed(1)}" style="animation-delay:${(i % 6) * 0.05}s"/>`; }).join("");
    const S = Array.from({ length: 26 }, (_, i) => `<circle cx="${(i * 97) % 320}" cy="${(i * 61 + 17) % 200}" r="${i % 5 ? 0.7 : 1.2}" style="animation-delay:${(i % 7) * 0.4}s"/>`).join("");
    return `<div class="gd-leap${scene("leap") ? " has-art" : ""}" aria-hidden="true">${scene("leap") ? `<img src="${scene("leap")}" alt="">` : ""}
      <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice"><defs><radialGradient id="lpFl"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#8fd0ff" stop-opacity=".8"/><stop offset="1" stop-color="#4da3ff" stop-opacity="0"/></radialGradient></defs>
        <g class="lp-st">${S}</g><g class="lp-w">${W}</g><g class="lp-r"><circle cx="160" cy="100" r="30"/><circle cx="160" cy="100" r="30"/><circle cx="160" cy="100" r="30"/></g>
        <path class="lp-l" d="M127 100c8-10 14-10 22 0s14 10 22 0 14-10 22 0"/><g transform="translate(160 100)">${C("lp-c--b")}${C("lp-c--a")}</g><circle class="lp-f" cx="160" cy="100" r="130" fill="url(#lpFl)"/></svg><b class="gd-leap__x">×2</b></div>`;
  }
  const LR = { common: "звичайна", rare: "рідкісна", legend: "легендарна", myth: "міфічна", sing: "сингулярна" };
  const lootRar = (L) => L.kind === "relic" ? (relic(L.id) || {}).rar || "rare" : L.jack ? "myth" : L.t === "win" ? "legend" : L.kind === "token" ? "rare" : L.g >= 250 ? "legend" : L.g >= 150 ? "rare" : "common";
  function lootHTML(L) { const r = lootRar(L); return `<div class="gd-loot rar-${r}"><p class="gd-loot__k">${MK(esc(LR[r] + " здобич"))}</p>${lootBody(L)}</div>`; }
  function lootBody(L) {
    if (L.kind === "relic") { const r = relic(L.id); return `<div class="rl-big rl--${r.rar} is-new">${face(r, "rl-face")}</div><div class="sheet__title dy-sht">${esc(r.n)}</div><p class="rl-bonus">${MK(RN[r.rar])} · ${esc(((SLOTS().find((x) => x.id === slotOf(r)) || {}).n || "").toLowerCase())} · ${esc(fxText(r))}</p><p class="dy-note dy-note--t rl-lore">${esc(r.lore)}</p>`; }
    if (L.kind === "token") { const TK = { reroll: ["Жетон перекидання", "Наступну непотрібну місію можна буде замінити."], extend: ["Жетон відстрочки", "Будь-яка активна місія — на добу довше."],
        breath: ["Жетон «Друге дихання»", "Провалена місія — друга спроба: ще 2 доби, 85% мети."], rest: ["Пломба відпочинку", "Вчорашній пропуск повторюваної справи не порве ланцюжка."],
        elixir: ["Капсула перезапуску", "Уже діє: завтрашній ідеальний день — ×1,5 до нагороди."],
        win: ["Запасний ілюмінатор", "+1 вікно Раціону або Фільтра. Лежатиме у Трюмі, доки не додаси; діє до кінця того місяця, один на місяць."] }[L.t] || ["Жетон", ""];
      return `<div class="gd-tkbig">${tkIc(L.t, "gd-tk--big")}</div><div class="sheet__title dy-sht">${TK[0]}</div><p class="dy-note dy-note--t">${TK[1]}</p>`; }
    return `<div class="gd-big">${coin("gd-coin--big")}<b>+${fmtN(L.g)}</b></div><div class="sheet__title dy-sht">${L.jack ? "СКАРБ!" : L.g >= 250 ? "Щедрий контейнер" : "Кредити"}</div><p class="dy-note dy-note--t">${L.jack ? "Інтендант мовчки дивиться на контейнер. Таке трапляється раз на сотню." : "Інтендант перелічує кредити й киває."}</p>`;
  }
  /* контейнер: звичайний випадок (Math.random) — здобич записується в синхронізовану книгу */
  /* seed — для дарованих контейнерів (квест, сцена): та сама здобич на всіх пристроях; куплена — звичайний випадок */
  /* контейнери (з 8.11): головне — обладнання, далі жетони; кредити — лише переплавка дубліката чи дрібниця в дарованій.
     Жодних золотих джекпотів: кредити — це гривні, а контейнер не має бути рулеткою (Фортуна) */
  const CH_RAR = { paid: [0.45, 0.38, 0.14, 0.03], cmd: [0, 0.6, 0.32, 0.08], gift: [0.6, 0.3, 0.09, 0.01] }, RO = ["common", "rare", "legend", "myth"];
  function pickItem(R, rnd, tag) {
    const i = RO.indexOf(R), of = (r) => relics().filter((x) => !x.secret && !G.own[x.id] && x.rar === r);
    for (const j of [i, i + 1, i + 2, i + 3, i - 1, i - 2, i - 3]) { if (j < 0 || j > 3) continue; const P = of(RO[j]); if (P.length) return P[Math.floor(rnd(tag + j) * P.length) % P.length].id; }
    return null;
  }
  function openChest(seed, key, cmd) {
    const rnd = seed ? (s) => roll(seed + s) : () => Math.random(), x = rnd("x"), id = key || "c" + Date.now().toString(36);
    const kind = cmd ? "cmd" : seed ? "gift" : "paid", W = CH_RAR[kind].slice();
    for (let i = 0; i < bonusOf("chest"); i++) { W[0] *= 0.6; W[2] *= 1.5; W[3] *= 1.8; }       // щедріші контейнери: здобич частіше рідкісніша
    let r = rnd("r") * W.reduce((a, v) => a + v, 0), R = "common"; for (let j = 0; j < 4; j++) { r -= W[j]; if (r <= 0) { R = RO[j]; break; } }
    let L = null;
    if (x < (kind === "cmd" ? 1 : kind === "paid" ? 0.85 : 0.6)) { const rid = pickItem(R, rnd, "p"); if (rid) L = { kind: "relic", id: rid }; }
    if (!L) { const y = rnd("y"); L = kind === "gift" && y < 0.35 ? { kind: "gold", g: 15 + Math.floor(rnd("g") * (CHEST_GOLD - 14)) } : { kind: "token", t: y < 0.55 ? "reroll" : y < 0.85 ? "extend" : "breath" }; }
    if (L.kind === "gold") G.inc[id] = { at: Date.now(), amt: L.g, why: L.jack ? "скарб із контейнера" : seed ? "дарований контейнер" : "з контейнера Інтенданта" };
    if (L.kind === "token") G.tk[id] = { kind: L.t, d: 1, at: Date.now() };
    if (L.kind === "relic") { const r = grant(L.id, seed ? "дарований контейнер" : "контейнер Інтенданта", CHEST_GOLD); if (r && r.dup) L = { kind: "gold", g: r.g }; }
    save(); return L;
  }
  /* анімація контейнери: світиться білим і «розгоряється» до кольору здобичі (білий → жовтий → помаранчевий → фіолетовий) */
  let chestT = null, boughtAt = 0, boughtId = null, armId = null, armT = null;
  function chestPlay(L, o) {
    o = o || {}; clearTimeout(chestT);
    /* реліквія зі контейнери — арт тягнемо одразу, поки контейнер світиться; перед показом чекаємо його ще до ~8 с */
    const rid = L.kind === "relic" ? L.id : null; let waited = 0;
    if (rid && !ART[rid]) artFor("relic", rid).then((u) => { if (!u) return; ART[rid] = u;
      if (el && el.classList.contains("open") && mode === "loot" && el.querySelector(".rl-big svg")) render("loot", Object.assign({}, L, { kicker: o.kicker })); });
    const R = ["common", "rare", "legend", "myth"], top = Math.max(0, R.indexOf(lootRar(L))); let i = -1;
    const step = () => {
      const c = el && el.classList.contains("open") && el.querySelector(".gd-chest");
      if (!c) { reveals.unshift({ loot: L, kicker: o.kicker }); clearTimeout(revealT); revealT = setTimeout(nextReveal, 800); return; }                // закрили посеред відкриття — здобич покажемо пізніше
      if (i < top) { i++; R.forEach((x) => c.classList.remove("rar-" + x)); c.classList.add("is-glow", "rar-" + R[i]); c.style.animation = "none"; void c.offsetWidth; c.style.animation = "";
        const A = API(); if (A.FX && A.FX.buzz) A.FX.buzz(i >= 2 ? "medium" : "light"); chestT = setTimeout(step, i < top ? 1100 : 1700); return; }
      if (rid && !ART[rid] && waited++ < 8) { chestT = setTimeout(step, 1000); return; }
      render("loot", Object.assign({}, L, { kicker: o.kicker })); fx(top >= 2 ? "date" : "yes");
    };
    chestT = setTimeout(step, 900);
  }
  /* контейнери цього тижня (пн–нд): дарованим тепер пишемо час (раніше — 1, такі не рахуються), недільним — теж */
  function chestsWeek() {
    const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); const ws = d.getTime();
    const n = (o, pre) => Object.entries(o || {}).filter(([k, v]) => (!pre || k.startsWith(pre)) && typeof v === "number" && v >= ws).length;
    return n(G.proc, "chest:") + n(G.wk);
  }
  const chestOk = () => chestsWeek() < CHEST_WEEK;
  /* дарована контейнер (квест, сцена писаря, випадкова розмова): один раз на ключ, на всіх пристроях. Ліміт тижня вичерпано —
     обіцяна контейнер (рівень, квест писаря, дар офіцера: alt) стає жетоном, випадкова просто не випадає */
  function freeChest(key, why, kicker, alt) {
    if (G.proc["chest:" + key]) return false;
    if (!chestOk()) {
      G.proc["chest:" + key] = "cap";
      if (alt) { const t = roll("cap" + key) < 0.5 ? "reroll" : "extend"; G.tk["cap:" + key] = { kind: t, d: 1, at: Date.now() };
        reveals.push({ loot: { kind: "token", t }, kicker: `${why} · контейнерів цього тижня вже ${CHEST_WEEK}` }); setTimeout(nextReveal, 900); }
      save(); return !!alt;
    }
    G.proc["chest:" + key] = Date.now();
    const L = openChest("chest:" + key, "gc:" + key);
    reveals.push({ chest: L, why, kicker: kicker || "Дарований контейнер" }); setTimeout(nextReveal, 900);
    return true;
  }
  /* що відкрило звання: місце для реліквії, товар у крамниці */
  function perkLine(ri) {
    const P = D().PERKS || {}, sl = (P.slots || []).find((x) => x.rank === ri), sh = (P.shop || []).filter((x) => x.rank === ri);
    const bits = [].concat(sl ? [`${sl.n}-те місце для обладнання`] : []).concat(sh.map((x) => `у крамниці — ${/«/.test(x.n) ? x.n : `«${x.n}»`}`));
    return bits.length ? `<p class="rl-bonus">Звання відкрило: ${bits.map(esc).join(" · ")}</p>` : "";
  }
  function onSheet(e) {
    const v = e.target.closest("[data-gdv]"); if (v) { amt = +v.dataset.gdv; render("out"); return; }
    const buy = e.target.closest("[data-gdbuy]");
    if (buy) {
      const it = shopItems().find((s) => s.id === buy.dataset.gdbuy); if (!it || Date.now() - boughtAt < 1500) return;   // подвійний тап — не друга покупка
      const lk = lockOf(it); if (lk) { toast(esc(lk[0].toUpperCase() + lk.slice(1))); return; }
      if (balance() < it.p) { toast(`${coin()} Не вистачає <b>${fmtN(it.p - balance())}</b> ${CRED(it.p - balance())}`); return; }
      /* перший тап — «Купити?», другий (за 4 с) — покупка */
      clearTimeout(armT);
      if (armId !== it.id) { armId = it.id; render("shop"); armT = setTimeout(() => { armId = null; if (el && el.classList.contains("open") && mode === "shop") render("shop"); }, 4000); return; }
      armId = null; boughtAt = Date.now(); boughtId = it.id;
      G.out["s" + Date.now().toString(36)] = { at: Date.now(), amt: it.p, kind: "shop", st: "done", item: it.n };
      if (it.id === "chest" || it.id === "cmdchest") { boughtId = null; save(); const cmd = it.id === "cmdchest", L = openChest(null, null, cmd); render("chest", cmd ? { kicker: "Контейнер Командора", why: "Матеус знімає пломбу Командора…" } : null); fx("open"); chestPlay(L, cmd ? { kicker: "Контейнер Командора" } : null); return; }
      if (it.id === "elixir") { G.elix = Object.assign({}, G.elix, { [addDay(today(), 1)]: Date.now() }); save(); fx("yes"); render("shop"); toast(`${tkIc("elixir")} Завтра ідеальний день — ×1,5`); setTimeout(() => { boughtId = null; if (el && el.classList.contains("open") && mode === "shop") render("shop"); }, 1500); return; }
      if (it.id === "scroll") { G.scroll = weekKey(today()); save(); fx("yes"); render("shop"); const Dy = DAY(); if (Dy && Dy.trigger) Dy.trigger("legend", null, "scroll" + weekKey(today())); toast(`${tkIc("scroll")} Командор уже несе легендарну місію — у «Добі»`); setTimeout(() => { boughtId = null; if (el && el.classList.contains("open") && mode === "shop") render("shop"); }, 1500); return; }
      G.tk["t" + Date.now().toString(36)] = { kind: it.id, d: 1, at: Date.now() }; save(); fx("yes");
      if (it.id === "win") { boughtId = null; render("win"); return; }                       // одразу — куди додати (можна й приберегти)
      render("shop");
      toast(`${tkIc(it.id)} <b>+1</b> ${esc(it.n.toLowerCase())} · тепер ${tokens(it.id)}`);
      setTimeout(() => { boughtId = null; if (el && el.classList.contains("open") && mode === "shop") render("shop"); }, 1500); return;
    }
    const r2 = e.target.closest("[data-rl2]"); if (r2) { render(G.own[r2.dataset.rl2] ? "relic" : "peek", r2.dataset.rl2); return; }
    const rb = e.target.closest("[data-rlbuy]");
    if (rb) {
      const r = relic(rb.dataset.rlbuy); if (!r || G.own[r.id] || Date.now() - boughtAt < 1500) return;
      if (!showcase().includes(r)) { armId = null; toast("Вітрина вже нова — цього предмета на ній нема"); render("shop"); return; }      // аркуш лишили відкритим через північ понеділка
      const pr = PRICE[r.rar]; if (balance() < pr) { toast(`${coin()} Не вистачає <b>${fmtN(pr - balance())}</b> ${CRED(pr - balance())}`); return; }
      clearTimeout(armT); const back = mode;
      if (armId !== r.id) { armId = r.id; render(back, r.id); armT = setTimeout(() => { armId = null; if (el && el.classList.contains("open") && mode === back) render(back, r.id); }, 4000); return; }
      armId = null; boughtAt = Date.now(); G.out["s" + Date.now().toString(36)] = { at: Date.now(), amt: pr, kind: "shop", st: "done", item: r.n, rl: r.id };
      grant(r.id, "крамниця Інтенданта"); save(); fx("yes"); render("relic", r.id); toast(`Куплено: <b>${esc(r.n)}</b>`); return;
    }
    const wn = e.target.closest("[data-gdwin]");
    if (wn) { const id = wn.dataset.gdwin, k = "win:" + id; if (Date.now() - boughtAt < 800) return; clearTimeout(armT);
      if (armId !== k) { armId = k; render("win"); armT = setTimeout(() => { armId = null; if (el && el.classList.contains("open") && mode === "win") render("win"); }, 4000); return; }
      armId = null; if (useWin(id)) { fx("yes"); close(); } else render("win"); return; }
    const eq = e.target.closest("[data-rleq]");
    if (eq) { const id = eq.dataset.rleq, sl = slotOf(relic(id)); G.eq = G.eq.includes(id) ? G.eq.filter((x) => x !== id) : G.eq.filter((x) => !relic(x) || slotOf(relic(x)) !== sl).concat(id); G.eqAt = Date.now(); logEq(); save(); fx("yes"); render("relic", id); return; }
    const sw = e.target.closest("[data-rlswap]");
    if (sw) { const [nid, old] = sw.dataset.rlswap.split("|"); G.eq = G.eq.map((x) => (x === old ? nid : x)); G.eqAt = Date.now(); logEq(); save(); fx("yes"); render("relic", nid); return; }
    const b = e.target.closest("[data-gd]"); if (!b) return;
    const a = b.dataset.gd;
    if (a === "close") { close(); return; }
    if (a === "shop2") { armId = null; render("shop"); return; }
    if (a === "toq") { close(); const A = API(); if (A.showTab) A.showTab("day"); setTimeout(() => { LS.set("ordo.k.qOpen", true); if (DAY() && DAY().render) DAY().render(); const q = document.querySelector("[data-dq]"); if (q) q.scrollIntoView({ block: "center", behavior: "smooth" }); }, 450); return; }
    if (a === "win") { render("win"); return; }
    if (a === "uncash") { if (cashOff(lastCash)) { close(); toast(`${coin()} Вивід скасовано — кредити повернулись`); } return; }
    if (a === "chron") { const L = +b.dataset.l; close(); setTimeout(() => { const Dy = DAY(); if (Dy && Dy.openChron) Dy.openChron(L); }, 420); return; }
    if (a === "ok") {
      if (!(amt > 0 && amt <= balance()) || mode !== "out") return;
      const w = wayOf(); if (w.to === "cash") { lastCash = cashOut(amt, w.src === "home" ? "home" : "atm"); fx("yes"); render("cashed"); refreshViews(); return; }
      G.out["o" + Date.now().toString(36)] = { at: Date.now(), amt, kind: "white", st: "pending" }; save();
      fx("yes"); render("sent"); refreshViews(); watchBank(false, true);
    }
  }
  /* відкриття реліквії чи благословення — коли екран вільний (не посеред сцени, ритуалу чи іншого аркуша); інакше — пізніше */
  let revealT = 0;
  function nextReveal() {
    clearTimeout(revealT); if (!reveals.length) return;
    const intro = $("intro");
    if (held()) { revealT = setTimeout(nextReveal, 2000); return; }
    if (document.hidden || document.querySelector(".sheet.open, .hall.open, .rite.open, .confirm.open") || (intro && !intro.hasAttribute("hidden"))) { revealT = setTimeout(nextReveal, 4000); return; }
    const nx = reveals[0];
    if (nx && nx.id && !nx.dup && !ART[nx.id] && (nx.waited || 0) < 8) { nx.waited = (nx.waited || 0) + 1; loadArts(); revealT = setTimeout(nextReveal, 1500); return; }   // спершу — справжній арт (до ~12 с, поки підвантажиться)
    if (nx.chest && typeof nx.chest === "object") { reveals.shift(); show("chest", { why: nx.why, kicker: nx.kicker }); chestPlay(nx.chest, { kicker: nx.kicker }); return; }
    if (nx.loot && typeof nx.loot === "object") { reveals.shift(); show("loot", Object.assign({}, nx.loot, { kicker: nx.kicker })); fx("yes"); return; }
    show("reveal", reveals.shift()); fx("date");
  }
  /* швидка звірка з банком. Корабель не бачить переказу, доки GitHub не стягне свіжу виписку з монобанку (~40–60 с на запит),
     тож поки є виведення в дорозі — просимо виписку кілька разів (не частіше ніж раз на ~90 с: ліміт API банку) і перечитуємо її між запитами.
     Також — одразу, щойно повертаєшся в корабель після монобанку, і кнопкою «Оновити». */
  let lastAsk = 0, syncing = false;
  function askBank() { if (Date.now() - lastAsk < 85e3) return;
    if (T() && T().refresh && window.ORDO_CLOUD && window.ORDO_CLOUD.active()) { lastAsk = Date.now(); T().refresh(pending().length > 0).then(readBank); }     // база: вебхук і так миттєвий — це підстраховка
  }
  async function readBank() {
    if (T() && T().load) await T().load(true);
    if (reconcile()) { refreshViews(); const d = Object.values(G.out).filter((o) => o.done && Date.now() - o.done < 60 * 60e3).sort((a, b) => b.done - a.done); if (d.length) toast(`${coin()}<b>${fmtN(d[0].amt)} ₴</b> на білій картці`); }
    else if (syncing) refreshViews();
  }
  /* later — щойно натиснув «На білу картку»: переказу ще нема, банк питаємо, коли повернешся з монобанку (або за півтори хвилини) */
  function watchBank(manual, later) {
    polls.forEach(clearTimeout); polls = [];
    syncing = true; refreshViews(); if (!later) askBank();
    const asks = later ? [90, 300] : manual ? [] : [240], reads = [45, 65, 85, 150, 170, 270, 290, 330, 360, 450];     // ощадливо (хвилини GitHub): «Оновити» — один запит; виведення в дорозі — ще 1–2
    asks.forEach((s) => polls.push(setTimeout(() => { if (manual && s > 100 && !pending().length) return; if (pending().length || manual) askBank(); }, s * 1000)));
    reads.forEach((s, i) => polls.push(setTimeout(async () => { if (!pending().length && !manual && i > 2) return; await readBank(); if (i === reads.length - 1 || (manual && i >= 2 && !pending().length)) { syncing = false; refreshViews(); } }, s * 1000)));
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden && pending().length && Date.now() - lastAsk > 5 * 60e3) watchBank(); });     // повернувся з монобанку — питаємо банк, але не частіше ніж раз на 5 хв     // повернувся з монобанку — одразу питаємо банк
  function refreshViews() { const A = API(); if (A.renderTreasury && A.tab && A.tab() === "treasury") A.renderTreasury(); if (DAY() && DAY().render) DAY().render(); }

  document.addEventListener("click", (e) => {
    if (!e.target.closest || e.target.closest("#gdSheet")) return;
    const sy = e.target.closest("[data-gd='sync']"); if (sy) { lastAsk = 0; watchBank(true); return; }
    const ux = e.target.closest("[data-gdx]");                                 // ✕ → «скасувати?» → кредити назад
    if (ux) { const id = ux.dataset.gdx; if (armOut !== id) { armOut = id; ux.classList.add("is-arm"); ux.textContent = "скасувати?"; return; }
      armOut = ""; if (cashOff(id)) { refreshViews(); toast(`${coin()} Вивід скасовано — кредити повернулись`); } return; }
    const b = e.target.closest("[data-gd='out'], [data-gd='shop'], [data-gd='hist'], [data-gd='win']"); if (b) { amt = 0; show(b.dataset.gd); return; }
    const r = e.target.closest("[data-rl]"); if (r) { show("relic", r.dataset.rl); return; }
    const x = e.target.closest("[data-rlx]"); if (x) show("locked", x.dataset.rlx);
  });
  setTimeout(() => { if (pending().length) watchBank(); }, 6000);       // виведення в дорозі, а додаток перезапустили — стежимо далі

  /* подарунок у події писаря: { gift: "id реліквії" } — один раз на подію */
  function gift(id, ev) {
    if (id === "chest") return freeChest("ev:" + ev, "Дар офіцера", "Контейнер від офіцера", true);
    if (!relic(id) || G.proc["ev:" + ev]) return;
    G.proc["ev:" + ev] = 1; const r = grant(id, "подія"); save();
    if (r) { reveals.push(Object.assign(r, { why: "Дар офіцера" })); setTimeout(nextReveal, 800); }
  }
  setTimeout(loadArts, 600);                                   // з кешу — майже одразу
  window.addEventListener("ordo-cloud-on", () => askArts(200));      // решта — щойно база озвалась
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}     // попросити браузер не викидати кеш артів
  /* кредити за конкретний запис книги досвіду (з бонусом реліквій і благословенням) — для розшифровки дня */
  const goldFor = (id) => { const x = ledger().find((y) => y.id === id); return x ? x.g + (G.bon["rb:" + id] || 0) + (G.bon["bl:" + id] || 0) : 0; };
  /* виведення на білу (будь-якого стану, крім скасованих) — щоб сторожа Гідності не питала про власний переказ «на білу картку» */
  const whiteOuts = () => { const L = Object.values(G.out).filter((o) => o.kind === "white" && o.st !== "cancel"), by = {};
    L.forEach((o) => { if (o.tx) by[o.tx] = (by[o.tx] || 0) + o.amt; });
    /* 19.12: два виведення, закриті одним переказом, — ще й одним рядком на всю суму (переказ з чорної йде цілою сумою) */
    return L.map((o) => ({ amt: o.amt, at: o.at || 0 })).concat(Object.keys(by).filter((tx) => L.filter((o) => o.tx === tx).length > 1).map((tx) => ({ amt: by[tx], at: Math.min(...L.filter((o) => o.tx === tx).map((o) => o.at || 0)) }))); };
  /* показ сцени квантового стрибка без нарахування (7.12.2026): відкрий застосунок з #leap у кінці адреси */
  if (location.hash === "#leap") { try { window.history.replaceState(null, "", location.pathname + location.search); } catch (e) {} reveals.unshift({ bless: true, demo: true }); setTimeout(nextReveal, 2500); }
  document.addEventListener("click", (e) => { if (e.target.closest && e.target.closest("[data-leapdemo]")) { e.stopPropagation(); show("reveal", { bless: true, demo: true }); fx("date"); } }, true);   // кнопка «Показати» в довіднику Трюму
  window.ORDO_GOLD = { gearCount: () => ({ own: relics().filter((r) => G.own[r.id]).length, all: relics().length }), _hist: history, want, stake, whiteOuts, cashOff, artRetry, html, chip, tick, gear: (type) => bonusOf(type), elixir: (d) => !!(G.elix && G.elix[d]), balance, earned, reconcile, coin, can, use, act, _focus: { worth: focusWorth, set: focusSet, pay: focusPay, relic }, showcase, tokens, unsealed, setUnsealed, srcLabel, srcShort, artName, artFor, gift, scene, goldFor, freeChest, chestUsed: (key) => !!G.proc["chest:" + key], chestOk, purge, tkIc, winReady, useWin, openWin: () => show("win"), achArt, wantAch, whiteDone: () => Object.values(G.out).filter((o) => o.kind === "white" && o.st === "done" && live(o)).length, art: artKey };
})();
