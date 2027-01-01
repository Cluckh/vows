/* ============================================================================
   ORDO — День: денні цілі, квести, досвід і звання.
   Цілі дня повторюються як нагадування в iPhone (щодня, будні, дні тижня,
   щомісяця…). Кожна справа дає досвід; досвід — рівні й звання корабля.
   Квести підкидають офіцери: рідкісні (жовті), легендарні (помаранчеві),
   міфічні (фіолетові). Тексти квестів і сцен — у зашифрованому вмісті
   (D.QUESTS, D.DAY), тут лише механіка.
   ========================================================================== */
(function () {
  "use strict";
  const API = () => window.ORDO_API || {};
  const D = () => window.ORDO_DATA || {};
  const H = () => window.ORDO_HALL;
  const $ = (id) => document.getElementById(id);
  const R = window.ORDO_RULES;                               // правила — rules.js (спільні з конектором Claude); тут лише привʼязка до живого стану
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const LS = {
    get(k, f) { try { const v = localStorage.getItem(k); return v == null ? f : JSON.parse(v); } catch (e) { return f; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const uid = () => Math.random().toString(36).slice(2, 9);
  const fx = (s) => { const F = API().FX; if (F) F.play(s, true); };
  const buzz = (s) => { const F = API().FX; if (F) F.buzz(s || "light"); };
  const fmtN = (v) => v == null || isNaN(v) ? "—" : Number(v).toLocaleString("uk-UA", { maximumFractionDigits: 1 });
  const numIn = (s) => { if (s == null) return null; const v = parseFloat(String(s).replace(/\s/g, "").replace(",", ".")); return isNaN(v) ? null : v; };
  const CRED = (n) => R.pl(n, ["кредит", "кредити", "кредитів"]);
  const pick = (a) => a && a.length ? a[Math.floor(Math.random() * a.length)] : "";

  /* ------------------------------------------------------------- дати --- */
  const { p2, add, diff, wd, endOfMonth, wkKey, WD, MG, human, foodZone, FOODS, foodMark, mealCost } = R;
  const keyOf = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const today = () => keyOf(new Date());
  const dt = (k) => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d, 12); };
  const WDL = ["", "понеділок", "вівторок", "середа", "четвер", "пʼятниця", "субота", "неділя"];
  const MN = ["січень", "лютий", "березень", "квітень", "травень", "червень", "липень", "серпень", "вересень", "жовтень", "листопад", "грудень"];
  const rel = (k) => { const n = diff(today(), k); return n === 0 ? "Сьогодні" : n === -1 ? "Вчора" : n === 1 ? "Завтра" : n === 2 ? "Післязавтра" : n === -2 ? "Позавчора" : `${WDL[wd(k)].replace(/^./, (c) => c.toUpperCase())}`; };
  /* детермінований «кидок кубика» на день — однаковий на всіх пристроях */
  const roll = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 10000) / 10000; };

  /* ============================================================ СТАН ======= */
  /* 30.11.2026: нова епоха — корабель «Стала». Досвід і звання з нуля від 1 грудня (записи з минулого лишаються в даних, лише не рахуються) */
  const { XP_START_DAY } = R;              // з цього дня рахується досвід
  const START_XP = 0;
  /* стан читаємо й при завантаженні скрипта, і ще раз у init(): перед стартом boot.js міг підтягнути свіжіше з іншого пристрою */
  let S, Q, X, ACH;
  /* stAt — коли востаннє змінився СТАН квесту (не поступ): за нею синхронізація вирішує, чия правда (відмова на телефоні сильніша за перерахунок на компі) */
  const QST = {}, markQ = () => { (Q.list || []).forEach((q) => { if (QST[q.id] !== undefined && QST[q.id] !== q.st) q.stAt = Date.now(); else if (QST[q.id] === undefined && !q.stAt && QST.__ready) q.stAt = Date.now(); QST[q.id] = q.st; }); QST.__ready = 1; };
  function loadState() {
    S = LS.get("ordo.day", null); if (!S || typeof S !== "object") S = {};
    S.tasks = S.tasks || {}; S.log = S.log || {}; S.wake = S.wake || {}; S.sleep = S.sleep || {}; S.night = S.night || {}; S.journal = S.journal || {};
    Q = LS.get("ordo.quests", null); if (!Q || typeof Q !== "object") Q = {};
    Q.list = Q.list || []; Q.clock = Q.clock || {}; Q.trig = Q.trig || [];
    /* 30.11.2026: нова епоха — запропоновані й активні квести Ордену знято (в даних лишаються як void з позначкою s2void) */
    if (!Q.s2) { Q.list.forEach((q) => { if (q.st === "active" || q.st === "offer") { q.st = "void"; q.s2void = 1; } }); Q.s2 = 1; }
    Object.keys(QST).forEach((k) => delete QST[k]); Q.list.forEach((q) => { QST[q.id] = q.st; }); QST.__ready = 1;
    X = LS.get("ordo.xp", null); if (!X || typeof X !== "object") X = {};
    X.e = X.e || {};
    ACH = LS.get("ordo.ach", {}) || {};
    GYM = LS.get("ordo.gym", null) || {}; GYM.log = GYM.log || {}; GYM.w = GYM.w || {}; GYM.cd = GYM.cd || {};     // cd — кардіо-сесії { день: { n, iv: [{ m, l }], at } }
    syncHL();                                                // ручні правки показників доби — поверх журналу здоровʼя
  }
  let PK = LS.get("ordo.k.poker", null);                    // роздачі й сесії з бази HM3 (з компа через приватний репозиторій)
  let HL0 = LS.get("ordo.k.health", null), HL = HL0;     // кроки й сон зі «Здоровʼя» (з бази): HL0 — як прийшло, HL — з ручними правками (syncHL)
  let GYM;                                                   // w: записи тренувань «день|ціль» → { text, at, fin }
  loadState();
  const saveG = () => LS.set("ordo.gym", GYM);
  const saveS = () => LS.set("ordo.day", S), saveQ = () => { markQ(); LS.set("ordo.quests", Q); }, saveX = () => LS.set("ordo.xp", X), saveA = () => LS.set("ordo.ach", ACH);

  /* ======================================================= ПОВТОРЕННЯ ===== */
  /* розклад, версії й Тривожний протокол — rules.js */
  const { VKEYS, lohHalf } = R, ver = (t, k) => R.ver(S, t, k), occurs = (t, k) => R.occurs(S, t, k);
  function repText(t) { const b = R.repText(t); return b && t.end && t.rep && t.rep.f !== "none" && t.end >= today() ? `${b} · до ${human(t.end)}` : b; }     // 30.11: справа до числа

  /* екземпляри на день: за розкладом + перенесені сюди */
  const rec = (k, id) => R.rec(S, k, id);
  let logVer = 0;
  function setRec(k, id, patch) {
    const day = S.log[k] || (S.log[k] = {});
    day[id] = Object.assign({}, day[id] || {}, patch, { at: Date.now() });
    logVer++; saveS();
  }
  const items = (k) => R.items(S, k);
  /* стан екземпляра: open | done | fix | part | moved | cancel | miss */
  const stOf = (t, r, k) => R.stOf(S, t, r, k, today());
  const isWin = (st) => st === "done" || st === "fix";          // справу закрито (для екрана)
  const inPlay = (st) => st !== "moved" && st !== "cancel";     // 1.01.2027: перенесене, скасоване й зараховане іншим днем не входить у «9/11» — інакше лічильник вічно недобирає одну, хоча доба вже ідеальна
  const isFull = (st) => st === "done";                         // виконано повністю: лише це йде в ланцюжки, чисті дні, медалі, цілі й квести; «з поправкою» дає тільки частку досвіду

  /* ===================================================== ДЖЕРЕЛА ДАНИХ ===== */
  /* звідки ціль бере дані: steps — «Здоровʼя», poker — HM3, mind — Calm, bank — виписка, "" — вручну.
     Старі цілі без поля src — за колишніми ознаками (позначка кроків, одиниця «роздач», назва з «медит») */
  const DUO_MIN = 10;                         // скільки хвилин у Duolingo зараховують денну ціль
  const SRC = { "": "вручну", steps: "кроки", poker: "роздачі", mind: "медитації", weight: "вага", journal: "доповідь", app: "час у програмі", bank: "трюм" };
  const { srcOf } = R;
  /* час у програмі: { n: назва, як у «Швидких командах», min: хвилин, lim: true — «не більше» (YouTube, Reddit) } */
  const appKey = (n) => String(n || "").trim().toLowerCase().replace(/[^\p{L}\p{N}_-]+/gu, "").slice(0, 24);
  /* як показувати «програми»: читання — це режим фокусу «Читання», а не застосунок */
  const APPN = { reading: "читання", youtube: "YouTube", reddit: "Reddit", duolingo: "Duolingo" }, appName = (n) => APPN[n] || n;
  /* програми, чий час із 27.12.2026 (scrFrom) приходить готовим підсумком зі Screen Time, а не з подій «відкрив / закрив» */
  const byScr = (n, k) => /^(youtube|reddit|duolingo)$/.test(n) && !!(HL0 && HL0.scrFrom) && k >= HL0.scrFrom;
  const appOf = (t) => t.app || { n: "duolingo", min: DUO_MIN, lim: false };
  /* квест рахується сам (без «+»): бюджет, програма, або одиниця з автоматичних джерел */
  /* 23.12.2026: «днів вірності» — одиниця ще з Ордену; за нею рахують autoCount, Каллі й конектор, тож у даних лишається, а на екрані — «діб на курсі» */
  const uShow = (u) => String(u || "").replace(/^(дн|діб)\S* вірності$/i, "діб на курсі");
  const { qAuto } = R;
  const appTracked = (n) => { for (let k = add(today(), -30); k <= today(); k = add(k, 1)) { const h = hDay(k) || {}; if ((h.apps && h.apps[n]) || (n === "duolingo" && h.duo && h.duo.min)) return true; } return false; };
  /* ручна правка з Екранного часу — сильніша за підрахунок подій: iOS не каже, коли екран заблоковано.
     З 14.12.2026 — S.hFix[день].apps[програма] = хв (див. syncHL); S.appFix (до 14.12, один запис у базі) — читається як було */
  const appFix = (k, n) => { const f = S.hFix && S.hFix[k] && S.hFix[k].apps; if (f && f[n] != null) return f[n]; const o = S.appFix && S.appFix[k]; return o && o[n] != null ? o[n] : null; };
  const appMin = (k, n) => { const fx = appFix(k, n); if (fx != null) return fx; const h = hDay(k) || {}, a = h.apps && h.apps[n]; return (a && a.min) || (n === "duolingo" && h.duo && h.duo.min) || 0; };
  /* старі цілі Duolingo («Зробити»/«Число» за назвою) — у «час у програмі», 10 хв на день */
  const appMigrate = () => Object.values(S.tasks).forEach((t) => { if (!t.del && !t.app && srcOf(t) === "app" && !(t.type === "count" && /xp/i.test(t.unit || ""))) {
    Object.assign(t, { src: "app", app: { n: "duolingo", min: DUO_MIN, lim: false }, type: "do", mt: Date.now() }); saveS(); } });

  /* ============================================================ КНИЖКИ ===== */
  /* паперові книжки: назва, сторінок, звідки почав; щодня — сторінка, до якої дійшов ({ p, at }). Прочитано за день — приріст сторінок */
  let BK = LS.get("ordo.books", null); if (!BK || typeof BK !== "object") BK = { list: {}, cur: null, log: {} };
  BK.list = BK.list || {}; BK.log = BK.log || {};
  const saveBK = () => LS.set("ordo.books", BK);
  const bkAt = (d, id) => { const e = BK.log[d] && BK.log[d][id]; return e == null ? null : typeof e === "number" ? e : e.p; };
  function bookPage(id, before) {                               // остання записана сторінка (до дня before, якщо задано)
    const b = BK.list[id]; let p = b ? b.from || 0 : 0;
    Object.keys(BK.log).sort().forEach((d) => { if (before && d >= before) return; const v = bkAt(d, id); if (v != null) p = v; });
    return p;
  }
  const pagesOn = (k) => Object.keys(BK.log[k] || {}).reduce((a, id) => a + Math.max(0, (bkAt(k, id) || 0) - bookPage(id, k)), 0);
  const periodPages = (a, b) => Object.keys(BK.log).reduce((n, d) => n + (d >= a && d <= b ? pagesOn(d) : 0), 0);
  const seriesOf = (t) => (t || "").toLowerCase().replace(/[,.:;—–-]?\s*(т\.|том|vol\.?|частина|ч\.|книга)\s*\d+.*$/i, "").replace(/[,.\s]+\d+\s*$/, "").trim();
  const curBook = () => (BK.cur && BK.list[BK.cur] && !BK.list[BK.cur].end ? BK.list[BK.cur] : null);
  function setPage(id, page, k) {
    const b = BK.list[id]; if (!b || !(page >= 0)) return;
    page = Math.round(Math.min(b.pages || 1e5, page));
    (BK.log[k] = BK.log[k] || {})[id] = { p: page, at: Date.now() };
    if (b.pages && page >= b.pages) { b.end = b.end || k; if (BK.cur === id) { BK.cur = null; BK.curAt = Date.now(); } }
    else if (b.end && page < (b.pages || 0)) b.end = null;
    b.mt = Date.now(); saveBK();
  }
  /* для цілей: «Дочитати 2 томи Темні віки» — скільки дочитано книжок цієї серії і як іде поточна */
  function booksFor(text) {
    const s = (text || "").toLowerCase(), all = Object.values(BK.list).filter((b) => b.t && seriesOf(b.t).length >= 3 && s.includes(seriesOf(b.t)));
    const m = s.match(/(\d+)\s*(том|книж|част)/), need = m ? +m[1] : 1, done = all.filter((b) => b.end).length, now = all.find((b) => !b.end);
    return all.length ? { need, done, ok: done >= need, now: now ? { t: now.t, page: bookPage(now.id), pages: now.pages || 0 } : null } : null;
  }
  const isRead = (t) => !!t && ((t.app && t.app.n === "reading" && srcOf(t) === "app") || /\bread\b|читан|читати|книж/i.test(t.t || ""));

  /* ========================================================== ЗДОРОВʼЯ ===== */
  /* день: кроки зі «Здоровʼя» + сон, записаний уранці в додатку, + час першого відкриття (підйом) */
  /* з 1.11 (прохання власника) медитація — день, коли у фокусі «Усвідомленість» сумарно набралось 10+ хв (як Duolingo й читання):
     денна справа відмічається сама, місяць і рік — кількість таких днів. Жовтень і раніше — як було (сесії Calm і фокуса) */
  const MIND_CUT = "2026-11-01", MIND_MIN = 10, MEDIT_RE = /^(meditat|mindful|mind$|медитац|усвідомл)/i;
  const mindMinOf = (d) => Object.entries((d && d.apps) || {}).reduce((a, [n, x]) => a + (MEDIT_RE.test(n) ? (x && x.min) || 0 : 0), 0);
  const mindDay = (d) => mindMinOf(d) >= MIND_MIN;
  /* фокус «Сон» (власник вмикає, лягаючи, і вимикає, вставши; з 8.11): сервер шле відрізки [увімкнув, вимкнув] у sleepF за днем вимкнення.
     Ніч на день k — відрізки, що почались між 18:00 напередодні й 14:00 цього дня; коротші за 10 хв — випадкові, не рахуються;
     перерви до 5 хв зшиваються. Відрізки, що почались між 14:00 і 20:00, — денний сон («досипав»). Незакритий — open (ще спить або забув вимкнути). */
  const locMs = (k, hm) => new Date(`${k}T${hm}:00`).getTime(), ck = (ms) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
  function focusSleep(k) {
    const y = add(k, -1), D = (HL && HL.days) || {}, all = [...((D[y] || {}).sleepF || []), ...((D[k] || {}).sleepF || [])];
    const inWin = (o, a, b) => o >= a && o < b, seg = (a, b) => all.filter(([o, c]) => inWin(o, a, b) && c - o >= 10 * 6e4).sort((p, q) => p[0] - q[0])
      .reduce((m, [o, c]) => { const l = m[m.length - 1]; if (l && o - l[1] <= 5 * 6e4) l[1] = Math.max(l[1], c); else if (!m.some((x) => x[0] === o)) m.push([o, c]); return m; }, []);
    const nA = locMs(y, "18:00"), nB = locMs(k, "14:00"), segs = seg(nA, nB), naps = seg(nB, locMs(k, "20:00"));
    let open = null; [y, k].forEach((d) => { const f = ((D[d] || {}).focus || {}).sleep; if (f && f.openAt && inWin(f.openAt, nA, nB) && Date.now() - f.openAt < 16 * 3600e3 && !segs.some(([o]) => o >= f.openAt)) open = f.openAt; });
    if (!segs.length && !open && !naps.length) return null;
    const mins = (L) => Math.round(L.reduce((n, [o, c]) => n + (c - o) / 6e4, 0));
    const gap = segs.slice(1).reduce((n, [o], i) => n + (o - segs[i][1]) / 6e4, 0);
    return { segs, open, naps, min: mins(segs), gap: Math.round(gap), nap: mins(naps), bed: segs.length ? segs[0][0] : open, wake: !open && segs.length ? segs[segs.length - 1][1] : null,
      txt: segs.map(([o, c]) => `${ck(o)}–${ck(c)}`).concat(open ? [`${ck(open)}–…`] : []).join(" · ") };
  }
  /* ========================================== РУЧНІ ПРАВКИ ПОКАЗНИКІВ ДОБИ =====
     14.12.2026, Андрій: «додай можливість правити хвилини додатків та інші параметри… просто тапом на показник; і в усіх місцях трекати зміну».
     S.hFix[день] = { steps, weight (кг), sleep (хв), up ("гг:хв"), up0 (підйом до правки), apps: { назва: хв } } — сильніші за телефон.
     syncHL() накладає їх на журнал здоровʼя: HL = HL0 + правки. Тож справи дня, місії, цілі, медалі, досвід і кредити, Імпульс, зведення для Каллі
     бачать виправлене; HL0 (як прийшло) — лише для діагностики джерел і «телефон показав». Підйом — ще й S.wake (ранні підйоми, вахта світанку).
     У базі — дрібними записами (SPLIT hFix: 2 у cloud.js): ordo.day/hFix/<день>/<показник> */
  function syncHL() {
    const F = S.hFix || {}, A = S.appFix || {}, ks = Object.keys(F).concat(Object.keys(A));
    if (!ks.length) { HL = HL0; return; }
    const days = Object.assign({}, (HL0 && HL0.days) || {});
    ks.forEach((k) => {
      const f = F[k] || {}, ap = Object.assign({}, A[k] || {}, f.apps || {}), d = Object.assign({}, days[k] || {});
      if (f.steps != null) d.steps = f.steps;
      if (f.weight != null) d.weight = f.weight;
      const an = Object.keys(ap).filter((n) => ap[n] != null);
      if (an.length) { d.apps = Object.assign({}, d.apps || {}); an.forEach((n) => { d.apps[n] = Object.assign({}, d.apps[n] || {}, { min: ap[n], fix: 1, openAt: null }); }); }
      days[k] = d;
    });
    HL = Object.assign({}, HL0 || {}, { days });
  }
  const hFixOf = (k, m) => { const f = S.hFix && S.hFix[k]; return f ? (m ? (m.startsWith("app:") ? appFix(k, m.slice(4)) : f[m] != null ? f[m] : null) : f) : null; };
  /* записати правку (v === null — повернути автопідрахунок) і перерахувати все, що від неї залежить */
  function setHFix(k, m, v) {
    S.hFix = S.hFix || {}; const f = S.hFix[k] = S.hFix[k] || {}, before = totalXP();
    if (m.startsWith("app:")) {
      const n = m.slice(4); f.apps = Object.assign({}, f.apps || {});
      if (v == null) { delete f.apps[n]; if (S.appFix && S.appFix[k] && S.appFix[k][n] != null) { S.appFix[k] = Object.assign({}, S.appFix[k]); delete S.appFix[k][n]; if (!Object.keys(S.appFix[k]).length) delete S.appFix[k]; } }
      else f.apps[n] = v;
      if (!Object.keys(f.apps).length) delete f.apps;
    } else if (m === "up") {
      if (v == null) { if (f.up0 !== undefined) { if (f.up0) S.wake[k] = f.up0; else delete S.wake[k]; } delete f.up; delete f.up0; }
      else { if (f.up0 === undefined) f.up0 = S.wake[k] || ""; f.up = v; S.wake[k] = v; }
    } else if (v == null) delete f[m]; else f[m] = v;
    if (!Object.keys(f).some((x) => x !== "at")) delete S.hFix[k]; else f.at = Date.now();
    if (!Object.keys(S.hFix).length) delete S.hFix;
    saveS(); syncHL(); applyHealth(); after(before);
  }
  const hDay = (k) => {
    const h = Object.assign({}, (HL && HL.days && HL.days[k]) || {}), sl = S.sleep[k];
    { const F = k >= "2026-11-08" ? focusSleep(k) : null; if (F && F.min && !F.open && !(sl && sl.min && sl.manual)) { if (h.sleepMin) h.sleepHealth = h.sleepMin; h.sleepMin = F.min; h.sleepFocus = F.txt; } }   // відрізки фокуса «Сон» точніші за «Здоровʼя»; ранковий звіт (ручний) — ще точніший
    if (k >= MIND_CUT) h.mind = mindDay(h) ? 1 : 0;              // з листопада медитація — день із 10+ хв фокуса сумарно
    else if (h.mindF) h.mind = (h.mind || 0) + h.mindF;        // медитації: «Усвідомлені хвилини» зі «Здоровʼя» + сесії фокуса «Усвідомленість»
    if (sl && sl.min && (sl.manual || sl.segs || !h.sleepMin)) { if (h.sleepMin && (sl.manual || sl.segs)) h.sleepHealth = h.sleepMin; h.sleepMin = sl.min; }     // твої відрізки ночі точніші за «Здоровʼя» (фокус «Сон» вмикається за розкладом)
    { const u = upOf(k); if (u) h.up = u; }
    { const f = S.hFix && S.hFix[k]; if (f && f.sleep != null) { h.sleepAuto = h.sleepMin || null; h.sleepMin = f.sleep; h.sleepFix = 1; } }   // ручна правка тривалості сну — найсильніша
    return Object.keys(h).length ? h : null;
  };
  /* «↻ оновити з телефона»: відкриває «Швидкі команди» з командою, що запускає всі вивантаження; після повернення — кілька свіжих зчитувань */
  const PHONE_SHORTCUT = "Update health";
  const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  let hSyncAt = LS.get("ordo.k.hsync", 0), hFlushAt = LS.get("ordo.k.hflush", 0);
  function phoneSync() {
    if (Date.now() - hSyncAt < 45e3) return;
    hSyncAt = Date.now(); LS.set("ordo.k.hsync", hSyncAt);
    if (IOS) location.href = `shortcuts://run-shortcut?name=${encodeURIComponent(PHONE_SHORTCUT)}`; else { flushHealth(); render(); }
  }
  const CLD = () => window.ORDO_CLOUD && window.ORDO_CLOUD.active() ? window.ORDO_CLOUD : null;
  function flushHealth() {
    hFlushAt = Date.now(); LS.set("ordo.k.hflush", hFlushAt);
    [8, 20, 45].forEach((s) => setTimeout(() => loadHealth(true), s * 1000));     // база розбирає миттєво й шле наживо (realtime) — це лише підстраховка
  }
  function afterPhoneSync() {
    if (Date.now() - hSyncAt > 10 * 60e3 || hFlushAt >= hSyncAt) return;
    flushHealth();
  }
  const EARLY = "08:00", DAWN = "04:00";
  const hhmm = (iso) => { if (!iso) return ""; const d = new Date(iso); return isNaN(d) ? "" : `${p2(d.getHours())}:${p2(d.getMinutes())}`; };
  /* підйом (27.12.2026): ручна правка → час із ранкового звіту → кінець фокуса «Сон» → перше відкриття застосунку (S.wake).
     Раніше бралось лише перше відкриття: 12.12 власник встав о 6:15, а записалось 12:35. S.wake лишається як є — це сирі дані.
     Час до DAWN — нічне пробудження, а не підйом: тоді беремо наступне джерело. auto — без ручної правки (для листа правок) */
  function upOf(k, auto) {
    const f = (S.hFix && S.hFix[k]) || {}; if (f.up != null && !auto) return f.up;
    const good = (x) => /^\d\d:\d\d$/.test(x || "") && x >= DAWN, w = (S.sleep[k] || {}).wake; if (good(w)) return w;
    const F = focusSleep(k), fw = F && F.wake ? ck(F.wake) : ""; if (good(fw)) return fw;
    return (f.up != null ? f.up0 : S.wake[k]) || "";
  }
  const early = (k) => { const u = upOf(k); return u >= DAWN && u < EARLY; };
  let hAt = 0;
  /* журнал здоровʼя: з 19.11.2026 — у базі (функція ingest розбирає події з iPhone миттєво й шле зміну наживо); без входу в базу — старий файл на GitHub */
  const takeHealth = (h) => { if (h && h.days && h.at !== (HL0 && HL0.at)) { HL0 = h; LS.set("ordo.k.health", h); syncHL(); applyHealth(); render(); const A = API(); if (A.goalsSync) A.goalsSync(); } };
  /* 24.12.2026: день, коли з бази востаннє прочитано кроки (h) й покер (p). Місія, строк якої минув, не провалюється за вчорашньою копією:
     спершу читаємо базу (2 доби без звʼязку — судимо за тим, що є). Пристрій без входу в базу не чекає */
  const FRESH = LS.get("ordo.k.fresh", null) || {};
  const fresh = (w) => { const t0 = today(); if (FRESH[w] === t0) return; FRESH[w] = t0; LS.set("ordo.k.fresh", FRESH);
    if (Q.list.some((q) => q.st === "active" && q.until < t0)) { settle(); if (window.ORDO_GOLD) window.ORDO_GOLD.tick(); render(); }
    scenesLater(); };                                                                       // і сцена «не злітаємо» (gate_no) чекала саме цього
  const stale = (end, bn) => { const B = bn && T() && T().bn ? T().bn() : null;
    if (!LS.get("ordo.k.cloud.init", 0) || diff(end, today()) > 2 || (FRESH.h > end && FRESH.p > end && !(B && B.at && keyOf(new Date(B.at)) <= end))) return false;
    if (Date.now() - hAt > 20e3) loadHealth(true); if (Date.now() - pAt > 20e3) loadPoker(true); return true; };
  let hWatch = false;
  async function loadHealth(force) {
    const C = CLD();
    if (C && !hWatch) { hWatch = true; C.srvOn("health", takeHealth); }
    if (!force && Date.now() - hAt < 60e3) return;
    hAt = Date.now();
    if (C) { const h = await C.srvGet("health"); if (h) { takeHealth(h); fresh("h"); } }
  }

  /* кроки з телефона — у лічильники з позначкою «кроки» і в квести на кроки */
  function applyHealth() {
    if (!HL || !HL.days) return;
    let ch = false;
    for (let k = add(today(), -6); k <= today(); k = add(k, 1)) {
      const h = hDay(k); if (!h || h.steps == null) continue;
      const sFix = hFixOf(k, "steps") != null;                 // ручна правка кроків може й зменшити (зазвичай — лише вгору)
      items(k).forEach(({ t, r }) => { if (srcOf(t) === "steps" && (!r || (r.cur || 0) < h.steps || (sFix && r.auto && r.cur !== h.steps)) && !(r && (r.st === "moved" || r.st === "cancel"))) { setRec(k, t.id, { cur: h.steps, auto: 1 }); ch = true; } });
    }
    /* вага: ціль «зважитися» відмічається сама, щойно в «Здоровʼї» є зважування за день */
    for (let k = add(today(), -6); k <= today(); k = add(k, 1)) {
      if (!(hDay(k) || {}).weight) continue;
      items(k).forEach(({ t, r }) => { if (srcOf(t) === "weight" && (!r || r.st !== "done") && !(r && (r.st === "moved" || r.st === "cancel"))) { setRec(k, t.id, { st: "done", auto: 1 }); ch = true; } });
    }
    /* час у програмі: «щонайменше» — зараховується, щойно набралось; «не більше» — за минулі дні, коли день закрито й ліміт не перевищено.
       «Число» — хвилини за день (Duolingo з одиницею «XP» — XP за день з профілю) */
    for (let k = add(today(), -6); k <= today(); k = add(k, 1)) {
      const h = hDay(k) || {};
      items(k).forEach(({ t, r }) => {
        if (srcOf(t) !== "app" || (r && (r.st === "moved" || r.st === "cancel"))) return;
        const a = appOf(t), m = appMin(k, a.n), du = a.n === "duolingo" ? h.duo || {} : {};
        const fx = appFix(k, a.n) != null;                       // ручна правка — рахунок іде за нею в обидва боки
        if (t.type === "count") { const v = /xp/i.test(t.unit || "") ? du.today || 0 : Math.floor(m); if (v > ((r && r.cur) || 0) || (fx && r && r.auto && !/xp/i.test(t.unit || "") && r.cur !== v)) { setRec(k, t.id, { cur: v, auto: 1 }); ch = true; } return; }
        const ok = a.lim ? k < today() && m <= a.min : m >= a.min || !!du.ext;
        if (ok && (!r || r.st !== "done")) { setRec(k, t.id, { st: "done", auto: 1 }); ch = true; }
        else if (a.lim && m > a.min && r && r.st === "done" && r.auto) { setRec(k, t.id, { st: null, auto: 0 }); ch = true; }   // запізніле «закрив»
        else if (!a.lim && fx && !ok && r && r.st === "done" && r.auto) { setRec(k, t.id, { st: null, auto: 0 }); ch = true; }   // правка вниз: «щонайменше» вже не набралось
      });
    }
    /* медитації: ціль про медитацію відмічається сама (з 1.11 — лише коли за день набралось 10+ хв; автовідмітку за менше знімаємо) */
    for (let k = add(today(), -6); k <= today(); k = add(k, 1)) {
      const m = (hDay(k) || {}).mind || 0; if (!m && k < MIND_CUT) continue;
      items(k).forEach(({ t, r }) => {
        if (srcOf(t) !== "mind" || (r && (r.st === "moved" || r.st === "cancel"))) return;
        if (t.type === "count") { if (m && (!r || (r.cur || 0) < m)) { setRec(k, t.id, { cur: m, auto: 1 }); ch = true; } else if (r && r.auto && (r.cur || 0) > m) { setRec(k, t.id, { cur: m, auto: 1 }); ch = true; } }
        else if (m && (!r || r.st !== "done")) { setRec(k, t.id, { st: "done", auto: 1 }); ch = true; }
        else if (!m && r && r.st === "done" && r.auto) { setRec(k, t.id, { st: null, auto: 0 }); ch = true; }
      });
    }
    Q.list.forEach((q) => {
      if (q.st !== "active" || q.type !== "count" || !/крок/i.test(q.unit || "")) return;
      const fresh = q.skip == null; if (fresh) q.skip = chainSkip(q);
      let sum = 0, fx = false; for (let k = q.from; k <= (q.until < today() ? q.until : today()); k = add(k, 1)) { sum += (hDay(k) || {}).steps || 0; if (hFixOf(k, "steps") != null) fx = true; }
      sum = Math.max(0, sum - q.skip);
      if (fresh && q.skip) { ch = true; if (sum < (q.cur || 0)) { q.cur = sum; q.at = Date.now(); } }      // 16.12: перший перерахунок ланки — знімаємо кроки, які вже забрала попередня
      if (fx && sum < (q.cur || 0)) { q.cur = sum; q.at = Date.now(); ch = true; }      // правка вниз — і місія вниз (виконана лишається виконаною)
      if (sum > (q.cur || 0)) { q.cur = sum; q.at = Date.now(); ch = true; if (q.target && q.cur >= q.target) { q.st = "done"; q.end = today(); q.endSteps = q.until && q.until < today() ? 0 : (hDay(today()) || {}).steps || 0; pendingDone.push(q); } }
    });
    if (ch) { saveQ(); const before = totalXP(); settle(); if (totalXP() > before) toast(`<b>+${totalXP() - before}</b> досвіду`); }
  }
  /* ланцюжок на кроки (16.12.2026): наступна ланка стартує в день, коли закрилась попередня, — кроки того дня до її закриття
     вже зараховані попередній. Попередня після «done» більше не рахується, тож її cur — рівно спожите; спожите в день закриття =
     cur мінус її повні дні до того. Без цього той самий день ішов у дві ланки («Сигнал з Місяця»: 15-те в I і II, 16-те в II і III). */
  function chainSkip(q) {
    const pid = String(q.pid || ""); if (!/>\d+$/.test(pid) || !q.from) return 0;
    const pp = pid.replace(/>\d+$/, ""), prev = Q.list.filter((x) => x.pid === pp && x.st === "done" && x.end === q.from && /крок/i.test(x.unit || "")).pop();
    if (!prev || !prev.from) return 0;
    if (prev.until && prev.end > prev.until) return 0;                                      // 18.12: закрилась уже після строку (дані доїхали вранці) — день старту вона не рахувала
    if (prev.endSteps != null) return prev.endSteps;                                       // кроки дня на мить закриття (з 16.12)
    let before = 0; for (let k = prev.from; k < prev.end; k = add(k, 1)) before += (hDay(k) || {}).steps || 0;
    return Math.max(0, (prev.cur || 0) - before);
  }
  const hm = (min) => `${Math.floor(min / 60)} год ${p2(min % 60)} хв`;
  /* медитації за місяць ("2026-10") чи рік ("2026"). До листопада — сесії: з «Швидких команд», а якщо їх немає — сума записаних днів і місяців;
     з листопада — дні, коли сумарно набралось 10+ хв (MIND_CUT) */
  function periodMind(key) {
    const D = (HL && HL.days) || {}, M = (HL && HL.months) || {}, CM = MIND_CUT.slice(0, 7), CY = MIND_CUT.slice(0, 4);
    const days10 = (pre) => Object.keys(D).filter((k) => k.startsWith(pre) && k >= MIND_CUT && mindDay(D[k])).length;
    const focus = (pre) => Object.keys(D).filter((k) => k.startsWith(pre) && k < MIND_CUT).reduce((a, k) => a + (D[k].mindF || 0), 0);     // сесії фокуса — лише з журналу
    const month = (mk) => { let n = 0; Object.keys(D).forEach((k) => { if (k.startsWith(mk)) n += (D[k].mind || 0) + (D[k].mindF || 0); });
      const u = M[mk]; if (!u || !u.mind) return n;
      const from = u.at ? keyOf(new Date(u.at)) : "9999"; let extra = 0;          // з телефона — «місяць» лише до вчора (без дня, коли рахувалось): доклеюємо дні з журналу від того дня
      Object.keys(D).forEach((k) => { if (k.startsWith(mk) && k >= from) extra += D[k].mind || 0; });
      return Math.max(u.mind + extra + focus(mk), n); };
    if (key.length === 7 && key >= CM) return { steps: days10(key), avg: null };
    const mks = key.length === 7 ? [key] : [...new Set(Object.keys(D).concat(Object.keys(M)).map((k) => k.slice(0, 7)))].filter((m) => m.startsWith(key) && m < CM);
    const y = key.length === 4 && key <= CY && HL && HL.years && HL.years[key] && HL.years[key].mind && HL.years[key].mind + focus(key);
    const n = Math.max(y || 0, mks.reduce((a, m) => a + month(m), 0)) + (key.length === 4 && key >= CY ? days10(key) : 0);
    return n || (key.length === 4 && key >= CY) ? { steps: n, avg: null } : null;
  }
  /* кроки за місяць ("2026-10") чи рік ("2026"): з «Швидких команд», а якщо їх немає — сума записаних днів */
  function periodSteps(key) {
    /* 24.12.2026: рік телефон більше не шле (востаннє — 19.11), тож 2027-й складаємо з місяців: підсумок місяця точніший за суму днів (дні не бачать кроків пізнього вечора) */
    if (key.length === 4 && !(HL && HL.years && HL.years[key])) {
      const ks = Object.keys((HL && HL.days) || {}).filter((k) => k.startsWith(key) && HL.days[k].steps != null), ms = [...new Set(ks.concat(Object.keys((HL && HL.months) || {}).filter((m) => m.startsWith(key))).map((k) => k.slice(0, 7)))].map(periodSteps).filter(Boolean);
      const all = ms.reduce((x, m) => x + m.steps, 0), t0 = today(), past = ks.filter((k) => k < t0).length, now = ks.includes(t0) ? HL.days[t0].steps : 0;
      return ms.length ? { steps: all, avg: past ? Math.round((all - now) / past) : all, at: null } : null;
    }
    const up = HL && (key.length === 4 ? HL.years : HL.months), u = up && up[key];
    const from = u && u.at ? keyOf(new Date(u.at)) : "9999", t0 = today(); let sum = 0, n = 0, was = 0;
    Object.keys((HL && HL.days) || {}).forEach((k) => { const v = HL.days[k].steps; if (k.startsWith(key) && v != null) { sum += v; n++; if (k < from) was += ((((HL0 && HL0.days) || {})[k] || {}).steps) || 0; } });
    if (!u && !n) return null;
    /* 27.12.2026: підсумок телефона (до вчора) порівнюємо лише з днями до нього. Раніше — з сумою разом із сьогоднішнім днем: багато кроків сьогодні
       переважували, і місяць рахувався неповною сумою днів, а середнє — разом із незакінченим днем (84 538 замість 86 558) */
    if (u && u.steps && u.steps >= was) {                     // з телефона — лише до вчора: сьогоднішні (і пропущені з дня підрахунку) кроки доклеюємо з журналу
      let extra = 0, extraPast = 0;
      Object.keys(HL.days || {}).forEach((k) => { const v = HL.days[k].steps; if (k.startsWith(key) && k >= from && v != null) { extra += v; if (k < t0) extraPast += v; } });
      Object.keys(S.hFix || {}).forEach((k) => { const v = hFixOf(k, "steps"); if (v != null && k.startsWith(key) && k < from) extra += v - ((((HL0 && HL0.days) || {})[k] || {}).steps || 0); });     // правка дня, що вже в підсумку телефона
      const nd = u.avg ? Math.round(u.steps / u.avg) : 0;
      return { steps: u.steps + extra, avg: nd && extraPast ? Math.round((u.steps + extraPast) / (nd + Object.keys(HL.days || {}).filter((k) => k.startsWith(key) && k >= from && k < t0 && HL.days[k].steps != null).length)) : u.avg, at: u.at };
    }
    return { steps: sum, avg: Math.round(sum / n), at: null };
  }

  /* разова ціль, яку не встиг зробити, сама переїжджає на сьогодні (як «перенести»; повторювані — ні, вони прийдуть знову) */
  function carryOver() { const P = R.carryPlan(S, today()); P.forEach((x) => setRec(x.k, x.id, x.patch)); return P.length > 0; }

  /* ======================================================= ЗВʼЯЗКИ ЦІЛЕЙ ===== */
  /* повторювані денні цілі, які можна привʼязати до місячної чи річної */
  const faithCount = (from, to) => { const F = faithIdx(), end = to < today() ? to : add(today(), -1); let n = 0; for (let k = from; k <= end; k = add(k, 1)) if (faithful(F, k)) n++; return n; };
  const linkables = () => Object.values(S.tasks).filter((t) => !t.del && t.rep && t.rep.f !== "none" && (!t.end || t.end >= today()))
    .map((t) => ({ id: t.id, t: t.t, type: t.type, unit: t.unit || "" }));
  /* що дали привʼязані цілі за період: «Зробити» — дні виконання, «Число» — сума відміток */
  function linkCount(ids, from, to) {
    let n = 0; const end = to < today() ? to : today();
    for (let k = from; k <= end; k = add(k, 1)) items(k).forEach(({ t, r }) => {            // разом із перенесеними на цей день
      if (!(ids || []).includes(t.id)) return;
      if (t.type === "count") n += (r && r.cur) || 0; else if (isFull(stOf(t, r, k))) n++;
    });
    return n;
  }
  /* вага зі «Здоровʼя» на день k: last — останнє зважування (до 14 днів тому), avg7 — середня за 7 днів */
  function weightOn(k, mode) {
    const D = (HL && HL.days) || {}, ks = Object.keys(D).filter((d) => d <= k && d > add(k, mode === "last" ? -14 : -7) && D[d].weight).sort();
    if (!ks.length) return null;
    if (mode === "last") return D[ks[ks.length - 1]].weight;
    return Math.round(ks.reduce((a, d) => a + D[d].weight, 0) / ks.length * 10) / 10;
  }

  /* ============================================================== ПОКЕР ===== */
  let pAt = 0;
  /* покер: з 20.11.2026 — з бази, наживо (скрипт на компі шле зведення HM3 у функцію бази); без входу в базу — нічого */
  const takePoker = (p) => { if (p && p.days && p.at !== (PK && PK.at)) { PK = p; LS.set("ordo.k.poker", p); applyPoker(); render(); const A = API(); if (A.goalsSync) A.goalsSync(); if (A.tab && A.tab() === "treasury" && A.renderTreasury) A.renderTreasury(); } };
  let pWatch = false;
  async function loadPoker(force) {
    const C = CLD(); if (!C) return;
    if (!pWatch) { pWatch = true; C.srvOn("poker", takePoker); }
    if (!force && Date.now() - pAt < 5 * 60e3) return;
    pAt = Date.now();
    const p = await C.srvGet("poker"); if (p) { takePoker(p); fresh("p"); }
  }
  const pDay = (k) => (PK && PK.days && PK.days[k]) || null;
  /* роздачі з HM3 — у лічильники з одиницею «роздач» (квести на роздачі рахуються з них самі) */
  function applyPoker() {
    if (!PK || !PK.days) return;
    let ch = false;
    for (let k = add(today(), -6); k <= today(); k = add(k, 1)) {
      const p = pDay(k); if (!p || !p.hands) continue;
      items(k).forEach(({ t, r }) => { if (t.type === "count" && srcOf(t) === "poker" && (!r || (r.cur || 0) < p.hands) && !(r && (r.st === "moved" || r.st === "cancel"))) { setRec(k, t.id, { cur: p.hands, auto: 1 }); ch = true; } });
    }
    if (ch) { const before = totalXP(); settle(); if (totalXP() > before) toast(`<b>+${totalXP() - before}</b> досвіду`); }
  }
  /* ціль зі трюму: витрати в категоріях за день не більші за ліміт; день зараховується, коли виписка його вже покрила */
  const bankSpent = (t, k) => T() && T().ready() && t.bank && t.bank.cats && t.bank.cats.length ? T().spentIn(t.bank.cats, k, k) : null;
  function applyBank() {
    if (!T() || !T().ready()) return;
    let ch = false;
    for (let k = add(today(), -6); k < today(); k = add(k, 1)) {
      if (T().at() <= k) continue;
      items(k).forEach(({ t, r }) => {
        if (srcOf(t) !== "bank" || (r && (r.st === "moved" || r.st === "cancel"))) return;
        const sp = bankSpent(t, k); if (sp == null) return;
        const ok = sp <= (t.bank.limit || 0);
        if (ok && (!r || r.st !== "done")) { setRec(k, t.id, { st: "done", auto: 1 }); ch = true; }
        else if (!ok && r && r.st === "done" && r.auto) { setRec(k, t.id, { st: null, auto: 0 }); ch = true; }      // запізніла транзакція
      });
    }
    if (ch) { const before = totalXP(); settle(); if (totalXP() > before) toast(`<b>+${totalXP() - before}</b> досвіду`); }
  }
  /* роздачі за місяць ("2026-10") чи рік ("2026"): з HM3, а якщо їх немає — сума записаних днів */
  function periodHands(key) {
    const up = PK && (key.length === 4 ? PK.years : PK.months), u = up && up[key];
    let sum = 0, n = 0;
    Object.keys((PK && PK.days) || {}).forEach((k) => { const v = PK.days[k].hands; if (k.startsWith(key) && v) { sum += v; n++; } });
    if (!u && !n) return null;
    const hands = Math.max(u ? u.hands : 0, sum);
    /* з 20.11.2026 — ще й готові цифри HM3 за місяць / рік: виграш, рейк, VPIP, PFR, 3-bet, WTSD, W$SD, агресія */
    const st = u && u.vpip != null ? { net: u.net, vpip: u.vpip, pfr: u.pfr, tbet: u.tbet, wtsd: u.wtsd, wsd: u.wsd } : {};
    return Object.assign({ steps: hands, hands, avg: n ? Math.round(sum / n) : null }, st);
  }

  /* сюжетні місії етапу (story.js, 31.12.2026): скільки днів періоду відповідають умові й найдовша серія.
     mind — 10+ хв медитації, duo — 10+ хв Duolingo, food — доповідь із їжею «по голоду» (80+), clean — доба без зривів, vow — без зриву протоколу vid
     (clean і vow — лише прожиті доби; доба з вікном серії vow не продовжує й не обриває). cur — серія зараз: сьогоднішній день, поки не зроблений, її не рве */
  function spanDays(kind, from, to, vid) {
    const t0 = today(), D = (HL && HL.days) || {}, past = kind === "clean" || kind === "vow", end = past ? (to < t0 ? to : add(t0, -1)) : to < t0 ? to : t0, F = past ? faithIdx() : null;
    const win = kind === "vow" ? new Set(LS.get("ordo.log", []).filter((e) => e.k === "mark" && e.v === vid).map((e) => e.d)) : null;
    const ok = { mind: (k) => mindDay(D[k]), duo: (k) => appMin(k, "duolingo") >= 10, food: (k) => { const J = S.journal[k]; return !!(J && J.sent && J.meal === "g"); }, clean: (k) => faithful(F, k), vow: (k) => faithful(F, k, vid) }[kind];
    let n = 0, run = 0, best = 0;
    for (let k = from; k <= end; k = add(k, 1)) { if (ok(k)) { if (win && win.has(k)) continue; n++; run++; best = Math.max(best, run); } else if (k !== t0) run = 0; }
    return { n, best, cur: run };
  }

  /* ============================================================ ДОПОВІДЬ ===== */
  /* щоденний звіт: що було за день, настрій, позначки. Пишеться поступово (зберігається з кожною літерою),
     «Віддати доповідь» — і ціль «Journaling» закривається; писар читає доповіді й зважає на них у квестах, подіях і листах-зведеннях */
  const MOODS = [["1", "важкий"], ["2", "так собі"], ["3", "рівний"], ["4", "добрий"], ["5", "світлий"]];
  /* їжа дня: з 31.12.2026 — пʼять відміток (rules.js FOODS; Андрій: «шкалу замінимо на відмітки, просто їх буде 5»), 22–31.12 був слайдер 0–100.
     J.food — число відмітки, а J.meal — його зона: g від 80, y 30–79, r до 30. Зону читають місії, медалі, умови сцен, Каллі й конектор;
     старі доповіді мають лише зону. Скільки вікна знімається — rules.js mealCost(), app.js mealPlan() */
  const MEALS = [["g", "по голоду", "meal-ok"], ["y", "зайве", "meal-snack"], ["r", "перебір", "meal-feast"]];
  const MZ_GEN = ["січня", "лютого", "березня", "квітня", "травня", "червня", "липня", "серпня", "вересня", "жовтня", "листопада", "грудня"];
  /* підказка під відмітками: що зніметься з вікон Раціону, коли доповідь буде віддано */
  function foodNote(k, J) {
    const A = API(), n = J.food, z = foodZone(n), P = A.mealPlan ? A.mealPlan(k, n) : null; if (!P) return "";
    if (n == null) return J.meal ? `<p class="dy-note ml-note">Тоді було: ${mealHTML(J.meal)}</p>` : `<p class="dy-note ml-note">Обери, що найближче до правди. Число під відміткою — скільки вікна Раціону вона коштує.</p>`;
    if (P.st === "early") return `<p class="dy-note ml-note">${z === "g" ? "Рівний день — вікна не чіпаємо." : `Вікна Раціону відмітки знімають з 1 січня, поки що це лише оцінка.${z === "r" ? " Якщо був зрив — відміть його на Протоколах." : ""}`}</p>`;
    if (P.st === "breach") return `<p class="dy-note ml-note ml-note--r">Цього дня вже записано зрив Раціону — оцінка нічого не додає.</p>`;
    if (P.st === "mark") return `<p class="dy-note ml-note">Цього дня вже відмічено ціле вікно — вдруге не знімається.</p>`;
    const dots = `<span class="ml-win" aria-hidden="true">${A.winDots(P.limit, P.left, P.st === "take" ? P.f : 0, P.plus)}</span>`, mon = MZ_GEN[+P.mk.slice(5) - 1];
    if (P.st === "free") return `<div class="ml-cost">${dots}<p>Рівний день — нічого не знімається. Лишається <b>${A.winN(P.left)} з ${P.limit}</b> вікон ${mon}.</p></div>`;
    if (P.st === "over") return `<div class="ml-cost ml-cost--r">${dots}<p>${P.left ? `Треба ${A.winN(P.f)} вікна, а лишилось ${A.winN(P.left)}` : `Вікна ${mon} вичерпано`} — з відправкою це <b>зрив Раціону</b>, стрік з нуля.</p></div>${P.mk === today().slice(0, 7) && window.ORDO_GOLD && window.ORDO_GOLD.winReady() ? `<button type="button" class="btn btn--gold ml-plus" data-ds="winplus">Спершу додати запасний ілюмінатор</button>` : ""}`;
    return `<div class="ml-cost">${dots}<p>З відправкою: <b>−${A.winN(P.f)} ${P.f === 1 ? "вікно" : "вікна"}</b>, лишиться ${A.winN(P.after)} з ${P.limit}.${z === "r" ? " День заморожується." : " Стрік іде далі."}</p></div>`;
  }
  function foodHTML() {
    return `<div class="dy-f ml-f" id="mlBox"><label id="mlLbl">Їжа дня</label>
      <div class="ml-five" role="group" aria-labelledby="mlLbl">${FOODS.map((x) => { const c = mealCost(x.n);
        return `<button type="button" class="ml-b" data-ds="food" data-food="${x.n}" aria-pressed="false" aria-label="${x.t}: ${x.d}. ${c ? `Мінус ${API().winN(c)} вікна` : "Вікно ціле"}"><i style="--f:${c}"></i><b>${x.t}</b><span>${c ? `−${API().winN(c)}` : "0"}</span></button>`; }).join("")}</div>
      <p class="ml-say"></p>
      <div class="ml-out" aria-live="polite"></div></div>`;
  }
  /* оновлює блок на місці, без перемальовування аркуша: текст доповіді й прокрутка лишаються, як були */
  function foodPaint() {
    const b = $("mlBox"); if (!b || !sh) return;
    const J = S.journal[sh.k] || {}, n = J.food, f = foodMark(n);
    b.className = `dy-f ml-f${n != null ? ` ml--${foodZone(n)}` : ""}`;
    b.querySelectorAll("[data-food]").forEach((x) => { const on = f != null && +x.dataset.food === n; x.classList.toggle("is-on", on); x.setAttribute("aria-pressed", on); });
    b.querySelector(".ml-say").textContent = f ? f.d : n != null ? `За старою шкалою було ${n} зі 100` : "";
    b.querySelector(".ml-out").innerHTML = foodNote(sh.k, J);
  }
  function foodSet(n) {
    if (!sh || sh.mode !== "journal") return; const J = S.journal[sh.k] = S.journal[sh.k] || {};
    if (n == null) { delete J.food; J.meal = null; } else { J.food = n; J.meal = foodZone(n); }
  }
  function foodSave() { S.journal[sh.k].at = Date.now(); saveS(); }
  /* n — число дня: відмітка має свою назву, проміжне зі слайдера (22–31.12) — число й зону */
  const mealHTML = (m, n) => { const x = MEALS.find((y) => y[0] === m), f = foodMark(n); return x ? `<span class="ml-tag ml--${m}"><svg><use href="#i-${x[2]}"/></svg>${f ? f.t : `${n != null ? `${n} · ` : ""}${x[1]}`}</span>` : ""; };
  /* позначки доповіді (id — у базі, ordo.day/journal/<день>.tags; старі id не міняти). З 21.11 — дві групи й більше подій та станів */
  /* 9.12.2026 (Каллі, ядро; побажання з доповіді 8.12): ще почуття — надія, натхнення, потік, полегшення, смуток, хвилювання, сором */
  const JTAG_G = [
    ["Що було", { work: "робота", study: "навчання", people: "люди", family: "родина", date: "побачення", poker: "покер", games: "ігри", read: "читання", body: "тіло", walk: "прогулянка", money: "гроші", screen: "залип в екран", ill: "хворів", fest: "свято" }],
    ["Що відчував", { joy: "радість", calm: "спокій", grat: "вдячність", proud: "гордість", hope: "надія", insp: "натхнення", flow: "потік", relief: "полегшення", tired: "втома", bored: "нудьга", lonely: "самотність", sad: "смуток", angry: "роздратування", anx: "тривога", worry: "хвилювання", shame: "сором", urge: "спокуса — встояв", win: "перемога", fall: "зрив" }]
  ];
  const JTAGS = Object.assign({}, ...JTAG_G.map(([, o]) => o));
  const jSent = (k) => !!(S.journal[k] && S.journal[k].sent);
  const journalCount = (from, to) => { let n = 0; const end = to < today() ? to : today(); for (let k = from; k <= end; k = add(k, 1)) if (jSent(k)) n++; return n; };
  function applyJournal() {
    let ch = false;
    for (let k = add(today(), -6); k <= today(); k = add(k, 1)) {
      if (!jSent(k)) continue;
      items(k).forEach(({ t, r }) => { if (srcOf(t) === "journal" && (!r || r.st !== "done") && !(r && (r.st === "moved" || r.st === "cancel"))) { setRec(k, t.id, { st: "done", auto: 1 }); ch = true; } });
    }
    return ch;
  }
  function openJournal(k) { openSheet("journal", null, k || today()); }
  let jT = 0;
  function jAutosave(v) {
    if (!sh || sh.mode !== "journal") return;
    const J = S.journal[sh.k] = S.journal[sh.k] || {}; J.text = v; J.at = Date.now();
    clearTimeout(jT); jT = setTimeout(() => { jT = 0; saveS(); const el = $("jSaved"); if (el) el.textContent = `збережено о ${clock(J.at)}`; }, 400);
  }
  const jFlush = () => { if (jT) { clearTimeout(jT); jT = 0; saveS(); } };
  /* 24.12.2026: до 04:30 кнопка веде у вчорашню доповідь, якщо її ще не віддано: о 00:30 вона писалась у щойно початий день, а з 1 січня й оцінка їжі
     знімала б вікно не того дня (31-го вночі — навіть не того місяця) */
  const jDay = () => { const t = today(), y = add(t, -1); return hmNow2() < "04:30" && !jSent(y) ? y : t; };
  function confessStatus() {
    const el = $("confessSt"), b = $("confessBtn"); if (!el) return;
    const k = jDay(), J = S.journal[k];
    el.textContent = jSent(k) ? "віддано сьогодні" : J && (J.text || "").trim() ? "чернетка — допиши й віддай" : k === today() ? "як минув день?" : `за ${human(k)}: як минув день?`;
    if (b) b.classList.toggle("is-done", jSent(k));
  }

  /* ======================================================== НІЧНА ВАРТА ===== */
  /* відкрив корабель між 00:30 і 04:30 — приходить офіцер: що розбудило? Тривогу кладемо на ранок і дихаємо;
     вранці той самий офіцер повертає її: справа, відпустити чи доручення на день. Наступний день — легший протокол */
  const hmNow = () => { const n = new Date(); return `${p2(n.getHours())}:${p2(n.getMinutes())}`; };
  const isNight = () => { const x = hmNow(); return x >= "00:30" && x < "04:30"; };
  const TOPICS = { work: "робота", money: "гроші", poker: "покер", health: "здоровʼя", people: "люди", future: "майбутнє", none: "без причини" };
  const TOPIC_ABOUT = { work: "роботу", money: "гроші", poker: "покер", health: "здоровʼя", people: "людей", future: "майбутнє" };
  const lostOf = (id) => !!(window.ORDO_CREW && window.ORDO_CREW.lost && window.ORDO_CREW.lost(id)), alive = (id) => (lostOf(id) ? window.ORDO_CREW.alive(id) : id);      // 31.12.2026: пішов з історії (hall.js lostAt)
  const NIGHT_KEEPERS = () => ["supreme", "seneschal", "chronicler"].concat((D().VOWS || []).map((v) => v.id)).filter((id) => !lostOf(id));
  const NL = {
    open: ["Тихо, пілоте. Ніч — не час для маневрів, я тут на вахті.", "Не спиться? Я посиджу поруч. Говоримо пошепки.", "Ніч довга, але вона мине. Я тут."],
    anx: ["Тривога вночі завжди більша, ніж є насправді. Віддай її мені до ранку — я збережу.", "Вночі думки кидають довгі тіні, як камінці на Місяці. Запиши — і я покладу це на ранок."],
    awake: ["Буває. Не дивись на годинник — він тільки підганяє. Телефон зараз відкладемо.", "Не воюй зі сном — він приходить, коли за ним не женуться."],
    bye: ["Тоді спи. Я на вахті до світанку.", "Добре. Екран донизу — і в темряву. Добраніч, пілоте."],
    let: ["Правильно. Ніч перебільшує — ранок ставить на місце.", "Відпущено. Якщо повернеться — вирішимо вдень, на свіжу голову."],
    siren: ["Чую сирену, пілоте. Спершу — не думки, а стіни.", "Тривога. Я поруч. Спершу безпека, все інше — потім."],
    safe: ["Добре. Ти зробив усе, що залежить від тебе. Небо цієї ночі — не твоя вахта, на ній стоять інші.", "Ти в безпечнішому місці — це головне. Тепер просто чекаємо відбою разом."],
    stay: ["Твій вибір, пілоте, тиснути не буду. Але хоча б подалі від вікон — у коридор, за дві стіни. Ковдру можна взяти з собою.", "Розумію — сил вставати нема. Тоді хоча б не біля вікна: дві стіни між тобою й вулицею — вже інша ніч."],
    ground: ["Назви про себе пʼять речей, які бачиш. Чотири — які чуєш. Три — яких торкаєшся. Повільно. Я рахую з тобою.", "Притисни долоні до підлоги чи стіни — відчуй, яка вона тверда й холодна. Ти тут, у цій кімнаті, і ти не сам."]
  };
  /* дихання: 4·7·8 — заспокоїтись і заснути; 4·6 — без затримок, коли серце калатає (сирена) */
  const PATS = {
    478: { name: "4 · 7 · 8", rounds: 4, ph: [["вдих через ніс", 4, "in"], ["затримай подих", 7, "hold"], ["видих через рот", 8, "out"]], note: "Чотири кола. Видих повільний, через рот. Думки приходять — хай пливуть далі." },
    46: { name: "4 · 6", rounds: 6, ph: [["вдих через ніс", 4, "in"], ["довгий видих", 6, "out"]], note: "Без затримок: спокійний вдих, видих довший за вдих. Шість кіл — близько хвилини." }
  };
  /* сон відрізками: сума сну й час без сну між відрізками (через північ — теж) */
  const tMin = (x) => { if (!x) return null; const [hh, mm] = x.split(":").map(Number); return hh * 60 + mm; };
  const span = (a, b) => { const x = tMin(a), y = tMin(b); if (x == null || y == null) return 0; let m = y - x; if (m < 0) m += 1440; return m < 16 * 60 ? m : 0; };
  const slTotal = (x) => { const base = span(x.bed, x.wakeV); return base ? Math.max(0, base - (+x.awake || 0) + (+x.nap || 0)) : 0; };
  const shiftT = (t, d) => { const m = ((tMin(t) || 0) + d + 1440) % 1440; return `${p2(Math.floor(m / 60))}:${p2(m % 60)}`; };
  function slTotals(segs) { let min = 0, gap = 0; (segs || []).forEach((x, i) => { min += span(x.a, x.b); if (i) gap += span(segs[i - 1].b, x.a); }); return { min, gap }; }
  function slTimes() { const b = $("slB"), w = $("slW"); if (b && b.value) sh.bed = b.value; if (w && w.value) sh.wakeV = w.value; }
  function readSegs() { if (!sh || !sh.segs) return; const el = el0(); if (!el) return; el.querySelectorAll("[data-sa]").forEach((i) => { const x = sh.segs[+i.dataset.sa]; if (x) x.a = i.value; }); el.querySelectorAll("[data-sb]").forEach((i) => { const x = sh.segs[+i.dataset.sb]; if (x) x.b = i.value; }); }
  let nbTimer = 0;
  async function nightScene() {
    const h = H(), t0 = today(), N = S.night[t0];
    /* 4.12.2026: питання без відповіді (сцену змахнули чи перервав перезапуск) повертається при наступному відкритті; пауза — лише 20 хв посеред розмови або 2 хв після явного закриття */
    if (!h || (N && (N.done || (N.kind && Date.now() - (N.ts || 0) < 20 * 60e3) || (N.shut && Date.now() - N.shut < 2 * 60e3)))) return;
    const giver = (N && N.keeper) || pick(NIGHT_KEEPERS());
    S.night[t0] = Object.assign(N || { at: hmNow() }, { keeper: giver, ts: Date.now() }); saveS();
    h.stage(giver);
    const shut = () => { S.night[t0].shut = Date.now(); saveS(); };
    if ((await h.say(pick(NL.open))) === "closed") return shut();
    const i = await h.choose("Що тебе розбудило?", ["Повітряна тривога", "Тривога на душі", "Щось муляє", "Просто не спиться", "Нічого, засинаю"]);
    if (i === "closed") return shut();
    const kind = ["siren", "anx", "bug", "awake", "fine"][i]; S.night[t0].kind = kind; S.night[t0].ts = Date.now(); saveS();
    if (kind === "fine") { S.night[t0].done = 1; S.night[t0].end = hmNow(); saveS(); await h.say(pick(NL.bye)); if (h.isOpen()) h.close(); return; }
    if (kind === "siren") {                 // повітряна тривога: спершу укриття, потім — тіло, а не думки
      if ((await h.say(pick(NL.siren))) === "closed") return;
      const w = await h.choose("Ти в укритті або хоча б за двома стінами?", ["Так, я в безпечнішому місці", "Іду туди зараз", "Лишаюсь у ліжку"]);
      if (w === "closed") return;
      if (w === 1) { S.night[t0].ts = 0; saveS(); await h.say("Іди. Телефон і воду — з собою. Як дійдеш — відкрий мене знову, я почекаю."); if (h.isOpen()) h.close(); return; }
      if ((await h.say(pick(w === 0 ? NL.safe : NL.stay))) === "closed") return;
      const j = await h.choose("Поки чекаємо відбою:", ["Подихаємо (4 · 6)", "Заземлитись", "Відбій уже був — спати"]);
      if (j === "closed") return;
      if (j === 1) { await h.say(pick(NL.ground)); const z = await h.choose("Як зараз?", ["Тихіше. Подихаю ще", "Краще, лягаю"]); if (h.isOpen()) h.close(); if (z === 0) nightSheet("breath", 46); else { S.night[t0].done = 1; saveS(); } return; }
      if (h.isOpen()) h.close();
      if (j === 0) nightSheet("breath", 46); else { S.night[t0].done = 1; saveS(); }
      return;
    }
    if (kind === "awake") {
      await h.say(pick(NL.awake));
      const j = await h.choose("Подихаємо хвилину?", ["Так, подихаю", "Ні, просто лягаю"]);
      if (h.isOpen()) h.close();
      if (j === 0) nightSheet("breath"); else { S.night[t0].done = 1; saveS(); }
      return;
    }
    await h.say(pick(NL.anx));
    if (h.isOpen()) h.close();
    nightSheet("park");
  }
  function nightSheet(step, pat) { openSheet("night", null, today()); sh.step = step; sh.pat = pat || 478; renderSheet(); if (step === "breath") breathe(); }
  /* дихання 4-7-8, чотири кола; коло — вдих 4 с, затримка 7 с, видих 8 с */
  function breathe() {
    clearInterval(nbTimer);
    const P = PATS[(sh && sh.pat) || 478], PH = P.ph;
    let round = 0, ph = 0, left = PH[0][1];
    const show = () => { const o = $("nbOrb"), t = $("nbT"), n = $("nbN"); if (!o) return false;
      if (left === PH[ph][1]) o.style.transition = PH[ph][2] === "hold" ? "none" : `transform ${PH[ph][1]}s ease-in-out`;     // тривалість анімації = тривалість фази
      o.className = `nb__orb is-${PH[ph][2]}`; t.textContent = PH[ph][0]; n.textContent = left; return true; };
    setTimeout(show, 30);
    nbTimer = setInterval(() => {
      if (!sh || sh.mode !== "night" || sh.step !== "breath") { clearInterval(nbTimer); return; }
      left--;
      if (left <= 0) { ph++; if (ph >= PH.length) { ph = 0; round++; } if (round >= P.rounds) { clearInterval(nbTimer); nightRest(P.rounds); return; } left = PH[ph][1]; buzz("light"); }
      show();
    }, 1000);
  }
  function nightRest(rounds) {
    const N = S.night[today()]; if (N) { N.breath = Math.max(N.breath || 0, rounds); N.done = 1; N.end = hmNow(); saveS(); }
    if (sh && sh.mode === "night") { sh.step = "rest"; renderSheet(); }
  }
  /* ранок: офіцер повертає покладене на збереження */
  async function nightMorning() {
    const h = H(), t0 = today(), N = S.night[t0];
    if (!h || isNight() || !N || !(N.kind === "anx" || N.kind === "bug") || N.dealt) return true;
    h.stage(N.keeper || "supreme");
    const what = N.text ? `«${N.text}»` : TOPIC_ABOUT[N.topic] ? `тривогу про ${TOPIC_ABOUT[N.topic]}` : "свою тривогу";
    if ((await h.say(`Уночі${N.at ? `, о ${N.at},` : ""} ти віддав мені на збереження ${what}. Ранок тверезіший за ніч.`)) === "closed") return false;
    const i = await h.choose("Що з нею зробимо?", ["Зробити справою на сьогодні", "Відпустити — це була ніч", "Дай доручення на день"]);
    if (i === "closed") return false;
    N.dealt = ["task", "let", "quest"][i]; saveS();
    if (i === 0) {
      const id = uid();
      S.tasks[id] = { id, t: N.text ? `Розібратися: ${N.text}` : `Один крок щодо: ${TOPICS[N.topic] || "тривоги"}`, type: "do", diff: "normal", rep: { f: "none" }, start: t0, created: t0, mt: Date.now(), notes: "з нічної варти" };
      saveS(); render();
      return (await h.say("Записав у справи дня. Один маленький крок — і вона втратить половину ваги.")) !== "closed";
    }
    if (i === 1) return (await h.say(pick(NL.let))) !== "closed";
    const q = draw("rare", N.topic === "money" ? "night-money" : "night");
    if (!q) return true;
    Q.list.push(q); Q.clock.rare = t0; saveQ();
    return offerScene(q);
  }
  /* день після неспокійної ночі */
  const roughNight = (k) => { const N = S.night[k]; return !!(N && N.kind && N.kind !== "fine"); };

  /* ============================================================ СТОРОЖ ===== */
  /* стежить лише за джерелами, що вже колись працювали: замовкло довше звичайного — кажемо, що саме і як полагодити */
  function watch() {
    const now = Date.now(), t0 = today(), hr = new Date().getHours(), awake = hr >= 10 && !isNight(), raw = (k) => (HL0 && HL0.days && HL0.days[k]) || {};     // діагностика джерел — як прийшло, без ручних правок
    const ago = (ms) => { const m = Math.max(1, Math.round(ms / 6e4)); return m < 90 ? `${m} хв` : m < 2880 ? `${Math.round(m / 60)} год` : `${Math.round(m / 1440)} дн.`; };
    const back = (n) => { const a = []; for (let i = 0; i < n; i++) a.push(add(t0, -i)); return a; };
    const out = [], put = (id, name, armed, bad, what, fix) => out.push({ id, name, st: !armed ? "off" : bad ? "bad" : "ok", what, fix });
    const hAt = HL0 && HL0.at ? Date.parse(HL0.at) : 0;
    put("health", "Здоровʼя з телефона", !!hAt, awake && now - hAt > 6 * 3600e3, hAt ? `останні дані ${ago(now - hAt)} тому` : "ще не приходило",
      "Перевір, що команда «корабель - Кроки/Медитації» увімкнена й не просить підтвердження. Відкрий «Здоровʼя» — тригер сам відправить кроки.");
    const st0 = raw(t0).steps;
    put("steps", "Кроки", back(14).filter((k) => raw(k).steps != null).length >= 2, hr >= 13 && st0 == null, st0 != null ? `сьогодні ${fmtN(st0)}` : "сьогодні ще не приходили",
      "Відкрий «Здоровʼя» або натисни «Оновити з телефона».");
    const wl = back(14).find((k) => raw(k).weight);
    put("weight", "Вага", back(14).filter((k) => raw(k).weight).length >= 2, !back(3).some((k) => raw(k).weight), wl ? `остання — ${human(wl)}` : "ще не приходила",
      "Якщо зважувався — перевір, що в команді вага передається як Текст. Якщо ні — просто зважся.");
    const sl = back(14).find((k) => raw(k).sleepMin);
    put("sleep", "Сон зі «Здоровʼя»", back(14).filter((k) => raw(k).sleepMin).length >= 2, hr >= 11 && !raw(t0).sleepMin && !raw(add(t0, -1)).sleepMin, sl ? `остання ніч — ${human(sl)}` : "ще не приходив",
      "Перевір автоматизацію, що зранку шле сон (bed / wake).");
    const stuck = []; [add(t0, -1), t0].forEach((k) => Object.entries(raw(k).apps || {}).forEach(([n, a]) => { if (a.openAt && !byScr(n, t0) && now - a.openAt > (n === "reading" ? 5 : 3) * 3600e3) stuck.push(`${appName(n)} з ${clock(a.openAt)}`); }));
    const lost = Object.entries(raw(t0).apps || {}).filter(([n, a]) => a.lost && !byScr(n, t0)).map(([n, a]) => `${appName(n)} ${a.lost}`), lostN = Object.values(raw(t0).apps || {}).reduce((x, a) => x + (a.lost || 0), 0);
    /* тривога — лише коли програма за день не має жодної цілої сесії (3+ подій): схоже, вимкнена автоматизація. Події без пари й «зависла» сесія — тихо: у хвилини вони не йдуть */
    const broken = Object.entries(raw(t0).apps || {}).filter(([n, a]) => (a.lost || 0) >= 3 && !(a.min > 0) && !byScr(n, t0)).map(([n]) => appName(n));
    /* Screen Time (27.12.2026): підсумок доби приходить після кожного «закрив» YouTube / Reddit / Duolingo; тривога — понад добу тиші */
    const scrOn = !!(HL0 && HL0.scrFrom), scrAt = scrOn ? Math.max(0, ...back(14).map((k) => Date.parse(raw(k).scr || "") || 0)) : 0;
    if (scrOn) put("screen", "Screen Time", true, awake && now - scrAt > 30 * 3600e3, scrAt ? `оновлено ${ago(now - scrAt)} тому` : "давно не приходив",
      "Запусти команду «Стала час» вручну. Якщо спрацює, перевір автоматизацію «Програма закрита» для YouTube і Reddit.");
    put("apps", scrOn ? "Читання й медитація" : "Час у програмах", back(14).some((k) => Object.keys(raw(k).apps || {}).length), broken.length > 0,
      broken.length ? `${broken.join(", ")}: сьогодні жодної цілої сесії` : lost.length || stuck.length ? `дрібні збої iOS${lost.length ? ` — без пари: ${lost.join(", ")}` : ""}${stuck.length ? ` — відкрито без закриття: ${stuck.join(", ")}` : ""}; у хвилини не йдуть, робити нічого не треба` : "відкриття й закриття доходять",
      "Схоже, не спрацьовує автоматизація «Відкрито» чи «Закрито» (для читання — «фокус вимикається») — перевір сіру команду: тригер і «Введення: Текст».");
    const B = LS.get("ordo.k.bank", null), bAt = B && B.at ? Date.parse(B.at) : 0;
    put("bank", "Виписка монобанку", !!bAt, awake && now - bAt > 8 * 3600e3, bAt ? `оновлена ${ago(now - bAt)} тому` : "ще не приходила",
      "У Трюму натисни «↻ оновити виписку». Не допоможе — можливо, протух токен монобанку; скажи Claude.");
    const pend = Object.values((LS.get("ordo.gold", {}) || {}).out || {}).filter((o) => o.kind === "white" && o.st === "pending").sort((a, b) => a.at - b.at)[0];
    if (pend) put("white", "Переказ на білу картку", true, now - pend.at > 40 * 6e4, `${fmtN(pend.amt)} ₴ чекають ${ago(now - pend.at)}`,
      "Переконайся, що переказ справді пішов на білу картку (…9467) з власної картки, і онови виписку. Доба без поповнення — кредити повернеться само.");
    const pAt = PK && PK.at ? Date.parse(PK.at) : 0;
    put("poker", "Роздачі з HM3", Object.keys((PK && PK.days) || {}).filter((k) => k >= add(t0, -14)).length >= 2, now - pAt > 4 * 864e5, pAt ? `останні ${ago(now - pAt)} тому` : "ще не приходили",
      "Якщо грав — перевір, що на компі працює вивантаження з HM3. Якщо не грав — усе гаразд.");
    const dAt2 = DROP && DROP.at ? Date.parse(DROP.at) : 0;
    put("writer", "Нічний писар", !!dAt2, now - dAt2 > 30 * 3600e3, dAt2 ? `приходив ${ago(now - dAt2)} тому` : "ще не приходив",
      "Нічне завдання писаря не відпрацювало — скажи Claude, він гляне, що сталось.");
    const errs = (LS.get("ordo.k.errs", []) || []).filter((e) => now - Date.parse(e.at) < 864e5);
    put("errors", "Помилки корабля", true, errs.length > 0, errs.length ? `за добу ${errs.length}: ${errs[errs.length - 1].msg}` : "без помилок за добу",
      "Скинь Claude скріншот цього вікна — він знайде, що зламалось.");
    return out;
  }

  /* ================================================================ ЗАЛ ===== */
  /* тренування: позначка «тренування» (t.gym) або назва — зал, кардіо…; gym: false — вимкнено вручну */
  const { isGym } = R;
  const isLift = (t) => !!(t && /(^|[^а-яіїєґ])зал([^а-яіїєґ]|$)|gym|силов/i.test(t.t || ""));     // зал — ще й таблиця підходів для порад
  const wKey = (k, id) => `${k}|${id}`;
  const clock = (ms) => { const d = new Date(ms); return `${p2(d.getHours())}:${p2(d.getMinutes())}`; };
  /* завершені тренування по днях: таблиця підходів (зал) + тексти, написані по ходу */
  function sessions() {
    const days = new Set(Object.keys(GYM.log).filter((k) => GYM.log[k].ex && GYM.log[k].ex.length));
    Object.keys(GYM.w).forEach((x) => { if (GYM.w[x].fin && (GYM.w[x].text || "").trim()) days.add(x.split("|")[0]); });
    return [...days].sort().map((k) => {
      const L = GYM.log[k] || {};
      const text = Object.keys(GYM.w).filter((x) => x.startsWith(k + "|") && GYM.w[x].fin && (GYM.w[x].text || "").trim())
        .map((x) => { const t = S.tasks[x.split("|")[1]]; return (t ? `${t.t}: ` : "") + GYM.w[x].text.trim(); }).join("\n");
      return { k, ex: L.ex || [], note: L.note || "", text, custom: !!L.custom };
    });
  }
  /* для Спортвідсіку: дні залу (таблиця підходів або повністю виконана справа «зал») і кардіо за період */
  const CARDIO_RE = /кардіо|cardio|велик|велотренаж/i;
  function trainDays(a, b) {
    const gym = [], cardio = [], end = b < today() ? b : today();
    for (let k = a; k <= end; k = add(k, 1)) {
      const its = items(k), fin = (t) => GYM.w[wKey(k, t.id)] && GYM.w[wKey(k, t.id)].fin;
      if ((GYM.log[k] && GYM.log[k].ex && GYM.log[k].ex.length) || its.some(({ t, r }) => isLift(t) && (isFull(stOf(t, r, k)) || fin(t)))) gym.push(k);
      if ((GYM.cd[k] && GYM.cd[k].iv && GYM.cd[k].iv.length) || its.some(({ t, r }) => CARDIO_RE.test(t.t || "") && (isFull(stOf(t, r, k)) || fin(t)))) cardio.push(k);
    }
    return { gym, cardio };
  }
  /* найближча справа з міткою (зал / кардіо), ще не виконана й не скасована — від дати from */
  function nextMarked(from, test) {
    for (let i = 0; i < 21; i++) {
      const k = add(from, i), it = items(k).find(({ t, r }) => { const st = stOf(t, r, k); return test(t) && st !== "moved" && st !== "cancel" && !isFull(st) && st !== "fix"; });
      if (it) return { k, id: it.t.id, t: it.t.t };
    }
    return null;
  }
  /* Спортвідсік → «Почати тренування»: аркуш залу на сьогодні з планом (вправи й ваги, які радить Кофі) */
  /* Спортвідсік → «Кардіо»: аркуш справи-кардіо на сьогодні з конструктором інтервалів */
  function cardioOpen() {
    const t0 = today(), t = (items(t0).find(({ t }) => CARDIO_RE.test(t.t || "")) || {}).t || Object.values(S.tasks).find((x) => !x.del && CARDIO_RE.test(x.t || "") && x.rep && x.rep.f !== "none");
    if (!t) { toast("Додай справу «Кардіо» — і записуй сюди"); return false; }
    openSheet("gym", t.id, t0); renderSheet(); return true;
  }
  /* кардіо: вправа й інтервали «хвилини — режим» (велик: 3 хв — 3, 10 хв — 4…) */
  const cardioTxt = (c) => c ? `${c.n}: ${c.iv.filter((x) => x.m).map((x) => `${fmtN(x.m)} хв${x.l ? ` — режим ${x.l}` : ""}`).join(", ")}` : "";
  function cardioNames() { const s = new Set(); Object.keys(GYM.cd).sort().reverse().forEach((k) => GYM.cd[k].n && s.add(GYM.cd[k].n)); s.add("Велик вдома"); return [...s].slice(0, 6); }
  function lastCardio() { const ks = Object.keys(GYM.cd).filter((k) => GYM.cd[k].iv && GYM.cd[k].iv.length).sort(); const c = ks.length ? GYM.cd[ks[ks.length - 1]] : null; return c ? { n: c.n, iv: JSON.parse(JSON.stringify(c.iv)) } : { n: "Велик вдома", iv: [{ m: 10, l: 3 }] }; }
  function readCardio() {
    if (!sh.cardio) return; const n = $("cdN"); if (n) sh.cardio.n = n.value.trim() || sh.cardio.n;
    document.querySelectorAll("[data-cvm]").forEach((x) => { const i = +x.dataset.cvm; if (sh.cardio.iv[i]) sh.cardio.iv[i].m = numIn(x.value); });
    document.querySelectorAll("[data-cvl]").forEach((x) => { const i = +x.dataset.cvl; if (sh.cardio.iv[i]) sh.cardio.iv[i].l = numIn(x.value); });
  }
  function gymOpen(plan, custom) {
    const t0 = today(), its = items(t0), t = (its.find(({ t }) => isLift(t)) || {}).t || Object.values(S.tasks).find((x) => isLift(x) && x.rep && x.rep.f !== "none") || Object.values(S.tasks).find(isLift);
    if (!t) return false;
    openSheet("gym", t.id, t0); sh.table = true; sh.plan = plan || null;
    if (custom && !GYM.log[t0]) { sh.gym = { ex: [], note: "", custom: 1 }; sh.gymTpl = gymSig(sh.gym); sh.pick = "new"; }     // довільний день — одразу вибір першої вправи
    renderSheet(); return true;
  }
  /* порада на наступний зал: прогресія ваги/повторів і черговість вправ */
  function gymAdvice(k) {
    const ss = sessions().filter((x) => x.k < k && x.ex.length); if (!ss.length) return null;
    const last = ss[ss.length - 1], prev = ss[ss.length - 2];
    const names = (x) => x.ex.map((e) => e.n.toLowerCase());
    let rot = null;
    if (prev && !names(last).some((n) => names(prev).includes(n))) rot = prev;              // спліт: минулого разу інші вправи → черга попередніх
    const base = rot || last, tips = [];
    base.ex.slice(0, 4).forEach((e) => {
      const sets = (e.sets || []).filter((x) => x.r), w = Math.max(0, ...sets.map((x) => x.w || 0)), minR = Math.min(...sets.map((x) => x.r));
      if (!sets.length) return;
      if (w && minR >= 10) tips.push(roughNight(k) ? `${e.n}: ${fmtN(w)} кг, як минулого разу` : `${e.n}: ${fmtN(w + 2.5)} кг`);
      else if (w && minR >= 6) tips.push(`${e.n}: ${fmtN(w)} кг, на повтор більше`);
      else if (w) tips.push(`${e.n}: ${fmtN(w)} кг, дотисни техніку`);
      else tips.push(`${e.n}: ${minR + 1}+ повторів`);
    });
    const L = (D().DAY || {}).gym || {};
    const head = rot ? fill(pick(L.rotate) || "Минулого разу було інше. Сьогодні черга {day}.", { day: human(rot.k) }) : fill(pick(L.again) || "Минулого разу ({day}) ти взяв своє. Тиснемо далі.", { day: human(last.k) });
    return { giver: L.giver || "supreme", head, tips };
  }
  /* порада на зал у Дні — з плану Спортвідсіку (Кофі): день спліту, прогресія, ваги */
  function armAdvice(k) {
    const AR = window.ORDO_ARM, P = AR && AR.plan ? AR.plan() : null; if (!P) return null;      // не «R»: це rules.js, звідси R.pl нижче (1.01.2027: без попереджень День падав)
    const U = (x) => (x.e.body || (x.e.plan && !x.w) ? "" : `${fmtN(x.w)} ${x.e.inv ? "кг компенс." : x.e.per ? "кг/стор" : "кг"} · `) + `${x.reps.length}×${x.reps[0]}${x.e.u || ""}`;
    const when = k === today() ? "Сьогодні" : k === add(today(), 1) ? "Завтра" : `${human(k)} —`;
    const head = P.warn.length && P.k === k ? P.warn[0] : P.k === k ? `${when} день ${P.type}: ${P.label}.${P.prog ? ` Прогресія — ${P.prog.n.toLowerCase()}.` : ""}` : `За планом зал ${human(P.k)} — день ${P.type}. Сьогодні можна, але плечам і графіку краще ${human(P.k)}.`;
    return { giver: "sobriety", head, tips: P.k === k ? P.ex.slice(0, 6).map((x) => `${x.prog ? "↑ " : ""}${x.n}: ${U(x)}`) : [], arm: 1,
      line: P.k === k ? `${P.home ? "Вдома" : "Зал"} · день ${P.type}: ${P.label}` : k > P.k ? `Зал — ${human(k)}` : `Зал за планом — ${human(P.k)}, день ${P.type}`,
      sub: P.k === k ? (P.warn.length ? P.warn[0] : `${P.ex.length} ${R.pl(P.ex.length, ["вправа", "вправи", "вправ"])}${P.prog ? ` · прогресія: ${P.prog.n.toLowerCase()}` : ""}`)
        : k > P.k ? `спершу день ${P.type} (${human(P.k)}) — після нього складеться план` : k === today() ? "сьогодні можна, але плечам і графіку краще за планом" : "цього дня можна, але плечам і графіку краще за планом" };
  }
  const gymSig = (g) => JSON.stringify([g.ex.map((e) => [e.n, (e.sets || []).map((z) => [z.r, z.w])]), g.note || ""]);
  /* текст для живого тренера в чаті: останні тренування з підходами й нотатками */
  function gymText(draft) {
    const ss = sessions().filter((x) => !draft || x.k !== draft.k);
    if (draft && ((draft.text || "").trim() || draft.ex.some((e) => e.n && e.sets.some((z) => z.r)))) ss.push(draft);
    ss.sort((a, b) => a.k < b.k ? -1 : 1);
    const set = (z) => z.w ? `${z.r}×${fmtN(z.w)}` : `${z.r}`;
    const out = ss.slice(-8).map((x) => [`${human(x.k)} (${WDL[wd(x.k)]}):`]
      .concat(x.ex.filter((e) => e.n).map((e) => `— ${e.n}: ${(e.sets || []).filter((z) => z.r).map(set).join(", ")}`))
      .concat(x.text ? [x.text] : []).concat(x.note ? [`Нотатка: ${x.note}`] : []).join("\n"));
    const adv = gymAdvice(add(today(), 1));
    return `Мої останні тренування:\n\n${out.join("\n\n")}` + (adv && adv.tips.length ? `\n\nДодаток радить на наступне: ${adv.tips.join("; ")}.` : "") +
      `\n\nПодивись на прогрес, що б ти змінив і на що звернути увагу?`;
  }

  /* ========================================================= ВІРНІСТЬ ===== */
  /* день вірності — жоден протокол не зірвано (вікна дозволені). На відміну від стріку, зрив не забирає вже прожитих днів */
  function faithIdx() {
    const all = new Set(), by = {};
    LS.get("ordo.log", []).forEach((e) => { if (e.k === "breach") { all.add(e.d); (by[e.v] = by[e.v] || new Set()).add(e.d); } });
    return { since: LS.get("ordo.since", today()), all, by };
  }
  const faithful = (F, k, vid) => k >= F.since && k <= today() && !(vid ? F.by[vid] && F.by[vid].has(k) : F.all.has(k));
  function faith() {
    const F = faithIdx(), t0 = today(), y = add(t0, -1);
    let total = 0, run = 0, best = 0, rise = false, fell = false, months = 0, d30 = 0, n30 = 0;
    for (let k = F.since; k <= y; k = add(k, 1)) {
      if (faithful(F, k)) { total++; run++; best = Math.max(best, run); if (fell && run >= 7) rise = true; }
      else { run = 0; fell = true; }
      if (k.slice(8) === endOfMonth(k).slice(8) && `${k.slice(0, 7)}-01` >= F.since && ![...F.all].some((d) => d.startsWith(k.slice(0, 7)))) months++;
    }
    for (let k = add(t0, -29); k <= t0; k = add(k, 1)) if (k >= F.since) { n30++; if (faithful(F, k)) d30++; }
    return { total, run, best, rise, months, d30, n30 };
  }
  /* шлях повернення: сім днів вірності після останнього зриву; n — скільки вже прожито */
  function comeback() {
    const F = faithIdx(), t0 = today();
    for (let i = 0; i <= 7; i++) if (F.all.has(add(t0, -i))) return { from: add(t0, -i), n: Math.max(0, i - 1), today: i === 0 };
    return null;
  }

  /* герметизація — аварійний режим дня після зриву (правила — rules.js holdOf) */
  const wallAt = (ts) => { const d = new Date(ts); return { d: keyOf(d), min: d.getHours() * 60 + d.getMinutes() }; };
  const holdOf = (k) => R.holdOf(S, LS.get("ordo.log", []), k, today(), wallAt);
  const PROT = (n) => (n % 10 === 1 && n % 100 !== 11 ? "протокол" : n % 10 > 1 && n % 10 < 5 && !(n % 100 > 11 && n % 100 < 15) ? "протоколи" : "протоколів");
  function holdHTML(k, place) {
    const o = holdOf(k); if (!o || (place && o.st !== "on")) return "";
    const V = D().VOWS || [], left = V.length - o.lost.length, nm = o.lost.map((id) => (V.find((v) => v.id === id) || {}).name).filter(Boolean).map((n) => `«${n}»`).join(", ");
    const map = `<span class="hd-map" aria-hidden="true">${V.map((v) => `<i class="${o.lost.includes(v.id) ? "is-lost" : ""}"><svg><use href="#i-${v.icon}"/></svg></i>`).join("")}</span>`;
    const pay = `+${o.pay[0]} досвіду · +${o.pay[1]} кредитів`;
    if (k < today()) return o.st !== "won" ? "" : `<div class="dy-hold is-won">${map}<b class="hd-t">Решту втримано</b><span class="hd-s">Після ${nm} корабель дотягнув до півночі: ${pay}</span></div>`;
    if (o.st === "lost") return `<div class="dy-hold is-dim">${map}<b class="hd-t">Герметизацію зірвано</b><span class="hd-s">Сьогодні вже без нагороди. ${left} ${PROT(left)} досі стоять, і їхні серії цілі: доведи їх до півночі.</span></div>`;
    const n = new Date(), m = 1440 - n.getHours() * 60 - n.getMinutes(), ok = o.done >= o.need, tm = m >= 60 ? `${Math.floor(m / 60)} год` : `${m} хв`;
    if (place) return `<button type="button" class="dy-hold is-line" data-hold="1">${map}<span><b class="hd-t">Герметизація триває</b><em>${o.need && !ok ? `справи ${o.done}/${o.need}` : "справи закрито"} · до півночі ${tm}</em></span></button>`;
    return `<div class="dy-hold">${map}<b class="hd-t">Герметизація триває</b>
      <span class="hd-s">${nm} пробито, ${left} ${PROT(left)} тримаються. Імпульс уже впав, але решта дня важить: втримай її до півночі.</span>
      <span class="hd-g"><span class="${ok ? "is-ok" : ""}"><i></i>${o.need ? `${o.need} ${o.need === 1 ? "справа" : "справи"} після удару <b>${Math.min(o.done, o.need)}/${o.need}</b>` : "справи вже закрито"}</span><span><i></i>без нового зриву <b>ще ${tm}</b></span></span>
      <span class="hd-p">${pay}</span></div>`;
  }

  /* ===== ЕКОНОМІКА КОРАБЛЯ: одна таблиця досвіду й кредитів за все (її ж знає писар — WRITER.md) =====
     рідкість: common — звичайна, rare — рідкісна (жовта), legend — легендарна (помаранчева), myth — міфічна (фіолетова) */
  const ECON = window.ORDO_ECON = R.ECON;                      // таблиця — rules.js
  const RARN = { common: "звичайна", rare: "рідкісна", legend: "легендарна", myth: "міфічна", sing: "сингулярна" };
  const { rarOf, effRar } = R;
  const BASE = new Proxy({}, { get: (o, k) => (ECON.task[k] || ECON.task[rarOf({ diff: k })])[0] });
  const DIFF = RARN;
  /* скільки разів поспіль перед цим днем повторювана ціль була виконана */
  const chainBefore = (t, k) => R.chainBefore(S, t, k, today(), GEAR("chainGuard"));      // chainGuard — скільки пропусків за останній тиждень прощає обладнання
  /* «з поправкою»: лічильник — частка зробленого (2 з 10 хв → 20%), але не більше 70%; справа без числа — 70% */
  const fixPct = (t, r) => t.type === "count" && t.target ? Math.min(0.7, Math.max(0, ((r && r.cur) || 0) / t.target)) : 0.7;
  /* рідкість, обрана чи змінена з 8.11, діє з наступного дня (rarAt; до того — rarPrev);
     «закон рідкості»: такі справи (lawful) однієї рідкості — легендарні чи міфічні — платять за порядком дня 100 / 70 / 50 / 35 % */
  const LAW = [1, 0.7, 0.5, 0.35];
  /* закон рідкості для цілей (місяці з листопада 2026, роки з 2027): легендарні й міфічні цілі періоду платять за порядком ВИКОНАННЯ —
     перша 100 %, друга 85 %, далі 70 % (з 21.11; було 70 / 50). Поки не виконав — усі однакові: ціна «наступної» */
  const GOAL_LAW = [1, 0.85, 0.7];
  function goalLaw(kind, key, list, it) {
    const r = it.rar || "rare"; if ((r !== "legend" && r !== "myth" && r !== "sing") || (kind === "m" ? key < "2026-11" : key < "2027")) return 1;
    const same = (list || []).filter((x) => (x.rar || "rare") === r && x.done && x.id !== it.id);
    const i = it.done ? same.filter((x) => x.done < it.done || (x.done === it.done && String(x.id) < String(it.id))).length : same.length;
    return GOAL_LAW[Math.min(i, GOAL_LAW.length - 1)];
  }
  function lawRank(t, k, list) {
    const r = effRar(t, k); if (r !== "legend" && r !== "myth" && r !== "sing") return -1;
    const peers = (list || items(k).map((x) => x.t)).filter((x) => x.lawful && effRar(x, k) === r)
      .sort((a, b) => String(a.created || "").localeCompare(String(b.created || "")) || String(a.id).localeCompare(String(b.id)));
    return peers.findIndex((x) => x.id === t.id);
  }
  const lawMul = () => 1;                                          // денні справи — без закону рідкості (власник, 8.11): кожна платить за своєю рідкістю
  function lawNote(d, orig) {
    const r = rarOf(d); if (orig && rarOf(orig) === r && orig.lawful === d.lawful) return "";
    const k = add(today(), 1), others = Object.values(S.tasks).filter((x) => x.id !== d.id && occurs(x, k)).map((x) => ver(x, k));
    const RK = { common: 0, rare: 1, legend: 2, myth: 3, sing: 4 };
    return orig && RK[r] > RK[rarOf(orig)] || !orig && RK[r] > 1 ? `<p class="dy-note dy-note--law">Вища рідкість діє з завтра.</p>` : "";
  }
  function xpTask(t, r, k) {
    t = ver(t, k);
    const st = stOf(t, r, k), base = ECON.task[effRar(t, k)][0] * lawMul(t, k);
    const bonus = Math.min(0.3, 0.03 * chainBefore(t, k));
    if (st === "done") {
      let m = 1 + bonus;
      if (t.type === "count" && t.target) m *= 1 + Math.min(0.2, Math.max(0, (r.cur / t.target - 1) * 0.4));   // перевиконання
      if (isGym(t) && window.ORDO_ARM && window.ORDO_ARM.strongOn && window.ORDO_ARM.strongOn(k)) m *= 1.5;           // «Сила є» після важкої ночі — звичайні ваги, +50 % досвіду (з 24.11)
      return Math.round(base * m);
    }
    if (st === "fix") return Math.round(base * fixPct(t, r));
    return 0;                                         // число не дотягнуто — справу не виконано (все або нічого)
  }
  function putXP(id, xp, src, why, d) {
    if (xp > 0) X.e[id] = { d: d || today(), xp, src, why };
    else delete X.e[id];
  }
  const totalXP = () => START_XP + Object.values(X.e).reduce((a, e) => a + (e.d && e.d < XP_START_DAY ? 0 : e.xp || 0), 0);

  const { RANKS, need, levelOf } = R;                           // звання й ціна рівнів — rules.js

  /* похідний досвід: протоколи щодня, віхи, цілі місяця/року, чисті дні — перераховується щоразу */
  const VOW_DAY = 4;
  const MS_XP = Object.fromEntries(Object.entries(ECON.milestone).map(([m, v]) => [m, v[0]]));
  function settleDerived() {
    const A = API(), t0 = today();
    Object.keys(X.e).forEach((id) => { if (/^(v|vm|g|gm|pd|pw|sl|st|gy|er|rt|nw|jr|hl):/.test(id)) delete X.e[id]; });
    const vows = D().VOWS || [], starts = LS.get("ordo.starts", {}), BRX = LS.get("ordo.log", []).filter((e) => e.k === "breach" && e.prev > 0 && e.d);
    if (A.dayState) for (let k = XP_START_DAY; k < t0; k = add(k, 1)) vows.forEach((v) => {
      /* день стріку важить більше, що довше серія йде підряд: +1 за кожні 30 днів (до +6); дні до зриву досвіду не дають */
      const s = A.dayState(v, k), st = starts[v.id] || v.start;
      /* 18.12.2026 (Андрій: «роби як краще»): чисті дні до зриву теж лишаються заробленими — зрив обнуляє стрік і Імпульс, а не минуле.
         Надбавка за довжину серії — від початку тієї серії (з запису зриву, що її обірвав: e.prev діб до e.d) */
      let s0 = st; if (st && k < st) { const b = BRX.filter((e) => e.v === v.id && e.d > k).sort((a, c) => (a.d < c.d ? -1 : 1))[0]; s0 = b ? add(b.d, -b.prev) : null; }
      if (s === "c" || s === "w") X.e[`v:${v.id}:${k}`] = { d: k, xp: VOW_DAY + Math.min(6, Math.floor((s0 && k >= s0 ? diff(s0, k) : 0) / 30)), src: "vow", why: v.name };
    });
    if (A.streak) vows.forEach((v) => {
      const st = starts[v.id] || v.start, n = A.streak(v);
      /* 18.12.2026: у протоколах з вікнами віха настає пізніше на кількість заморожених днів — раніше запис датувався add(start, m)
         (на кілька днів раніше, іноді в уже закритий місяць), і місія за віху в день досягнення не спрацьовувала. Віхи до 18.12 — як були */
      const reach = (m) => { const d0 = add(st, m); if (!v.window) return d0; const L = LS.get("ordo.log", []).filter((e) => e.k === "mark" && e.v === v.id && e.d >= st).map((e) => e.d);
        let d = d0; for (let i = 0; i < 400; i++) { const fr = new Set(L.filter((x) => x < d)).size; if (diff(st, d) - fr >= m) break; d = add(d, 1); } return d0 < "2026-12-18" ? d0 : d; };
      (D().MILESTONES || Object.keys(MS_XP).map(Number)).forEach((m) => {
        const when = n >= m ? reach(m) : add(st, m);
        if (n >= m && when >= XP_START_DAY) X.e[`vm:${v.id}:${m}:${st}`] = { d: when, xp: MS_XP[m] || Math.round(m * 2.5), src: "vow", why: `${v.name}: ${m} днів` };
      });
    });
    /* 18.12.2026 (Андрій, картка «Зароблене лишається»): віхи серії, яку потім обірвав зрив, лишаються — раніше зрив стирав їхній досвід
       і кредити заднім числом (баланс міг піти в мінус). Серія — з запису зриву: e.prev діб до дня e.d; дата віхи — день, коли стрік був m */
    { const MSL = D().MILESTONES || Object.keys(MS_XP).map(Number);
      LS.get("ordo.log", []).filter((e) => e.k === "breach" && e.prev > 0 && e.d).forEach((e) => { const v = vows.find((x) => x.id === e.v); if (!v) return;
        const s0 = add(e.d, -e.prev);
        MSL.forEach((m) => { if (m > e.prev) return; const when = add(e.d, -(e.prev - m)), id = `vm:${v.id}:${m}:${s0}`;
          if (when >= XP_START_DAY && when < t0 && !X.e[id]) X.e[id] = { d: when, xp: MS_XP[m] || Math.round(m * 2.5), src: "vow", why: `${v.name}: ${m} днів` }; }); }); }
    const G = LS.get("ordo.goals", { y: {}, m: {} });
    ["m", "y"].forEach((kind) => Object.keys(G[kind] || {}).forEach((key) => {
      const P = G[kind][key];
      (P.items || []).forEach((it) => { if (it.done && it.done >= XP_START_DAY) { const [xp, gold] = ECON[kind === "y" ? "year" : "month"][it.rar || "rare"], m = goalLaw(kind, key, P.items, it); X.e[`g:${it.id}`] = { d: it.done, xp: Math.round(xp * m), gold: Math.round(gold * m), src: "goal", why: it.t }; } });
      if (P.res && P.items && P.items.length) {
        const pct = Math.round(100 * P.items.filter((i) => P.res[i.id]).length / P.items.length);
        const end0 = kind === "y" ? `${key}-12-31` : endOfMonth(`${key}-01`), when = P.at && P.at < end0 ? P.at : end0;      // ревю раніше строку — датоване днем ревю (30.11.2026)
        if (when >= XP_START_DAY && pct > 0) X.e[`gm:${kind}${key}`] = { d: when, xp: kind === "y" ? pct * 6 : pct * 2, src: "goal", why: kind === "y" ? `ревю ${key} року` : "ревю місяця" };
      }
    }));
    for (let k = XP_START_DAY; k <= t0; k = add(k, 1)) {
      if (perfect(k)) X.e[`pd:${k}`] = { d: k, xp: 25, src: "day", why: "чистий день" };
      if (wd(k) === 7) { let all = true; for (let i = 0; i < 7; i++) if (!perfect(add(k, -i))) { all = false; break; } if (all && add(k, -6) >= XP_START_DAY) X.e[`pw:${k}`] = { d: k, xp: 100, src: "day", why: "ідеальний тиждень" }; }
      const h = hDay(k);
      if (h && h.sleepMin >= 420) X.e[`sl:${k}`] = { d: k, xp: 10, src: "body", why: "сон 7+ годин" };
      if (h && h.steps >= 10000) X.e[`st:${k}`] = { d: k, xp: 10, src: "body", why: "10 000 кроків" };
      const g = GYM.log[k]; if ((g && g.ex && g.ex.length) || Object.keys(GYM.w).some((x) => x.startsWith(k + "|") && GYM.w[x].fin)) X.e[`gy:${k}`] = { d: k, xp: 20, src: "body", why: "запис тренування" };
      if (early(k)) X.e[`er:${k}`] = { d: k, xp: 5, src: "body", why: "ранній підйом" };
      if (S.night[k] && S.night[k].breath) X.e[`nw:${k}`] = { d: k, xp: 5, src: "body", why: "нічна вахта" };
      if (jSent(k)) X.e[`jr:${k}`] = { d: k, xp: 10, src: "day", why: "доповідь" };
    }
    const F = faithIdx();          // шлях повернення: кожен вірний день із семи після зриву
    for (let k = XP_START_DAY; k < t0; k = add(k, 1)) {
      if (!faithful(F, k)) continue;
      for (let i = 1; i <= 7; i++) if (F.all.has(add(k, -i))) { X.e[`rt:${k}`] = { d: k, xp: 3, src: "vow", why: `повернення на курс, доба ${i}` }; break; }
    }
    for (let k = R.HOLD_FROM; k < t0; k = add(k, 1)) {        // герметизація: решту дня після зриву втримано
      const o = F.all.has(k) && holdOf(k); if (o && o.st === "won") X.e[`hl:${k}`] = { d: k, xp: o.pay[0], gold: o.pay[1], src: "vow", why: "решту дня втримано після зриву" };
    }
  }
  /* ПЕРЕНОСИ (з 23.11.2026, власник: «3 переноси зривають ідеальність»): ручні переноси справ рахуються за тижнем дня, З ЯКОГО перенесли,
     у порядку, як їх робив. Перші moveFree на тиждень (5; до 28.12.2026 — 2) — без наслідків; далі — день, з якого перенесено, не може бути ідеальним.
     Не рахуються: самоперенос разових цілей (auto), «зроблено наперед» (early), скасування, перенос на раніше й зсув ще не сьогоднішньої справи (pre). Обладнання moveGuard — ще v безкоштовних на тиждень */
  const { MOVE_FROM } = R;
  let moveMemo = null;
  function moveIdx() {
    if (moveMemo && moveMemo.v === logVer && Date.now() - moveMemo.at < 3000) return moveMemo.m;
    const m = R.moveIdx(S, GEAR("moveGuard"));
    moveMemo = { v: logVer, at: Date.now(), m }; return m;
  }
  const extMatters = (k, r) => R.moveCounts(k, Object.assign({}, r, { ext: null }));      // без позначки «не від мене» цей перенос рахувався б
  const movesOver = (k) => moveIdx().bad[k] || 0;                    // скільки «зайвих» переносів зроблено з цього дня
  /* чистий день: щонайменше 3 справи, усі (крім перенесених і скасованих) виконані, і з дня не було «зайвого» переносу */
  function perfect(k) {
    if (movesOver(k)) return false;
    const its = items(k).map(({ t, r }) => stOf(t, r, k)).filter((s) => s !== "moved" && s !== "cancel"), miss = its.filter((s) => !isFull(s)).length;
    return its.length >= 3 && (miss === 0 || (miss === 1 && k < today() && roughNight(k) && GEAR("nightGuard") > 0));     // обладнання: після тривожної ночі — одна справа прощається
  }
  /* ІМПУЛЬС (з 21.11.2026, власник: «compound effect — до 10к, але майже нереально»): ланцюг ідеальних днів без жодного зриву —
     множник на все кредити дня. Кожен ідеальний день без зривів: +1 % (до +80 % на 80-й день); зрив будь-якого протоколу — з нуля;
     неідеальний день — −10; день Тривожний протокол — заморожений (ні росту, ні втрати). Кредити дня множиться на ланцюг, набраний ДО нього */
  const VALOR_FROM = "2026-11-21", VALOR_MAX = 80;
  let valorMemo = null;
  function valorMap() {
    const t0 = today(); if (valorMemo && valorMemo.t === t0 && Date.now() - valorMemo.at < 4000) return valorMemo.m;
    const F = faithIdx(), m = {}, guard = GEAR("valorGuard"), cap = VALOR_MAX + GEAR("valorCap"), used = {}; let c = 0;
    for (let k = VALOR_FROM; k <= t0; k = add(k, 1)) {
      m[k] = c; if (k === t0) break;
      if (F.all.has(k)) c = 0; else if (S.loh && S.loh[k]) { /* заморожено */ } else if (perfect(k)) c = Math.min(cap, c + 1);
      else if (guard > (used[wkKey(k)] || 0)) used[wkKey(k)] = (used[wkKey(k)] || 0) + 1;     // обладнання: раз на тиждень неідеальний день лише заморожує
      else c = Math.max(0, c - 10);
    }
    valorMemo = { t: t0, at: Date.now(), m }; return m;
  }
  const valor = (k) => (!k || k < VALOR_FROM ? 0 : valorMap()[k] || 0);
  function settleTasks(k) { items(k).forEach(({ t, r }) => putXP(`t:${t.id}:${k}`, xpTask(t, r, k), "task", t.t, k)); }

  /* =========================================================== НАГОРОДИ ==== */
  function ctx() {
    let done = 0, early = 0, pdRun = 0, pdBest = 0, chainBest = 0;
    const days = Object.keys(S.log).sort();
    days.forEach((k) => Object.keys(S.log[k]).forEach((id) => {
      const t = S.tasks[id], r = S.log[k][id]; if (!t) return;
      if (isFull(stOf(t, r, k))) { done++; if (r.at && new Date(r.at).getHours() < 8 && keyOf(new Date(r.at)) === k) early++; }
    }));
    for (let k = XP_START_DAY; k <= today(); k = add(k, 1)) { if (perfect(k)) { pdRun++; pdBest = Math.max(pdBest, pdRun); } else if (k < today()) pdRun = 0; }
    Object.values(S.tasks).forEach((t) => { if (t.rep && t.rep.f !== "none") chainBest = Math.max(chainBest, chainBefore(t, add(today(), 1))); });
    const qd = (rar) => Q.list.filter((q) => q.st === "done" && (!rar || q.rar === rar)).length;
    const f = faith();
    /* новий контент: слова офіцерів, трапеза, ранки, ніч, читання, кроки, блискавичні й ланцюжкові квести */
    const ar = Object.values(S.arch || {}).filter(realArch), meals = Object.keys(S.journal).sort().filter((k) => S.journal[k].sent && S.journal[k].meal);
    let gRun = 0, gBest = 0, prev = null;
    meals.forEach((k) => { const g = S.journal[k].meal === "g"; gRun = g ? (prev && add(prev, 1) === k ? gRun + 1 : 1) : 0; if (!g) prev = null; else prev = k; gBest = Math.max(gBest, gRun); });
    const stepDays = (n) => Object.values((HL && HL.days) || {}).filter((d) => d.steps >= n).length;
    const fresh = {
      heard: ar.length, legendH: ar.filter((e) => e.rar === "legend").length, mythH: ar.filter((e) => e.rar === "myth" || e.rar === "sing").length, singH: ar.filter((e) => e.rar === "sing").length,
      gifts: Object.keys(X.e).filter((i) => i.startsWith("mo:") && !isTestMo(i.slice(3))).length,
      meals: meals.length, greenBest: gBest,
      mornings: Object.values(S.sleep).filter((x) => x && !x.skip && (x.min || x.q || x.mood || x.wakes != null || x.dream)).length,
      siren: Object.values(S.night).filter((x) => x && x.kind === "siren").length,
      books: Object.values(BK.list).filter((b) => b.end).length, pages: periodPages("2000-01-01", "2999-12-31"),
      st10: stepDays(10000), st15: stepDays(15000),
      flash: Q.list.filter((q) => q.st === "done" && q.flash).length, chain: Q.list.filter((q) => q.st === "done" && (q.step || 1) >= 3).length,
      /* 8.11: Тривожний протокол, Відродження, ідеальні тижні, обладнання, Заглушені, кардіо з конструктора */
      lohHeal: Q.list.filter((q) => q.loh && q.st === "done").length,
      reborn: Object.entries(X.e).filter(([id, e]) => id.startsWith("pd:") && (e.mul || 0) > 1).length,
      pw: Object.keys(X.e).filter((i) => i.startsWith("pw:")).length,
      gearFull: (() => { const g = LS.get("ordo.gold", {}) || {}, R = D().RELICS || []; return new Set((g.eq || []).map((id) => (R.find((r) => r.id === id) || {}).slot).filter(Boolean)).size; })(),
      exileDone: Object.values((LS.get("ordo.exiles", { list: {} }) || {}).list || {}).filter((e) => e.st === "done").length,
      cdN: Object.keys(GYM.cd || {}).length
    };
    const R = window.ORDO_ARM && window.ORDO_ARM.counts ? window.ORDO_ARM.counts() : {};
    { let run = 0, best = 0, n = 0; for (let k = "2026-12-01"; k < today(); k = add(k, 1)) { if (perfect(k)) { n++; run++; best = Math.max(best, run); } else run = 0; }
      const ar2 = ar.filter((e) => (e.d || "") >= "2026-12-01"), STY = window.ORDO_STORY;
      Object.assign(fresh, { s2pd: n, s2pdBest: best, s2j: Object.keys(S.journal).filter((k) => k >= "2026-12-01" && S.journal[k].sent).length,
        s2gym: (() => { try { const td = trainDays("2026-12-01", today()); return new Set(td.gym.concat(td.cardio)).size; } catch (e) { return 0; } })(),
        s2crew: new Set(ar2.map((e) => ({ temperance: "sobriety", purity: "nicotine", silence: "dignity", seneschal: "treasury" })[e.who] || e.who).filter((w) => w && w !== "narrator")).size,
        s2hold: Object.keys(X.e).filter((i) => i.startsWith("hl:")).length, s2narr: ar.filter((e) => e.who === "narrator").length, s2launch: STY && STY.launched ? (STY.launched() ? 1 : 0) : 0 }); }
    /* покер, екран, розум, тіло, цілі — все, що трекаємо */
    const HD = (HL && HL.days) || {}, PD = (PK && PK.days) || {};
    const pkHands = Math.max(Object.values(PD).reduce((a, d) => a + (d.hands || 0), 0), Object.keys((PK && PK.years) || {}).reduce((a, y) => a + ((PK.years[y] || {}).hands || 0), 0));
    const pkBest = Math.max(0, ...Object.values(PD).map((d) => d.hands || 0));
    const tracked = Object.keys(HD).filter((k) => HD[k].apps && Object.keys(HD[k].apps).length && k < today()).sort();
    const feed = (k) => appMin(k, "youtube") + appMin(k, "reddit");
    let calmRun = 0, calmBest = 0, prevK = null; tracked.forEach((k) => { const ok = feed(k) <= 30; calmRun = ok ? (prevK && add(prevK, 1) === k ? calmRun + 1 : 1) : 0; prevK = k; calmBest = Math.max(calmBest, calmRun); });
    const duoDays = Object.keys(HD).filter((k) => appMin(k, "duolingo") >= 10).length;
    const mindN = Object.entries(HD).reduce((a, [k, d]) => a + (k >= MIND_CUT ? (mindDay(d) ? 1 : 0) : (d.mind || 0) + (d.mindF || 0)), 0);
    const wk = Object.keys(HD).filter((k) => HD[k].weight).sort(), wv = wk.map((k) => HD[k].weight);
    const avg = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1), wDrop = wv.length >= 6 ? avg(wv.slice(0, 3)) - avg(wv.slice(-3)) : 0;
    const sleep7 = Object.keys(HD).filter((k) => (hDay(k) || {}).sleepMin >= 420).length;
    const GL = LS.get("ordo.goals", { m: {}, y: {} }); let goalsDone = 0; ["m", "y"].forEach((kd) => Object.values(GL[kd] || {}).forEach((P) => (P.items || []).forEach((i) => { if (i.done) goalsDone++; })));
    const GD = window.ORDO_GOLD, whiteN = GD && GD.whiteDone ? GD.whiteDone() : 0;
    Object.assign(fresh, { pkHands, pkBest, calmBest, calmDays: tracked.filter((k) => feed(k) <= 30).length, duoDays, mindN, weighN: wk.length, wDrop, sleep7, goalsDone, whiteN, prs: R.prs || 0, gmon: R.gmon || 0, gymTotal: R.gymTotal || 0, cardioTotal: R.cardioTotal || 0, games: R.games || 0, booksL: R.books || 0, booksYear: R.booksYear || 0, knight: R.knight || 0 });
    /* 11.12.2026: нові медалі експедиції (досьє, близькість, квантовий стрибок, вахта світанку, 25 тис. кроків, тиша в ефірі) і фінансова свобода (правила Андрія) */
    { const CR = window.ORDO_CREW, LF = D().LIFE || {}, heardOf = (w) => { try { return (JSON.parse(localStorage.getItem("ordo.hall.life." + w) || "[]") || []).length; } catch (e) { return 0; } };
      const lifeW = Object.keys(LF).filter((w) => (LF[w] || []).length), gb = (LS.get("ordo.gold", {}) || {}).bon || {};
      let dawn = 0; const er7 = []; for (let k = "2026-12-01"; k <= today(); k = add(k, 1)) { const u = upOf(k); er7.push(u >= DAWN && u < EARLY ? 1 : 0); dawn = Math.max(dawn, er7.slice(-7).reduce((a, x) => a + x, 0)); }
      let qRun = 0, qBest = 0, qPrev = null; tracked.filter((k) => k >= "2026-12-01").forEach((k) => { const ok = feed(k) <= 15; qRun = ok ? (qPrev && add(qPrev, 1) === k ? qRun + 1 : 1) : 0; qPrev = k; qBest = Math.max(qBest, qRun); });
      Object.assign(fresh, { s2dos: lifeW.filter((w) => heardOf(w) >= LF[w].length).length, s2dosOf: lifeW.length,
        s2close: CR && CR.names ? Object.keys(CR.names).filter((w) => { try { return CR.level(w) === "близький"; } catch (e) { return false; } }).length : 0,
        s2leap: Object.keys(gb).filter((k) => k.startsWith("bl:") && ((X.e[k.slice(3)] || {}).d || "") >= "2026-12-01").length,
        s2dawn: dawn, s2st25: Object.keys(HD).filter((k) => k >= "2026-12-01" && (HD[k].steps || 0) >= 25000).length, s2quiet: qBest });
      const T = window.ORDO_TREASURY, FX = T && T.freedom ? T.freedom() : null, dc = FX && FX.dca, b = FX && FX.poker, up = b ? b.rules.up : 20;
      Object.assign(fresh, { frDca: dc ? dc.months : 0, frRun: dc ? dc.run : 0, frOne: dc ? dc.runOne : 0, frHold: dc && dc.months ? dc.holdDays : 0,
        frNL10: b && b.peak >= 10 * 100 * up ? 1 : 0, frNL25: b && b.peak >= 25 * 100 * up ? 1 : 0, frClean: b ? b.clean : 0, frDown: b ? b.honest : 0 }); }
    fresh.path = pathStats();
    fresh.books = Math.max(fresh.books, R.books || 0);                // дочитані — з полиці й з бібліотеки (прочитане до корабля)
    return Object.assign(fresh, { f, jn: Object.keys(S.journal).filter(jSent).length, gym: sessions().length, done, early, pdBest, pdN: Object.keys(X.e).filter((i) => i.startsWith("pd:")).length, chainBest, qd, lv: levelOf(totalXP()).L });
  }
  const ACHS = [
    { id: "first", tier: "bronze", n: "Перший крок", h: "Виконати першу денну ціль", ok: (c) => c.done >= 1, xp: 30 },
    { id: "t50", tier: "silver", n: "Півсотні справ", h: "50 виконаних денних цілей", ok: (c) => c.done >= 50, xp: 100 },
    { id: "t200", tier: "gold", n: "Двісті справ", h: "200 виконаних денних цілей", ok: (c) => c.done >= 200, xp: 250 },
    { id: "t500", tier: "gold", n: "Пʼятсот справ", h: "500 виконаних денних цілей", ok: (c) => c.done >= 500, xp: 500 },
    { id: "pd1", tier: "bronze", n: "Чистий день", h: "День, коли виконано все (від 3 справ)", ok: (c) => c.pdN >= 1, xp: 30 },
    { id: "pd7", tier: "silver", n: "Тиждень без огріхів", h: "7 чистих днів поспіль", ok: (c) => c.pdBest >= 7, xp: 200 },
    { id: "pd30", tier: "gold", n: "Місяць залізної волі", h: "30 чистих днів поспіль", ok: (c) => c.pdBest >= 30, xp: 800 },
    { id: "early", tier: "bronze", n: "Ранній птах", h: "Справа виконана до 8:00", ok: (c) => c.early >= 1, xp: 30 },
    { id: "ch14", tier: "silver", n: "Звичка", h: "Повторювана ціль 14 разів поспіль", ok: (c) => c.chainBest >= 14, xp: 120 },
    { id: "ch30", tier: "gold", n: "Друга натура", h: "Повторювана ціль 30 разів поспіль", ok: (c) => c.chainBest >= 30, xp: 300 },
    { id: "qr", tier: "gold", n: "Перше доручення", h: "Виконати рідкісну місію", ok: (c) => c.qd("rare") >= 1, xp: 40, rar: "rare" },
    { id: "ql", tier: "legend", n: "Легенда", h: "Виконати легендарну місію", ok: (c) => c.qd("legend") >= 1, xp: 100, rar: "legend" },
    { id: "qm", tier: "myth", n: "Міф", h: "Виконати міфічну місію", ok: (c) => c.qd("myth") >= 1, xp: 300, rar: "myth" },
    { id: "q10", tier: "gold", n: "Мандрівний лицар", h: "10 виконаних місій", ok: (c) => c.qd() >= 10, xp: 200 },
    { id: "f10", tier: "bronze", n: "Десять вірних днів", h: "10 діб без жодного зриву — не обовʼязково поспіль", ok: (c) => c.f.total >= 10, xp: 40 },
    { id: "f50", tier: "silver", n: "Пів сотні вірних", h: "50 діб без зривів сумарно", ok: (c) => c.f.total >= 50, xp: 150 },
    { id: "f100", tier: "gold", n: "Сто днів вірності", h: "100 діб без зривів сумарно", ok: (c) => c.f.total >= 100, xp: 400 },
    { id: "f365", tier: "myth", n: "Рік вірності", h: "365 діб без зривів сумарно", ok: (c) => c.f.total >= 365, xp: 1200 },
    { id: "rise", tier: "silver", n: "Друге дихання", h: "Після зриву — 7 діб на курсі поспіль", ok: (c) => c.f.rise, xp: 120 },
    { id: "fmon", tier: "gold", n: "Місяць без падінь", h: "Календарний місяць без жодного зриву", ok: (c) => c.f.months >= 1, xp: 300 },
    { id: "j1", tier: "bronze", n: "Перша доповідь", h: "Віддати першу доповідь дня", ok: (c) => c.jn >= 1, xp: 30 },
    { id: "j30", tier: "silver", n: "Каллі себе", h: "30 доповідей", ok: (c) => c.jn >= 30, xp: 200 },
    { id: "j100", tier: "gold", n: "Сто сторінок душі", h: "100 доповідей", ok: (c) => c.jn >= 100, xp: 500 },
    { id: "gym10", tier: "silver", n: "Спортвідсік", h: "10 записаних тренувань", ok: (c) => c.gym >= 10, xp: 150 },
    { id: "gym50", tier: "gold", n: "Залізний брат", h: "50 записаних тренувань", ok: (c) => c.gym >= 50, xp: 400 },
    { id: "lv10", tier: "silver", n: "Лицар Хреста", h: "Дійти до 10-го рівня", ok: (c) => c.lv >= 10, xp: 0 },
    { id: "lv16", tier: "gold", n: "Командор", h: "Дійти до 16-го рівня", ok: (c) => c.lv >= 16, xp: 0 },
    /* слова офіцерів */
    { id: "mo1", g: "w", ic: "eye", tier: "bronze", n: "Вислухав", h: "Перша вість чи сцена від офіцера", ok: (c) => c.heard >= 1, xp: 20 },
    { id: "mo15", g: "w", ic: "eye", tier: "silver", n: "Уважний брат", h: "15 вістей і сцен", ok: (c) => c.heard >= 15, xp: 100 },
    { id: "mo50", g: "w", ic: "eye", tier: "gold", n: "Довірений", h: "50 вістей і сцен", ok: (c) => c.heard >= 50, xp: 300 },
    { id: "mgift", g: "w", ic: "coin", tier: "gold", n: "Дари братів", h: "5 сцен, після яких офіцер щось подарував", ok: (c) => c.gifts >= 5, xp: 120 },
    { id: "mleg", g: "w", ic: "scroll", tier: "legend", n: "Свідок легенди", h: "Почути легендарну історію", ok: (c) => c.legendH >= 1, xp: 60, rar: "legend" },
    { id: "mmyth", g: "w", ic: "dream", tier: "myth", n: "Бачив видіння", h: "Побачити міфічну сцену", ok: (c) => c.mythH >= 1, xp: 150, rar: "myth" },
    /* трапеза */
    { id: "ml1", g: "m", ic: "meal-ok", tier: "bronze", n: "Чесний стіл", h: "Перша позначка їжі в доповіді", ok: (c) => c.meals >= 1, xp: 20 },
    { id: "mlg7", g: "m", ic: "meal-ok", tier: "silver", n: "Тиждень по голоду", h: "7 зелених днів Раціону поспіль", ok: (c) => c.greenBest >= 7, xp: 150 },
    { id: "mlg30", g: "m", ic: "meal-ok", tier: "legend", n: "Стіл Кофі", h: "30 зелених днів Раціону поспіль", ok: (c) => c.greenBest >= 30, xp: 600, rar: "legend" },
    { id: "ml60", g: "m", ic: "meal-snack", tier: "gold", n: "Журнал столу", h: "60 днів із позначеною їжею", ok: (c) => c.meals >= 60, xp: 250 },
    /* ранки й ніч */
    { id: "sl7", g: "s", ic: "sun", tier: "bronze", n: "Сім ранків", h: "7 ранкових звітів про сон", ok: (c) => c.mornings >= 7, xp: 60 },
    { id: "sl30", g: "s", ic: "sun", tier: "silver", n: "Сторож свого сну", h: "30 ранкових звітів", ok: (c) => c.mornings >= 30, xp: 200 },
    { id: "sl100", g: "s", ic: "sun", tier: "gold", n: "Сто світанків", h: "100 ранкових звітів", ok: (c) => c.mornings >= 100, xp: 500 },
    { id: "siren", g: "s", ic: "siren", tier: "silver", n: "Під небом тривоги", h: "Пройти з екіпажем нічну тривогу", ok: (c) => c.siren >= 1, xp: 50 },
    /* читання */
    { id: "pg100", g: "r", ic: "book", tier: "bronze", n: "Сто сторінок", h: "100 сторінок на полиці", ok: (c) => c.pages >= 100, xp: 50 },
    { id: "pg1k", g: "r", ic: "book", tier: "gold", n: "Тисяча сторінок", h: "1000 сторінок на полиці", ok: (c) => c.pages >= 1000, xp: 400 },
    { id: "bk1", g: "r", ic: "book", tier: "silver", n: "Дочитано", h: "Дочитати першу книжку", ok: (c) => c.books >= 1, xp: 120 },
    { id: "bk5", g: "r", ic: "book", tier: "legend", n: "Книжник", h: "Дочитати 5 книжок", ok: (c) => c.books >= 5, xp: 500, rar: "legend" },
    /* кроки */
    { id: "st10", g: "f", ic: "steps", tier: "bronze", n: "Десять тисяч", h: "День від 10 000 кроків", ok: (c) => c.st10 >= 1, xp: 30 },
    { id: "st10x", g: "f", ic: "steps", tier: "silver", n: "Мандрівник", h: "10 днів від 10 000 кроків", ok: (c) => c.st10 >= 10, xp: 150 },
    { id: "st15", g: "f", ic: "steps", tier: "gold", n: "Марш Кофі", h: "День від 15 000 кроків", ok: (c) => c.st15 >= 1, xp: 80 },
    /* нові квести */
    { id: "qf", g: "q", ic: "bolt", tier: "gold", n: "Блискавка", h: "Встигнути блискавичну місію", ok: (c) => c.flash >= 1, xp: 50, rar: "rare" },
    { id: "qf5", g: "q", ic: "bolt", tier: "legend", n: "Швидка рука", h: "5 блискавичних місій", ok: (c) => c.flash >= 5, xp: 200, rar: "legend" },
    { id: "qch", g: "q", ic: "scroll", tier: "gold", n: "Ланцюг подій", h: "Дійти до третього кроку ланцюжкової місії", ok: (c) => c.chain >= 1, xp: 80 },
    /* Спортвідсік */
    { id: "gp1", g: "a", ic: "swords", tier: "silver", n: "Новий рекорд", h: "Перевершити найкращу вагу у вправі", ok: (c) => c.prs >= 1, xp: 60 },
    { id: "gp10", g: "a", ic: "swords", tier: "gold", n: "Десять рекордів", h: "10 рекордів у вправах", ok: (c) => c.prs >= 10, xp: 300 },
    { id: "gmon", g: "a", ic: "swords", tier: "gold", n: "План місяця", h: "Місяць, у якому залів не менше мети (8)", ok: (c) => c.gmon >= 1, xp: 150 },
    { id: "g100", g: "a", ic: "swords", tier: "legend", n: "Сотня залів", h: "100 залів від червня 2026", ok: (c) => c.gymTotal >= 100, xp: 600, rar: "legend" },
    { id: "cd10", g: "a", ic: "steps", tier: "silver", n: "Серце воїна", h: "10 кардіо", ok: (c) => c.cardioTotal >= 10, xp: 100 },
    /* Бібліотека */
    { id: "gm1", g: "l", ic: "medal", tier: "bronze", n: "Перший трофей", h: "Пройдена гра в бібліотеці", ok: (c) => c.games >= 1, xp: 30 },
    { id: "gm5", g: "l", ic: "medal", tier: "silver", n: "Зал трофеїв", h: "5 пройдених ігор", ok: (c) => c.games >= 5, xp: 100 },
    { id: "gm10", g: "l", ic: "medal", tier: "gold", n: "Колекціонер світів", h: "10 пройдених ігор", ok: (c) => c.games >= 10, xp: 250 },
    { id: "rd12", g: "l", ic: "book", tier: "legend", n: "Рік читача", h: "12 книжок за календарний рік", ok: (c) => c.booksYear >= 12, xp: 600, rar: "legend" },
    /* покер */
    { id: "pk10k", g: "p", ic: "dice", tier: "bronze", n: "Десять тисяч роздач", h: "10 000 роздач", ok: (c) => c.pkHands >= 10000, xp: 40 },
    { id: "pk100k", g: "p", ic: "dice", tier: "gold", n: "Сто тисяч", h: "100 000 роздач", ok: (c) => c.pkHands >= 100000, xp: 300 },
    { id: "pk500k", g: "p", ic: "dice", tier: "legend", n: "Пів мільйона", h: "500 000 роздач", ok: (c) => c.pkHands >= 500000, xp: 800, rar: "legend" },
    { id: "pkday", g: "p", ic: "dice", tier: "silver", n: "Марафон за столом", h: "3 000 роздач за день", ok: (c) => c.pkBest >= 3000, xp: 80 },
    /* екран і розум */
    { id: "sc7", g: "e", ic: "eye", tier: "silver", n: "Тиха голова", h: "7 днів поспіль: YouTube і Reddit разом не більше 30 хв", ok: (c) => c.calmBest >= 7, xp: 150 },
    { id: "sc30", g: "e", ic: "eye", tier: "gold", n: "Господар уваги", h: "30 днів з YouTube і Reddit не більше 30 хв", ok: (c) => c.calmDays >= 30, xp: 300 },
    { id: "du30", g: "e", ic: "scroll", tier: "silver", n: "Сова-учень", h: "30 днів Duolingo від 10 хв", ok: (c) => c.duoDays >= 30, xp: 120 },
    { id: "du100", g: "e", ic: "scroll", tier: "gold", n: "Поліглот корабля", h: "100 днів Duolingo від 10 хв", ok: (c) => c.duoDays >= 100, xp: 400 },
    { id: "loh1", g: "s", ic: "sun", tier: "bronze", n: "Руки на щиті", h: "Пройти день Тривожного протоколу й виконати місію «Відновлення»", ok: (c) => c.lohHeal >= 1, xp: 60 },
    { id: "reb1", g: "s", ic: "sun", tier: "silver", n: "Відродження", h: "Повна доба одразу після Тривожного протоколу чи капсули перезапуску", ok: (c) => c.reborn >= 1, xp: 120 },
    { id: "pw1", g: "d", ic: "medal", tier: "silver", n: "Ідеальний тиждень", h: "Сім ідеальних днів із понеділка по неділю", ok: (c) => c.pw >= 1, xp: 200 },
    { id: "pw4", g: "d", ic: "medal", tier: "gold", n: "Залізний місяць", h: "Чотири ідеальні тижні", ok: (c) => c.pw >= 4, xp: 600 },
    { id: "gear5", g: "b", ic: "shield", tier: "silver", n: "У повному скафандра", h: "Обладнання в усіх пʼяти слотах", ok: (c) => c.gearFull >= 5, xp: 150 },
    { id: "ex1", g: "v", ic: "seal", tier: "gold", n: "Заглушення відбуто", h: "Людина з Заглушених відбула весь строк без жодного контакту", ok: (c) => c.exileDone >= 1, xp: 400 },
    { id: "cdi10", g: "a", ic: "swords", tier: "bronze", n: "Серце в ритмі", h: "10 кардіо-сесій з інтервалами", ok: (c) => c.cdN >= 10, xp: 80 },
    { id: "md10", g: "e", ic: "moon", tier: "bronze", n: "Тиша всередині", h: "10 медитацій (з листопада — дні від 10 хв)", ok: (c) => c.mindN >= 10, xp: 40 },
    { id: "md50", g: "e", ic: "moon", tier: "silver", n: "Спокійне серце", h: "50 медитацій (з листопада — дні від 10 хв)", ok: (c) => c.mindN >= 50, xp: 150 },
    { id: "md100", g: "e", ic: "moon", tier: "gold", n: "Сто тиш", h: "100 медитацій (з листопада — дні від 10 хв)", ok: (c) => c.mindN >= 100, xp: 350 },
    /* тіло й сон */
    { id: "wt10", g: "h", ic: "steps", tier: "bronze", n: "Ваги не брешуть", h: "10 зважувань", ok: (c) => c.weighN >= 10, xp: 40 },
    { id: "wt3", g: "h", ic: "steps", tier: "gold", n: "Мінус три", h: "−3 кг: середнє останніх трьох зважувань проти перших трьох", ok: (c) => c.wDrop >= 3, xp: 300 },
    { id: "wt6", g: "h", ic: "steps", tier: "legend", n: "Новий скафандр", h: "−6 кг від перших зважувань", ok: (c) => c.wDrop >= 6, xp: 700, rar: "legend" },
    { id: "zz7", g: "h", ic: "moon", tier: "silver", n: "Сон воїна", h: "7 ночей від 7 годин сну", ok: (c) => c.sleep7 >= 7, xp: 100 },
    { id: "zz30", g: "h", ic: "moon", tier: "gold", n: "Відпочилий лицар", h: "30 ночей від 7 годин сну", ok: (c) => c.sleep7 >= 30, xp: 300 },
    /* цілі й трюм */
    { id: "gl1", g: "o", ic: "medal", tier: "bronze", n: "Перша ціль", h: "Виконати ціль місяця чи року", ok: (c) => c.goalsDone >= 1, xp: 40 },
    { id: "gl10", g: "o", ic: "medal", tier: "silver", n: "Десять цілей", h: "10 виконаних цілей", ok: (c) => c.goalsDone >= 10, xp: 150 },
    { id: "gl50", g: "o", ic: "medal", tier: "gold", n: "Стратег", h: "50 виконаних цілей", ok: (c) => c.goalsDone >= 50, xp: 500 },
    { id: "gw1", g: "o", ic: "coin", tier: "bronze", n: "Чесна платня", h: "Перші кредити, що дійшли на білу картку", ok: (c) => c.whiteN >= 1, xp: 30 },
    { id: "gw10", g: "o", ic: "coin", tier: "silver", n: "Скарбник", h: "10 виведень на білу картку", ok: (c) => c.whiteN >= 10, xp: 150 }
  ];
  /* прогрес до нагороди: [скільки є, скільки треба] — для картки нагороди */
  const PROG = { s2hold7: ["s2hold", 7], s2dawn: ["s2dawn", 5], s2quiet: ["s2quiet", 7], fr3: ["frRun", 3], fr6: ["frOne", 6], fr12: ["frRun", 12], frhodl: ["frHold", 180], brmclean: ["frClean", 20], s2dosall: ["s2dos", 7], first: ["done", 1], t50: ["done", 50], t200: ["done", 200], t500: ["done", 500], pd1: ["pdN", 1], pd7: ["pdBest", 7], pd30: ["pdBest", 30], early: ["early", 1],
    ch14: ["chainBest", 14], ch30: ["chainBest", 30], qr: [(c) => c.qd("rare"), 1], ql: [(c) => c.qd("legend"), 1], qm: [(c) => c.qd("myth"), 1], q10: [(c) => c.qd(), 10],
    f10: [(c) => c.f.total, 10], f50: [(c) => c.f.total, 50], f100: [(c) => c.f.total, 100], f365: [(c) => c.f.total, 365], rise: [(c) => (c.f.rise ? 1 : 0), 1], fmon: [(c) => c.f.months, 1],
    j1: ["jn", 1], j30: ["jn", 30], j100: ["jn", 100], gym10: ["gym", 10], gym50: ["gym", 50], lv10: ["lv", 10], lv16: ["lv", 16],
    mo1: ["heard", 1], mo15: ["heard", 15], mo50: ["heard", 50], mgift: ["gifts", 5], mleg: ["legendH", 1], mmyth: ["mythH", 1],
    ml1: ["meals", 1], mlg7: ["greenBest", 7], mlg30: ["greenBest", 30], ml60: ["meals", 60], sl7: ["mornings", 7], sl30: ["mornings", 30], sl100: ["mornings", 100], siren: ["siren", 1],
    pg100: ["pages", 100], pg1k: ["pages", 1000], bk1: ["books", 1], bk5: ["books", 5], st10: ["st10", 1], st10x: ["st10", 10], st15: ["st15", 1], qf: ["flash", 1], qf5: ["flash", 5], qch: ["chain", 1],
    gp1: ["prs", 1], gp10: ["prs", 10], gmon: ["gmon", 1], g100: ["gymTotal", 100], cd10: ["cardioTotal", 10], cdi10: ["cdN", 10], gm1: ["games", 1], gm5: ["games", 5], gm10: ["games", 10], rd12: ["booksYear", 12],
    pk10k: ["pkHands", 10000], pk100k: ["pkHands", 100000], pk500k: ["pkHands", 500000], pkday: ["pkBest", 3000], sc7: ["calmBest", 7], sc30: ["calmDays", 30], du30: ["duoDays", 30], du100: ["duoDays", 100],
    md10: ["mindN", 10], md50: ["mindN", 50], md100: ["mindN", 100], wt10: ["weighN", 10], wt3: [(c) => Math.max(0, Math.round(c.wDrop * 10) / 10), 3], wt6: [(c) => Math.max(0, Math.round(c.wDrop * 10) / 10), 6],
    zz7: ["sleep7", 7], zz30: ["sleep7", 30], gl1: ["goalsDone", 1], gl10: ["goalsDone", 10], gl50: ["goalsDone", 50], gw1: ["whiteN", 1], gw10: ["whiteN", 10] };
  const progOf = (a, c) => { if (a.path) { if (a.shut) return null; const n = a.need, v = a.val(c); return [Math.min(+v || 0, n), n]; }
    const p = PROG[a.id]; if (!p) return null; const v = typeof p[0] === "function" ? p[0](c) : c[p[0]]; return [Math.min(+v || 0, p[1]), p[1]]; };
  const TIERN = { bronze: "бронзова", silver: "срібна", gold: "золота", legend: "легендарна", sing: "сингулярна", myth: "міфічна" };
  const PTH = (t) => `<svg class="pth" role="img" aria-label="${t || "основний шлях"}"><use href="#i-path"/></svg>`;          // мініатюрний знак основного шляху: медалі й місії (31.12.2026)
  const achFace = (a, big) => (a.path ? `<i class="dy-a__w">${achFace0(a, big)}${PTH()}</i>` : achFace0(a, big));
  const achFace0 = (a, big) => { const GD = window.ORDO_GOLD, img = GD && GD.achArt && !a.shut ? GD.achArt(a.art || a.id) : null;
    return img ? `<i class="dy-a__m has-art${big ? " dy-a__m--big" : ""}"><img src="${img}" alt=""></i>`
      : `<i class="dy-a__m${big ? " dy-a__m--big" : ""}"><svg><use href="#medal"/></svg>${a.ic ? `<svg class="dy-a__ic"><use href="#i-${a.ic}"/></svg>` : ""}</i>`; };
  /* звання артом (rank:i), інакше — гравюра кодом */
  const rankFace = (i, big) => { const GD = window.ORDO_GOLD, a = GD && GD.art ? GD.art("rank:" + i) : null;
    return a ? `<i class="rk-art${big ? " rk-art--big" : ""}"><img src="${a}" alt=""></i>` : emblem(i, big ? "em--big" : ""); };
  /* що дає звання: місце для реліквії, товар у крамниці, реліквія при посвяті */
  function rankPerks(ri) {
    const P = D().PERKS || {}, out = [];
    if (ri > 0) out.push(ri >= 6 ? "легендарне обладнання при підвищенні" : "рідкісне обладнання при підвищенні");
    (P.slots || []).filter((x) => x.rank === ri).forEach((x) => out.push(`${x.n}-те місце для обладнання`));
    (P.shop || []).filter((x) => x.rank === ri).forEach((x) => out.push(`у крамниці — ${/«/.test(x.n) ? x.n : `«${x.n}»`}`));
    return out;
  }
  const lvGold = (L) => ECON.lvGold(L);
  const chapterOf = (L) => (D().CHRONICLE || []).find((c) => c.pages && c.pages[L]) || null;
  /* групи нагород у Журналі; старі без g — за префіксом */
  /* 30.11.2026: новий сезон «Сталої». Нагороди, отримані до 1.12, — Feats of Strength сезону Ордену (зі старою назвою);
     неотримані — з новими назвами; плюс нагороди експедиції (g: "x"), що рахуються лише від 1.12 */
  const S2 = "2026-12-01";
  const FEATS_N = {"first": "Перший крок", "t50": "Півсотні справ", "t200": "Двісті справ", "t500": "Пʼятсот справ", "pd1": "Чистий день", "pd7": "Тиждень без огріхів", "pd30": "Місяць залізної волі", "early": "Ранній птах", "ch14": "Звичка", "ch30": "Друга натура", "qr": "Перше доручення", "ql": "Легенда", "qm": "Міф", "q10": "Мандрівний лицар", "f10": "Десять вірних днів", "f50": "Пів сотні вірних", "f100": "Сто днів вірності", "f365": "Рік вірності", "rise": "Друге дихання", "fmon": "Місяць без падінь", "j1": "Перша сповідь", "j30": "Літописець себе", "j100": "Сто сторінок душі", "gym10": "Зброярня", "gym50": "Залізний брат", "lv10": "Лицар Хреста", "lv16": "Командор", "mo1": "Вислухав", "mo15": "Уважний брат", "mo50": "Довірений", "mgift": "Дари братів", "mleg": "Свідок легенди", "mmyth": "Бачив видіння", "ml1": "Чесний стіл", "mlg7": "Тиждень по голоду", "mlg30": "Стіл Амвросія", "ml60": "Літопис столу", "sl7": "Сім ранків", "sl30": "Сторож свого сну", "sl100": "Сто світанків", "siren": "Під небом тривоги", "pg100": "Сто сторінок", "pg1k": "Тисяча сторінок", "bk1": "Дочитано", "bk5": "Книжник", "st10": "Десять тисяч", "st10x": "Мандрівник", "st15": "Марш Северина", "qf": "Блискавка", "qf5": "Швидка рука", "qch": "Ланцюг подій", "gp1": "Новий рекорд", "gp10": "Десять рекордів", "gmon": "План місяця", "g100": "Сотня залів", "cd10": "Серце воїна", "gm1": "Перший трофей", "gm5": "Зал трофеїв", "gm10": "Колекціонер світів", "rd12": "Рік читача", "pk10k": "Десять тисяч роздач", "pk100k": "Сто тисяч", "pk500k": "Пів мільйона", "pkday": "Марафон за столом", "sc7": "Тиха голова", "sc30": "Господар уваги", "du30": "Сова-учень", "du100": "Поліглот Ордену", "loh1": "Руки на щиті", "reb1": "Відродження", "pw1": "Ідеальний тиждень", "pw4": "Залізний місяць", "gear5": "У повному обладунку", "ex1": "Вигнання відбуто", "cdi10": "Серце в ритмі", "md10": "Тиша всередині", "md50": "Спокійне серце", "md100": "Сто тиш", "wt10": "Ваги не брешуть", "wt3": "Мінус три", "wt6": "Новий обладунок", "zz7": "Сон воїна", "zz30": "Відпочилий лицар", "gl1": "Перша ціль", "gl10": "Десять цілей", "gl50": "Стратег", "gw1": "Чесна платня", "gw10": "Скарбник"};
  const SPACE_N = {"first": "Запуск двигуна", "t50": "П'ятдесят задач", "t200": "Двісті задач", "t500": "П'ятсот задач", "pd1": "Чиста доба", "pd7": "Тиждень без збоїв", "pd30": "Місяць сталевої волі", "early": "Ранній старт", "ch14": "Стабільна орбіта", "ch30": "Друга природа", "qr": "Перша місія", "ql": "Легенда флоту", "qm": "Міф глибокого космосу", "q10": "Десять місій", "f10": "Десять діб на курсі", "f50": "П'ятдесят діб на курсі", "f100": "Сто діб на курсі", "f365": "Рік на курсі", "rise": "Друге дихання", "fmon": "Місяць без аварій", "j1": "Перша доповідь", "j30": "Тридцять доповідей", "j100": "Сто доповідей", "gym10": "Десять тренувань", "gym50": "Сталевий екіпаж", "lv10": "Старший лейтенант", "lv16": "Капітан", "mo1": "Вийшов на зв'язок", "mo15": "Уважний слухач", "mo50": "Довірена особа", "mgift": "Подарунки екіпажу", "mleg": "Свідок легенди", "mmyth": "Бачив туманність", "ml1": "Чесний раціон", "mlg7": "Тиждень по голоду", "mlg30": "Раціон Кофі", "ml60": "Журнал раціону", "sl7": "Сім світанків", "sl30": "Вахтовий сну", "sl100": "Сто світанків", "siren": "Під небом тривоги", "pg100": "Сто сторінок", "pg1k": "Тисяча сторінок", "bk1": "Дочитано", "bk5": "Бортова бібліотека", "st10": "Десять тисяч", "st10x": "Мандрівник", "st15": "Марш Кофі", "qf": "Блискавка", "qf5": "Швидка реакція", "qch": "Ланцюгова реакція", "gp1": "Новий рекорд", "gp10": "Десять рекордів", "gmon": "План місяця", "g100": "Сотня тренувань", "cd10": "Серце пілота", "gm1": "Перший трофей", "gm5": "Зал трофеїв", "gm10": "Колекціонер світів", "rd12": "Рік читача", "pk10k": "Десять тисяч роздач", "pk100k": "Сто тисяч", "pk500k": "Пів мільйона", "pkday": "Марафон за столом", "sc7": "Тиха голова", "sc30": "Господар уваги", "du30": "Інопланетна мова", "du100": "Поліглот флоту", "loh1": "Червона кнопка", "reb1": "Перезапуск", "pw1": "Ідеальний тиждень", "pw4": "Сталевий місяць", "gear5": "Повна екіпіровка", "ex1": "Частоту заглушено", "cdi10": "Серце в ритмі", "md10": "Тиша всередині", "md50": "Спокійне серце", "md100": "Сто тиш", "wt10": "Ваги не брешуть", "wt3": "Мінус три", "wt6": "Новий скафандр", "zz7": "Сон пілота", "zz30": "Відпочилий пілот", "gl1": "Перша ціль", "gl10": "Десять цілей", "gl50": "Стратег", "gw1": "Чесна платня", "gw10": "Інтендант"};
  ACHS.forEach((a) => { if (SPACE_N[a.id]) a.n = SPACE_N[a.id]; });
  ACHS.unshift(
    { id: "s2pd1", g: "x", ic: "medal", tier: "silver", n: "Перша чиста доба на борту", h: "Ідеальна доба від 1 грудня 2026", ok: (c) => c.s2pd >= 1, xp: 60 },
    { id: "s2pd7", g: "x", ic: "medal", tier: "gold", n: "Тиждень без відхилень", h: "7 ідеальних діб поспіль від 1 грудня", ok: (c) => c.s2pdBest >= 7, xp: 300 },
    { id: "s2j10", g: "x", ic: "scroll", tier: "bronze", n: "Десять доповідей з борту", h: "10 доповідей від 1 грудня", ok: (c) => c.s2j >= 10, xp: 80 },
    { id: "s2gym1", g: "x", ic: "swords", tier: "bronze", n: "Перше тренування експедиції", h: "Зал або кардіо від 1 грудня", ok: (c) => c.s2gym >= 1, xp: 40 },
    { id: "s2gym12", g: "x", ic: "swords", tier: "gold", n: "Готовий до перевантажень", h: "12 тренувань від 1 грудня", ok: (c) => c.s2gym >= 12, xp: 300 },
    { id: "s2crew", g: "x", ic: "eye", tier: "silver", n: "Знайомство з екіпажем", h: "Почути шістьох різних членів екіпажу від 1 грудня", ok: (c) => c.s2crew >= 6, xp: 100 },
    { id: "s2narr", g: "x", ic: "dream", tier: "legend", n: "Голос з темряви", h: "Побачити першу сцену з Оповідачем", ok: (c) => c.s2narr >= 1, xp: 120, rar: "legend" },
    { id: "s2sing", g: "x", ic: "dream", tier: "sing", n: "Сингулярність", h: "Пройти сингулярну місію чи подію", ok: (c) => c.qd("sing") >= 1 || c.singH >= 1, xp: 1000, rar: "sing" },
    { id: "s2launch", g: "x", ic: "bolt", tier: "myth", n: "Старт!", h: "Пройти передстартову підготовку й вилетіти з Землі", ok: (c) => c.s2launch >= 1, xp: 800, rar: "myth" },
    /* 11.12.2026 — нові медалі експедиції */
    { id: "s2dos", g: "x", ic: "eye", tier: "silver", n: "Повне досьє", h: "Почути всі розділи життя одного члена екіпажу", ok: (c) => c.s2dos >= 1, xp: 100 },
    { id: "s2dosall", g: "x", ic: "eye", tier: "legend", n: "Я знаю цей екіпаж", h: "Почути всі розділи життя всіх членів екіпажу", ok: (c) => c.s2dosOf > 0 && c.s2dos >= c.s2dosOf, xp: 500, rar: "legend" },
    { id: "s2close", g: "x", ic: "medal", tier: "gold", n: "Свій на борту", h: "Стосунки з кимось з екіпажу — «близький»", ok: (c) => c.s2close >= 1, xp: 200 },
    { id: "s2leap", g: "x", ic: "bolt", tier: "silver", n: "Квантова заплутаність", h: "Спіймати квантовий стрибок (кредити ×2) від 1 грудня", ok: (c) => c.s2leap >= 1, xp: 80 },
    { id: "s2dawn", g: "x", ic: "medal", tier: "gold", n: "Вахта світанку", h: "5 підйомів до 08:00 за 7 діб", ok: (c) => c.s2dawn >= 5, xp: 200 },
    { id: "s2hold1", g: "x", ic: "shield", tier: "silver", n: "Успішна герметизація", h: "Після зриву втримати решту дня", ok: (c) => c.s2hold >= 1, xp: 80 },
    { id: "s2hold7", g: "x", ic: "shield", tier: "gold", n: "Живучість корабля", h: "Сім разів втримати решту дня після зриву", ok: (c) => c.s2hold >= 7, xp: 250 },
    { id: "s2st25", g: "x", ic: "medal", tier: "gold", n: "Марафон Кофі", h: "25 000 кроків за одну добу", ok: (c) => c.s2st25 >= 1, xp: 250 },
    { id: "s2quiet", g: "x", ic: "eye", tier: "gold", n: "Тиша в ефірі", h: "7 діб поспіль стрічки (YouTube + Reddit) не більше 15 хв", ok: (c) => c.s2quiet >= 7, xp: 250 },
    /* 11.12.2026 — фінансова свобода (правила Андрія: DCA у біткоїн, BRM; медалі за облігації прибрано 25.12.2026 — цілі більше нема). Числа правил — у зашифрованому вмісті */
    { id: "fr1", g: "fr", ic: "coin", tier: "bronze", n: "Перша сатоші", h: "Перша DCA-покупка біткоїна", ok: (c) => c.frDca >= 1, xp: 40 },
    { id: "fr3", g: "fr", ic: "coin", tier: "silver", n: "Три місяці DCA", h: "3 місяці поспіль з покупкою біткоїна", ok: (c) => c.frRun >= 3, xp: 120 },
    { id: "fr6", g: "fr", ic: "coin", tier: "gold", n: "Не дивлюсь на графік", h: "6 місяців поспіль — рівно одна покупка на місяць", ok: (c) => c.frOne >= 6, xp: 400 },
    { id: "fr12", g: "fr", ic: "coin", tier: "legend", n: "Рік DCA", h: "12 місяців поспіль з покупкою біткоїна", ok: (c) => c.frRun >= 12, xp: 800, rar: "legend" },
    { id: "frhodl", g: "fr", ic: "coin", tier: "gold", n: "Холодні руки", h: "180 діб без продажу й виведення біткоїна", ok: (c) => c.frHold >= 180, xp: 300 },
    { id: "brm10", g: "fr", ic: "dice", tier: "gold", n: "NL10 заслужено", h: "Банкрол дорос до 20 бай-інів NL10", ok: (c) => c.frNL10 >= 1, xp: 300 },
    { id: "brm25", g: "fr", ic: "dice", tier: "legend", n: "NL25 заслужено", h: "Банкрол дорос до 20 бай-інів NL25", ok: (c) => c.frNL25 >= 1, xp: 800, rar: "legend" },
    { id: "brmclean", g: "fr", ic: "dice", tier: "silver", n: "Стоп — значить стоп", h: "20 ігрових днів поспіль без порушень BRM і стоп-лосу", ok: (c) => c.frClean >= 20, xp: 200 },
    { id: "brmdown", g: "fr", ic: "dice", tier: "silver", n: "Крок назад — не поразка", h: "Даунгрейд ліміту за правилом", ok: (c) => c.frDown >= 1, xp: 150 }
  );
  /* ================================================== ОСНОВНИЙ ШЛЯХ 2027 ===
     31.12.2026 (Андрій: «нагенеруй ще ачівок, квестів саме на основний шлях з 01.01.27 до кінця… познач мініатюрним значком… 1й етап завтра, інші відкриються пізніше»).
     Тексти, норми й місії — у зашифрованому вмісті (content/path.js → ORDO_DATA.PATH), тут лише лічба й показ. Медаль шляху — звичайна медаль у ACHS (g: "path"):
     n і h — геттери, тож етап, що ще не почався, і нездобута секретна медаль ніде (список, картка, банер) не показують назви. Етапи — за маршрутом story.js, разом зі зсувами */
  const PATH0 = () => D().PATH || null;
  const stPeriods = () => { try { const St = window.ORDO_STORY && window.ORDO_STORY.story ? window.ORDO_STORY.story() : null; return St ? St.periods : (D().STORY || {}).periods || []; } catch (e) { return []; } };
  const stNow = () => { const L = stPeriods(), t0 = today(); let n = 0; L.forEach((p, i) => { if (i && t0 >= p.from) n = i; }); return n; };              // 0 — ще на Землі, 1–4 — етап
  const ROM = ["", "I", "II", "III", "IV"];
  function pathStats() {
    const P = PATH0(), memo = {}, t0 = today(); if (!P || t0 < P.from) return () => 0;
    const M = (key, f) => (key in memo ? memo[key] : (memo[key] = f()));
    const HDx = (HL && HL.days) || {}, end = P.to < t0 ? P.to : t0, T0 = () => M("td", () => trainDays(P.from, end)), inR = (a, b) => (k) => k >= a && k <= b;
    const each = (a, b, f) => { let n = 0; for (let k = a; k <= (b < t0 ? b : t0); k = add(k, 1)) if (f(k)) n++; return n; };
    const mons = (a, b) => { const o = []; let m = a.slice(0, 7); const z = (b < t0 ? b : t0).slice(0, 7); while (m <= z && o.length < 24) { o.push(m); m = add(`${m}-28`, 5).slice(0, 7); } return o; };
    const okMind = (k) => mindDay(HDx[k]), okDuo = (k) => appMin(k, "duolingo") >= 10, okFood = (k) => { const J = S.journal[k]; return !!(J && J.sent && J.meal === "g"); };
    /* ворота етапу i (1–4): пройдено, коли умову виконано й настав останній день; full — усі місії набору; gate.retry — етап затягнувся */
    const gate = (i) => M("g" + i, () => { const p = stPeriods()[i], Y = window.ORDO_STORY; if (!p || t0 < p.from || !Y) return {}; const g = Y.gateOf(p); return g && !g.pending && t0 >= g.to ? { ok: g.passed, full: g.done === g.items.length, clean: g.passed && !g.retry } : {}; });
    const four = (f) => [1, 2, 3, 4].filter((i) => gate(i)[f]).length;
    const F = { gym: (a, b) => T0().gym.filter(inR(a, b)).length, st10: (a, b) => each(a, b, (k) => (HDx[k] || {}).steps >= 10000),
      steps: (a, b) => mons(a, b).reduce((x, m) => x + ((periodSteps(m) || {}).steps || 0), 0), hands: (a, b) => mons(a, b).reduce((x, m) => x + ((periodHands(m) || {}).hands || 0), 0),
      mind: (a, b) => spanDays("mind", a, b).n, duo: (a, b) => spanDays("duo", a, b).n, food: (a, b) => spanDays("food", a, b).n, clean: (a, b) => spanDays("clean", a, b).n,
      mindRun: (a, b) => spanDays("mind", a, b).best, cleanRun: (a, b) => spanDays("clean", a, b).best, vowRun: (a, b, o) => spanDays("vow", a, b, o.vow).best,
      journal: (a, b) => journalCount(a, b), pages: (a, b) => periodPages(a, b),
      quests: (a, b) => Q.list.filter((q) => q.path && q.st === "done" && q.end >= a && q.end <= b).length,
      weeks: (a, b) => { let n = 0, w = a; while (wd(w) !== 1) w = add(w, 1); const g = new Set(T0().gym); for (; add(w, 6) <= b && w <= t0; w = add(w, 7)) { const L = [0, 1, 2, 3, 4, 5, 6].map((i) => add(w, i)); if (L.filter((k) => g.has(k)).length >= 3 && L.filter(okMind).length >= 4 && L.filter(okDuo).length >= 4) n++; } return n; },
      game: (a, b, o) => { const L = window.ORDO_ARM && window.ORDO_ARM.libGames ? window.ORDO_ARM.libGames() : [], re = new RegExp(o.re, "i"); return L.some((x) => x.st === "done" && re.test(x.t || "") && (x.d || "") >= a && x.d <= b) ? 1 : 0; },
      gate: (a, b, o) => (gate(o.stage).ok ? 1 : 0), gate5: (a, b, o) => (gate(o.stage).full ? 1 : 0), gates: () => four("ok"), gatesOn: () => four("clean"),
      year0: (a, b) => { const I = faithIdx(); let n = 0; for (let k = a; k <= b && k < t0 && faithful(I, k); k = add(k, 1)) n++; return n; },
      allday: (a, b) => { const I = faithIdx(), g = new Set(T0().gym); return each(a, b, (k) => k < t0 && g.has(k) && (HDx[k] || {}).steps >= 10000 && okMind(k) && okDuo(k) && okFood(k) && faithful(I, k)); },
      stops: () => new Set(stPeriods().slice(1).flatMap((p) => p.stops.map((s) => s.d)).filter((d) => d <= t0 && (S.journal[d] || {}).sent)).size,
      growth: (a, b) => { let run = 0, best = 0, was = null; mons(a, b).filter((m) => m < t0.slice(0, 7)).forEach((m) => { const v = (periodSteps(m) || {}).avg || 0; run = v && was != null && v > was ? run + 1 : v ? 1 : 0; was = v || null; best = Math.max(best, run); }); return best; } };
    return (o, a, b) => M([o.k, a, b, o.vow, o.stage, o.re].join("|"), () => { try { return F[o.k] ? F[o.k](a, b, o) : 0; } catch (e) { return 0; } });
  }
  function pathBuild() {
    const P = PATH0(); if (!P || ACHS.some((a) => a.path)) return;
    const STG = (i) => stPeriods()[i] || {}, STG0 = (i) => ((D().STORY || {}).periods || [])[i] || {}, RARS = { legend: 1, myth: 1, sing: 1 };
    const mk = (o) => {
      const a = { id: o.id, g: "path", path: 1, ic: o.ic || "medal", tier: o.tier, xp: o.xp, art: "path-" + o.art, stage: o.stage || 0, line: o.line || "", secret: !!o.secret, rar: RARS[o.tier] ? o.tier : undefined };
      const range = () => (o.stage ? [STG(o.stage).from, STG(o.stage).to] : [P.from, P.to]);
      /* етап, скорочений запізненням, — менша норма (крім серій і воріт); довший — та сама */
      const need = () => { if (!o.stage || /Run$|^gate/.test(o.k)) return o.n; const [x, y] = range(), z = STG0(o.stage), full = diff(z.from, z.to) + 1, d = diff(x, y) + 1; if (!(d < full)) return o.n; const st = o.step || 1; return Math.max(st, Math.round(o.n * d / full / st) * st); };
      const text = (s) => String(s).replace(/\{n:([^}]+)\}/g, (_, w) => R.pl(need(), w.split("|"))).replace(/\{n\}/g, fmtN(need())).replace(/\{to\}/g, o.stage ? human(STG(o.stage).to) : "");
      /* lock — етап ще не почався (етап I видно й напередодні); shut — назву показувати не можна */
      Object.defineProperties(a, { lock: { get: () => o.stage > 1 && stNow() < o.stage }, shut: { get: () => !ACH[a.id] && (a.lock || a.secret) }, need: { get: need },
        n: { get: () => (!a.shut ? o.t : a.lock ? `Етап ${ROM[o.stage]}` : "Секретна медаль") }, h: { get: () => (!a.shut ? text(o.h) : a.lock ? `Відкриється ${human(STG(o.stage).from)}` : "Назву й умову побачиш, коли здобудеш") } });
      a.val = (c) => { const [x, y] = range(); return c.path && x && !a.lock ? c.path(o, x, y) : 0; };
      a.ok = (c) => a.val(c) >= need();
      return a;
    };
    const L = [];
    P.stages.forEach((s, i) => { const n = i + 1, w = `ps${n}`;
      L.push(mk({ id: w + "gate", stage: n, k: "gate", n: 1, art: s.art, tier: s.tier, xp: s.xp, t: s.t, h: s.h, ic: "medal" }), mk({ id: w + "all", stage: n, k: "gate5", n: 1, art: "st-all", tier: "legend", xp: 600, t: s.t5, h: `Виконати всі сюжетні місії етапу ${ROM[n]}, а не лише потрібні для переходу`, ic: "scroll" }));
      s.m.forEach((m) => L.push(mk(Object.assign({}, m, { id: w + m.id, stage: n, art: m.id, ic: (P.lines.find((x) => x.id === m.id) || {}).ic })))); });
    P.lines.forEach((l) => l.r.forEach(([n, tier, t, xp, more], i) => L.push(mk({ id: `pl${l.id}${i + 1}`, line: l.id, k: l.k, vow: l.vow, re: l.re, n, tier, t, xp, ic: l.ic, art: l.id, h: l.h + (more ? `: ${more}` : "") }))));
    P.fin.forEach((x) => L.push(mk(Object.assign({}, x, { id: "pf" + x.id, line: "fin" }))));
    P.secret.forEach((x) => L.push(mk(Object.assign({}, x, { id: "p" + x.id, line: "secret", secret: 1 }))));
    ACHS.unshift(...L);
  }
  /* блок «Основний шлях» на екрані медалей: поточний етап — цілком, минулі — згорнуто, майбутні — лише дата; вся подорож — найближчий щабель кожної лінії, решта за тапом */
  function pathHTML(medal) {
    const L = ACHS.filter((a) => a.path); if (!L.length) return "";
    const n = L.filter((a) => ACH[a.id]).length, now = Math.max(1, stNow()), P = PATH0(), got = (l) => l.filter((a) => ACH[a.id]).length;
    const grid = (l) => `<div class="dy-ach">${l.map((a) => medal(a)).join("")}</div>`;
    let h = `<section class="md-sec md-path"><div class="st-h">${PTH()}${esc(P.name)} <em class="md-c">${n}/${L.length}</em></div><span class="md-bar"><i style="width:${Math.round(100 * n / L.length)}%"></i></span>`;
    [1, 2, 3, 4].forEach((i) => { const p = stPeriods()[i], l = L.filter((a) => a.stage === i); if (!p || !l.length) return;
      if (i > now) { h += `<div class="md-lock"><svg><use href="#i-lock"/></svg><b>Етап ${ROM[i]}</b><span>${l.length} медалей · відкриється ${human(p.from)}</span></div>`; return; }
      const open = i === now || mdOpen["ps" + i];
      h += `<div class="md-stage"><b>${esc(p.t)}</b><span>${got(l)}/${l.length} · ${p.from > today() ? `рахуємо з ${human(p.from)}` : p.to < today() ? "позаду" : `до ${human(p.to)}`}</span>${i < now ? `<button type="button" class="md-more" data-mdg="ps${i}">${open ? "згорнути" : "показати ›"}</button>` : ""}</div>${open ? grid(l) : ""}`; });
    const Y = L.filter((a) => !a.stage), all = !!mdOpen.path, first = new Set(); Y.forEach((a) => { if (!ACH[a.id] && a.line !== "fin" && a.line !== "secret" && ![...first].some((x) => x.line === a.line)) first.add(a); });
    const list = Y.filter((a) => all || ACH[a.id] || first.has(a) || a.line === "fin" || a.line === "secret"), rest = Y.length - list.length;
    h += `<div class="md-stage"><b>Уся подорож</b><span>${got(Y)}/${Y.length} · ${human(P.from)} — ${human(P.to)}</span>${rest || all ? `<button type="button" class="md-more" data-mdg="path">${all ? "лише найближчі" : `ще ${rest} ›`}</button>` : ""}</div>${grid(list)}`;
    return h + `</section>`;
  }
  const ACH_G = [["path", "Основний шлях"], ["x", "Експедиція «Сталої»"], ["d", "Справи"], ["q", "Місії"], ["v", "Протоколи"], ["b", "Доповідь, тіло, звання"], ["w", "Слова офіцерів"], ["m", "Раціон"], ["s", "Ранки й ночі"], ["r", "Читання"], ["f", "Кроки"], ["a", "Спортвідсік"], ["l", "Бібліотека"], ["p", "Покер"], ["e", "Екран і розум"], ["h", "Тіло й сон"], ["o", "Цілі й трюм"], ["fr", "Фінансова свобода"]];
  const achG = (a) => a.g || (/^(first|t\d|pd|early|ch)/.test(a.id) ? "d" : /^q/.test(a.id) ? "q" : /^(f\d|rise|fmon)/.test(a.id) ? "v" : "b");
  /* 26.10 — день тестів: досвід і кредити тестових сцен та медалі «Слів офіцерів», здобуті на них, не рахуються (і при злитті — boot.js) */
  const TEST_DAY = "2026-10-26", isTestMo = (id) => /^(t\d?-|test-)/.test(id || "");
  const WORD_ACH = ["mo1", "mo15", "mo50", "mgift", "mleg", "mmyth"];
  function purge(x, ach) {
    let n = 0;
    if (x && x.e) Object.keys(x.e).forEach((k) => { if (k.startsWith("mo:") && (x.e[k].d <= TEST_DAY || isTestMo(k.slice(3)))) { delete x.e[k]; n++; } });
    if (ach) WORD_ACH.forEach((id) => { if (ach[id] && ach[id] <= TEST_DAY) { delete ach[id]; n++; if (x && x.e) delete x.e["a:" + id]; } });
    if (x && x.e && !ach) WORD_ACH.forEach((id) => { const e = x.e["a:" + id]; if (e && e.d <= TEST_DAY) { delete x.e["a:" + id]; n++; } });
    return n;
  }
  const realArch = (e) => e && e.d > TEST_DAY && !isTestMo(e.mid);
  function settleAch() {
    if (purge(X, ACH)) { saveA(); saveX(); }
    const c = ctx(), fresh = [];
    ACHS.forEach((a) => { if (ACH[a.id] === RW_DAY && X.rw && X.rw[RW_DAY] && !a.ok(c)) { delete ACH[a.id]; delete X.e["a:" + a.id]; saveA(); } });     // відкат 27.10: медаль, яку дав закритий квест
    /* 27.12.2026 (Андрій: «Забрати й виправити розрахунок»): «NL10 заслужено» дала крива банкролу, завищена депозитом. Забирає сам застосунок — інакше пристрій зі старою версією повернув би її; показ (S.ban) — теж, щоб справжня колись з'явилась */
    if (ACH.brm10 === "2026-12-27" && !c.frNL10) { delete ACH.brm10; delete X.e["a:brm10"]; if (S.ban) delete S.ban.brm10; saveA(); saveX(); saveS(); }
    ACHS.forEach((a) => { if (!ACH[a.id] && a.ok(c)) { ACH[a.id] = today(); fresh.push(a); } });
    ACHS.forEach((a) => { if (ACH[a.id] && a.xp) X.e[`a:${a.id}`] = { d: ACH[a.id], xp: a.xp, src: "ach", why: a.n }; });
    if (fresh.length) saveA();
    return fresh;
  }

  /* перерахунок усього; повертає зміну рівня й нові нагороди */
  let lastLevel = null;
  /* відкат 27.10 (прохання власника): міфічний квест закрили в день прийняття — повертаємо ранок, наче він уперше прокинувся.
     Раз (позначка в ordo.xp, синхронізується): доручення цього дня — «void» (знову запропонуються), ранковий звіт — знову; досвід, рівень, реліквія й медаль підуть самі */
  const RW_DAY = "2026-10-27";
  function rewind() {
    if (today() !== RW_DAY || (X.rw && X.rw[RW_DAY])) return;
    X.rw = Object.assign({}, X.rw, { [RW_DAY]: Date.now() }); saveX();
    Q.list.forEach((q) => { if (q.offerOn === RW_DAY || (q.from === RW_DAY && q.pid === "w-m-no-change")) { q.st = "void"; q.at = Date.now(); } });
    Q.list.forEach((q) => { if (q.st === "void") delete X.e["q:" + q.id]; });
    Q.clock = Q.clock || {}; delete Q.clock.roll; ["rare", "legend", "myth"].forEach((r) => { if (Q.clock[r] === RW_DAY) delete Q.clock[r]; }); Q.trig = []; saveQ();
    S.sleep[RW_DAY] = { reset: 1, at: Date.now() }; S.slAsk = ""; saveS(); LS.set("ordo.k.slAsk", "");
    S.mom = S.mom || {}; Object.keys(S.mom).forEach((k) => { if (S.mom[k] === RW_DAY) delete S.mom[k]; });
  }
  /* відкат-2 27.10: на протоколи-квесті натиснули «Відстрочку» (не мала там бути) — строк назад до 14 днів, жетони/бонуси повертаються */
  function rewind2() {
    if (!(X.rw && X.rw[RW_DAY]) || X.rw[RW_DAY + ":2"]) return;
    X.rw = Object.assign({}, X.rw, { [RW_DAY + ":2"]: Date.now() }); saveX();
    Q.list.forEach((q) => { if (q.pid === "w-m-no-change" && q.st === "active" && q.from) { q.until = add(q.from, 13); q.at = Date.now(); } }); saveQ();
    const GD = window.ORDO_GOLD; if (GD && GD.purge) { /* жетони повертає purge (і при злитті теж) */ }
  }
  /* «Полегшене», видане до фіксу 31.10 з тією самою метою, що й оригінал («Замість 2 — 2»): прибираємо, оригінал повертаємо як був */
  function unease() {
    let ch = 0;
    Q.list.forEach((q) => {
      if (!q.replaces || (q.st !== "offer" && q.st !== "active")) return;
      const o = Q.list.find((x) => x.id === q.replaces);
      if (!o || !o.target || q.target < o.target) return;
      q.st = "void"; q.at = Date.now(); delete X.e["q:" + q.id]; ch = 1;
      if (o.st === "eased") { o.st = "active"; delete o.end; o.at = Date.now(); }
    });
    if (ch) saveQ();
  }
  /* Тривожний протокол: нагороди дня ×0,5, поки не виконано квест зцілення (тоді — сповна); ідеальний день одразу після — Відродження ×1,5.
     Множник пишеться в запис (mul, xp0 — початкове), тож перерахунок не накопичує множення; кредити рахується з mul */
  const LOH_DAYCAT = /^(t|pd|gy|jr|st|er|sl|nw):/;
  const lohHealed = (d) => Q.list.some((q) => q.pid === "loh:" + d && q.st === "done");
  function lohMul(d, id) {
    if (S.loh && S.loh[d]) return lohHealed(d) ? 1 : Math.min(1, 0.5 + GEAR("lohMul"));
    if (id.startsWith("pd:") && ((S.loh && S.loh[add(d, -1)]) || (window.ORDO_GOLD && window.ORDO_GOLD.elixir && window.ORDO_GOLD.elixir(d)))) return 1.5 + GEAR("rebirth");
    return 1;
  }
  function lohSettle() {
    if (!S.loh) return;
    Object.entries(X.e).forEach(([id, e]) => {
      if (!LOH_DAYCAT.test(id)) return;
      const m = lohMul(e.d, id);
      if (m === 1) { if (e.mul) { e.xp = e.xp0 || e.xp; delete e.mul; delete e.xp0; } return; }
      if (e.xp0 == null || !e.mul) e.xp0 = e.xp;
      e.xp = Math.max(1, Math.round(e.xp0 * m)); e.mul = m;
    });
  }
  const LOH_HEAL = [
    "Двадцять хвилин сну вдень — або просто полежати з заплющеними очима. Без телефона.",
    "Дві склянки води й десять хвилин надворі. Повільно, без мети.",
    "Подзвони людині, якій довіряєш. Не писати — подзвонити.",
    "Гарячий душ і рання постіль: лягти до 23:00, телефон — поза ліжком.",
    "Нормальна гаряча їжа сьогодні — сісти й поїсти без екрана."
  ];
  /* затиснутий щит → протокол: день, квест зцілення, сцена Командора. Повертає false, якщо сьогодні вже ввімкнено */
  function layOnHands() {
    const t0 = today(); S.loh = S.loh || {};
    if (S.loh[t0]) { lohScene(true); return false; }
    S.loh[t0] = { at: Date.now() }; saveS();
    const L = (D().DAY || {}).loh || {}, heal = (L.heal && L.heal.length ? L.heal : LOH_HEAL)[hashStr(t0) % (L.heal && L.heal.length ? L.heal.length : LOH_HEAL.length)];
    if (!Q.list.some((q) => q.pid === "loh:" + t0)) {
      Q.list.push({ id: "loh" + t0.replace(/-/g, ""), pid: "loh:" + t0, rar: "rare", giver: "supreme", t: "Відновлення", scope: "day", days: 1, desc: heal + " Виконаєш — день заплатить сповна.",
        type: "do", target: null, unit: "", xp: ECON.quest.rare[0], cats: null, limitPct: 0, limit: 0, vow: null, app: null, appMax: null, weight: null,
        offer: "", accept: "", decline: "", done: "Ось так. Турбота про себе — теж робота екіпажу.", st: "active", from: t0, until: t0, cur: 0, at: Date.now(), loh: 1 });
      saveQ();
    }
    settle(); render();
    const V = window.ORDO_VAULT, C = CLD();
    if (C) C.call("herald", { loh: t0 });                                         // вісті протягом дня — від глашатая в базі     // вісті протягом дня — від глашатая (публічне сховище; не вийшло — приватне)
    lohScene(false);
    return true;
  }
  const hashStr = (s) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };
  async function lohScene(again) {
    const h = H(); if (!h) return;
    const t0 = today(), L = (D().DAY || {}).loh || {};
    const cut = items(t0).filter(({ t }) => t.lohFrom != null).map(({ t }) => `«${t.t}» ${fmtN(t.lohFrom)} → ${fmtN(t.type === "count" ? t.target : t.app.min)}${t.lohUnit ? " " + t.lohUnit : ""}`);
    const hq = Q.list.find((q) => q.pid === "loh:" + t0);
    h.stage("supreme", { glow: glowOf("legend") });
    const say = async (s) => (await h.say(s)) === "closed";
    if (again) { if (await say(pick(L.again) || "Я тут, пілоте. Протокол уже діє — ноша сьогодні легша. Дихай.")) return; h.close(); return; }
    if (await say(pick(L.open) || "Пілоте, я на зв'язку. Червона кнопка спрацювала — тепер дихай. Повільно.")) return;
    if (cut.length && await say((L.cut || "Сьогодні корабель знімає з тебе половину ноші: {list}. Повне нове число — і справа зарахована.").replace("{list}", cut.slice(0, 5).join(", ") + (cut.length > 5 ? "…" : "")))) return;
    if (await say(L.gym || "Зал і кардіо — легко, без рекордів. Зовсім не можеш — перенеси, ланцюжок не згорить.")) return;
    if (await say(L.vows || "Протоколи — без змін. Сьогодні вони найважливіші.")) return;
    if (hq && await say((L.heal_say || "І одне доручення від мене — відновлення: {heal}").replace("{heal}", (hq.desc || "").replace(/ Виконаєш.*$/, "")))) return;
    if (await say(L.close || "Нагороди сьогодні — половина. Виконаєш відновлення — сповна. А завтра повна доба дасть Перезапуск ×1,5.")) return;
    h.close();
  }
  const AUTO_PAY = Date.parse("2026-12-26T00:00:00+02:00");
  function settle() {
    rewind(); rewind2(); unease();
    restSeal();
    for (let k = add(today(), -3); k <= today(); k = add(k, 1)) settleTasks(k);
    /* 24.12.2026: кроки, роздачі, медитації відмічаються за 6 діб назад, а досвід ішов лише за 3 — після чотирьох діб без застосунку виконані справи
       лишались без нагороди. Доплачуємо лише автовідмітки, поставлені від AUTO_PAY, і лише там, де запису ще нема: вже пораховане не міняється */
    for (let k = add(today(), -6); k < add(today(), -3); k = add(k, 1)) items(k).forEach(({ t, r }) => { if (r && r.auto && (r.at || 0) >= AUTO_PAY && !X.e[`t:${t.id}:${k}`]) putXP(`t:${t.id}:${k}`, xpTask(t, r, k), "task", t.t, k); });
    settleDerived(); settleQuests(); lohSettle();
    const fresh = settleAch();
    saveX();
    /* тригери: третій чистий день поспіль → рідкісний квест; віха протоколу сьогодні → легендарний */
    const t0 = today();
    if (perfect(t0) && perfect(add(t0, -1)) && perfect(add(t0, -2)) && Q.clock.tPd !== t0) { Q.clock.tPd = t0; trigger("rare", "", "pd" + t0); }
    /* віха протоколу сьогодні: 25+ днів — легендарний; 10 — лише рідкісний (з 23.11: при 8 протоколах «десятки» сипали легендарні — три за 4 дні) */
    const msTop = Math.max(0, ...Object.keys(X.e).filter((id) => id.startsWith("vm:") && X.e[id].d === t0).map((id) => +id.split(":")[2] || 0));
    if (msTop && Q.clock.tMs !== t0) { Q.clock.tMs = t0; trigger(msTop >= 25 ? "legend" : "rare", "", "ms" + t0); }
    const cb = comeback();          // зрив → доручення на шлях повернення
    if (cb && cb.n === 0 && Q.clock.tRet !== cb.from) { Q.clock.tRet = cb.from; trigger("rare", "return", "ret" + cb.from); }
    const lv = levelOf(totalXP());
    const up = lastLevel && lv.L > lastLevel.L ? { from: lastLevel, to: lv } : null;
    lastLevel = lv;
    return { lv, up, fresh };
  }

  /* ============================================================ КВЕСТИ ===== */
  const RAR = { rare: { n: "Рідкісний", xp: 150 }, legend: { n: "Легендарний", xp: 400 }, myth: { n: "Міфічний", xp: 1200 }, sing: { n: "Сингулярний", xp: 3000 } };
  const pool = () => (D().QUESTS || []).concat((PATH0() || {}).quests || [], LS.get("ordo.k.drop", {}).quests || []);
  /* місії основного шляху (31.12.2026): p.path — номер етапу (1–4) або true (писар: будь-який етап). Випадають лише на своєму етапі, кожна раз, не більше однієї водночас
     і не частіше ніж раз на PATH_GAP днів — замість звичайної місії того самого жеребу, не понад стелю */
  const PATH_GAP = 5, PATH_MAX = 8;
  const pathDue = (gap) => !!PATH0() && today() >= PATH0().from && stNow() > 0 && !Q.list.some((q) => q.path && (q.st === "active" || q.st === "offer")) && (!Q.clock.path || diff(Q.clock.path, today()) >= gap);
  const pathFits = (p) => p.path === true ? stNow() > 0 : p.path === stNow();
  /* мета за його звичним рівнем: медіана кроків на день чи роздачі на день за 28 діб × x × днів, у межах min…max */
  function adapted(p) {
    const A = p.adapt; if (!A) return p;
    const t0 = today(), d28 = Array.from({ length: 28 }, (_, i) => add(t0, -i - 1)), med = (a) => { const b = a.filter((x) => x > 0).sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : 0; };
    const base = A.k === "hands" ? d28.reduce((a, k) => a + ((pDay(k) || {}).hands || 0), 0) / 28 : med(d28.map((k) => (hDay(k) || {}).steps || 0)), st = A.k === "hands" ? 250 : 500;
    const n = Math.round(Math.min(A.max, Math.max(A.min, base * A.x * (p.days || 1))) / st) * st, o = Object.assign({}, p, { target: n });
    ["t", "desc", "offer", "accept", "done"].forEach((k) => { if (o[k]) o[k] = String(o[k]).replace(/\{n\}/g, fmtN(n)); }); return o;
  }
  function untilFor(scope, from, days) {
    if (days) return add(from, days - 1);
    if (scope === "week") return add(from, 6);
    if (scope === "month") return add(from, 29);                      // місяць — це 30 днів від згоди, а не залишок календаря
    if (scope === "year") return `${from.slice(0, 4)}-12-31`;
    return from;
  }
  const T = () => window.ORDO_TREASURY;
  /* бюджетний квест: скільки витрачено в його категоріях від згоди до сьогодні (за випискою) */
  function qSpent(q) { const t = T(); return t && q.from ? t.spentIn(q.cats, q.from, q.until < today() ? q.until : today()) : null; }
  function qProg(q) {
    if (q.type === "budget") { const sp = qSpent(q); return q.st === "done" ? 1 : sp == null ? 0 : q.limit ? Math.max(0, 1 - sp / q.limit) : sp > 0 ? 0 : 1; }
    return q.type === "count" && q.target ? Math.min(1, (q.cur || 0) / q.target) : q.st === "done" ? 1 : 0;
  }
  /* квест-лічильник з тією ж одиницею, що й денний лічильник, рахується з денних відміток */
  /* квест «сесій»: скільки завершених сесій від прийняття і чи була глибша за стоп (окремо — щоб хвилинний таймер міг перевірити без settle) */
  const isSessQ = (q) => q.st === "active" && q.type === "count" && /^сесій$/i.test((q.unit || "").trim());
  function sessTally(q) {
    const stop = q.stopBB || 400, acc = q.stAt || (q.from ? Date.parse(q.from + "T00:00:00") : 0), last = q.until < today() ? q.until : today();
    let n = 0, bust = null, wait = null;
    for (let k = q.from; k <= last; k = add(k, 1)) {
      ((pDay(k) || {}).sess || []).forEach((x) => {
        const st = Date.parse(`${k}T${x.s || "00:00"}:00`), end = st + (x.m || 0) * 6e4;
        if (!(st >= acc - 6e4)) return;                                          // сесія почалась ще до того, як узяв квест
        if ((x.bb || 0) < -stop) bust = bust || x;
        else if (Date.now() - end > 20 * 6e4) n++;                               // завершена — минуло 20 хв від кінця
        else wait = { s: x.s, at: end + 20 * 6e4 + 6e4 };                         // ще чекає: покажемо, коли зарахується
      });
    }
    return { n, bust, wait };
  }
  /* 18.12.2026: ланка ланцюжка, прийнята в день закриття попередньої з тією ж одиницею (роздачі, хвилини, сторінки, зали, доповіді…),
     не рахує вдруге зроблене до прийняття: q.skip0 — її власний підрахунок за сьогодні на мить прийняття (кроки — окремо, chainSkip) */
  const SKIP_NO = /крок|присяг|клятв/i;
  function chainBase(q) {
    const pid = String(q.pid || ""); if (!/>\d+$/.test(pid) || q.type !== "count" || !q.unit || SKIP_NO.test(q.unit) || q.bn || q.lift || q.weight || q.from !== today()) return 0;
    const pp = pid.replace(/>\d+$/, ""), u = q.unit.trim().toLowerCase();
    const prev = Q.list.filter((x) => x.pid === pp && x.st === "done" && x.end === q.from && !(x.until && x.end > x.until) && String(x.unit || "").trim().toLowerCase() === u).pop();
    if (!prev) return 0;
    const c = Object.assign({}, q, { st: "active", cur: 0, target: Infinity, skip0: 0, until: today() }); autoCount([c]);
    return c.cur || 0;
  }
  function autoCount(list) {
    (list || Q.list).forEach((q) => {
      if (q.st === "active" && q.skip0 > 0) {                    // ланка з базою: рахуємо копію й віднімаємо зроблене до прийняття
        const c = Object.assign({}, q, { cur: 0, target: Infinity, skip0: 0 }); autoCount([c]);
        if (c.st === "fail") { q.st = "fail"; q.end = c.end || today(); q.at = Date.now(); return; }
        const n = Math.max(0, (c.cur || 0) - q.skip0);
        if (n > (q.cur || 0)) { q.cur = n; q.at = Date.now(); if (q.target && n >= q.target) { q.st = "done"; q.end = today(); pendingDone.push(q); } }
        return;
      }
      /* Спортвідсік: «рекорд» — підхід із вагою не менше w і повторами не менше r у вправі ex (компенсація — вага не більше); кардіо — дні кардіо */
      if (q.st === "active" && q.lift && q.lift.ex) {
        const ARM = window.ORDO_ARM, hit = ARM && ARM.liftHit ? ARM.liftHit(q.lift, q.from, q.until < today() ? q.until : today()) : null;
        if (hit) { q.cur = 1; q.at = Date.now(); q.st = "done"; q.end = today(); pendingDone.push(q); }
        return;
      }
      if (q.st === "active" && q.type === "count" && /кардіо/i.test(q.unit || "")) {
        const n = trainDays(q.from, q.until < today() ? q.until : today()).cardio.length;
        if (n > (q.cur || 0)) { q.cur = n; q.at = Date.now(); if (q.target && n >= q.target) { q.st = "done"; q.end = today(); pendingDone.push(q); } }
        return;
      }
      /* «днів присяги» (з 24.11.2026): дні, прожиті з присягою від прийняття квесту. pledge — id присяги або "all" (усі, що тримались
         на момент прийняття). Присягу зламано в строк квесту — квест провалено (присяги не відновлюються, квест теж) */
      if (q.st === "active" && q.type === "count" && /^днів клятви$|^днів присяги$/i.test((q.unit || "").trim())) {
        const PL = (LS.get("ordo.pledge", null) || {}).list || {}, from = q.from || today(), end = q.until && q.until < today() ? q.until : today();
        const ids = q.pledge && q.pledge !== "all" ? [q.pledge] : Object.values(PL).filter((x) => x && !(x.broken && x.broken < from) && (x.from || x.d) <= from).map((x) => x.id);
        const L = ids.map((id) => PL[id]).filter(Boolean); if (!L.length) return;
        const br = L.map((x) => x.broken).filter((b) => b && (q.pledge !== "all" || b >= from) && b <= end).sort()[0];     // конкретну присягу зламано (хоч і до старту) — квест не тримається
        if (br) { q.st = "fail"; q.end = br; q.at = Date.now(); return; }
        const st0 = L.map((x) => x.from || x.d).sort().pop(), a0 = st0 > from ? st0 : from, n = a0 > end ? 0 : diff(a0, end) + 1;
        if (n !== (q.cur || 0)) { q.cur = n; q.at = Date.now(); if (q.target && n >= q.target) { q.st = "done"; q.end = today(); pendingDone.push(q); } }
        return;
      }
      if (q.st === "active" && q.type === "count" && /ранк/i.test(q.unit || "")) {
        let n = 0; for (let k = q.from; k <= (q.until < today() ? q.until : today()); k = add(k, 1)) if (early(k) || roughNight(k)) n++;     /* ранок після тривожної ночі (сирена, безсоння) зараховується сам — власник 23.11: «з тривогами простий квест стає складним» */
        if (n > (q.cur || 0)) { q.cur = n; q.at = Date.now(); if (q.target && n >= q.target) { q.st = "done"; q.end = today(); pendingDone.push(q); } }
        return;
      }
      if (q.st === "active" && q.type === "count" && /сторін/i.test(q.unit || "")) {          // паперові книжки: сума прочитаних сторінок за час квесту
        const n = periodPages(q.from, q.until < today() ? q.until : today());
        if (n > (q.cur || 0)) { q.cur = n; q.at = Date.now(); if (q.target && n >= q.target) { q.st = "done"; q.end = today(); pendingDone.push(q); } }
        return;
      }
      if (q.st === "active" && q.type === "count" && /по голоду|без перебор/i.test(q.unit || "")) {   // трапеза дня зі сповіді: «по голоду» — лише зелені дні, «без переборів» — зелені й жовті
        const ok = /по голоду/i.test(q.unit) ? (m) => m === "g" : (m) => m === "g" || m === "y";
        let n = 0; for (let k = q.from; k <= (q.until < today() ? q.until : today()); k = add(k, 1)) { const J = S.journal[k]; if (J && J.sent && ok(J.meal)) n++; }
        if (n > (q.cur || 0)) { q.cur = n; q.at = Date.now(); if (q.target && n >= q.target) { q.st = "done"; q.end = today(); pendingDone.push(q); } }
        return;
      }
      if (q.st === "active" && q.weight) {          // вага: { op: "<" | "<=", v: 84.5, mode: "avg7" | "last" } — зараховується, щойно «Здоровʼя» покаже потрібне
        const w = weightOn(today(), q.weight.mode || "avg7"), ok = w != null && (q.weight.op === "<=" ? w <= q.weight.v : w < q.weight.v);
        if (ok) { q.cur = 1; q.at = Date.now(); q.st = "done"; q.end = today(); pendingDone.push(q); }
        return;
      }
      /* інвест-місії Матеуса (з 11.12.2026), Binance лише на читання: bn "buy" — купівлі й поповнення (P2P, картка, крипта, Auto-Invest), штук;
         "in" — вкладено гривень за строк; "hold" — днів без продажу й виведення (продав чи вивів у строк — провал) */
      if (q.st === "active" && q.bn) {
        const T = window.ORDO_TREASURY, from = q.from || today(), end = q.until && q.until < today() ? q.until : today();
        const F = T && T.bnFlows ? T.bnFlows(from, end) : null, BN = T && T.bn ? T.bn() : null; if (!F) return;
        let n = 0;
        if (q.bn === "hold") {
          const out = F.find((f) => ["p2psell", "wd", "fiatout"].includes(f.k));
          if (out) { q.st = "fail"; q.end = keyOf(new Date(out.t)); q.at = Date.now(); return; }
          n = diff(from, end) + 1;
        } else {
          const ins = F.filter((f) => ["p2p", "fiat", "dep", "ai"].includes(f.k));
          n = q.bn === "in" ? Math.round(ins.reduce((a, f) => a + (f.uah != null ? f.uah : (f.usdt || 0) * (f.rate || (BN && BN.rate) || 0)), 0)) : ins.length;
        }
        if (n !== (q.cur || 0)) { q.cur = n; q.at = Date.now(); if (q.target && n >= q.target) { q.st = "done"; q.end = today(); pendingDone.push(q); } }
        return;
      }
      if (q.st === "active" && q.type === "count" && q.app) {          // час у програмі: сума хвилин, або (appMax) дні, прожиті в межах ліміту
        if (!appTracked(q.app)) return;
        let n = 0; const end = q.appMax != null ? (q.until < today() ? q.until : add(today(), -1)) : (q.until < today() ? q.until : today());
        let fx = false; for (let k = q.from; k <= end; k = add(k, 1)) { n += q.appMax != null ? (appMin(k, q.app) <= q.appMax ? 1 : 0) : Math.floor(appMin(k, q.app)); if (appFix(k, q.app) != null || (q.appMax != null && (hDay(k) || {}).scr)) fx = true; }      // scr — Screen Time: ранкове уточнення вчорашнього дня теж може бути вниз
        if (fx && n < (q.cur || 0)) { q.cur = n; q.at = Date.now(); }                  // ручна правка вниз — і лічильник місії вниз
        if (n > (q.cur || 0)) { q.cur = n; q.at = Date.now(); if (q.target && n >= q.target) { q.st = "done"; q.end = today(); pendingDone.push(q); } }
        return;
      }
      /* «сесій» (з 23.11): завершені покерні сесії з HM3 від прийняття квесту (сесія — роздачі з перервою до 20 хв; завершена — минуло 20 хв від кінця).
         Будь-яка сесія глибше −stopBB (типово 400 bb) — квест провалено одразу */
      if (isSessQ(q)) {
        const { n, bust } = sessTally(q);
        if (bust) { q.st = "fail"; q.end = today(); q.at = Date.now(); q.bust = Math.round(bust.bb); return; }
        if (n !== (q.cur || 0)) { q.cur = n; q.at = Date.now(); if (q.target && n >= q.target) { q.st = "done"; q.end = today(); pendingDone.push(q); } }
        return;
      }
      /* покер з HM3 (з 20.11.2026): «bb» — сума виграних bb за квест; «плюсових днів» — дні в плюсі; «днів без довгих сесій» (sessMax, хв) —
         ігрові дні, де жодна сесія не довша; «днів зі стоп-лосом» (stopBB) — ігрові дні, де жодна сесія не глибше −stopBB. Минулі дні — повністю, сьогодні — лише bb */
      { const u = (q.unit || "").trim().toLowerCase();
        if (q.st === "active" && q.type === "count" && /^bb$|^плюсових днів$|^днів без довгих сесій$|^днів зі стоп-лосом$/.test(u)) {
          let n = 0; const last = q.until < today() ? q.until : today();
          for (let k = q.from; k <= last; k = add(k, 1)) { const p = pDay(k); if (!p || !p.hands) continue;
            if (u === "bb") n += p.bb || 0;
            else if (k < today() || last < today()) {
              if (u === "плюсових днів") n += (p.bb || 0) > 0 ? 1 : 0;
              else if (u === "днів без довгих сесій") n += (p.sess || []).every((x) => x.m <= (q.sessMax || 90)) ? 1 : 0;
              else n += (p.sess || []).every((x) => x.bb >= -(q.stopBB || 300)) ? 1 : 0;
            } }
          n = Math.max(0, Math.round(n * 10) / 10);
          if (n !== (q.cur || 0)) { q.cur = n; q.at = Date.now(); if (q.target && n >= q.target) { q.st = "done"; q.end = today(); pendingDone.push(q); } }
          return;
        } }
      if (q.st === "active" && q.type === "count" && /^роздач$/i.test((q.unit || "").trim())) {       // зіграні роздачі — прямо з HM3
        let n = 0; for (let k = q.from; k <= (q.until < today() ? q.until : today()); k = add(k, 1)) n += (pDay(k) || {}).hands || 0;
        if (n > (q.cur || 0)) { q.cur = n; q.at = Date.now(); if (q.target && n >= q.target) { q.st = "done"; q.end = today(); pendingDone.push(q); } }
        return;
      }
      if (q.st === "active" && q.type === "count" && /тренуван|(^|[^а-яіїєґ])зал/i.test(q.unit || "")) {        // зал: «тренування» з кардіо, «зали» — лише силові (таблиця підходів або виконана справа «зал»)
        const td = trainDays(q.from, q.until < today() ? q.until : today()), n = /зал/i.test(q.unit || "") ? td.gym.length : new Set(td.gym.concat(td.cardio)).size;
        if (n > (q.cur || 0)) { q.cur = n; q.at = Date.now(); if (q.target && n >= q.target) { q.st = "done"; q.end = today(); pendingDone.push(q); } }
        return;
      }
      if (q.st === "active" && q.type === "count" && /сповід|доповід|вечор/i.test(q.unit || "")) {    // «вечори в літописі» — це теж сповіді
        const n = journalCount(q.from, q.until);
        if (n > (q.cur || 0)) { q.cur = n; q.at = Date.now(); if (q.target && n >= q.target) { q.st = "done"; q.end = today(); pendingDone.push(q); } }
        return;
      }
      if (q.st === "active" && q.type === "count" && /вірн/i.test(q.unit || "")) {          // дні вірності: лише прожиті до кінця
        const F = faithIdx(), end = q.until < today() ? q.until : add(today(), -1);
        let n = 0; for (let k = q.from; k <= end; k = add(k, 1)) if (faithful(F, k, q.vow)) n++;
        if (n > (q.cur || 0)) { q.cur = n; q.at = Date.now(); if (q.target && n >= q.target) { q.st = "done"; q.end = today(); pendingDone.push(q); } }
        return;
      }
      if (q.st !== "active" || q.type !== "count" || !q.unit || /крок/i.test(q.unit)) return;
      const ts = Object.values(S.tasks).filter((t) => t.type === "count" && !t.del && t.unit && t.unit.trim().toLowerCase() === q.unit.trim().toLowerCase());
      if (!ts.length) return;
      let sum = 0; for (let k = q.from; k <= (q.until < today() ? q.until : today()); k = add(k, 1)) ts.forEach((t) => { const r = rec(k, t.id); if (r && r.cur) sum += r.cur; });
      if (sum > (q.cur || 0)) { q.cur = sum; q.at = Date.now(); if (q.target && q.cur >= q.target) { q.st = "done"; q.end = today(); pendingDone.push(q); } }
    });
  }
  function settleQuests() {
    const t0 = today();
    applyBreaks();
    autoCount();
    Q.list.forEach((q) => {
      if (q.st === "active" && !q.flash && q.from === t0 && q.until === t0) { const p = pool().find((x) => x.id === q.pid); if (p && /^\d\d:\d\d$/.test(p.flash || "")) { q.flash = p.flash; q.at = Date.now(); } }   // квест із часом у пулі, прийнятий до того, як час зʼявився
      if (q.st === "active" && q.flash && (q.until < t0 || (q.until === t0 && hmNow2() >= q.flash))) { q.st = "fail"; q.end = t0; q.at = Date.now(); return; }      // блискавичний: година минула — не встиг
      if (q.type === "budget" && q.st === "active" && T() && T().ready()) {          // бюджет: суддя — виписка банку
        const sp = qSpent(q);
        if (sp != null && sp > (q.limit || 0) && !q.limit) { q.st = "fail"; q.end = t0; q.at = Date.now(); }
        else if (q.until < t0 && T().at() > q.until) { q.st = sp <= (q.limit || 0) ? "done" : "fail"; q.end = t0; q.at = Date.now(); }
        if (q.st !== "active") { q.spent = sp; if (q.st === "done") pendingDone.push(q); }
        else return;
      }
      if (q.type === "budget" && q.st === "active") return;
      /* квест — обіцянка: або виконано, або ні (часткових нагород нема). Але зрідка, якщо пройдено хоча б половину,
         офіцер дає «Другу спробу»: ще 2 дні, планка 85%, зроблене зараховано, нагорода на рідкість нижча; третьої — нема */
      if (q.st === "active" && q.hold && q.until < t0) { q.st = "done"; q.end = q.until; q.at = Date.now(); pendingDone.push(q); }   // протокол-квест: витримав строк — виконано сам
      if (q.st === "active" && q.until < t0) {
        if ((q.app || q.weight || q.bn || q.type === "count" && /крок|роздач|^bb$|^плюсових|сесій$|стоп-лос/i.test(q.unit || "")) && stale(q.until, q.bn)) return;                       // кроки чи роздачі останнього дня ще їдуть з бази
        const prog = q.type === "count" && q.target ? (q.cur || 0) / q.target : 0;
        q.st = "fail"; q.end = t0; q.at = Date.now();
        if (q.type === "count" && !q.retry && !q.stake && prog >= 0.5 && prog < 1 && roll("retry" + q.id) < 0.35) {
          const rar = q.rar === "myth" ? "legend" : "rare", tg = Math.ceil(q.target * 0.85);
          Q.list.push({ id: q.id + "r", pid: q.pid + "~2", rar, giver: q.giver, t: `Друга спроба: ${q.t}`, scope: "day", days: 2,
            desc: `Ще два дні — і планка нижча: ${fmtN(tg)} ${uShow(q.unit)} замість ${fmtN(q.target)}. Зроблене зараховано.`,
            type: "count", target: tg, unit: q.unit || "", xp: ECON.quest[rar][0], cats: null, limitPct: 0, limit: 0, vow: q.vow || null, app: q.app || null, appMax: q.appMax != null ? q.appMax : null, sessMax: q.sessMax || null, stopBB: q.stopBB || null, bn: q.bn || null, pledge: q.pledge || null, skip0: q.skip0 || 0, weight: null,
            offer: roll("ro" + q.id) < 0.5 ? "Не встиг — буває навіть із найкращими. Даю ще два дні й трохи нижчу планку. Зроблене не пропало." : "Пілоте, ти пройшов більше половини шляху. Не глуши двигуни на пів дорозі: два дні — і доведи.",
            accept: "Добре. Цього разу — до кінця.", decline: "Як знаєш. Не кожен виток треба дотискати.", done: "Доведено. Друга спроба — теж перемога.",
            st: "offer", offerOn: t0, cur: q.cur || 0, retry: 1, from0: q.from, path: q.path || null });
        }
      }
      if (q.st === "offer" && q.swap && !Q.list.some((o) => o.id === q.swap && o.st === "active")) { q.st = "lapsed"; q.at = Date.now(); }     // заміна місії, якої вже нема в роботі
      if (q.st === "offer" && q.offerOn && diff(q.offerOn, t0) >= 1) { q.st = "lapsed"; q.at = Date.now(); }          // пропозиція живе один день: не відповів — уранці її вже нема
      const id = `q:${q.id}`;
      if (q.st === "done") X.e[id] = { d: q.end || t0, xp: q.xp, src: "quest", why: q.t };
      else if (q.st === "part") X.e[id] = { d: q.end || t0, xp: Math.round(q.xp * qProg(q) * 0.6), src: "quest", why: q.t };
      else delete X.e[id];
    });
    saveQ();
  }
  /* обрати квест із пулу: потрібної рідкості, ще не бачений */
  /* only — конкретний квест (писар призначив на дату); квести з датою в випадковий розіграш не потрапляють */
  /* обладнання: ефект з одягненого (gold.js) */
  const GEAR = (type) => (window.ORDO_GOLD && window.ORDO_GOLD.gear ? window.ORDO_GOLD.gear(type) : 0);
  /* noPath — заміна (31.12.2026): місія основного шляху приходить сама, у заміну не йде. «На рідкість вища» — тепер кнопка на місії (swapQuest), а не сама */
  function draw(rar, tag, only, noPath) {
    const seen = new Set(Q.list.filter((q) => q.st !== "void" || q.reset).map((q) => q.pid)), can = (p) => (only ? p.id === only : !p.offerOn && (!p.path || (!noPath && !tag && pathFits(p) && !seen.has(p.id) && pathDue(PATH_GAP)))) && (p.type !== "budget" || (T() && T().ready() && (!p.limitPct || T().avgWeek(p.cats)))) && (!p.pledge || p.pledge === "all" || (() => { const x = ((LS.get("ordo.pledge", null) || {}).list || {})[p.pledge]; return !!(x && !x.broken); })()) && (!p.app || appTracked(p.app)) && (only || p.path || !lostOf(p.giver));
    let c = pool().filter((p) => (only || p.rar === rar) && can(p) && !seen.has(p.id) && (!tag || (p.tags || []).includes(tag)));
    const free = (p) => p.rar === rar && can(p) && !Q.list.some((q) => q.pid === p.id && (q.st === "active" || q.st === "offer"));
    if (!c.length && tag) c = pool().filter((p) => free(p) && (p.tags || []).includes(tag));      // тематичні можна повторювати
    if (!c.length) c = pool().filter(free);
    if (!only && c.some((p) => p.path)) c = c.filter((p) => p.path);                  // настала черга місії шляху — вона, а не звичайна
    if (!c.length) return null;
    const p = c[Math.floor(roll(today() + rar + Q.list.length) * c.length)];
    if (p.path) Q.clock.path = today();
    return qFrom(p);
  }
  /* квест із пулу чи з писаря → доручення в пропозиції. flash: "21:00" — блискавичний (лише сьогодні, до години);
     next — ланцюжок: наступний крок сюжету, що приходить одразу після виконання */
  function qFrom(p, pid) {
    p = adapted(p); const rar = p.rar;
    let qid = "q" + hashStr((pid || p.id) + "|" + today()).toString(36); for (let n = 2; Q.list.some((x) => x.id === qid); n++) qid = "q" + hashStr((pid || p.id) + "|" + today()).toString(36) + "-" + n;
    return { id: qid, pid: pid || p.id, rar, giver: p.path ? p.giver || "supreme" : alive(p.giver || "supreme"), t: p.t, desc: p.desc || "", scope: p.scope || "day", days: p.days || 0,
      type: p.type === "count" || p.type === "budget" ? p.type : "do", target: p.target || null, unit: p.unit || "", xp: ECON.quest[rar] ? ECON.quest[rar][0] : p.xp || 0,
      lift: p.lift && p.lift.ex ? { ex: p.lift.ex, w: +p.lift.w || 0, r: +p.lift.r || 0 } : null, cats: p.cats || null, limitPct: p.limitPct || 0, limit: p.limit || 0, vow: p.vow || null, app: p.app || null, appMax: p.appMax != null ? p.appMax : null, sessMax: +p.sessMax || null, stopBB: +p.stopBB || null, pledge: p.pledge || null, bn: ["buy", "in", "hold"].includes(p.bn) ? p.bn : null, weight: p.weight || null,
      offer: p.offer || "", accept: p.accept || "", decline: p.decline || "", done: p.done || "",
      ap: p.ap && typeof p.ap === "object" ? p.ap : null, doneN: Array.isArray(p.doneN) ? p.doneN : null, setF: p.set || null,     // 3.12: схвалення й прапорець за виконання, продовження сцени (вибір)
      chest: !!p.chest, hold: !!p.hold, flash: /^\d\d:\d\d$/.test(p.flash || "") ? p.flash : null, next: p.next && p.next.t ? p.next : null, step: p.step || 1, path: p.path ? (p.path === true ? stNow() || 1 : p.path) : null,
      st: "offer", offerOn: today(), cur: 0 };
  }
  /* розклад: рідкісні ~2–3 на тиждень, легендарні ~раз на 10 днів, міфічні ~раз на місяць; плюс тригери */
  /* ===== квести за даними (з 19.11.2026): кандидати рахуються з останніх 14–30 днів — де найбільший розрив між звичним і нормою,
     планка — на 20–30 % вище твого звичного рівня (не «ідеалу»), лише одиниці, які корабель рахує сам. Беремо 3 найважливіші, різні офіцери */
  function smartQuests(n) {
    const t0 = today(), days = []; for (let i = 14; i >= 1; i--) days.push(add(t0, -i));
    const med = (a) => { const b = a.filter((x) => x > 0).sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : 0; };
    const r5 = (x, st) => Math.max(st, Math.round(x / st) * st), fmt = (x) => fmtN(Math.round(x));
    const out = [];
    const steps = med(days.map((k) => (hDay(k) || {}).steps || 0));
    if (steps) { const per = r5(Math.max(5000, steps * 1.3), 500), tg = per * 3;
      out.push({ score: Math.max(0, (10500 - steps) / 10500) + 0.1, p: { id: "smart:steps", rar: steps * 1.3 > 9000 ? "legend" : "rare", giver: "sobriety", t: "Три дні на ногах", type: "count", target: tg, unit: "кроків", scope: "day", days: 3,
        desc: `${fmt(tg)} кроків за три дні — у середньому ${fmt(per)} на день.`, offer: `Пілоте, за два тижні твій звичайний день — близько ${fmt(steps)} кроків. Не прошу двадцяти тисяч. Прошу на третину більше, ніж звик: ${fmt(per)} на день, три дні поспіль.`, accept: "От і добре. Коридори «Сталої» чекають.", done: "Три дні на ногах. Вони згадали дорогу." } }); }
    const feed = days.map((k) => appMin(k, "youtube") + appMin(k, "reddit")), fAvg = feed.reduce((a, x) => a + x, 0) / days.length;
    if (fAvg > 15) { const lim = Math.min(30, r5(fAvg * 0.5, 5));
      out.push({ score: Math.min(1.2, fAvg / 90), p: { id: "smart:feed", rar: fAvg > 60 ? "legend" : "rare", giver: "silence", t: "Тиха голова", type: "count", target: 4, unit: "днів", app: "youtube", appMax: lim, scope: "day", days: 5,
        desc: `4 дні з 5, коли YouTube не більше ${lim} хв. Рахується сам — за вчорашні дні.`, offer: `Пілоте, за два тижні стрічка забирала в середньому ${fmt(fAvg)} хвилин на день. Я не прошу тиші зовсім. Половина — і чотири дні з пʼяти.`, accept: "Тиша любить, коли її беруть потроху.", done: "Чотири тихі дні. Чуєш, скільки місця звільнилось?" } }); }
    const J = days.map((k) => (S.journal[k] || {}).meal).filter(Boolean), reds = J.filter((m) => m === "r").length;
    if (reds >= 2) out.push({ score: reds / 6, p: { id: "smart:table", rar: "rare", giver: "temperance", t: "Спокійний стіл", type: "count", target: 4, unit: "днів без переборів", scope: "day", days: 5,
      desc: "4 дні з 5 без червоного Раціону у доповіді.", offer: `Пілоте, за два тижні — ${reds} червоних днів Раціону, і майже завжди після важкого дня. Чотири вечори з пʼяти — без перебору. Гаряча їжа, а не розрада.`, accept: "Камбуз відкритий. Розігрію, коли буде треба.", done: "Чотири спокійні столи. Тіло це памʼятає." } });
    const LOGX = LS.get("ordo.log", []), br = {}; LOGX.filter((e) => e.k === "breach" && e.d >= add(t0, -30)).forEach((e) => { br[e.v] = (br[e.v] || 0) + 1; });
    const weak = Object.entries(br).filter(([v]) => v !== "sobriety").sort((a, b) => b[1] - a[1])[0];
    if (weak && weak[1] >= 2) { const v = (D().VOWS || []).find((x) => x.id === weak[0]);
      if (v) out.push({ score: weak[1] / 5, p: { id: "smart:vow:" + v.id, rar: "legend", giver: v.id, vow: v.id, t: `Тиждень протоколу «${v.name}»`, type: "count", target: 6, unit: "днів вірності", scope: "day", days: 7,
        desc: `6 чистих днів із 7 — лише «${v.name}».`, offer: `Пілоте, за місяць «${v.name}» збоїв ${weak[1]} разів — частіше за інші. Не вимагаю бездоганності: шість чистих днів із семи. Один день — запас на життя.`, accept: "Я на звʼязку всі сім.", done: "Шість із семи. Ось як виглядає повернення." } }); }
    const gym = trainDays(add(t0, -14), add(t0, -1)).gym.length;
    if (gym < 3) out.push({ score: (3 - gym) / 3 * 0.9, p: { id: "smart:gym", rar: "rare", giver: "sobriety", t: "Два виходи в зал", type: "count", target: 2, unit: "тренування", scope: "day", days: 5,
      desc: "2 тренування за 5 днів — зал або кардіо.", offer: `Пілоте, за два тижні — ${gym} ${gym === 1 ? "зал" : "залів"}. Два виходи за пʼять днів. Ваги легші, мета одна — повернути звичку.`, accept: "Спортвідсік памʼятає тебе.", done: "Два виходи. Звичка повертається." } });
    const pages = days.reduce((a, k) => a + (pagesOn(k) || 0), 0);
    if (curBook() && pages < 60) out.push({ score: (60 - pages) / 60 * 0.7, p: { id: "smart:pages", rar: "rare", giver: "chronicler", t: "Повернення до книги", type: "count", target: 50, unit: "сторінок", scope: "day", days: 6,
      desc: "50 сторінок за 6 днів — у будь-якій паперовій книжці.", offer: `Пілоте, за два тижні — ${pages} ${R.pl(pages, ["сторінка", "сторінки", "сторінок"])}. «${curBook().t}» чекає. Пʼятдесят за шість днів — менше десяти на вечір.`, accept: "Закладку я збережу.", done: "Пʼятдесят сторінок. Книга знову твоя." } });
    const used = new Set(), res = [];
    out.sort((a, b) => b.score - a.score).forEach((c) => { if (res.length < (n || 3) && !used.has(c.p.giver)) { used.add(c.p.giver); res.push(c.p); } });
    return res;
  }
  /* перехід на базу: усі квести, що висять, — прибрати; запропонувати кілька за даними. Раз на всі пристрої (claim) */
  async function smartReset() {
    if (Q.clock.reset1) {                                                         // обнулення вже було: квести, що доїхали зі старого стану (інший пристрій ще не входив у базу), — теж прибрати
      const at0 = Q.clock.reset1At || Date.parse(Q.clock.reset1 + "T00:00:00+02:00"); let ch = 0;
      Q.list.forEach((q) => { if ((q.st === "offer" || q.st === "active") && !String(q.pid || "").startsWith("smart:") && (q.stAt || Date.parse((q.offerOn || q.from || "2000-01-01") + "T00:00:00+02:00")) < at0) { q.st = "void"; q.reset = 1; q.at = Date.now(); ch = 1; } });
      if (ch) { saveQ(); render(); }
      return;
    }
    if (!(window.ORDO_CLOUD && window.ORDO_CLOUD.active && window.ORDO_CLOUD.active())) return;
    if (!(await claimOk("reset:quests:1"))) return;                               // зробив інший пристрій — його Q.clock.reset1 зараз доїде
    if (Q.clock.reset1) return;
    Q.list.forEach((q) => { if (["active", "offer", "fail", "eased"].includes(q.st)) { q.st = "void"; q.reset = 1; q.at = Date.now(); } });
    Q.trig = []; Q.clock.reset1 = today(); Q.clock.reset1At = Date.now(); Q.clock.roll = today();
    smartQuests(3).forEach((p) => { const q = qFrom(p); Q.list.push(q); });
    saveQ(); render();
  }
  /* СТЕЛЯ (20.12.2026, Андрій: «квестів ппц насипає — якось забагато»; було 13 активних одночасно). Жереб, тригери (повернення, віхи, ідеальні дні),
     «Надолужити» й Маневр додають нову місію, лише коли є місце: усього ≤ 5 (активні + пропозиції), рідкісних ≤ 3, легендарна ≤ 1, міфічна ≤ 1 — те саме правило, що в WRITER §6 для Каллі.
     Датовані місії писаря (сюжет) і заміни (полегшене, друге дихання) — поза стелею: Каллі сама не дає нових, коли активних ≥ 5. Тригер без місця — згорає (він про мить, а не на потім) */
  const QCAP = { all: 5, rare: 3, legend: 1, myth: 1 };
  const room = (rar) => { const A = Q.list.filter((q) => q.st === "active" || (q.st === "offer" && !q.swap)); return A.length < QCAP.all && (!rar || A.filter((q) => q.rar === rar).length < (QCAP[rar] || QCAP.all)); };
  function dailyRoll() {
    const t0 = today(), again = Q.clock.roll === t0;
    /* квест, який писар призначив саме на сьогодні (під доповідь, ціль, віху), — замість випадкового, не на додачу.
       20.11: і тоді, коли видача прийшла вже після першого відкриття за день (писар пише о ~01:30, корабель відкрили о 00:30 — квест на сьогодні губився) */
    const dueOf = () => ((DROP && DROP.quests) || []).find((p) => p.offerOn && p.offerOn <= t0 && (!p.offerUntil || p.offerUntil >= t0) && !(p.flash && hmNow2() >= p.flash) && !Q.list.some((q) => q.pid === p.id && q.st !== "void"));
    if (again && trigReady() < 0) {
      const late = dueOf();                                     // 18.12: датована місія писаря — навіть коли вже висить інша пропозиція («Друга спроба» тощо)
      if (!late) return;
      const q = draw(late.rar, null, late.id); if (q) { Q.list.push(q); Q.clock[q.rar] = t0; saveQ(); }
      return;
    }
    Q.clock.roll = t0;
    const due = dueOf();
    if (due) { const q = draw(due.rar, null, due.id); if (q) { Q.list.push(q); Q.clock[q.rar] = t0; saveQ(); return; } }
    if (Q.list.some((q) => q.st === "offer")) { saveQ(); return; }
    const since = (r) => Q.clock[r] ? diff(Q.clock[r], t0) : 99;

    /* видно, що не встигаєш: минуло 60%+ строку, а зроблено менше ніж 60% від потрібного темпу — офіцер (через раз) пропонує
       полегшене доручення замість цього: мета 70%, той самий строк, зроблене зараховано, нагорода на рідкість нижча. Один раз на квест */
    if (!again) for (const q of Q.list.filter((x) => x.st === "active" && x.type === "count" && x.target && !x.retry && !x.stake && !x.replaces && !x.easeAt && x.until && x.from)) {
      const total = diff(q.from, q.until) + 1, fr = diff(q.from, t0) / total, prog = (q.cur || 0) / q.target;
      if (total < 3 || fr < 0.6 || prog >= fr * 0.6) continue;
      const tg = Math.max(1, Math.ceil(q.target * 0.7)), left = diff(t0, q.until) + 1;
      if (tg >= q.target) continue;                                                  // 70% від малої мети — та сама мета: полегшувати нічого
      if (/вірн|зал|тренуван|кардіо|сповід|доповід|ранк|дн/i.test(q.unit || "") && (q.cur || 0) + left < tg) continue;     // по одному на день — уже не встигнути навіть полегшене
      q.easeAt = t0;
      if (roll("ease" + q.id) >= 0.5) { saveQ(); continue; }
      const rar = q.rar === "myth" ? "legend" : "rare";
      Q.list.push({ id: q.id + "e", pid: q.pid + "~e", rar, giver: q.giver, t: `Полегшене: ${q.t}`, scope: "day", days: 1,
        desc: `Менша мета: ${fmtN(tg)} ${uShow(q.unit)} замість ${fmtN(q.target)}. Строк той самий — по ${human(q.until)} включно (${left === 1 ? "лише сьогодні" : `ще ${left} дн. разом із сьогоднішнім`}). Уже є ${fmtN(q.cur || 0)} — вони зараховані. Нагорода скромніша.`,
        type: "count", target: tg, unit: q.unit || "", xp: ECON.quest[rar][0], cats: null, limitPct: 0, limit: 0, vow: q.vow || null, app: q.app || null, appMax: q.appMax != null ? q.appMax : null, sessMax: q.sessMax || null, stopBB: q.stopBB || null, bn: q.bn || null, pledge: q.pledge || null, skip0: q.skip0 || 0, weight: null,
        offer: "Бачу, пілоте, цей шлях зараз задовгий. Не кидай — візьми коротший: менша мета, той самий строк. Зроблене не пропаде.",
        accept: "Мудро. Краще дійти до ближчої вершини, ніж зірватися з далекої.", decline: "Добре. Тоді йди до повної мети — я вірю.", done: "Дійшов. Не так далеко, як планував, — але дійшов.",
        st: "offer", offerOn: t0, cur: q.cur || 0, replaces: q.id, from0: q.from, until0: q.until, path: q.path || null });
      saveQ(); return;
    }
    /* «Надолужити»: учора справа-лічильник недотягнула (менше 70% норми) — зрідка (1 з 3, не частіше ніж раз на 4 дні) на сьогодні
       приходить рідкісний квест: звична норма + половина вчорашнього недобору. Лише для повторюваних справ, що є й сьогодні */
    if (!again && room("rare") && (!Q.clock.catch || diff(Q.clock.catch, t0) >= 4) && roll("catch" + t0) < 0.34) {
      const y = add(t0, -1), todayIds = new Set(items(t0).map((x) => x.t.id));
      const c = items(y).filter(({ t, r }) => t.type === "count" && t.target && t.rep && t.rep.f !== "none" && !t.quest && todayIds.has(t.id) && !(r && (r.st === "moved" || r.st === "cancel")) && ((r && r.cur) || 0) < t.target * 0.7)
        .sort((a, b) => ((a.r && a.r.cur) || 0) / a.t.target - ((b.r && b.r.cur) || 0) / b.t.target)[0];
      if (c) {
        const t = c.t, cur = (c.r && c.r.cur) || 0, gap = t.target - cur, step = t.target >= 2000 ? 500 : t.target >= 20 ? 5 : 1;
        const tg = Math.ceil((t.target + gap / 2) / step) * step, unit = t.unit || "";
        const giver = /крок/i.test(unit) ? "sobriety" : /роздач/i.test(unit) ? "gambling" : /хв/i.test(unit) ? "silence" : "supreme";
        Q.clock.catch = t0;
        Q.list.push({ id: "c" + t0 + t.id, pid: "catch:" + t.id + ":" + t0, rar: "rare", giver: alive(giver), t: `Надолужити: ${t.t}`, scope: "day", days: 1,
          desc: `Учора ${fmtN(cur)} з ${fmtN(t.target)}. Сьогодні — ${fmtN(tg)} ${unit}: звична норма й половина вчорашнього недобору.`,
          type: "count", target: tg, unit, xp: ECON.quest.rare[0], cats: null, limitPct: 0, limit: 0, vow: null, app: t.app && t.src === "app" ? t.app.n : null, appMax: null, weight: null,
          offer: `Учора «${t.t}» не дотягнула, пілоте. Не страшно — але борг краще віддати, поки свіжий. Сьогодні трохи більше, ніж зазвичай.`,
          accept: "От і добре. До вечора.", decline: "Як знаєш. Тоді просто зроби свою норму.", done: "Борг віддано. Отак і тримається ритм.",
          st: "offer", offerOn: t0, cur: 0 });
        saveQ(); return;
      }
    }
    const ti = trigReady(), tr = ti >= 0 ? Q.trig.splice(ti, 1)[0] : "";
    if (tr) Q.tdone[trigBase(tr)] = Date.now();
    const [trig, tag] = trigBase(tr).split("@")[0].split(":"), bought = /@scroll/.test(tr);     // «Наказ Командора» куплено за кредити — приходить і понад стелю
    /* щоранку жереб: кожна рідкість кидається окремо, тож може випасти будь-яка, а щастя — то й дві-три одразу; одночасних — не більше стелі QCAP (з 20.12.2026).
       Одразу після попереднього того ж ґатунку шанс менший. У середньому (v1.1): рідкісний ~3 на тиждень, легендарний ~раз на 7–8 днів, міфічний ~раз на 3 тижні;5 місяця.
       Тригери (зрив, віха, три ідеальні дні) — понад жереб */
    const ODDS = { myth: [18, 0.045, 0.015], legend: [6, 0.18, 0.07], rare: [2, 0.5, 0.22] };     // [після скількох днів — повний шанс, повний, знижений]; v1.1: ~в 1,5 раза частіше
    const rolled = again ? [] : ["myth", "legend", "rare"].filter((r) => { const [d, hi, lo] = ODDS[r]; return roll(t0 + r[0]) < (since(r) >= d ? hi : lo); });
    (trig ? [[trig, tag]] : []).concat(rolled.map((r) => [r, null])).forEach(([r, tg], i) => { if (!(trig && !i && bought) && !room(r)) return; const q = draw(r, tg); if (q) { Q.list.push(q); Q.clock[r] = t0; } });
    /* основний шлях: довго нічого не випадало — рідкісна місія шляху приходить сама (перша — щойно почався етап I), якщо є місце */
    if (!again && !Q.list.some((q) => q.st === "offer") && pathDue(PATH_MAX) && room("rare") && pool().some((p) => p.path && p.rar === "rare" && !p.offerOn && pathFits(p) && !Q.list.some((q) => q.pid === p.id))) { const q = draw("rare"); if (q) { Q.list.push(q); Q.clock.rare = t0; } }
    /* Маневр: не частіше ніж раз на 10 днів, ~15 % на день після того; лише коли на рахунку є чим заставити (і є місце під стелею) */
    if (!again && room() && since("stake") >= 10 && roll(t0 + "stake") < 0.15) { const q = drawStake(); if (q) { Q.list.push(q); Q.clock.stake = t0; } }
    saveQ();
  }
  /* МАНЕВР (з 21.11.2026): офіцер кидає виклик — квест-лічильник із метою ×1,5, а щоб прийняти, ставиш заставу (ціна квесту цієї рідкості).
     Виконав — застава вертається подвоєною й ще звичайні кредити квесту (разом 3×), ні — застава згоріла. Перекинути, відстрочити, друге дихання, полегшене — не можна */
  const STAKE_X = 1.5;
  function drawStake() {
    const G = window.ORDO_GOLD, x = roll(today() + "stakeR"), rar = x < 0.2 ? "myth" : x < 0.7 ? "legend" : "rare", V = ECON.quest[rar][1];
    if (!G || !G.balance || G.balance() < V || !room(rar)) return null;
    const perDay = (u) => /вірн|зал|тренуван|кардіо|сповід|доповід|ранк|дн/i.test(u || "");
    const win = (p) => p.days || ({ day: 1, week: 7, month: 30 })[p.scope] || 1;
    const c = pool().filter((p) => p.rar === rar && p.type === "count" && +p.target > 0 && qAuto(p) && !p.path && !p.offerOn && !p.flash && (!p.app || appTracked(p.app))
      && !Q.list.some((q) => (q.pid === p.id || q.pid === "stake:" + p.id) && (q.st === "active" || q.st === "offer"))
      && (!perDay(p.unit) || Math.ceil(p.target * STAKE_X) <= win(p)));
    if (!c.length) return null;
    const p = c[Math.floor(roll(today() + "stakeP" + Q.list.length) * c.length)], q = qFrom(p, "stake:" + p.id);
    const step = p.target >= 2000 ? 500 : p.target >= 20 ? 5 : 1, tg = Math.ceil((p.target * STAKE_X) / step) * step;
    const L = ((D().DAY || {}).quest || {}).gauntlet || {};
    return Object.assign(q, { t: `Маневр: ${p.t}`, target: tg, stake: V,
      desc: `Мета — ${fmtN(tg)} ${uShow(p.unit)} замість звичних ${fmtN(p.target)}. ${p.desc || ""}`.trim(),
      offer: pick(L.offer) || "Пілоте, кидаю тобі маневр. Ставиш заставу — і йдеш до кінця.",
      accept: pick(L.accept) || "Маневр прийнято. Застава лежить на столі.", decline: pick(L.decline) || "Розумно. Маневр починають, коли певні.",
      done: pick(L.win) || "Виклик прийнято й виграно. Застава вертається подвоєною." });
  }
  /* тригер — «rare:return@ret2026-11-11~пристрій~час»: ключ нагоди (до ~) один на всі пристрої. Спожитий лягає в Q.tdone і синхронізується,
     тож другий пристрій не запропонує квест за ту саму нагоду. Чужий тригер пристрій бере лише через 10 хв (власник не встиг — напр. закрили) */
  const MY_DEV = LS.get("ordo.k.dev", ""), trigBase = (t) => String(t).split("~")[0];
  const trigMine = (t) => { const p = String(t).split("~"); return p.length < 3 || p[1] === MY_DEV || Date.now() - (+p[2] || 0) > 10 * 60e3; };
  const trigReady = () => { Q.tdone = Q.tdone || {}; Q.trig = Q.trig.filter((t) => !Q.tdone[trigBase(t)]); return Q.trig.findIndex(trigMine); };
  function trigger(rar, tag, key) {
    const base = `${rar}${tag ? ":" + tag : ""}@${key || today()}`; Q.tdone = Q.tdone || {};
    if (Q.tdone[base] || Q.trig.some((t) => trigBase(t) === base)) return;
    Q.trig.push(`${base}~${MY_DEV}~${Date.now()}`); saveQ();
  }

  /* ============================================================ СЦЕНИ ====== */
  const glowOf = (rar) => rar;
  const UPR = { rare: "legend", legend: "myth" };
  /* ЗАМІНА АКТИВНОЇ МІСІЇ (31.12.2026, Андрій: «зробити, щоб навіть активний квест можна було поміняти»). До середини строку (одноденну — перші 3 год після «Приймаю»):
     не спосіб утекти від провалу. Не можна: Маневр, блискавична, друга спроба, друге дихання. Офіцер показує заміну, і лише «Беру нову» знімає стару */
  function swapNo(q) {
    if (q.st !== "active" || q.stake || q.flash || q.retry || !q.from || !q.until) return "цю місію не міняють";
    if (Q.list.some((x) => x.st === "offer" && x.swap === q.id)) return "";
    const n = diff(q.from, q.until) + 1, el = diff(q.from, today());
    if (Date.now() - (q.accAt || q.stAt || 0) < 3 * 3600e3 || (el * 2 < n && today() < q.until)) return "";
    return n > 1 ? "минула середина строку" : "минуло 3 год від початку";
  }
  async function swapQuest(q, up) {
    const h = H(), G = window.ORDO_GOLD; if (!h || !G || swapNo(q) || busy || h.isOpen()) return;
    let nq = Q.list.find((x) => x.st === "offer" && x.swap === q.id);                                 // заміну вже показували й закрили — та сама, без нового заряду
    if (!nq) {
      nq = G.can(up ? "questUp" : "reroll") ? draw(up ? UPR[q.rar] : q.rar, null, null, true) : null;
      if (!nq) { toast("Іншої місії такої рідкості зараз нема. Заряд цілий."); return; }
      if (!G.use(up ? "questUp" : "reroll")) return;
      nq.swap = q.id; Q.list.push(nq); saveQ();
    }
    busy = true; try { await offerScene(nq); } finally { busy = false; if (h.isOpen()) h.close(); render(); }
  }
  /* дії обладнання на місії: в аркуші — кнопки з предметами, у рядку місії — маленькі позначки готового */
  function questActs(q) {
    const G = window.ORDO_GOLD; if (q.st !== "active" || !G || !G.act || q.stake) return [];
    const no = swapNo(q), wait = Q.list.some((x) => x.st === "offer" && x.swap === q.id), ext = q.until && q.type !== "budget" && !q.flash && !q.hold;
    return [["re", "reroll", "Перекинути", no], UPR[q.rar] ? ["up", "questUp", "На рідкість вищу", no] : null, ["ext", "extend", "+1 доба", ext ? "" : "цю місію не продовжити"]].filter(Boolean)
      .map(([a, kind, t, why]) => { const x = G.act(kind); if (!x && !(wait && a === "re")) return null;
        if (wait && a !== "ext") return a === "re" ? { a, t: "Глянути заміну", ok: true, face: x ? x.face : "", n: "вже чекає", rar: x ? x.rar : "common", sub: "без нового заряду" } : null;
        return Object.assign(x, { a, t, ok: x.ok && !why, sub: why || (x.ok ? `ще ${x.left}` : `знову ${x.renew}`) }); }).filter(Boolean);
  }
  const gearHTML = (q) => { const L = questActs(q); return !L.length ? "" : `<div class="ac"><div class="ac-h">Обладнання</div>${L.map((x) => `<button type="button" class="ac-b rl--${x.rar}${x.ok ? " is-ready" : " is-cd"}" data-dqs="${x.a}"${x.ok ? "" : " disabled"}><span class="ac-f">${x.face}</span><b>${x.t}</b><span class="ac-n">${esc(x.n)}</span><em>${esc(x.sub)}</em></button>`).join("")}</div>`; };
  const gearDots = (q) => { const L = questActs(q).filter((x) => x.ok && x.a !== "ext"); return L.length ? `<span class="dy-q__ac" aria-label="готове обладнання">${L.map((x) => `<i class="rl--${x.rar}">${x.face}</i>`).join("")}<em>можна замінити</em></span>` : ""; };
  const fill = (s, o) => String(s || "").replace(/\{(\w+)\}/g, (_, k) => o[k] != null ? o[k] : "");
  /* строк ще не прийнятої місії: той самий, що порахує untilFor (24.12.2026: місії на кілька днів і «Полегшене» казали «на сьогодні») */
  const offerDue = (q) => { const u = q.until || (q.replaces && q.until0) || (q.retry ? add(today(), 1) : ""); if (u) return u === today() ? "до кінця дня" : `до ${human(u)}`;
    return q.days > 1 ? `на ${q.days} ${R.pl(q.days, ["день", "дні", "днів"])}` : q.scope === "day" ? "на сьогодні" : q.scope === "week" ? "на тиждень" : q.scope === "month" ? "на 30 днів" : "до кінця року"; };
  function questCard(q) {
    const r = RAR[q.rar], due = offerDue(q);
    const lim = q.type === "budget" ? (q.limitPct && T() ? ` Ліміт — близько ${T().money(q.limitPct * (T().avgWeek(q.cats) || 0) * ((q.days || (q.scope === "week" ? 7 : q.scope === "month" ? 30 : 1))) / 7)}.` : q.limit ? ` Ліміт — ${T() ? T().money(q.limit) : q.limit}.` : " Жодної гривні.") + " Перевірить виписка банку." : "";
    return `«${q.t}»${q.desc ? ` — ${q.desc}` : ""} ${r.n.slice(0, -2)}а місія${q.path ? " основного шляху" : ""}, ${due}, +${fmtN(qGold(q))} ${CRED(qGold(q))} й ${fmtN(q.xp)} досвіду.${lim}`;
  }
  async function offerScene(q) {
    const h = H(); if (!h) return false;
    if (q.flash && hmNow2() >= q.flash) { q.st = "declined"; q.missed = 1; q.at = Date.now(); saveQ(); return true; }      // блискавичний, а час уже минув
    if (!(await claimOk("offer:" + q.id))) return true;                           // цю пропозицію вже показує інший пристрій — відповідь прийде звідти
    q.shDev = MY_DEV; q.shAt = Date.now(); q.at = Date.now(); saveQ();              // «показую я» — їде на інший пристрій за секунду
    const L = (D().DAY || {}).quest || {};
    h.stage(q.giver, { glow: glowOf(q.rar), path: !!q.path });
    const lines = (L.offer && L.offer[q.rar]) || [];
    const open = q.offer || pick(lines) || "Пілоте, маю для тебе доручення.";
    if ((await h.say(fill(open, { rar: RAR[q.rar].n.toLowerCase() }))) === "closed") return false;
    const G = window.ORDO_GOLD, rr = !q.stake && G && G.can("reroll");     // реліквія чи жетон перекидання — можна попросити інше доручення (маневр — ні)
    if (q.stake) {                                                               // Маневр: застава — те саме кредити, що й ціна квесту
      const V = q.stake, bal = G && G.balance ? G.balance() : 0;
      const card = `«${q.t}» — ${q.desc} ${RAR[q.rar].n} виклик, ${offerDue(q)}. Застава — ${fmtN(V)} ${CRED(V)}: виконаєш — отримаєш ${fmtN(V * 3)} (застава ×2 і ще ${fmtN(V)} за місію), ні — застава згорить. Перекинути чи відстрочити не можна.`;
      if (bal < V) { await h.say(`${card} На рахунку зараз ${fmtN(bal)} — застави не вистачає. Наступного разу.`); q.st = "declined"; q.at = Date.now(); saveQ(); render(); return h.isOpen(); }
      const j = await h.choose(card, ["Беру маневр", "Не цього разу"], "hall__acts--row");
      if (j === "closed") return false;
      if (j === 0 && G.stake && (q.st = "active", q.from = today(), q.until = untilFor(q.scope, q.from, q.days), G.stake(q))) {
        q.at = Date.now(); saveQ(); fx("yes"); buzz("heavy");
        await h.say(q.accept || "Маневр прийнято.");
      } else { q.st = "declined"; q.at = Date.now(); delete q.from; delete q.until; saveQ(); await h.say(q.decline || "Як скажеш."); }
      render(); return h.isOpen();
    }
    const old = q.swap ? Q.list.find((x) => x.id === q.swap && x.st === "active") : null;            // заміна активної місії: стара лишається, доки не взяв нову
    if (q.swap && !old) { q.st = "lapsed"; q.at = Date.now(); saveQ(); return h.isOpen(); }
    const up = UPR[q.rar] && !q.stake && !q.replaces && !q.retry && G && G.can("questUp"), opts = [[old ? "Беру нову" : "Приймаю", "yes"], [old ? `Лишаю «${old.t}»` : "Не цього разу", "no"]];
    if (rr) opts.push([`Перекинути · ${G.srcShort ? G.srcShort("reroll") : ""}`, "re"]);
    if (up) opts.push([`На рідкість вищу · ${G.srcShort("questUp")}`, "up"]);
    const ix = await h.choose(questCard(q), opts.map((x) => x[0]), old || opts.length > 3 ? "hall__acts--list" : "hall__acts--row");
    if (ix === "closed") return false;
    const what = opts[ix][1], i = what === "yes" ? 0 : 1;
    if (what === "re" || what === "up") {
      const nq = draw(what === "up" ? UPR[q.rar] : q.rar, null, null, true);
      if (nq && G.use(what === "up" ? "questUp" : "reroll")) { q.st = "rerolled"; q.at = Date.now(); nq.rr = 1; if (old) nq.swap = old.id; Q.list.push(nq); saveQ(); await h.say(what === "up" ? "Хочеш складнішого? Є таке." : "Добре. Маю для тебе інше."); return offerScene(nq); }
      await h.say("Іншої місії такої рідкості зараз нема. Заряд цілий."); return h.isOpen() ? offerScene(q) : false;
    }
    if (old && i !== 0) { q.st = "rerolled"; q.at = Date.now(); saveQ(); await h.say("Добре. Летимо за старим планом."); render(); return h.isOpen(); }
    if (old) { old.st = "rerolled"; old.end = today(); old.at = Date.now(); }
    if (i === 0) {
      const nxt = ((pool().find((p) => p.id === q.pid) || {}).tags || []).includes("return");          // «з наступних днів»: день зриву не рахується
      q.st = "active"; q.accAt = Date.now(); q.from = nxt ? add(today(), 1) : today(); q.until = q.flash ? q.from : untilFor(q.scope, q.from, q.days); q.at = Date.now();
      if (!q.retry && !q.replaces) { const b = chainBase(q); if (b > 0) q.skip0 = b; }
      if (q.retry) { q.from = q.from0 || q.from; q.until = add(today(), 1); }          // друга спроба: зроблене рахується з початку, ще 2 дні
      if (q.replaces) {                                                               // полегшене: замінює важчий квест, той самий строк
        const o = Q.list.find((x) => x.id === q.replaces); if (o && o.st === "active") { o.st = "eased"; o.end = today(); o.at = Date.now(); }
        q.from = q.from0 || q.from; q.until = q.until0 || q.until;
      }
      if (q.type === "budget" && q.limitPct && T()) { const days = diff(q.from, q.until) + 1; q.limit = Math.round(q.limitPct * (T().avgWeek(q.cats) || 0) * days / 7 / 100) * 100; }
      saveQ();
      fx("yes"); buzz("medium");
      await h.say(q.accept || pick(L.accept) || "Добре. Я стежитиму.");
    } else {
      q.st = "declined"; q.at = Date.now(); saveQ();
      await h.say(q.decline || pick(L.decline) || "Як скажеш. Доручення почекає іншого дня.");
    }
    render();
    return h.isOpen();
  }
  /* 18.12.2026: сцена виконаної місії не губиться — раніше пропозиція, показана перед нею, лишала залу відкритою, і doneScene мовчки
     виходив (ланцюжок next не створювався, ap/прапорці не ставились); черга жила лише в памʼяті сесії (перезапуск, ніч, інший пристрій).
     Тепер позначка q.dShown + «один показ» між пристроями, а невиказані виконані місії (з моменту цієї правки) повертаються в чергу. */
  async function doneScene(q) {
    const h = H(); if (!h || q.dShown) return;
    if (!(await claimOk("qdone:" + q.id))) { q.dShown = 1; saveQ(); return; }
    q.dShown = 1; saveQ();
    const L = (D().DAY || {}).quest || {};
    h.stage(q.giver, { glow: glowOf(q.rar), path: !!q.path });
    await h.say(q.done || pick(L.done && L.done[q.rar]) || "Місію виконано. Корабель це пам'ятає.");
    if (window.ORDO_CREW && (q.ap || q.setF)) window.ORDO_CREW.apply({ t: "місія: " + (q.t || q.pid), ap: q.ap || null, set: q.setF || null });     // 3.12: виконана місія — схвалення того, хто просив
    if (q.doneN && q.doneN.length && h.isOpen()) { const pk = picker("q:" + q.pid, q.doneN); const ok = await h.runDialog({ n: q.doneN }, pk && pk.on); if (pk) pk.end(ok); }
    if (q.next && !q.chained) {                                     // ланцюжок: наступний крок сюжету — одразу
      q.chained = 1; const nq = qFrom(Object.assign({ rar: q.rar, giver: q.giver, scope: "day", path: q.path || null }, q.next), `${q.pid}>${(q.step || 1) + 1}`); nq.step = (q.step || 1) + 1;
      Q.list.push(nq); saveQ(); if (h.isOpen()) { await offerScene(nq); render(); return; }
    }
    if (h.isOpen()) h.close();
  }
  async function rankScene(up) {
    const h = H(); if (!h || h.isOpen()) return;
    const L = (D().DAY || {}).rank || {};
    h.stage("supreme", { glow: "legend" });
    if (up.to.ri > up.from.ri) {
      await h.say(fill(pick(L.up) || "Пілоте. Корабель підносить тебе до звання «{rank}».", { rank: up.to.rank.name, lv: up.to.L }));
    } else {
      await h.say(fill(pick(L.level) || "Рівень {lv}. Тримай курс.", { lv: up.to.L, rank: up.to.rank.name }));
    }
    if (h.isOpen()) h.close();
  }
  /* посвята: перший вхід у День */
  async function knightScene() {
    const h = H(); if (!h) return false;
    const K = (D().DAY || {}).knight;
    const A = API(), vows = D().VOWS || [];
    const best = A.streak ? vows.slice().sort((a, b) => A.streak(b) - A.streak(a))[0] : null;
    const o = { best: best ? best.name : "", days: best && A.streak ? A.streak(best) : 0, daysw: best && A.daysWord ? A.daysWord(A.streak(best)) : "днів", rank: "Енсин", lv: 5 };
    h.stage("supreme", { glow: "legend" });
    const nodes = K && K.n ? K.n : [{ s: "Пілоте. Відтепер корабель рахує кожну твою справу." }, { s: "Ласкаво просимо на борт, пілоте." }];
    return h.runDialog({ n: nodes.map((n) => Object.assign({}, n, { s: fill(n.s, o), c: n.c && n.c.map((c) => ({ t: fill(c.t, o), r: fill(c.r, o) })) })) });
  }

  /* черга сцен: посвята → пропозиції квестів → підвищення; лише коли нічого не відкрито */
  let busy = false;
  /* катсцени в черзі: якщо екран зайнятий (аркуш нагороди, контейнер, ритуал, картка) — не губимо, а пробуємо знову, щойно звільниться */
  let sceneT = null;
  /* ще тягнемо копію з іншого пристрою (або вона вже тут, а памʼять стара) — побачене там не повториться тут; перевіряємо перед кожною сценою */
  const held = () => !!(window.ORDO_VAULT && window.ORDO_VAULT.hold && window.ORDO_VAULT.hold()) || !!(API().queueBusy && API().queueBusy());      // іде синк або черга ревю й цілей
  /* «один показ»: перед сценою, що зʼявляється сама, — атомарна позначка в базі; другий пристрій отримає false і сцену не відкриє */
  const claimOk = (k) => { const C = window.ORDO_CLOUD; return C && C.active && C.active() ? C.claim(k) : Promise.resolve(true); };
  const scenesLater = () => { clearTimeout(sceneT); if (!document.hidden) sceneT = setTimeout(scenes, 2500); };
  async function scenes() {
    const A = API(); clearTimeout(sceneT);
    const later = () => { if (H().isOpen()) H().close(); scenesLater(); };
    if (busy) return;
    if (!H() || H().isOpen() || (A.queueBusy && A.queueBusy())) return scenesLater();
    if (held()) return scenesLater();
    const intro = $("intro"); if (intro && !intro.hasAttribute("hidden")) return scenesLater();
    if (document.querySelector(".rite.open, .sheet.open, .confirm.open, .kc, .ach-ban, .sty-intro")) return scenesLater();
    { const V = window.ORDO_VAULT; if (V && V.fresh && !(await V.fresh())) return scenesLater();       // показане щойно на іншому пристрої тут не повториться
      if (busy || !H() || H().isOpen() || document.querySelector(".rite.open, .sheet.open, .confirm.open, .kc, .ach-ban, .sty-intro")) return scenesLater(); }
    busy = true;
    try {
      if (isNight()) { if (X.knighted) await nightScene(); return; }           // уночі — лише варта, без доручень і подій
      if (!X.knighted) {
        if (TAB() !== "day") return;
        if (!(await knightScene())) { if (H().isOpen()) H().close(); return; }
        X.knighted = today(); saveX();
        if (!Q.clock.first) {                     // перші доручення: по одному кожної рідкості
          Q.clock.first = today();
          ["rare", "legend", "myth"].forEach((r) => { const q = draw(r); if (q) { q.offerOn = today(); Q.list.push(q); Q.clock[r] = today(); } });
          Q.clock.roll = today(); saveQ();
        }
        render();
      }
      if (!(await nightMorning())) return;
      if (held()) return scenesLater();
      while (pendingBroke.length) { const q = pendingBroke.shift(), h = H(); h.stage(q.giver || "supreme", { glow: glowOf(q.rar) });
        if ((await h.say(`Пілоте. Ти попросив ${q.broke.replace(/^попросив\s+/i, "")}. Це нова фішка, а не лагодження — протокол «${q.t}» порушено, місію провалено. Ми так домовлялись, чесно.`)) === "closed") return;
        if ((await h.say("Не карай себе. Корабель, який хочеться перебудовувати, ти любиш. Наступного разу — спершу політай на ньому.")) === "closed") return; }
      await smartReset();
      dailyRoll();
      /* 24.12.2026: сцена старту («Стала» злітає чи ще на Землі) — раніше за місії й події: вони вже говорять про політ */
      const lift = liftDue();
      if (lift && !(await playMoment(lift))) return;
      if (held()) return later();
      /* пропозицію, яку просто зараз показує інший пристрій (shDev, останні 10 хв), тут не відкриваємо — відповідь прийде звідти */
      for (const q of Q.list.filter((x) => x.st === "offer" && !(x.shDev && x.shDev !== MY_DEV && Date.now() - (x.shAt || 0) < 10 * 60e3))) { if (held()) return later(); if (!(await offerScene(q))) break; }
      Q.list.forEach((q) => { if (q.st === "done" && !q.dShown && (q.at || 0) >= DS_FROM && !pendingDone.includes(q)) pendingDone.push(q); });
      while (pendingDone.length) { const q = pendingDone.shift(); await doneScene(q); }
      if (held()) return later();
      if (!(await eventScene())) return;
      if (held()) return later();
      if (!lift && !(await momentScene("open"))) return;      // одна велика сцена за раз
      if (held()) return later();
      if (!(await letterScene())) return;
      if (held()) return later();
      if (window.ORDO_TREASURY) await window.ORDO_TREASURY.scenes();
      if (H().isOpen()) H().close();
      if (pendingUp) { const u = pendingUp; pendingUp = null; await rankScene(u); }
    } finally { busy = false; setTimeout(medalCheck, 600); }
  }
  let pendingUp = null;
  const pendingDone = [], pendingBroke = [];
  const DS_FROM = Date.parse("2026-12-18T03:30:00+02:00");          // виконані раніше вже мали свій шанс на сцену — не повторюємо

  /* ============================================================ ВІДГУК ====== */
  function toast(html, cls) {
    let el = $("dyToast");
    if (!el) { el = document.createElement("div"); el.id = "dyToast"; el.className = "dy-toast"; document.body.appendChild(el); }
    el.className = "dy-toast" + (cls ? " " + cls : ""); el.innerHTML = html;
    void el.offsetWidth; el.classList.add("on");
    clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove("on"), cls ? 3200 : 1700);
  }
  /* після будь-якої дії: перерахунок, підсумок досвіду, підвищення, нагороди */
  function after(before) {
    const res = settle(), gain = totalXP() - before;
    if (gain > 0) toast(`<b>+${gain}</b> досвіду`);
    if (res.fresh.length) setTimeout(medalCheck, 900);
    if (res.up) { pendingUp = res.up; setTimeout(() => { toast(`<span>новий рівень</span><b>${res.up.to.L} · ${esc(res.up.to.rank.name)}</b>`, "dy-toast--lv"); scenes(); }, 600); }
    const A = API(); if (A.goalsSync) A.goalsSync();          // привʼязані місячні й річні цілі
    if (window.ORDO_GOLD) window.ORDO_GOLD.tick();          // кредити — слідом за досвідом
    render(); renderStatsIfOpen();
  }

  /* ============================================================ РЕНДЕР ===== */
  let view = null;                            // день, що показується
  const TAB = () => (API().tab ? API().tab() : "");
  function emblem(ri, cls) {
    const g = ri >= 3 ? "gold" : ri >= 1 ? "steel" : "bronze";
    let s = `<path class="em-sh" d="M32 4 L56 12 V30 C56 46 45 56 32 61 C19 56 8 46 8 30 V12 Z"/>`;
    if (ri <= 2) {
      s += `<path class="em-x" d="M32 17 l3.6 7.6 8.3 1.1 -6.1 5.8 1.6 8.2 -7.4 -4 -7.4 4 1.6 -8.2 -6.1 -5.8 8.3 -1.1 Z"/>`;
      for (let i = 0; i < ri; i++) s += `<path class="em-ch" d="M18 ${46 + i * 5} L32 ${40 + i * 5} L46 ${46 + i * 5}"/>`;
    } else {
      s += `<ellipse class="em-x" cx="32" cy="30" rx="15" ry="5.5"/><ellipse class="em-x" cx="32" cy="30" rx="15" ry="5.5" transform="rotate(60 32 30)"/><ellipse class="em-x" cx="32" cy="30" rx="15" ry="5.5" transform="rotate(-60 32 30)"/><circle class="em-st" cx="32" cy="30" r="2.6"/>`;
      if (ri === 4 || ri === 5) for (let i = 0; i < ri - 3; i++) s += `<circle class="em-st" cx="${ri === 4 ? 32 : 26 + i * 12}" cy="50" r="2.4"/>`;
      if (ri === 6 || ri === 9) s += `<path class="em-lf" d="M14 40 C14 50 22 56 30 58 M50 40 C50 50 42 56 34 58"/>`;
      if (ri === 7) s += `<path class="em-sw" d="M14 52 L50 14 M50 52 L14 14"/>`;
      if (ri >= 8) s += `<path class="em-cr" d="M22 10 L25 4 L29 8 L32 2 L35 8 L39 4 L42 10 Z"/>`;
      if (ri === 10) s += `<circle class="em-halo" cx="32" cy="32" r="30"/>`;
    }
    return `<svg class="em em--${g}${cls ? " " + cls : ""}" viewBox="0 0 64 64" aria-hidden="true">${s}</svg>`;
  }
  function rankStrip() {
    const lv = levelOf(totalXP()), p = Math.min(1, (lv.xp - lv.from) / (lv.to - lv.from));
    return `<button class="dy-rank" type="button" data-dgo="stats">${emblem(lv.ri)}
      <div class="dy-rank__t"><b>${esc(lv.rank.name)}</b><span>рівень ${lv.L}</span></div>
      <div class="dy-rank__bar"><i style="width:${Math.round(p * 100)}%"></i></div>
      <em class="dy-rank__n">${fmtN(lv.xp - lv.from)} / ${fmtN(lv.to - lv.from)}${window.ORDO_GOLD ? window.ORDO_GOLD.chip() : ""}</em></button>`;
  }
  /* кредити справи: виконана — скільки дала; відкрита — скільки дасть (з ланцюжком і Тривожний протокол) */
  function goldTag(t, r, k) {
    const st = stOf(t, r, k); if (st === "moved" || st === "cancel") return "";
    const G = window.ORDO_GOLD, cn = G && G.coin ? G.coin("gd-coin--xs") : "", got = isWin(st) && G && G.goldFor ? G.goldFor(`t:${t.id}:${k}`) : 0;
    if (got) return `<span class="dy-gold is-got">${cn}+${fmtN(got)}</span>`;
    const m = (1 + Math.min(0.3, 0.03 * chainBefore(t, k))) * (S.loh && S.loh[k] && !lohHealed(k) ? Math.min(1, 0.5 + GEAR("lohMul")) : 1);
    return `<span class="dy-gold">${cn}${fmtN(Math.max(1, Math.round(ECON.task[effRar(t, k)][1] * m)))}</span>`;
  }
  /* кредити квесту: виконаний — скільки справді дав (з бонусами обладнання й благословенням); ще ні — скільки дасть за рідкістю.
     Власнику цікавіше кредити, ніж досвід (20.11) — тож скрізь кредити першим, досвід дрібно поруч */
  function qGold(q) {
    const G = window.ORDO_GOLD, got = (q.st === "done" || q.st === "part") && G && G.goldFor ? G.goldFor("q:" + q.id) : 0;
    return got || (q.st === "part" ? 0 : ((ECON.quest[q.rar] || ECON.quest.rare)[1]));
  }
  const coinXs = () => (window.ORDO_GOLD && window.ORDO_GOLD.coin ? window.ORDO_GOLD.coin("gd-coin--xs") : "");
  const qRew = (q) => q.stake ? `<span class="dy-gold${q.st === "done" ? " is-got" : ""}">${coinXs()}${fmtN(q.stake)} → +${fmtN(q.stake * 3)}</span> <em class="dy-q__xp">маневр · +${fmtN(q.xp)} досв</em>` : `<span class="dy-gold${q.st === "done" ? " is-got" : ""}">${coinXs()}+${fmtN(qGold(q))}</span> <em class="dy-q__xp">+${fmtN(q.xp)} досв</em>`;
  function dayGold(k) { const G = window.ORDO_GOLD; if (!G || !G.goldFor) return 0; return Object.entries(X.e).filter(([, e]) => e.d === k).reduce((a, [id]) => a + (G.goldFor(id) || 0), 0); }
  function metaOf(t, r, k) {
    const bits = [], gt = goldTag(t, r, k); if (gt) bits.push(gt);
    if (t.time) bits.push(t.time);
    const rt = repText(t); if (rt) bits.push(`<span class="dy-rep">↻ ${rt}</span>`);
    const wr = isGym(t) && GYM.w[wKey(k, t.id)];
    if (wr && (wr.text || "").trim()) bits.push(wr.fin ? "записано" : "✎ запис триває");
    if (r && r.from) bits.push(`перенесено з ${human(r.from)}`);
    if (r && r.st === "moved" && r.to) bits.push(r.early ? `зроблено наперед ${human(r.to)}` : `перенесено на ${human(r.to)}${r.ext ? " · не від мене" : ""}`);
    if (r && r.st === "done" && typeof r.early === "string") bits.push(`зроблено наперед ${human(r.early)}`);
    if (r && r.note) bits.push(`<i>${esc(r.note)}</i>`);
    else if (t.notes && t.notes.length <= 40) bits.push(`<i>${esc(t.notes)}</i>`);
    return bits.join(" · ");
  }
  function rowHTML(t, r, k) {
    const st = stOf(t, r, k), cnt = t.type === "count";
    const ro = k > today();
    const cur = (r && r.cur) || 0, pr = cnt && t.target ? Math.min(1, cur / t.target) : 0;
    const xp = xpTask(t, r || {}, k);
    const mark = cnt ? `<span class="dy-mark dy-mark--n" data-dopen="${t.id}">${Math.round(pr * 100)}<small>%</small></span>`
      : `<button class="dy-mark" type="button" data-dmark="${t.id}" aria-label="${ro ? "Зробити наперед" : "Виконано"}"></button>`;
    return `<li class="dy-it st-${st} rar-${rarOf(t)}${t.quest ? " dy-it--q" : ""}" data-dopen="${t.id}">${mark}
      <div class="dy-body"><span class="dy-t">${esc(t.t)}</span>
        ${cnt ? `<div class="gl-bar"><i style="width:${Math.round(pr * 100)}%"></i></div><span class="dy-num">${fmtN(cur)} <em>/ ${fmtN(t.target)} ${esc(t.unit || "")}</em>${t.lohFrom != null ? ` <span class="dy-loh-was">✋ було ${fmtN(t.lohFrom)}</span>` : ""}</span>` : ""}
        ${(() => { if (srcOf(t) !== "app" || t.type === "count" || k > today()) return ""; const a = appOf(t), m = Math.floor(appMin(k, a.n));
          return `<div class="dy-appfix" data-appfix="${k}|${esc(a.n)}" role="button" title="виправити за Екранним часом">` + appBar(m, a.min, a.lim) + (appFix(k, a.n) != null ? `<span class="dy-loh-was">✎ з Екранного часу</span>` : "") + `</div>` + (t.lohFrom != null ? `<span class="dy-loh-was">✋ було ${fmtN(t.lohFrom)} хв</span>` : ""); })()}
        ${isRead(t) && k <= today() ? bookLine(k) : ""}
        ${(() => { const sp = srcOf(t) === "bank" && k <= today() ? bankSpent(t, k) : null; return sp == null ? "" : `<span class="dy-num${sp > (t.bank.limit || 0) ? " is-over" : ""}">витрачено ${T().money(sp)} <em>/ ліміт ${T().money(t.bank.limit || 0)}</em></span>`; })()}
        <span class="dy-meta">${metaOf(t, r, k)}</span></div>
      ${cnt && !ro && st !== "done" && st !== "moved" && st !== "cancel" ? `<button type="button" class="gs-plus" data-dplus="${t.id}" aria-label="Додати">+</button>` : ""}
      ${xp ? `<span class="dy-xp">+${xp}</span>` : ""}</li>`;
  }
  /* міні-полиця в справі читання: книжка, сторінка, на якій зупинився; нова книжка — назва, сторінок, звідки */
  function bookBlock(k) {
    const b = curBook(), others = Object.values(BK.list).filter((x) => !x.end && (!b || x.id !== b.id)), n = pagesOn(k);
    if (sh.bkNew || !b) return `<div class="bk"><div class="gs-h">${b ? "Інша книжка" : "Що читаєш?"}</div>
      <input class="dy-in" id="bkT" placeholder="назва, напр. Темні віки, т.1" autocomplete="off">
      <div class="bk-row"><input class="dy-in" id="bkN" inputmode="numeric" placeholder="сторінок усього"><input class="dy-in" id="bkF" inputmode="numeric" placeholder="зараз на сторінці"></div>
      <button type="button" class="btn btn--gold" data-ds="bkadd">Почати читати</button>
      ${others.length ? `<p class="dy-note">Або повернись до розпочатої:</p><div class="dy-chips dy-chips--wrap">${others.map((x) => `<button type="button" data-bk="${x.id}">${esc(x.t)}</button>`).join("")}</div>` : ""}
      ${b ? `<button type="button" class="btn btn--ghost" data-ds="bkcancel">Назад</button>` : ""}</div>`;
    const pg = bookPage(b.id), pr = b.pages ? Math.min(1, pg / b.pages) : 0;
    return `<div class="bk"><div class="bk-h"><svg><use href="#i-book"/></svg><b>${esc(b.t)}</b><span>с. ${fmtN(pg)}${b.pages ? ` з ${fmtN(b.pages)}` : ""}</span></div>
      <div class="gl-bar"><i style="width:${Math.round(pr * 100)}%"></i></div>
      <div class="bk-row"><input class="dy-in" id="bkP" inputmode="numeric" placeholder="на якій сторінці?"><button type="button" class="btn btn--gold" data-ds="bkset">Записати</button></div>
      <p class="dy-note">${n ? `${k === today() ? "Сьогодні" : "Того дня"}: <b>+${fmtN(n)}</b> стор.` : "Запиши сторінку, на якій зупинився, — корабель порахує прочитане."}${b.pages && pg < b.pages ? ` Лишилось ${fmtN(b.pages - pg)}.` : ""}</p>
      <div class="dy-acts"><button type="button" class="btn btn--line" data-ds="${sh.bkSure ? "bkend" : "bksure"}">${sh.bkSure ? "Так, дочитав ✓" : "Дочитав"}</button><button type="button" class="btn btn--ghost" data-ds="bknew">Інша книжка</button></div></div>`;
  }
  const bookLine = (k) => { const b = curBook(), n = pagesOn(k); return b || n ? `<span class="dy-num bk-line"><svg><use href="#i-book"/></svg>${b ? `${esc(b.t)} · с. ${fmtN(bookPage(b.id))}${b.pages ? `/${fmtN(b.pages)}` : ""}` : "книжку дочитано"}${n ? ` · <b>+${fmtN(n)}</b> стор.` : ""}</span>` : ""; };
  /* час у програмі: смужка й «ще N хв» (мета) або «залишилось N хв» (ліміт) */
  function appBar(m, goal, lim) {
    if (!(goal > 0) && !lim) return "";
    const over = lim && m > goal, pr = goal > 0 ? Math.min(1, m / goal) : over ? 1 : 0;
    const tail = lim ? (over ? `понад ліміт на ${m - goal} хв` : `залишилось ${goal - m} хв`) : m >= goal ? "є" : `ще ${goal - m} хв`;
    return `<div class="gl-bar dy-app${lim ? " dy-app--lim" : ""}${over ? " is-over" : ""}"><i style="width:${Math.round(pr * 100)}%"></i></div><span class="dy-num${over ? " is-over" : ""}">${m} хв <em>/ ${lim ? "ліміт " : ""}${goal} · ${tail}</em></span>`;
  }
  /* квести розгорнуті: на ПК (≥1100 px) — за замовчуванням так, на телефоні — ні; вибір власника пам'ятається */
  const qOpenNow = () => LS.get("ordo.k.qOpen", !!(window.matchMedia && window.matchMedia("(min-width:1100px)").matches));
  function questHTML(q) {
    const r = RAR[q.rar], pr = qProg(q), left = q.until ? diff(today(), q.until) : 0;
    const due = q.st === "fail" ? "не встиг — є «Друге дихання»" : q.st !== "active" ? "" : q.flash ? `⚡ до ${q.flash}` : left < 0 ? "строк минув — звіряю останні дані" : left === 0 ? "сьогодні останній день" : left === 1 ? "завтра останній день" : `до ${human(q.until)} включно`;
    const who = q.giver === "supreme" ? (D().KEEPERS || {}).supreme : q.giver === "seneschal" ? D().SENESCHAL : q.giver === "chronicler" ? D().CHRONICLER : (D().KEEPERS || {})[q.giver];
    const img = who && who.art ? `<img src="${esc(who.art)}" alt="">` : "";
    return `<li class="dy-q dy-q--${q.rar} st-${q.st}${q.path ? " dy-q--path" : ""}" data-dq="${q.id}">
      <div class="dy-q__fig">${img}</div>
      <div class="dy-q__body"><span class="dy-q__kind">${q.path ? PTH("місія основного шляху") : ""}${r.n.slice(0, -2)}а місія${who ? ` · ${esc(who.name)}` : ""}</span><b class="dy-q__t">${esc(q.t)}</b>
        ${q.desc ? `<span class="dy-q__d">${esc(q.desc)}</span>` : ""}
        ${q.type === "budget" ? budgetLine(q) : ""}
        ${q.type === "count" && q.target ? `<div class="gl-bar"><i style="width:${Math.round(pr * 100)}%"></i></div><span class="dy-num">${fmtN(q.cur || 0)} <em>/ ${fmtN(q.target)} ${esc(uShow(q.unit))}${q.app && q.appMax == null && q.st === "active" && (q.cur || 0) < q.target ? ` · ще ${fmtN(q.target - (q.cur || 0))}` : ""}${(() => { const w = isSessQ(q) && sessTally(q).wait; if (!w) return ""; const d = new Date(w.at); return ` · сесія ${esc(w.s || "")} зарахується о ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; })()}</em></span>` : ""}
        ${q.app && q.appMax != null && q.st === "active" && q.from <= today() ? `<span class="dy-q__app">сьогодні ${q.app === "reading" ? "читання" : `в ${esc(appName(q.app))}`}</span>${appBar(Math.floor(appMin(today(), q.app)), q.appMax, true)}` : ""}
        ${q.hold && q.st === "active" && q.from ? (() => { const n = diff(q.from, q.until) + 1, d = Math.min(n, Math.max(0, diff(q.from, today()) + 1)); return `<div class="gl-bar"><i style="width:${Math.round((d / n) * 100)}%"></i></div><span class="dy-num">день ${d} <em>з ${n} · зарахується сам</em></span>`; })() : ""}
        <span class="dy-q__due">${q.st === "done" ? `<b class="dy-q__won">виконано${q.end ? " " + human(q.end) : ""}</b> · ${qRew(q)}` : due}${q.st === "active" ? ` · ${qRew(q)}` : ""}</span>${gearDots(q)}</div>
      ${q.st === "done" ? `<span class="dy-q__seal" aria-label="виконано">✓</span>` : ""}
      ${q.st === "active" && !qAuto(q) && !q.hold ? (q.type === "count" ? `<button type="button" class="gs-plus" data-dqplus="${q.id}" aria-label="Додати">+</button>` : `<button type="button" class="dy-mark dy-mark--q" data-dqdone="${q.id}" aria-label="Виконано"></button>`) : ""}</li>`;
  }
  /* ===================================================== ВІСТІ ПИСАРЯ ===== */
  /* усе, що писар пише, має рідкість: common (біле) · rare (жовте) · legend (помаранчеве) · myth (фіолетове) */
  const RANK = { common: 0, rare: 1, legend: 2, myth: 3, sing: 4 }, RARW = { common: "звичайне", rare: "рідкісне", legend: "легендарне", myth: "міфічне", sing: "сингулярне" };
  const rarOk = (r) => (RANK[r] != null ? r : "common");
  /* 3.12.2026: писар може називати екіпаж короткими ключами (kofi, marta…) і гостей (g:<id>) — в архіві це картка відповідного офіцера, гості — у Журналі Каллі */
  const CREWK = { sol: "supreme", kofi: "sobriety", hiro: "gambling", marta: "nicotine", viss: "dignity", mateus: "treasury", kalli: "chronicler" };
  const archWho = (w) => CREWK[w] || (String(w || "").startsWith("g:") ? "chronicler" : w);
  const whoOf = (g) => { if (String(g || "").startsWith("g:")) return (D().GUESTS || {})[g.slice(2)]; g = CREWK[g] || g;
    return g === "supreme" ? (D().KEEPERS || {}).supreme : g === "seneschal" ? D().SENESCHAL : g === "chronicler" ? D().CHRONICLER : (D().KEEPERS || {})[g]; };
  const dropDay = () => (DROP && DROP.at ? keyOf(new Date(DROP.at)) : null);
  /* «Слово дня»: свіжі репліки — у день видачі (і наступний, якщо писар пропустить ніч), а не навмання серед вічних фраз; тап — наступна */
  function newsLines() {
    const d0 = dropDay(); if (!d0 || !DROP.lines || today() < d0 || today() > add(d0, 1)) return [];
    const out = []; Object.entries(DROP.lines).forEach(([g, ls]) => (Array.isArray(ls) ? ls : []).forEach((x) => {
      const o = typeof x === "string" ? { t: x } : x, hm2 = hmNow2(); if (o && o.t && (!o.from || hm2 >= o.from) && (!o.to || hm2 <= o.to) && (!o.if || momentIf(o.if))) out.push({ g: alive(g), t: o.t, rar: rarOk(o.rar), c: Array.isArray(o.c) ? o.c : null, nn: Array.isArray(o.n) ? o.n : null, reply: o.reply || "", key: `l:${d0}:${g}:${o.t.length}` }); }));
    return out.sort((a, b) => RANK[b.rar] - RANK[a.rar]);
  }
  let newsI = 0, newsOpen = false, nightOpen = false, dayMore = false;
  /* 3.12.2026: інтерактивне бортове оголошення — підійти до того, хто оголосив, і відповісти (варіанти можуть міняти стосунки й прапорці) */
  async function replyLine(i) {
    const L = newsLines(), x = L[i % (L.length || 1)], h = H(); if (!x || !h || (!x.c && !x.nn)) return;
    h.stage(x.g);
    const nodes = x.c ? [{ s: x.t, c: x.c }] : [{ s: x.t }].concat(x.nn);
    const pk = picker(x.key, nodes); const ok = await h.runDialog({ n: nodes }, pk && pk.on); if (pk) pk.end(ok);
    S.lineAns = S.lineAns || {}; if (!S.lineAns[x.key]) { S.lineAns[x.key] = today(); archive("ln:" + x.key, { who: x.g, rar: x.rar, title: x.t.slice(0, 60), n: nodes }); }
    saveS(); if (ok && h.isOpen()) h.close(); render();
  }
  const playLine = (key) => { const i = newsLines().findIndex((x) => x.key === key); return i < 0 ? null : replyLine(i); };      // з палуби — за ключем
  function newsHTML() {
    const L = newsLines(); if (!L.length) return "";
    const i = newsI % L.length, x = L[i], w = whoOf(x.g), M = window.ORDO_MARK || ((y) => y);
    return `<section class="dy-news dy-news--mini${newsOpen ? " is-open" : ""} rar-${x.rar}" data-dnews="1"><div class="dy-news__fig">${w && w.art ? `<img src="${esc(w.art)}" alt="">` : ""}</div>
      ${(x.c || x.nn) ? `<button type="button" class="dy-news__reply${S.lineAns && S.lineAns[x.key] ? " is-done" : ""}" data-dreply="${i}">${S.lineAns && S.lineAns[x.key] ? "✓ " : ""}${esc(x.reply || (x.c ? "Відповісти" : "Підійти"))}</button>` : ""}
      <div class="dy-news__b"><span class="dy-news__k">Бортове оголошення${x.rar !== "common" ? ` · ${M(RARW[x.rar])}` : ""}${w ? ` · ${esc(w.name)}` : ""}${L.length > 1 ? ` <em>${i + 1}/${L.length}</em>` : ""}</span><p>${M(esc(x.t))}</p>
      ${L.length > 1 ? `<span class="dy-news__dots">${L.map((y, j) => `<i class="rar-${y.rar}${j === i ? " is-on" : ""}"></i>`).join("")}</span>` : ""}</div></section>`;
  }
  /* «є що сказати»: писар залишає офіцеру (або Командору) одне слово до наступної зустрічі — кнопка виклику світиться кольором рідкості */
  /* 3.12.2026: вість може бути списком (кілька за день) і мати час доби (from / to «HH:MM») та умову if — «є що сказати» не лише зранку */
  function newsFor(id) {
    const raw = DROP && DROP.news && DROP.news[id]; if (!raw) return null;
    const hm2 = hmNow2(), d0 = dropDay() || today();
    const n = (Array.isArray(raw) ? raw : [raw]).find((x) => x && x.t && !(S.heard && S.heard[`${id}:${d0}:${x.t.length}`]) && (!x.from || hm2 >= x.from) && (!x.to || hm2 <= x.to) && (!x.if || momentIf(x.if))
      && !Object.values(S.arch || {}).some((e) => (e.who === id || e.who === alive(id)) && e.n && e.n[0] && e.n[0].s === x.t)); if (!n) return null;
    const until = n.until || add(d0, 3), key = `${id}:${d0}:${n.t.length}`;
    if (today() < d0 || today() > until) return null;
    /* з 21.11: вість — це розмова, а не анонс: t — перша репліка, n — продовження (вузли { s, c? } як у подіях) */
    const nodes = Array.isArray(n.n) ? n.n.filter((x) => x && x.s) : [];
    return { t: n.t, n: nodes, rar: rarOk(n.rar), key };
  }
  function heard(id) { const n = newsFor(id); if (!n) return; S.heard = S.heard || {}; S.heard[n.key] = today(); archive("n:" + n.key, { who: id, rar: n.rar, title: n.t.slice(0, 60), n: [{ s: n.t }].concat(n.n || []) }); saveS(); const A = API(); if (A.renderBoard) A.renderBoard(); teaserDots(); }

  /* моменти: сцени з умовою, які писар пише заздалегідь, а корабель запускає сам, коли умова справдилась
     at: open (при відкритті) · ritual (уранці до 12:00, після ранкового звіту) · confession (одразу після доповіді) · board (тизер на головному)
     from/to — вікно часу; if — умови з живих даних (див. momentIf) */
  const hmNow2 = () => { const n = new Date(); return `${p2(n.getHours())}:${p2(n.getMinutes())}`; };
  function momentIf(c) {
    if (!c) return true;
    const t0 = today(), h = hDay(t0) || {}, J = S.journal[t0] || {}, Jy = S.journal[add(t0, -1)] || {}, sl = S.sleep[t0] || {}, N = S.night[t0] || {};
    const gymToday = !!(GYM.log[t0] || items(t0).some(({ t, r }) => isGym(t) && isWin(stOf(t, r, t0))));
    const chk = {
      steps_lt: (v) => h.steps != null && h.steps < v, steps_gt: (v) => h.steps != null && h.steps > v,
      sleep_lt: (v) => !!h.sleepMin && h.sleepMin < v, sleep_gt: (v) => !!h.sleepMin && h.sleepMin > v,
      gym: (v) => gymToday === !!v, journal: (v) => jSent(t0) === !!v, early: (v) => early(t0) === !!v,
      siren: (v) => (!!sl.siren || N.kind === "siren") === !!v, rough: (v) => roughNight(t0) === !!v,
      meal: (v) => (J.meal || Jy.meal) === v, meal_y: (v) => Jy.meal === v,
      app_gt: (o) => Object.entries(o || {}).every(([n, m]) => appMin(t0, n) > m), app_lt: (o) => Object.entries(o || {}).every(([n, m]) => appMin(t0, n) < m),
      pages_gt: (v) => pagesOn(t0) > v, perfect_y: (v) => perfect(add(t0, -1)) === !!v,
      flag: (f) => !!(window.ORDO_CREW && window.ORDO_CREW.cond({ flag: f })), noflag: (f) => !!(window.ORDO_CREW && window.ORDO_CREW.cond({ noflag: f })),
      ap_gt: (o) => !!(window.ORDO_CREW && window.ORDO_CREW.cond({ ap_gt: o })), ap_lt: (o) => !!(window.ORDO_CREW && window.ORDO_CREW.cond({ ap_lt: o })),
      /* 4.12.2026: стрік протоколу зараз — писар пише вночі, а зрив буває вдень: «завтра 10 діб» показуємо, лише якщо протокол досі тримається */
      streak_gt: (o) => Object.entries(o || {}).every(([id, n]) => { const v = (D().VOWS || []).find((x) => x.id === id), A = API(); return !!(v && A.streak) && A.streak(v) > n; }),
      streak_lt: (o) => Object.entries(o || {}).every(([id, n]) => { const v = (D().VOWS || []).find((x) => x.id === id), A = API(); return !!(v && A.streak) && A.streak(v) < n; }),
      gate_ok: (id) => { const g = window.ORDO_STORY && window.ORDO_STORY.gate ? window.ORDO_STORY.gate(id) : null; return !!(g && g.passed); },
      gate_no: (id) => { const g = window.ORDO_STORY && window.ORDO_STORY.gate ? window.ORDO_STORY.gate(id) : null; return !!(g && !g.passed && !g.pending && !(g.over && stale(g.to))); },
      /* 9.12.2026 (власник: «можуть бути цепочки — але показувати лише коли я переглянув перші елементи»): seen — сцени (id моментів), які пілот
         уже бачив (на будь-якому пристрої: S.mom синхронізується); unseen — не бачив (для версії із зав'язкою замість продовження) */
      seen: (v) => (Array.isArray(v) ? v : [v]).every((id) => !!(S.mom && S.mom[id])),
      unseen: (v) => (Array.isArray(v) ? v : [v]).some((id) => !(S.mom && S.mom[id]))
    };
    return Object.entries(c).every(([k, v]) => (chk[k] ? chk[k](v) : false));
  }
  /* 30.11.2026: сцени сюжету «Сталої» (точки маршруту, старт) живуть у вмісті — STORY.scenes; писар їх не стирає. Формат — як момент писаря */
  const allMoments = () => ((DROP && Array.isArray(DROP.moments)) ? DROP.moments : []).concat(((D().STORY || {}).scenes || []).filter((m) => !(DROP && (DROP.moments || []).some((x) => x.id === m.id))));
  const liftDue = () => momentsAt("open").find((m) => /^s2-(st-1231|launch-r\d)/.test(m.id));      // сцена старту чекає показу
  function momentsAt(at) {
    const t0 = today(), hm2 = hmNow2();
    return allMoments().filter((m) => m && m.id && Array.isArray(m.n) && m.n.length && (m.at || "open") === at && !(S.mom && S.mom[m.id])
      && (!m.on || m.on <= t0) && t0 <= (m.until || m.on || add(dropDay() || t0, 2))
      && (!m.from || (m.fromFirst && m.on && t0 > m.on) || hm2 >= m.from) && (!m.to || hm2 <= m.to) && momentIf(m.if))      // fromFirst (18.12): час «з» — лише в перший день, далі — з ранку
      .sort((a, b) => RANK[rarOk(b.rar)] - RANK[rarOk(a.rar)]);
  }
  /* усе, що офіцер сказав, лишається в його архіві — «Що ти мені казав» (у меню виклику, у Командора — серед інструментів, у картці персонажа) */
  function archive(key, e) { S.arch = S.arch || {}; if (!S.arch[key]) { if (e && e.title) e.title = String(e.title).replace(/\*/g, "").trim(); S.arch[key] = Object.assign({ d: today(), at: Date.now() }, e); saveS(); } }
  /* 30.11.2026: усе, що сказали храмовники до нової епохи, — «Архів Ордену» в Журналі (лише текст); у картках екіпажу — тільки нове */
  const ARCH_CUT = Date.parse("2026-11-30T13:00:00Z"), oldArch = (e) => (e.at || 0) < ARCH_CUT && e.who !== "narrator";
  const archiveFor = (who) => Object.entries(S.arch || {}).filter(([, e]) => e.who === who && !oldArch(e)).sort((a, b) => (b[1].at || 0) - (a[1].at || 0)).map(([key, e]) => Object.assign({ key }, e));
  const ORDER_N = { supreme: "Магістр Аврелій", sobriety: "брат Северин", gambling: "брат Мартин", nicotine: "брат Ансельм", dignity: "брат Годфрід", treasury: "сенешаль Орест", seneschal: "сенешаль Орест",
    silence: "брат Бенедикт", purity: "брат Лука", temperance: "брат Амвросій", chronicler: "брат Теофіл" };
  function orderArchiveHTML() {
    const L = Object.entries(S.arch || {}).filter(([, e]) => oldArch(e) && realArch(e) && e.n && e.n.length).sort((a, b) => (b[1].at || 0) - (a[1].at || 0));
    const LT = (D().LETTERS || []).filter((l) => l.id <= "2026-11-30").slice().reverse();
    if (!L.length && !LT.length) return "";
    return `<section class="st-sec oa"><details><summary class="st-h">Архів Ордену <em>30.09 — 30.11.2026 · ${L.length} ${R.pl(L.length, ["розмова", "розмови", "розмов"])} · ${LT.length} ${R.pl(LT.length, ["лист", "листи", "листів"])}</em></summary>
      <p class="oa__lead">Перша книга: усе, що сказали храмовники. Лише для читання — покликати їх уже не можна.</p>
      <ul class="oa__list">${LT.map((l) => `<li><button type="button" data-oa="l:${esc(l.id)}"><b>«${esc(l.title || "Лист")}»</b><span>${human(l.id)} · лист</span></button></li>`).join("")}
      ${L.map(([k, e]) => `<li><button type="button" data-oa="a:${esc(k)}"><b>${esc(e.title || (e.n[0].s || "").slice(0, 60))}</b><span>${human(e.d)} · ${esc(ORDER_N[e.who] || "Орден")}</span></button></li>`).join("")}</ul></details></section>`;
  }
  document.addEventListener("click", (ev) => { const b = ev.target.closest && ev.target.closest("[data-oa]"); if (!b) return;
    const [kind, id] = [b.dataset.oa.slice(0, 1), b.dataset.oa.slice(2)];
    const src = kind === "l" ? (D().LETTERS || []).find((l) => l.id === id) : (S.arch || {})[id]; if (!src) return;
    const who = kind === "l" ? "Лист Ордену" : ORDER_N[src.who] || "Орден";
    const txt = (src.n || []).map((x) => `<p>${esc(x.s)}</p>${(x.c || []).length ? `<ul class="oa__c">${x.c.map((c) => `<li><b>${esc(c.t)}</b> — ${esc(c.r)}</li>`).join("")}</ul>` : ""}`).join("");
    let el = document.getElementById("oaSheet"); if (!el) { el = document.createElement("div"); el.id = "oaSheet"; el.className = "oa-sheet"; document.body.appendChild(el); }
    el.innerHTML = `<div class="oa-sheet__card"><div class="gs-kicker">Архів Ордену · ${esc(who)}</div><div class="sheet__title">${esc(kind === "l" ? "«" + (src.title || "Лист") + "»" : src.title || "Розмова")}</div><div class="oa-sheet__txt">${txt}</div><button type="button" class="btn btn--ghost" data-oa-close="1">Закрити</button></div>`;
    el.classList.add("open"); el.onclick = (e2) => { if (e2.target === el || (e2.target.closest && e2.target.closest("[data-oa-close]"))) el.classList.remove("open"); }; });
  /* нагорода за момент (якщо писар позначив reward): досвід і кредити — за рідкістю, як і всюди в кораблі */
  const MO_REW = { common: [5, 3], rare: [15, 6], legend: [40, 15], myth: [100, 40], sing: [300, 100] };      // кредити — у шкалі економіки з 21.11 (чверть)
  function refreshViews() {
    const A = API(); render(); teaserDots();
    if (A.renderBoard) A.renderBoard();
    const t = A.tab ? A.tab() : "";
    if (t === "treasury" && A.renderTreasury) A.renderTreasury(); if (t === "stats" && A.renderStats) A.renderStats(); if (t === "goals" && A.goalsSync) A.goalsSync();
  }
  async function playMoment(m, replay) {
    const h = H(); if (!h || !m) return true;
    if (!replay) {
      if (S.mom && S.mom[m.id]) return true;                                 // вже показано — вдруге сам не відкривається (лише з архіву)
      if (!(await claimOk("m:" + m.id))) { S.mom = S.mom || {}; S.mom[m.id] = S.mom[m.id] || today(); saveS(); refreshViews(); return true; }    // показав інший пристрій
      S.mom = S.mom || {}; S.mom[m.id] = today(); saveS();
      archive("m:" + m.id, { who: archWho(m.who || "supreme"), as: archWho(m.who || "supreme") !== (m.who || "supreme") ? m.who : undefined, rar: rarOk(m.rar), title: m.title || (m.n[0] && m.n[0].s || "").slice(0, 60), n: m.n, art: m.art && m.art.lib ? { lib: m.art.lib } : !!m.art, mid: m.id });
      refreshViews();                                                         // тизер і крапка зникають одразу, ще до діалогу
    }
    const art = m.art && m.art.lib ? `art/s/lib/${String(m.art.lib).replace(/[^a-z0-9-]/g, "")}.webp`       // 3.12.2026: готова картина з бібліотеки «Сталої» (етапи, гості, місця на кораблі)
      : m.art && window.ORDO_GOLD && window.ORDO_GOLD.artFor ? await window.ORDO_GOLD.artFor("moment", m.mid || m.id) : null;      // легендарне й міфічне — картина на весь фон
    const gl = rarOk(m.rar) === "common" ? null : rarOk(m.rar);
    h.stage(m.who || "supreme", Object.assign({}, gl ? { glow: gl } : {}, art ? { scene: art } : {}));
    if (m.title && h.chapter) await h.chapter(String(m.title).replace(/\*/g, ""), replay ? "Сцена · ще раз" : "Сцена");      // 1.01.2027: титр — щоб сцена не зливалась із попередньою розмовою
    const pk = replay || isTestMo(m.id) ? null : picker("m:" + m.id, m.n);
    /* 4.12.2026: перечитування з архіву — лише читання: вибори не міняють стосунків і прапорців удруге */
    const strip = (ns) => (ns || []).map((x) => Object.assign({}, x, x.c ? { c: x.c.map((c) => { const o = Object.assign({}, c); delete o.ap; delete o.set; delete o.unset; delete o.if; if (o.n) o.n = strip(o.n); return o; }) } : {}));
    const res = await h.runDialog({ n: replay ? strip(m.n) : m.n }, pk && pk.on);
    if (pk) pk.end(res);
    if (!replay && m.reward && !isTestMo(m.id) && !X.e["mo:" + m.id]) {
      const before = totalXP(), [xp, gold] = MO_REW[rarOk(m.rar)];
      X.e["mo:" + m.id] = { d: today(), xp, gold, src: "moment", why: m.title || "Слово офіцера" }; saveX();
      after(before); toast(`Дар офіцера: <b>+${xp}</b> досвіду · <b>+${gold}</b> ${CRED(gold)}`, "is-gift");
    }
    if (!replay && m.gift && window.ORDO_GOLD) window.ORDO_GOLD.gift(m.gift, m.id);
    if (h.isOpen() && !replay) h.close();
    refreshViews();
    if (!replay && /^s2-st-/.test(m.id)) writerSync(true);                      // сцена сюжету — зведення одразу: конектор і Каллі знають, що її вже показано
    /* 30.11.2026: сцена старту → Командор і цілі року (ENTRY_EARLY) — одразу після неї */
    if (!replay && m.then === "entry") { LS.set("ordo.k.entryGo", Date.now()); try { localStorage.removeItem("ordo.k.entryAsk"); } catch (e) {} setTimeout(() => document.dispatchEvent(new Event("visibilitychange")), 1200); }
    return res;
  }
  /* 4.12.2026: сюжетні арки — частини однієї історії (моменти писаря) зібрані в «Курсі» → «Історії на борту».
     Момент: arc: "<id>"; опис арки — ARCS у вмісті або DROP.arcs { <id>: { t, done?, ids? } } (ids — частини, показані до появи поля arc).
     Позначка лягає в сам архів (e.arc) і назва — в S.arcT, тож історія лишається зібраною, навіть коли писар прибере її з видачі */
  const arcDefs = () => Object.assign({}, D().ARCS || {}, (DROP && DROP.arcs) || {});
  function arcs() {
    const A = arcDefs(), byId = {}; let ch = false;
    Object.entries(A).forEach(([a, x]) => ((x && x.ids) || []).forEach((id) => { byId[id] = a; }));
    allMoments().forEach((m) => { if (m && m.arc) byId[m.id] = m.arc; });
    Object.values(S.arch || {}).forEach((e) => { const a = e.mid && byId[e.mid]; if (a && e.arc !== a) { e.arc = a; ch = true; } });
    S.arcT = S.arcT || {}; Object.entries(A).forEach(([a, x]) => { if (!x || !x.t) return; const o = S.arcT[a] || {}; if (o.t !== x.t || !!o.done !== !!x.done) { S.arcT[a] = { t: x.t, done: !!x.done }; ch = true; } });
    if (ch) saveS();
    const out = {};
    const SHORT = { supreme: "Командор", sobriety: "Кофі", temperance: "Кофі", gambling: "Хіро", nicotine: "Марта", purity: "Марта", dignity: "Вісс", silence: "Вісс", treasury: "Матеус", seneschal: "Матеус", chronicler: "Каллі", narrator: "Оповідач" };
    Object.entries(S.arch || {}).forEach(([key, e]) => { if (!e.arc || !e.n) return; const id = archWho(e.as || e.who), w = whoOf(e.as || e.who) || {};
      (out[e.arc] = out[e.arc] || []).push({ key, d: e.d, at: e.at || 0, who: SHORT[id] && !String(e.as || "").startsWith("g:") ? SHORT[id] : w.name || "", art: w.art || "", title: String(e.title || "").replace(/\*/g, ""), rar: e.rar || "common" }); });
    return Object.entries(out).map(([id, ps]) => ({ id, t: (S.arcT[id] || {}).t || "Історія без назви", done: !!(S.arcT[id] || {}).done, parts: ps.sort((a, b) => a.at - b.at) }))
      .sort((a, b) => b.parts[b.parts.length - 1].at - a.parts[a.parts.length - 1].at);
  }
  const replayArchive = (key) => { const e = (S.arch || {})[key]; if (!e) return null; return e.n ? playMoment({ id: key, mid: e.mid, who: e.as || e.who, rar: e.rar, n: e.n, art: e.art, title: sceneName(e) }, true) : null; };
  /* назва сцени з архіву: без власної назви в title лежить початок тексту — це не титр */
  const sceneName = (e) => (e.title && !String((e.n && e.n[0] && e.n[0].s) || "").replace(/\*/g, "").startsWith(e.title) ? e.title : "");
  /* 1.01.2027: медаль за сцену — з кнопкою «Переглянути сцену» в її картці: інакше перечитати Оповідача було ніде */
  const ACH_SCENE = { s2narr: () => archiveFor("narrator").slice(-1)[0], s2launch: () => Object.assign({ key: "m:s2-st-1231-launch" }, (S.arch || {})["m:s2-st-1231-launch"]) };
  const achScene = (id) => { const e = ACH[id] && ACH_SCENE[id] ? ACH_SCENE[id]() : null; return e && e.n ? e : null; };
  const achSceneBtn = (id, cls) => { const e = achScene(id); return e ? `<button class="btn ${cls}" type="button" data-ach-play="${esc(e.key)}">Переглянути сцену</button>` : ""; };
  document.addEventListener("click", async (ev) => { const b = ev.target.closest && ev.target.closest("[data-ach-play]"), h = H(); if (!b || !h || h.isOpen()) return;
    if (b.closest("#dSheet")) closeSheet();
    await replayArchive(b.dataset.achPlay); if (h.isOpen()) h.close(); });
  /* показане до появи архіву — теж в архів (з поточної видачі писаря) */
  function backfillArchive() {
    if (!DROP) return; let ch = false; S.arch = S.arch || {};
    allMoments().forEach((m) => { if (S.mom && S.mom[m.id] && !S.arch["m:" + m.id] && Array.isArray(m.n)) { S.arch["m:" + m.id] = { d: S.mom[m.id], at: Date.parse(S.mom[m.id] + "T12:00:00") || Date.now(), who: archWho(m.who || "supreme"), as: archWho(m.who || "supreme") !== (m.who || "supreme") ? m.who : undefined, rar: rarOk(m.rar), title: m.title || (m.n[0] && m.n[0].s || "").slice(0, 60), n: m.n, art: m.art && m.art.lib ? { lib: m.art.lib } : !!m.art, mid: m.id }; ch = true; } });
    const d0 = dropDay() || today();
    Object.entries(DROP.news || {}).forEach(([id, nl]) => (Array.isArray(nl) ? nl : [nl]).forEach((n) => { if (!n) return; const key = `${id}:${d0}:${(n.t || "").length}`; if (n.t && S.heard && S.heard[key] && !S.arch["n:" + key]) { S.arch["n:" + key] = { d: S.heard[key], at: Date.now(), who: id, rar: rarOk(n.rar), title: n.t.slice(0, 60), n: [{ s: n.t }] }; ch = true; } }));
    if (ch) saveS();
  }
  async function momentScene(at) {
    const list = at === "open" ? momentsAt("ritual").filter(() => new Date().getHours() < 12 && S.sleep[today()]).concat(momentsAt("open")) : momentsAt(at);
    return list.length ? playMoment(list[0]) : true;
  }
  /* ПОДІЇ НАВКОЛО КОРАБЛЯ (31.12.2026, Андрій: «щоб був стимул заходити в 3d модель… бачу корабель помаранчевим, захожу — пілоте, ми помітили щось… можу дію виконати або прийняти квест…
     не часто, але щоб були»). Подія — як момент писаря, плюс obj (що видно в 3D, ship-event.js) і call (перша репліка): запас — D().SHIPEV (content/ship-events.js), Каллі — moments з at: "ship".
     Варіант c: quest {…} — місія (у стелю QCAP), fx — що станеться з обʼєктом, reward — нагорода. Подія лежить у S.sky[id] = { d, until, m } (спільне для пристроїв), побачена — у S.mom.
     3D-сторінка даних не пише: бере ordo.k.shipev, вибір кладе в ordo.k.shipact, а застосунок застосовує (skyTake). Пропущена подія просто відлітає. */
  const SKY_GAP = 7, SKY_ODDS = 0.14, SKY_MAX = 21, SKY_LIFE = 3, SKY_FROM = "2026-12-29";      // своя (не від Каллі): тиша ≥ 7 діб після попередньої, далі ~14 % на добу, найпізніше на 21-шу; висить 4 доби
  const skyFly = () => { const Y = window.ORDO_STORY; try { return !!(Y && Y.place && Y.place().st === "fly"); } catch (e) { return false; } };
  const skyWalk = (n, f, key) => (n || []).forEach((x, i) => (x.c || []).forEach((c, j) => { const k = `${key ? key + "." : ""}${i}.${j}`; f(c, k, x); if (Array.isArray(c.n)) skyWalk(c.n, f, k); }));
  const skyQuests = (m) => { const o = []; skyWalk(m.n, (c) => { if (c.quest) o.push(c.quest); }); return o; };
  const skyWait = () => !!(window.ORDO_VAULT && window.ORDO_VAULT.hold && window.ORDO_VAULT.hold());      // дані ще їдуть з бази — нічого не вирішуємо
  const skyRar = (r) => (r === "common" || !RAR[r] ? "rare" : r);
  function skyNow() {
    const t0 = today(); if (!S.sky || !skyFly()) return null;
    return Object.entries(S.sky).filter(([id, x]) => x && x.m && x.d <= t0 && t0 <= x.until && !(S.mom && S.mom[id])).map(([id, x]) => Object.assign({}, x.m, { id, rar: skyRar(x.m.rar), until: x.until }))
      .sort((a, b) => RANK[b.rar] - RANK[a.rar])[0] || null;
  }
  function skyTick() {
    if (skyWait() || !skyFly()) { skyMark(); return; } const t0 = today(); S.sky = S.sky || {}; let ch = false;
    const put = (m, until) => { S.sky[m.id] = { d: t0, until, m: JSON.parse(JSON.stringify(m)) }; ch = true; };
    Object.entries(S.sky).forEach(([id, x]) => { if (x && x.m && (x.until < t0 || (S.mom && S.mom[id]))) { delete x.m; ch = true; } });          // відлетіла чи вже зустріли — лишається тільки слід
    momentsAt("ship").forEach((m) => { if (m.obj && !S.sky[m.id]) put(m, m.until || add(t0, SKY_LIFE)); });                                      // від Каллі: копія в даних, тож не зникне з наступною видачею
    if (!skyNow() && !isNight()) {
      const last = Object.values(S.sky).reduce((a, x) => (x && x.d > a ? x.d : a), SKY_FROM), gap = diff(last, t0), st = stNow() || 1, CR = window.ORDO_CREW;
      if (gap >= SKY_GAP && (gap >= SKY_MAX || roll("sky" + t0) < SKY_ODDS)) {
        const ok = (D().SHIPEV || []).filter((m) => !S.sky[m.id] && !(S.mom && S.mom[m.id]) && (!m.stage || m.stage.includes(st)) && !lostOf(m.who) && !(CR && CR.clean && !CR.clean([JSON.stringify(m)]).length) && momentIf(m.if) && skyQuests(m).every((q) => room(q.rar || m.rar)));
        const W = { rare: 0.6, legend: 0.3, myth: 0.1 }, sum = ok.reduce((a, m) => a + W[m.rar], 0); let x = roll("skyp" + t0) * sum; const m = ok.find((y) => (x -= W[y.rar]) < 0);
        if (m) put(m, add(t0, SKY_LIFE));
      }
    }
    if (ch) saveS(); skyMark();
  }
  /* те, що побачить 3D-сторінка: лише доступні зараз варіанти; місія — вже порахована під його рівень */
  function skyMark() {
    const e = skyNow(), CR = window.ORDO_CREW, can = (o) => !o || !CR || CR.cond(o), face = (id) => { const w = whoOf(id) || {}; return { name: w.name || "", art: w.art || "" }; };
    const nodes = (n, key) => (n || []).map((x, i) => (can(x.if) ? { s: x.s, c: (x.c || []).map((c, j) => (can(c.if) ? { k: `${key}${i}.${j}`, t: c.t, r: c.r || "", fx: c.fx || "", n: nodes(c.n, `${key}${i}.${j}.`), q: c.quest ? skyCard(c.quest, e) : null } : null)).filter(Boolean) } : null)).filter(Boolean);
    const q = Q.list.filter((x) => x.st === "active" && x.ship).pop();
    const v = { ev: e ? { id: e.id, rar: e.rar, title: e.title || "", call: e.call || "", obj: e.obj, ground: e.ground || null, by: alive(e.who || "supreme"), who: face(alive(e.who || "supreme")), n: nodes(e.n, "") } : null,
      job: q ? { id: q.id, rar: q.rar, t: q.t, obj: q.ship, ground: q.shipG || null, line: `${q.type === "count" && q.target ? `${fmtN(q.cur || 0)} з ${fmtN(q.target)} ${uShow(q.unit)} · ` : ""}до ${human(q.until)}` } : null };
    LS.set("ordo.k.shipev", v);
    const b = $("shipBtn"); if (b) { b.className = "replay" + (e ? ` is-sky rar-${e.rar}` : ""); if (e) b.setAttribute("aria-label", "Корабель: екіпаж щось помітив"); else b.removeAttribute("aria-label"); }
    return e;
  }
  const skyQ = (c, e) => qFrom(Object.assign({ rar: e.rar, giver: e.who || "supreme", scope: "day" }, c), "ship:" + e.id);
  function skyCard(c, e) {
    const q = skyQ(c, e), n = Q.list.filter((x) => x.st === "active" || x.st === "offer").length, u = untilFor(q.scope, today(), q.days);
    return { t: q.t, desc: q.desc, rar: q.rar, kind: `${RAR[q.rar].n.slice(0, -2)}а місія`, due: u === today() ? "до кінця дня" : `до ${human(u)} включно`, rew: `+${fmtN(qGold(q))} ${CRED(qGold(q))} · +${fmtN(q.xp)} досвіду`,
      lock: room(q.rar) ? "" : n >= QCAP.all ? `У роботі вже ${n} місій, більше екіпаж не потягне. Закрий одну й повертайся.` : "Місія такої ваги в тебе вже є. Закрий її й повертайся." };
  }
  /* вибір, зроблений у 3D: наслідки — тими самими шляхами, що й у моменту в залі */
  async function skyTake() {
    const a = LS.get("ordo.k.shipact", null); if (!a || skyWait()) return;
    const drop = () => { try { localStorage.removeItem("ordo.k.shipact"); } catch (e) {} }, x = S.sky && S.sky[a.id], m = x && x.m;
    if (!m || (S.mom && S.mom[a.id])) { drop(); return; }
    if (skyTake.on) return; skyTake.on = true;
    try {
      if (!(await claimOk("m:" + a.id))) { S.mom = S.mom || {}; S.mom[a.id] = S.mom[a.id] || today(); saveS(); drop(); skyTick(); return; }      // встиг інший пристрій
      const ks = a.ks || [], CR = window.ORDO_CREW, ev = Object.assign({}, m, { id: a.id, rar: skyRar(m.rar) }), before = totalXP(); let got = null, rew = !!m.reward;
      S.mom = S.mom || {}; S.mom[a.id] = today();
      archive("m:" + a.id, { who: archWho(m.who || "supreme"), rar: ev.rar, title: m.title || "За бортом", n: (m.call ? [{ s: m.call }] : []).concat(m.n), mid: a.id });
      const pk = picker("m:" + a.id, m.n);
      skyWalk(m.n, (c, k, node) => { if (!ks.includes(k)) return; if (pk) pk.on(c.t); if (CR) CR.apply(c, node.c); if (c.reward) rew = true;
        if (c.quest && !got && !Q.list.some((q) => q.pid === "ship:" + a.id && q.st !== "void")) { const q = got = skyQ(c.quest, ev); q.st = "active"; q.accAt = q.at = Date.now(); q.from = today(); q.until = untilFor(q.scope, q.from, q.days); q.ship = c.keep || m.obj; if (m.ground) q.shipG = m.ground; Q.list.push(q); } });
      if (pk) pk.end(true);
      if (got) saveQ(); delete S.sky[a.id].m; saveS(); drop();
      if (rew && !X.e["mo:" + a.id]) { const [xp, gold] = MO_REW[ev.rar]; X.e["mo:" + a.id] = { d: today(), xp, gold, src: "moment", why: m.title || "За бортом" }; saveX(); after(before); toast(`За бортом: <b>+${xp}</b> досвіду · <b>+${gold}</b> ${CRED(gold)}`, "is-gift"); }
      else if (got) { after(before); toast(`Місію взято: <b>${esc(got.t)}</b>`, "is-gift"); }
      if (m.gift && window.ORDO_GOLD) window.ORDO_GOLD.gift(m.gift, a.id);
      skyMark(); refreshViews();
    } finally { skyTake.on = false; }
  }
  const skyWake = () => { skyTake().then(skyTick).catch((e) => console.error(e)); };
  /* тизер: «легендарна історія від брата Кофі» — торкнись, і почнеться. Місця: board (Протоколи), day, goals, treasury, chronicle (Журнал).
     Інтендант і Каллі не мають кнопки виклику — їхнє «є що сказати» теж приходить тизером у їхніх вкладках */
  const PLACE_NEWS = { goals: ["seneschal"], treasury: ["seneschal"], chronicle: ["chronicler"] };
  /* 17.12.2026 (власник: «світиться діалог, але не видно з ким»): на Протоколах вість Командора чи офіцера — теж тизер з портретом та ім'ям,
     тож крапка на вкладці горить лише разом із розмовою, яку видно й можна почати */
  const boardNewsIds = () => ["supreme"].concat((D().VOWS || []).map((v) => v.id).filter((id) => (D().KEEPERS || {})[id]));
  function teaserItem(place) {
    const m = momentsAt(place)[0];
    const nw = (place === "board" ? boardNewsIds() : PLACE_NEWS[place] || []).map((id) => [id, newsFor(id)]).filter(([, n]) => n).sort((a, b) => RANK[b[1].rar] - RANK[a[1].rar])[0];
    if (nw && (!m || RANK[nw[1].rar] >= RANK[rarOk(m.rar)])) return { kind: "news", id: nw[0], who: nw[0], rar: nw[1].rar, title: nw[1].rar === "common" ? "Є слово для тебе" : `${cap1(RARW[nw[1].rar])} слово для тебе` };
    return m ? { kind: "moment", id: m.id, who: m.who || "supreme", rar: rarOk(m.rar), title: m.title || "Офіцер хоче щось сказати" } : null;
  }
  const cap1 = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  /* 31.12.2026: усе, з чим зараз хтось чекає на пілота, — для прогулянки в 3D (walk.js). Ті самі вісті, сцени й місії, що й тизери та «Доба» */
  function pending() {
    const L = [];
    Q.list.forEach((q) => { if (q.st === "offer") L.push({ kind: "quest", id: q.id, who: alive(q.giver || "supreme"), rar: rarOk(q.rar), title: q.t }); });
    boardNewsIds().concat(["seneschal", "chronicler"]).forEach((id) => { const n = newsFor(id); if (n) L.push({ kind: "news", id, who: alive(id), rar: n.rar, title: "" }); });
    ["board", "day", "goals", "treasury", "chronicle"].forEach((at) => momentsAt(at).forEach((m) => L.push({ kind: "moment", id: m.id, who: m.who || "supreme", rar: rarOk(m.rar), title: m.title || "", deck: m.deck || null })));
    /* 1.01.2027: те, що в застосунку відкривається саме (at: "open"), коли настав час посеред прогулянки, — людина чекає на палубі; і оголошення, на які можна відповісти */
    if (!liftDue()) momentsAt("open").forEach((m) => { const w = CREWK[m.who] || m.who || "supreme"; if (w !== "narrator" && whoOf(w) && !String(w).startsWith("g:")) L.push({ kind: "moment", id: m.id, who: m.who || "supreme", rar: rarOk(m.rar), title: m.title || "", deck: m.deck || null }); });
    newsLines().forEach((x) => { if ((x.c || x.nn) && !(S.lineAns && S.lineAns[x.key])) L.push({ kind: "line", id: x.key, who: x.g, rar: x.rar, title: "" }); });
    return L;
  }
  function teaserHTML(place) {
    const x = teaserItem(place || "board"); if (!x) return "";
    const w = whoOf(x.who), M = window.ORDO_MARK || ((y) => y);
    return `<button type="button" class="tz rar-${x.rar}" data-tz="${x.kind}:${esc(x.id)}"><span class="tz__fig">${w && w.art ? `<img src="${esc(w.art)}" alt="">` : ""}</span><span class="tz__b"><b>${M(esc(x.title))}</b><em>${w ? esc(w.name) : ""} · торкнись</em></span></button>`;
  }
  /* крапки на вкладках: де чекає вість — колір найрідкіснішої */
  /* «Слово дня» вже бачив — у спільних даних (S.heard зливається між пристроями), щоб крапка на «Дні» не світилась на компі після телефона */
  const wordSeen = () => { const d = dropDay() || ""; return !!((S.heard && S.heard["word:" + d]) || (d && LS.get("ordo.k.newsSeen", "").startsWith(d))); };
  /* підпис стану Протоколів: хто світиться і який тизер. Вість із часом (from/to) відкривається, поки екран уже намальований:
     до 17.12 крапка на вкладці загорялась при поверненні в застосунок, а портрет і тизер — ні, доки щось не перемалює Протоколи */
  const boardSig = () => boardNewsIds().map((id) => { const n = newsFor(id); return n ? `${id}:${n.rar}` : ""; }).join(",") + "|" + ((x) => (x ? `${x.kind}:${x.id}` : ""))(teaserItem("board"));
  function teaserDots() {
    const ul = $("oaths"), A = API();
    if (ul && A.renderBoard && ul.dataset.news != null && ul.dataset.news !== boardSig()) { A.renderBoard(); return; }       // renderBoard сам знову покличе teaserDots
    const map = { board: "board", day: "day", stats: "chronicle", goals: "goals", treasury: "treasury" };
    Object.entries(map).forEach(([tab, place]) => {
      const b = document.querySelector(`.tab[data-tab="${tab}"]`); if (!b) return;
      let x = teaserItem(place); if (tab === "board") { const e = skyNow(); if (e && (!x || RANK[e.rar] > RANK[x.rar])) x = { rar: e.rar }; }      // подія за бортом: світиться й вкладка, і сама кнопка «корабель»
      if (!x && tab === "day") { const L = newsLines(); if (L.length && !wordSeen()) x = { rar: L[0].rar }; }
      let d = b.querySelector(".tab__news"); if (!x) { if (d) d.remove(); return; }
      if (!d) { d = document.createElement("i"); b.appendChild(d); } d.className = `tab__news rar-${x.rar}`;
    });
  }
  async function playTeaser(key) {
    const [kind, id] = String(key).split(":");
    if (kind === "moment") return playMomentId(id);
    const n = newsFor(id), h = H(); if (!n || !h) return;
    heard(id); refreshViews(); h.stage(alive(id));
    if ((await h.say(n.t)) !== "closed" && n.n.length) await h.runDialog({ n: n.n });
    if (h.isOpen()) h.close(); refreshViews();
  }
  const playMomentId = (id) => { const m = allMoments().find((x) => x.id === id); return m ? playMoment(m) : null; };
  function budgetLine(q) {
    const sp = qSpent(q), m = T() ? T().money : (x) => x;
    if (sp == null) return `<span class="dy-num"><em>чекаю виписку банку</em></span>`;
    const pr = q.limit ? Math.min(1, sp / q.limit) : sp > 0 ? 1 : 0;
    return `<div class="gl-bar dy-bud"><i style="width:${Math.round(pr * 100)}%"></i></div><span class="dy-num">${m(sp)} <em>${q.limit ? `/ ліміт ${m(q.limit)}` : "— має бути нуль"}</em></span>`;
  }
  /* страховка: якщо якийсь блок упаде, день однаково перемкнеться, а помилка буде видна (і піде в діагностику) */
  function render() {
    try { renderDay(); }
    catch (e) {
      const box = $("dayBody"), k = view || today(); if (!box) return;
      try { const errs = LS.get("ordo.k.errs", []); errs.push({ at: new Date().toISOString(), day: k, msg: String(e && e.message || e), st: String(e && e.stack || "").split("\n").slice(0, 3).join(" | ") }); LS.set("ordo.k.errs", errs.slice(-10)); } catch (x) {}
      box.dataset.seg = ""; box.innerHTML = `<div class="dy-nav"><button type="button" data-dnav="-1" aria-label="Попередній день">‹</button><div class="dy-nav__c"><b>${rel(k)}</b><span>${WDL[wd(k)]}, ${human(k)}</span></div><button type="button" data-dnav="1" aria-label="Наступний день">›</button></div>
        <button class="dy-today" type="button" data-dnav="0">до сьогодні</button><p class="dy-note">Не вдалося показати цей день: ${esc(String(e && e.message || e))}. Скинь цей текст — виправлю.</p>`;
    }
  }
  function renderDay() {
    const box = $("dayBody"); if (!box) return;
    const k = view || today(); view = k;
    const sub = $("daySub"); if (sub) sub.textContent = `${WDL[wd(today())]}, ${human(today())}`;
    const its = items(k);
    const open = its.filter(({ t, r }) => { const s = stOf(t, r, k); return s === "open" || s === "part" && k >= today(); });
    const shut = its.filter((x) => !open.includes(x));
    const doneN = its.filter(({ t, r }) => isWin(stOf(t, r, k))).length, allN = its.filter(({ t, r }) => inPlay(stOf(t, r, k))).length;
    const live = Q.list.filter((q) => (q.st === "active" || (q.st === "done" && q.end === k)) && (q.from || q.offerOn || "9999") >= "2026-11-30");   // квести епохи Ордену — не показуємо
    const dayXP = Object.values(X.e).filter((e) => e.d === k).reduce((a, e) => a + e.xp, 0);
    const segR = ""; let h = "";                 // 21.11: рівень і звання — у Журналі, не на Дні
    h += `<div class="dy-nav"><button type="button" data-dnav="-1" aria-label="Попередній день">‹</button>
      <div class="dy-nav__c"><b>${rel(k)}</b><span>${WDL[wd(k)]}, ${human(k)}</span></div>
      <button type="button" data-dnav="1" aria-label="Наступний день">›</button></div>`;
    /* смуга днів: вчора … +5 — великі цілі для пальця, один тап на потрібний день */
    const t0d = today(), strip = []; for (let i = -1; i <= 5; i++) strip.push(add(t0d, i));
    if (!strip.includes(k)) strip.push(k);
    h += `<div class="dy-strip">${strip.map((d) => `<button type="button" data-dday="${d}" class="${d === k ? "is-on" : ""}${d === t0d ? " is-today" : ""}"><span>${WD[wd(d)]}</span><b>${dt(d).getDate()}</b></button>`).join("")}</div>`;
    { const vn = valor(k); if (vn > 0 && k < today()) h += `<div class="dy-valor"><svg><use href="#i-swords"/></svg><span><b>Імпульс ${vn}</b> ${API().daysWord ? API().daysWord(vn) : "днів"} · кредити дня ×${(1 + vn / 100).toFixed(2).replace(".", ",")}</span><em>зрив — з нуля, неідеальний день — −10</em></div>`; }
    if (k !== today()) h += `<button class="dy-today" type="button" data-dnav="0">до сьогодні</button>`;
    /* 23.12.2026: сюжет дня й Імпульс — у ряді показників угорі (panel.js), Тривожний протокол — поруч із доповіддю (index.html #lohBtn) */
    { const lb = $("lohBtn"); if (lb) lb.hidden = !(k === today() && !(S.loh && S.loh[k])); }
    if (S.loh && S.loh[k]) h += `<div class="dy-loh dy-loh--red"><b>⚠ Тривожний протокол</b><span>навантаження доби — наполовину · ${lohHealed(k) ? "відновлення виконано — нагорода сповна" : "нагороди ×0,5, відновлення поверне сповна"}</span></div>`;
    else if (S.loh && S.loh[add(k, -1)] && k <= today()) h += `<div class="dy-loh dy-loh--re"><b>Перезапуск</b><span>повний день сьогодні — нагорода за нього ×1,5</span></div>`;
    h += letterCard(k);
    if (k === today() && window.ORDO_STORY && window.ORDO_STORY.earthDay) h += window.ORDO_STORY.earthDay();          // лист до повернення на Землю: на «Добі» — лише коли сіли й ще не прочитано (31.12.2026)
    const W = k === today() ? watch() : [], bad = W.filter((x) => x.st === "bad");
    if (bad.length) h += `<button type="button" class="dy-watch" data-dwatch="1"><svg><use href="#i-bell"/></svg><span><b>Сторож:</b> ${esc(bad[0].name.toLowerCase())} — ${esc(bad[0].what)}${bad.length > 1 ? ` · ще ${bad.length - 1}` : ""}</span><i>›</i></button>`;
    const hd = hDay(k) || {};             // на майбутній день даних ще немає — порожньо, а не null
    const wl = weightOn(k, "last"), wa = weightOn(k, "avg7");
    const apm = Object.entries(hd.apps || {}).filter(([, a]) => a.min >= 1);
    const slk = S.sleep[k] && S.sleep[k].reset ? null : S.sleep[k], slAsk = (!slk || slk.skip) && k === today() && !isNight();
    const slLine = slAsk ? `<span class="dy-sl-ask" data-dsleep="1">ранковий звіт ›</span>` : slk && !slk.skip ? `${slk.siren ? `<span data-dsleep="1"><svg><use href="#i-siren"/></svg>тривога</span>` : ""}${slk.gap ? `<span data-dsleep="1"><svg><use href="#i-eye"/></svg>не спав уночі <b>${slk.gap < 60 ? slk.gap + " хв" : hm(slk.gap).replace(" 00 хв", "")}</b></span>` : slk.wakes ? `<span data-dsleep="1"><svg><use href="#i-eye"/></svg>прокидався <b>${slk.wakes >= 3 ? "3+" : slk.wakes}</b> ${slk.wakes === 1 ? "раз" : "рази"}</span>` : ""}${slk.dream && slk.dream !== "none" ? `<span data-dsleep="1"><svg><use href="#i-dream"/></svg>${{ calm: "сни", vivid: "яскраві сни", bad: "кошмар" }[slk.dream] || ""}</span>` : ""}` : "";
    /* 14.12.2026: кожен показник — тапом правиться (лист «hfix»); ✎ — записано вручну. «✎» у кінці рядка — додати показник, якого телефон не надіслав */
    const fxm = (m, d) => (hFixOf(d || k, m) != null ? `<i class="dy-fx" title="виправлено вручну">✎</i>` : ""), canFix = k <= today();
    const hf = (m, d) => (canFix ? ` data-hfix="${esc(m)}"${d && d !== k ? ` data-hk="${d}"` : ""} role="button"` : "");
    const mindN = Object.keys(hd.apps || {}).find((n) => MEDIT_RE.test(n)) || "meditation", wDay = wl ? Object.keys((HL && HL.days) || {}).filter((d) => d <= k && d > add(k, -14) && HL.days[d].weight).sort().pop() : null;
    if (hd.steps != null || hd.sleepMin || hd.up || hd.mind || hd.duo || apm.length || wl || slLine || canFix) h += `<div class="dy-body-line dy-body-line--fix">${hd.up ? `<span${hf("up")}><svg><use href="#i-sun"/></svg>підйом <b>${hd.up}</b>${fxm("up")}</span>` : ""}${hd.sleepMin ? `<span${hf("sleep")}><svg><use href="#i-moon"/></svg>сон <b>${hm(hd.sleepMin)}</b>${fxm("sleep")}</span>` : ""}${slLine}${hd.steps != null ? `<span${hf("steps")}><svg><use href="#i-steps"/></svg><b>${fmtN(hd.steps)}</b> кроків${fxm("steps")}</span>` : ""}${hd.mind ? `<span${hf("app:" + mindN)}>медитація${hd.mind > 1 ? ` <b>×${hd.mind}</b>` : ""}</span>` : ""}${hd.duo && (hd.duo.streak || hd.duo.today) && !(hd.apps && hd.apps.duolingo && hd.apps.duolingo.min >= 1) ? `<span${hf("app:duolingo")}>duolingo${hd.duo.streak ? ` <b>${hd.duo.streak}</b>🔥` : ""}${hd.duo.today ? ` · +${hd.duo.today} XP` : ""}</span>` : ""}${apm.map(([n, a]) => `<span${hf("app:" + n)}>${n === "reading" ? `<svg><use href="#i-book"/></svg>` : ""}${esc(appName(n))} <b>${Math.floor(a.min)}</b> хв${fxm("app:" + n)}${n === "duolingo" && hd.duo && hd.duo.streak ? ` · <b>${hd.duo.streak}</b>🔥` : ""}</span>`).join("")}${wl ? `<span${hf("weight", wDay)}>вага <b>${fmtN(wl)}</b>${fxm("weight", wDay)}${wa && wa !== wl ? ` · ~${fmtN(wa)}` : ""}</span>` : ""}${canFix ? `<button type="button" class="dy-fx-add" data-hfix="" aria-label="виправити чи додати показник">✎</button>` : ""}</div>`;
    let more = "";                              // другорядне (кроки за місяць/рік, синхронізація) — під «більше»
    const pk = pDay(k);
    if (pk && pk.hands) h += `<div class="dy-body-line dy-body-line--sub"><span>покер <b>${fmtN(pk.hands)}</b> ${R.pl(pk.hands, ["роздача", "роздачі", "роздач"])}${pk.sessions ? ` · ${pk.sessions} ${pk.sessions === 1 ? "сесія" : pk.sessions < 5 ? "сесії" : "сесій"}, ${(pk.min || 0) < 60 ? `${pk.min || 0} хв` : hm(pk.min).replace(" 00 хв", "")}` : ""}${pk.bb != null ? ` · <b class="${pk.bb >= 0 ? "pk-up" : "pk-down"}">${pk.bb >= 0 ? "+" : "−"}${fmtN(Math.abs(pk.bb))} bb</b>` : ""}</span></div>`;
    { const pm = k === today() ? periodHands(k.slice(0, 7)) : null, usd = (c) => `${c >= 0 ? "+" : "−"}$${(Math.abs(c) / 100).toFixed(2).replace(".", ",")}`;
      if (pm && pm.vpip != null) more += `<div class="dy-body-line dy-body-line--sub pk-stats"><span>покер, ${MN[+k.slice(5, 7) - 1]}: <b>${fmtN(pm.hands)}</b> ${R.pl(pm.hands, ["роздача", "роздачі", "роздач"])} · <b class="${pm.net >= 0 ? "pk-up" : "pk-down"}">${usd(pm.net)}</b></span><span>VPIP ${fmtN(pm.vpip)} / PFR ${fmtN(pm.pfr)} · 3-bet ${fmtN(pm.tbet)} · вскриття ${fmtN(pm.wtsd)}%, виграно ${fmtN(pm.wsd)}%</span></div>`; }
    /* з 20.11.2026 скрипт HM3 шле й гру: VPIP/PFR, вскриття, ліміт і кожну сесію (тривалість, bb) */
    if (pk && pk.hands && pk.vpip != null) more = `<div class="dy-body-line dy-body-line--sub pk-stats"><span>${pk.stakes ? `${esc(pk.stakes)} · ` : ""}VPIP ${fmtN(pk.vpip)} / PFR ${fmtN(pk.pfr || 0)}${pk.wtsd ? ` · вскриття ${fmtN(pk.wtsd)}%, виграно ${fmtN(pk.wsd || 0)}%` : ""}</span>${(pk.sess || []).length ? `<span class="pk-sess">${pk.sess.map((x) => `<em>${x.s} · ${x.m} хв · <i class="${x.bb >= 0 ? "pk-up" : "pk-down"}">${x.bb >= 0 ? "+" : "−"}${fmtN(Math.abs(x.bb))}</i></em>`).join("")}</span>` : ""}</div>` + more;
    const sync = k !== today() ? "" : `<div class="dy-hsync"><button type="button" data-hsync>${Date.now() - hSyncAt < 2 * 60e3 ? "оновлюю… (до хвилини)" : IOS ? "↻ оновити з телефона" : "↻ оновити дані"}</button></div>`;
    const pm = periodSteps(k.slice(0, 7)), py = periodSteps(k.slice(0, 4));
    if (pm || py) more += `<div class="dy-body-line dy-body-line--sub">${pm ? `<span>${MN[+k.slice(5, 7) - 1]} <b>${fmtN(pm.steps)}</b> · ~${fmtN(pm.avg)}/день</span>` : ""}${py ? `<span>${k.slice(0, 4)} <b>${fmtN(py.steps)}</b> · ~${fmtN(py.avg)}/день</span>` : ""}</div>`;
    if (sync || more) h += `<div class="dy-hrow">${sync}${more ? `<button type="button" class="dy-more-t" data-dmore>${dayMore ? "менше ‹" : "детальніше ›"}</button>` : ""}</div>${more && dayMore ? `<div class="dy-more">${more}</div>` : ""}`;
    if (k === today() && roughNight(k) && !isNight()) {                 // день після тривоги — один рядок, поради — тапом
      const N = S.night[k], gymToday = its.some(({ t }) => isGym(t)), sm = (hDay(k) || {}).sleepMin || (S.sleep[k] && S.sleep[k].min);
      const tips = ["кава — до 12:00", "денний сон — до 20 хв і до 15:00", "за годину до сну — без екранів", "лягти до 23:00"].concat(gymToday ? ["у залі — легкий день, без рекордів"] : []);
      h += `<button type="button" class="dy-night1${nightOpen ? " is-open" : ""}" data-dnight><svg><use href="#i-${N.kind === "siren" ? "siren" : "moon"}"/></svg><span><b>${N.kind === "siren" ? `Після тривоги${N.at ? ` о ${N.at}` : ""}` : N.at ? `Прокидався о ${N.at}` : "Неспокійна ніч"}</b>${N.parked && !N.dealt ? " · тривога чекає на розмову" : nightOpen ? "" : " · поради на день"}</span><i>${nightOpen ? "‹" : "›"}</i></button>
        ${nightOpen ? `<ul class="dy-tips dy-tips--night">${tips.map((x) => `<li>${x}</li>`).join("")}</ul>` : ""}`;
    }
    const cb = k === today() ? comeback() : null;
    const hd1 = k <= today() ? holdHTML(k) : "";
    h += hd1;
    if (cb && !(cb.today && hd1)) h += `<div class="dy-ret"><span class="dy-ret__t">Повернення на курс</span><span class="dy-ret__pips">${[1, 2, 3, 4, 5, 6, 7].map((i) => `<i class="${i <= cb.n ? "is-on" : ""}"></i>`).join("")}</span>
      <span class="dy-ret__s">${cb.today ? "після зриву: 7 чистих діб — і корабель знову на курсі. Перша доба — завтра" : `${(() => { const y = holdOf(add(k, -1)); return y && y.st === "won" ? `Учора решту втримано: +${y.pay[0]} досвіду · +${y.pay[1]} ${CRED(y.pay[1])}. Д` : "д"; })()}оба ${cb.n + 1} з 7 без зривів · +3 досвіду щодня · на 7-й — медаль «Друге дихання»`}</span></div>`;
    /* справа «зал» на цей день; якщо відкрита лише кардіо — картка каже про кардіо, а не про план силового дня (і кнопка веде туди ж) */
    const gymLeft = ({ t, r }) => isGym(t) && !isWin(stOf(t, r, k)) && stOf(t, r, k) !== "moved" && stOf(t, r, k) !== "cancel";
    const gymT = its.find((x) => gymLeft(x) && !CARDIO_RE.test(x.t.t || "")) || its.find(gymLeft);
    const cdLast = gymT && CARDIO_RE.test(gymT.t.t || "") ? Object.keys(GYM.cd || {}).filter((x) => x < k && GYM.cd[x] && (GYM.cd[x].iv || []).length).sort().pop() : null;
    const adv = !gymT || k < today() ? null : CARDIO_RE.test(gymT.t.t || "")
      ? { arm: 1, line: k === today() ? "Кардіо сьогодні" : `Кардіо — ${human(k)}`, sub: cdLast ? `минулого разу (${human(cdLast)}) — ${cardioTxt(GYM.cd[cdLast])}` : "інтервали й режим — у таблиці" }
      : armAdvice(k) || gymAdvice(k);
    if (adv && adv.arm) {                         // зал — один рядок із кнопкою; деталі — в таблиці й Спортвідсіку
      h += `<button type="button" class="dy-gym1" data-dgymgo="${gymT.t.id}"><svg><use href="#i-swords"/></svg><span><b>${esc(adv.line)}</b>${adv.sub ? `<em>${esc(adv.sub)}</em>` : ""}</span><i>${k === today() ? "Почати ›" : "›"}</i></button>`;
    } else if (adv) { adv.giver = alive(adv.giver); const K = whoOf(adv.giver);
      h += `<div class="md md--voice dy-adv"><div class="md__fig"${K && K.art ? ` data-card="${adv.giver}"` : ""}>${K && K.art ? `<img class="md__img" src="${esc(K.art)}" alt="">` : ""}</div><div class="md__txt"><div class="md__who">${esc(K ? K.name : "")} · порада на зал</div><p class="md__say">${esc(adv.head)}</p>${adv.tips.length ? `<ul class="dy-tips">${adv.tips.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}</div></div>`; }
    const segA = h; h = "";
    if (k === today() && TAB() === "day" && newsLines().length && !wordSeen()) { S.heard = S.heard || {}; S.heard["word:" + dropDay()] = today(); saveS(); }
    const fails = k === today() ? Q.list.filter(canBreath) : [];
    if (fails.length) live.push(...fails);
    const segN = k === today() ? newsHTML() : "";
    /* квести згортаються: у згорнутому — одна смуга з рідкостями («рідкісні 2 · легендарний 1»), розгорнув — звичні банери */
    const qOpen = qOpenNow(), RQ = ["sing", "myth", "legend", "rare"], RQN = { sing: "сингулярн", myth: "міфічн", legend: "легендарн", rare: "рідкісн" };
    const qSum = RQ.map((r) => [r, live.filter((q) => q.rar === r && q.st === "active").length]).filter(([, n]) => n).map(([r, n]) => `<span class="dy-qs1__r rar-${r}"><i></i><u>${RQN[r]}${n > 1 ? "і" : "ий"}</u> ${n}</span>`).join("");
    const qDoneN = live.filter((q) => q.st === "done").length, qFail = live.filter((q) => q.st === "fail").length;
    const segQ = (k === today() ? teaserHTML("day") : "") + (live.length ? `<section class="dy-sec dy-qsec${qOpen ? " is-open" : ""}"><button type="button" class="dy-qs1" data-dqtog><span class="gl-sec__kind">Місії</span>${qSum}${qDoneN ? `<span class="dy-qs1__r">✓ ${qDoneN}</span>` : ""}${qFail ? `<span class="dy-qs1__r">друге дихання ${qFail}</span>` : ""}<i>${qOpen ? "‹" : "›"}</i></button>${qOpen ? `<ul class="dy-qs">${live.map(questHTML).join("")}</ul>` : ""}</section>` : "");
    h += `<section class="dy-sec dy-tasks"><div class="gl-sec__head"><span class="gl-sec__kind">${k === today() ? "Справи дня" : k < today() ? "Того дня" : "Заплановано"}</span><span class="gl-sec__meta">${allN ? `${doneN}/${allN}` : ""}</span></div>`;
    if (!its.length) h += `<p class="gl-empty">${k < today() ? "Того дня справ не було." : "Справ на цей день немає."}</p>`;
    h += `<ul class="dy-list">${open.map(({ t, r }) => rowHTML(t, r, k)).join("")}</ul>`;
    if (shut.length) h += `<ul class="dy-list dy-list--shut">${shut.map(({ t, r }) => rowHTML(t, r, k)).join("")}</ul>`;
    h += `<button class="gl-new" type="button" data-dnew="1"><svg><use href="#i-plus"/></svg>Нова ціль</button></section>`;
    if (dayXP) h += `<button type="button" class="dy-sum" data-dxp="${k}">${k === today() ? "За сьогодні" : "За день"}: ${(() => { const g = dayGold(k); return g ? `${coinXs()}<b>+${fmtN(g)}</b> ${CRED(g)} · ` : ""; })()}<b>+${fmtN(dayXP)}</b> досвіду${perfect(k) ? " · чистий день" : ""} <span class="dy-sum__more">за що ›</span></button>`;
    if (k === today() && !bad.length) h += `<button type="button" class="dy-watch-ok" data-dwatch="1">сторож: усе на місці</button>`;
    patch(box, [segR, segA + segN, segQ, h]); teaserDots();          // квести — над справами (компактно), справи — одразу під ними
  }
  /* екран дня — чотири шматки (звання, день, квести, справи); оновлюється лише те, що змінилось:
     перемикання дня не перебудовує квести з портретами — на iPhone це найдорожче */
  const segs = [];
  function patch(box, parts) {
    if (box.dataset.seg !== "4" || box.children.length !== parts.length) { box.innerHTML = parts.map(() => "<div></div>").join(""); box.dataset.seg = "4"; segs.length = 0; }
    parts.forEach((html, i) => { if (segs[i] !== html) { box.children[i].innerHTML = html; segs[i] = html; } });
  }

  /* ============================================================ ДІЇ ======== */
  /* зробити наперед: якщо ціль сьогодні не припадає — переїжджає на сьогодні виконаною (рахується одразу, і в привʼязаних цілях);
     якщо сьогодні вона й так є — майбутній день просто позначається виконаним наперед */
  function earlyDone(id, k) {
    const t = S.tasks[id], t0 = today(), r = rec(k, id), before = totalXP(); if (!t || k <= t0) return;
    if (r && (r.st === "done" || (r.st === "moved" && r.early))) {                    // скасувати «наперед»
      if (r.st === "moved") { if (r.to && r.to !== t0) return;      // 18.12: зроблено наперед іншого дня — той день уже закрито, не скасовуємо (інакше подвійний залік)
        setRec(t0, id, { from: null, st: null }); }
      setRec(k, id, { st: null, to: null, early: null }); buzz("light"); after(before); return;
    }
    if (items(t0).some((x) => x.t.id === id)) setRec(k, id, { st: "done", early: t0 });
    else { setRec(k, id, { st: "moved", to: t0, early: 1 }); setRec(t0, id, { from: k, st: isGym(t) || srcOf(t) === "journal" ? null : "done" }); }
    fx("yes"); buzz("medium"); after(before);
    if (isGym(t) && !(rec(t0, id) || {}).st) setTimeout(() => openSheet("gym", id, t0), 400);   // тренування — запис і «Готово» вже сьогодні
  }
  /* 1.01.2027: справу цього дня вже зараховано іншим днем (ревю місяця — листом 31-го, зал — раніше за розклад). Другий дотик давав подвійний залік і ламав екран дня */
  const paidOn = (id, k) => { const t = S.tasks[id], r = rec(k, id); return t && r && r.st === "moved" && r.to && isWin(stOf(t, rec(r.to, id), r.to)) ? r.to : null; };
  function mark(id, k) {
    const t = S.tasks[id]; if (!t) return;
    if (k > today()) { earlyDone(id, k); return; }
    if (isGym(t) && k <= today()) { openSheet("gym", id, k); return; }           // тренування закривається кнопкою «Готово» в записі
    if (srcOf(t) === "journal" && k <= today()) { openJournal(k); return; }       // доповідь закриває ціль сама
    const pd = paidOn(id, k); if (pd) { buzz("light"); toast(`Уже зараховано <b>${human(pd)}</b> — удруге не треба`); return; }
    const before = totalXP(), r = rec(k, id), st = stOf(t, r, k);
    if (st === "done" || st === "fix") { setRec(k, id, { st: null, note: null }); buzz("light"); }
    else { setRec(k, id, Object.assign({ st: "done" }, r && r.early ? { early: null } : null)); fx("yes"); buzz("medium"); if (isGym(t)) setTimeout(() => openSheet("gym", id, k), 500); }
    after(before);
  }
  function plus(id, k, n) {
    const t = S.tasks[id]; if (!t) return;
    const before = totalXP(), r = rec(k, id) || {};
    const cur = Math.max(0, (r.cur || 0) + (n == null ? (t.step || 1) : n));
    setRec(k, id, { cur });
    if (t.target && cur >= t.target && (r.cur || 0) < t.target) { fx("yes"); buzz("medium"); } else buzz("light");
    after(before);
  }
  function qDone(id) {
    const q = Q.list.find((x) => x.id === id); if (!q || q.st !== "active" || (q.hold && today() <= q.until)) return;
    const before = totalXP(); q.st = "done"; q.end = today(); q.at = Date.now(); saveQ();
    fx("date"); buzz("heavy"); after(before); doneScene(q);
  }
  function qPlus(id, n) {
    const q = Q.list.find((x) => x.id === id); if (!q || q.st !== "active") return;
    q.cur = Math.max(0, (q.cur || 0) + (n == null ? 1 : n)); q.at = Date.now();
    if (q.target && q.cur >= q.target) return qDone(id);
    saveQ(); buzz("light"); render();
  }

  /* ---------------------------------------------------------- шторка ------ */
  let sh = null;                               // { mode, id, k }
  function sheetEl() {
    let el = $("dSheet"); if (el) return el;
    el = document.createElement("div"); el.className = "sheet dsheet"; el.id = "dSheet"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true");
    document.body.appendChild(el);
    el.addEventListener("click", onSheet);
    el.addEventListener("change", onSheetChange);
    const A = API(); if (A.dragDismiss) A.dragDismiss(el, { target: () => el, close: closeSheet, follow: A.scrimFollow,
      scroller: () => el, can: (e) => !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) });
    return el;
  }
  document.addEventListener("click", (e) => { const a = e.target.closest && e.target.closest("[data-ach]"); if (a && !a.closest(".dsheet, .sheet")) { const sa = LS.get("ordo.k.achSeen", {}) || {}; if (!sa[a.dataset.ach]) { sa[a.dataset.ach] = 1; LS.set("ordo.k.achSeen", sa); a.classList.remove("is-new"); } openSheet("ach", a.dataset.ach); }
    const r = e.target.closest && e.target.closest("[data-rank]"); if (r && !r.closest(".dsheet, .sheet")) openSheet("rank", +r.dataset.rank); });
  function openSheet(mode, id, k) {
    sheetEl().onclick = null;
    sh = { mode, id, k: k || view || today(), draft: null };
    if (mode === "edit") { const t = id && S.tasks[id]; sh.draft = t ? JSON.parse(JSON.stringify(t)) : { t: "", type: "do", diff: "rare", rep: { f: "none" }, start: sh.k, time: "" }; }
    renderSheet();
    fx("open"); buzz("light");
    const sc = $("scrim"); if (sc) sc.classList.add("open");
    requestAnimationFrame(() => sheetEl().classList.add("open"));
  }
  const mealBack = () => { if (!sh || sh.mode !== "journal" || !sh.edit || sh.mealWas === undefined) return; const J = S.journal[sh.k], w = sh.mealWas; if (!J || ((J.meal || null) === w.meal && J.food === w.food)) return;
    J.meal = w.meal; if (w.food == null) delete J.food; else J.food = w.food; saveS(); };
  function closeSheet() {
    gyFlush(); jFlush(); clearInterval(nbTimer);
    if (sh && sh.mode === "night") { const N = S.night[sh.k]; if (N && !N.done) { N.done = 1; saveS(); } }
    mealBack();     // трапезу в уже відданій доповіді міняє лише «Зберегти доповнення»
    const wasGym = sh && sh.mode === "gym";
    const el = $("dSheet"); if (el) el.classList.remove("open");
    if (!document.querySelector(".sheet.open, .confirm.open")) { const sc = $("scrim"); if (sc) sc.classList.remove("open"); }
    sh = null;
    if (wasGym) render();                         // «✎ запис триває» у списку
  }
  const REPS = [["none", "Ніколи"], ["day", "Щодня"], ["wd", "У будні"], ["we", "У вихідні"], ["week", "Щотижня"], ["month", "Щомісяця"], ["mlast", "Останній день місяця"], ["year", "Щороку"]];
  function renderSheet() {
    const el = sheetEl(); if (!sh) return;
    let h = `<div class="sheet__grip"></div>`;
    if (sh.mode === "edit") {
      const d = sh.draft, r = d.rep || { f: "none" };
      h += `<div class="gs-kicker">${sh.id ? "Правити ціль" : "Нова ціль дня"}</div>
        <input class="dy-in dy-in--t" id="dsT" type="text" placeholder="Що зробити?" value="${esc(d.t)}" autocomplete="off">
        <div class="dy-f"><label>Тип</label><div class="dy-chips" data-dk="type">
          <button type="button" data-dv="do" class="${d.type !== "count" ? "is-on" : ""}">Зробити</button>
          <button type="button" data-dv="count" class="${d.type === "count" ? "is-on" : ""}">Число</button></div></div>
        ${d.type === "count" ? `<div class="dy-f dy-f--row"><label>Мета</label><input class="dy-in dy-in--n" id="dsN" inputmode="decimal" value="${d.target || ""}" placeholder="10 000"><input class="dy-in dy-in--u" id="dsU" value="${esc(d.unit || "")}" placeholder="кроків"></div>
          <div class="dy-f dy-f--row"><label>Крок «+»</label><input class="dy-in dy-in--n" id="dsP" inputmode="decimal" value="${d.step || 1}"></div>` : ""}
        <div class="dy-f"><label>Повтор</label><div class="dy-chips dy-chips--wrap" data-dk="rep">${REPS.map(([v, n]) => `<button type="button" data-dv="${v}" class="${r.f === v ? "is-on" : ""}">${n}</button>`).join("")}</div></div>
        ${r.f === "week" ? `<div class="dy-f"><label>Дні</label><div class="dy-chips dy-chips--days" data-dk="days">${[1, 2, 3, 4, 5, 6, 7].map((i) => `<button type="button" data-dv="${i}" class="${(r.days && r.days.length ? r.days : [wd(d.start)]).includes(i) ? "is-on" : ""}">${WD[i]}</button>`).join("")}</div></div>` : ""}
        ${["day", "week", "month"].includes(r.f) ? `<div class="dy-f dy-f--row"><label>Кожні</label><input class="dy-in dy-in--n" id="dsE" inputmode="numeric" value="${r.n || 1}"><span class="dy-unit">${r.f === "day" ? "дн." : r.f === "week" ? "тиж." : "міс."}</span></div>` : ""}
        <div class="dy-f dy-f--row"><label>${r.f === "none" ? "Дата" : "Починаючи з"}</label><input class="dy-in" id="dsD" type="date" value="${d.start}"></div>
        ${r.f !== "none" ? `<div class="dy-f dy-f--row"><label>До</label><input class="dy-in" id="dsF" type="date" value="${d.end || ""}" min="${d.start}"><span class="dy-unit">${d.end ? `останній раз — ${human(d.end)}` : "порожньо — без кінця"}</span></div>` : ""}
        <div class="dy-f dy-f--row"><label>Час</label><input class="dy-in" id="dsH" type="time" value="${d.time || ""}"></div>
        <div class="dy-f"><label>Нотатка</label><textarea class="dy-in dy-in--note" id="dsO" rows="2" placeholder="деталі, норма, що саме">${esc(d.notes || "")}</textarea></div>
        <div class="dy-f"><label>Рідкість</label><div class="dy-chips dy-chips--wrap dy-rar" data-dk="diff">${Object.keys(ECON.task).filter((v) => v !== "sing" || rarOf(d) === "sing").map((v) => `<button type="button" data-dv="${v}" class="rar-${v}${rarOf(d) === v ? " is-on" : ""}">${RARN[v]} · ${ECON.task[v][0]} досв · ${ECON.task[v][1]} кр</button>`).join("")}</div>${lawNote(d, sh.id && S.tasks[sh.id])}</div>
        <div class="dy-f"><label>Дані</label><div class="dy-chips dy-chips--wrap" data-dk="src">${Object.keys(SRC).map((v) => `<button type="button" data-dv="${v}" class="${srcOf(d) === v ? "is-on" : ""}">${SRC[v]}</button>`).join("")}</div></div>
        <p class="dy-note dy-note--src">${{ "": "Відмічаєш сам.", steps: "Кроки зі «Здоровʼя» підтягуються самі.", poker: "Роздачі з HM3 підтягуються самі (з компа, через рандомайзер).", mind: "Відмічається сама, щойно за день у фокусі «Усвідомленість» набереться 10 хв (сесії сумуються).", journal: "Відмічається сама, щойно віддаси доповідь дня.", app: (d.app && d.app.lim ? "Зараховується наступного дня, якщо за день у програмі пробув не більше ліміту." : "Зараховується сама, щойно за день набереться потрібний час у програмі.") + (byScr((d.app && d.app.n) || "", today()) ? " Час береться з Екранного часу: його шле команда «Стала час», щойно закриваєш програму." : ` Потрібні дві автоматизації (event_type health): «Відкрито» шле <b>app: ${esc((d.app && d.app.n) || "назва")}</b>, <b>ev: open</b>, <b>prevOpenAt</b> і <b>prevCloseAt</b> з файлів на телефоні й записує час відкриття у файл; «Закрито» записує час закриття у файл і шле <b>ev: close</b> з <b>openAt</b>. Так сесія спарюється точно, навіть якщо одна з подій не дійшла. «Число» — хвилини за день.`), weight: "Відмічається сама, щойно в «Здоровʼї» є зважування за день.", bank: "Зараховується сама, якщо за день витрати в категоріях не перевищили ліміт (за випискою)." }[srcOf(d)]}</p>
        ${srcOf(d) === "app" ? `<div class="dy-f dy-f--row"><label>Програма</label><input class="dy-in" id="dsAN" value="${esc(appOf(d).n)}" placeholder="duolingo, youtube, reading…" autocomplete="off" autocapitalize="off"></div>
          <div class="dy-f"><label>Скільки</label><div class="dy-chips" data-dk="alim"><button type="button" data-dv="" class="${appOf(d).lim ? "" : "is-on"}">щонайменше</button><button type="button" data-dv="1" class="${appOf(d).lim ? "is-on" : ""}">не більше</button></div></div>
          ${d.type === "count" ? "" : `<div class="dy-f dy-f--row"><label>Хвилин</label><input class="dy-in dy-in--n" id="dsAM" inputmode="numeric" value="${appOf(d).min}"><span class="dy-unit">${appOf(d).lim ? "на день, 0 — не відкривати" : "на день"}</span></div>`}` : ""}
        ${srcOf(d) === "bank" ? `<div class="dy-f"><label>Категорії</label><div class="dy-chips dy-chips--wrap" data-dk="bcat">${Object.entries(T() ? T().cats() : {}).filter(([c]) => c !== "own").map(([c, n]) => `<button type="button" data-dv="${c}" class="${(d.bank && d.bank.cats || []).includes(c) ? "is-on" : ""}">${esc(n)}</button>`).join("") || `<span class="dy-note">чекаю першу виписку банку</span>`}</div></div>
          <div class="dy-f dy-f--row"><label>Ліміт на день</label><input class="dy-in dy-in--n" id="dsBL" inputmode="decimal" value="${d.bank && d.bank.limit ? d.bank.limit / 100 : 0}"><span class="dy-unit">грн · 0 — без витрат</span></div>` : ""}
        <div class="dy-f"><label>Позначки</label><div class="dy-chips" data-dk="flags">
          <button type="button" data-dv="gym" class="${isGym(d) ? "is-on" : ""}">тренування</button></div></div>
        <button class="btn btn--gold" type="button" data-ds="save">${sh.id ? "Зберегти" : "Додати"}</button>
        ${sh.id ? `<button class="btn btn--reset" type="button" data-ds="del">Видалити справу</button>` : ""}
        <button class="btn btn--ghost" type="button" data-ds="close">Скасувати</button>`;
    } else if (sh.mode === "item") {
      const t = S.tasks[sh.id]; if (!t) { closeSheet(); return; }
      const k = sh.k, r = rec(k, t.id), st = stOf(t, r, k), fut = k > today(), cnt = t.type === "count";
      const xp = xpTask(t, r || {}, k), ch = chainBefore(t, k);
      h += `<div class="gs-kicker">${rel(k)}, ${human(k)}</div><div class="sheet__title dy-sht">${esc(t.t)}</div>
        <div class="sheet__stat">${[repText(t), t.time, RARN[rarOf(t)] + " · " + ECON.task[rarOf(t)][0] + " досв"].filter(Boolean).join(" · ")}${ch ? ` · поспіль ${ch}` : ""}</div>
        ${t.notes ? `<p class="dy-note dy-note--t">${esc(t.notes)}</p>` : ""}
        ${t.link === "goals" ? `<button type="button" class="btn btn--line" data-ds="goals">Відкрити Цілі</button>` : ""}`;
      /* 2.12.2026: уже зроблений перенос — можна позначити «причина не від мене» (тоді не рахується в ліміт переносів) */
      { const sk = r && r.st === "moved" ? k : r && r.from ? r.from : null, sr = sk ? rec(sk, t.id) : null;
        if (sr && extMatters(sk, sr)) { sh.extK = sk;
          h += `<label class="dy-ext"><input type="checkbox" id="dsExt2"${sr.ext ? " checked" : ""}><span>Перенос ${sk === k ? "" : `з ${human(sk)} `}— причина не від мене</span></label>`; } }
      if (isRead(t) && !fut) h += bookBlock(k);
      if (cnt) h += `<div class="dy-f dy-f--row dy-f--cur"><label>Зараз</label><input class="dy-in dy-in--n" id="dsC" inputmode="decimal" value="${(r && r.cur) || 0}"><span class="dy-unit">/ ${fmtN(t.target)} ${esc(t.unit || "")}</span></div>`;
      const pd = !fut && paidOn(t.id, k);
      if (pd) h += `<p class="dy-note">Уже зараховано ${human(pd)} — удруге відмічати не треба.</p>`;
      else if (!fut) {
        h += `<div class="dy-acts">`;
        if (cnt) h += `<button type="button" class="btn btn--gold" data-ds="cur">Записати</button>`;
        else h += st === "done" || st === "fix" ? `<button type="button" class="btn btn--line" data-ds="undo">Зняти відмітку</button>` : `<button type="button" class="btn btn--gold" data-ds="done">Виконано</button>`;
        h += `<button type="button" class="btn btn--line" data-ds="fixq">З поправкою</button></div>`;
      } else {
        const early = r && (r.early || (r.st === "moved" && r.early)), locked = early && r.st === "moved" && r.to && r.to !== today();
        h += locked ? `<p class="dy-note">Зроблено наперед ${human(r.to)} — той день уже зараховано.</p>` : `<div class="dy-acts"><button type="button" class="btn ${early ? "btn--line" : "btn--gold"}" data-ds="early">${early ? "Скасувати «наперед»" : "Зробити наперед"}</button></div>
          ${early ? "" : `<p class="dy-note">${items(today()).some((x) => x.t.id === t.id) ? "Сьогодні ця ціль теж є — цей день позначиться виконаним наперед." : "Ціль переїде на сьогодні виконаною — і одразу зарахується, зокрема в привʼязаних цілях місяця й року."}</p>`}`;
      }
      h += `<div class="dy-acts dy-acts--3"><button type="button" class="btn btn--ghost" data-ds="move">Перенести</button>
        <button type="button" class="btn btn--ghost" data-ds="${st === "cancel" ? "uncancel" : "cancel"}">${st === "cancel" ? "Повернути" : "Скасувати"}</button>
        <button type="button" class="btn btn--ghost" data-ds="edit">Правити</button></div>`;
      if (isGym(t) && !fut) h += `<button type="button" class="btn btn--line" data-ds="gym">Запис тренування</button>`;
      if (xp) h += `<p class="dy-note">За цю справу: +${xp} досвіду${ch ? ` (серія ${ch} дає +${Math.round(Math.min(0.3, ch * 0.03) * 100)}%)` : ""}</p>`;
      if (r && r.note) h += `<p class="dy-note">Поправка: ${esc(r.note)}</p>`;
    } else if (sh.mode === "sleep") {                  // сон — чотири рядки зі стрілками (‹ ›), час можна й тапнути; вдень — ще «досипав»
      const t0 = today(), sl = S.sleep[t0] || {}, hd = hDay(t0) || {}, N = S.night[t0];
      const now5 = (() => { const d = new Date(); return `${p2(d.getHours())}:${p2(Math.floor(d.getMinutes() / 5) * 5)}`; })();
      const F = focusSleep(t0);                      // фокус «Сон»: відрізки ночі підставляються самі (ручне, вже записане, — головніше)
      if (sh.bed == null) sh.bed = sl.bed || (F && F.bed ? clock(F.bed) : "") || hhmm(hd.bed) || "23:00";
      if (sh.wakeV == null) sh.wakeV = sl.wake || (F && F.wake ? clock(F.wake) : "") || (S.wake[t0] && S.wake[t0] >= "05:00" ? S.wake[t0] : "") || hhmm(hd.wake) || now5;     // перше відкриття о 3-й ночі — не підйом
      if (sh.awake == null) { const w = sl.gap != null ? sl.gap : F && F.segs.length > 1 ? F.gap : N && N.at && N.end ? span(N.at, N.end) : N && N.at ? 30 : 0; sh.awake = F && sl.gap == null && F.segs.length > 1 ? w : Math.round(w / 15) * 15; }   // з фокуса — точно, до хвилини
      if (sh.nap == null) sh.nap = sl.nap || (F && F.nap) || 0;
      if (sh.siren == null) sh.siren = sl.siren != null ? !!sl.siren : !!(N && N.kind === "siren");
      if (sh.dream == null) sh.dream = sl.dream || "";
      const morning = !sl.at || sl.skip || sl.reset, tot = slTotal(sh), dur = (m) => (m ? hm(m).replace(" 00 хв", "") : "ні");
      const row = (f, label, val, timeIn) => `<div class="sl-st"><span>${label}</span><button type="button" data-ds="slst" data-f="${f}" data-d="-1" aria-label="менше">‹</button>
        ${timeIn ? `<label class="sl-val"><b>${val}</b><input type="time" data-slt="${f}" value="${val}"></label>` : `<b class="sl-val">${val}</b>`}<button type="button" data-ds="slst" data-f="${f}" data-d="1" aria-label="більше">›</button></div>`;
      const chip = (v, n, on) => `<button type="button" data-dv="${v}" class="${on ? "is-on" : ""}">${n}</button>`;
      h += `<div class="gs-kicker">Сон · ніч на ${human(t0)}</div><div class="sheet__title dy-sht">${morning ? "Доброго ранку. Як спав?" : "Сон — поправити"}</div>
        ${F ? `<p class="sl-focus"><svg><use href="#i-moon"/></svg>фокус «Сон»: <b>${esc(F.txt || "—")}</b>${F.open ? `<br><em>ще увімкнений — вимкни, коли встанеш; «Встав» поки — зараз</em>` : F.segs.length > 1 ? `<br><em>перерви між відрізками — «Не спав уночі»</em>` : ""}${F.nap ? `<br><em>удень — ${hm(F.nap)}</em>` : ""}</p>` : ""}
        <div class="sl-sts">${row("bed", "Ліг", sh.bed, 1)}${row("wakeV", "Встав", sh.wakeV, 1)}${row("awake", "Не спав уночі", dur(sh.awake))}${!morning ? row("nap", "Досипав", dur(sh.nap)) : ""}</div>
        <div class="dy-chips sl-feel" data-dk="q">${[["3", "бадьоро"], ["2", "нормально"], ["1.5", "так собі"], ["1", "розбитий"]].map(([v, n]) => chip(v, n, String(sh.q || sl.q || "") === v)).join("")}</div>
        <div class="sl-q--row"><button type="button" class="sl-tog${sh.siren ? " is-on" : ""}" data-dv="siren" data-dk="sltog"><svg><use href="#i-siren"/></svg><span>тривога</span></button>
          <div class="dy-chips" data-dk="dream">${[["vivid", "сни"], ["bad", "кошмар"]].map(([v, n]) => chip(v, n, sh.dream === v)).join("")}</div></div>
        <p class="sl-total">${tot ? `сон <b>${hm(tot)}</b>` : ""}</p>
        <button class="btn btn--gold" type="button" data-ds="slsave">Записати</button>${morning ? `<button class="btn btn--ghost" type="button" data-ds="slskip">Не зараз</button>` : `<button class="btn btn--ghost" type="button" data-ds="close">Закрити</button>`}`;
    } else if (sh.mode === "gym") {
      const t = S.tasks[sh.id], wk = wKey(sh.k, sh.id), w = GYM.w[wk] || {}, r = rec(sh.k, sh.id), done = !!(t && isWin(stOf(t, r, sh.k)));
      const lift = !!(t && isLift(t)) || !!GYM.log[sh.k];
      h += `<div class="gs-kicker">Тренування · ${rel(sh.k)}, ${human(sh.k)}</div><div class="sheet__title dy-sht">${esc(t ? t.t : "Тренування")}</div>`;
      if (sh.fin) {
        h += gymSummary(sh.k, sh.before);
        h += `<p class="dy-note dy-note--t">Записано. Спортвідсік уже оновив ваги й план; уночі Каллі й Кофі розберуть тренування.${(w.text || "").trim() ? " Звіт у журналі." : ""}</p>
          ${(w.text || "").trim() ? `<div class="gy-report">${esc(w.text.trim()).replace(/\n/g, "<br>")}</div>` : ""}
          <button class="btn btn--gold" type="button" data-ds="gcopy">Скопіювати для тренера</button><button class="btn btn--ghost" type="button" data-ds="close">Закрити</button>`;
      } else {
        const R = window.ORDO_ARM, tableOn = lift && (sh.table || GYM.log[sh.k] || (R && (D().ARMORY || {}).ex));
        if (tableOn && !sh.gym && GYM.draft && GYM.draft.k === sh.k && GYM.draft.id === sh.id && !GYM.log[sh.k]) { sh.gym = JSON.parse(JSON.stringify({ ex: GYM.draft.ex, note: GYM.draft.note || "" })); sh.gymTpl = ""; }     // незавершене тренування — продовжуємо
        if (tableOn && !sh.gym) {
          const ex = GYM.log[sh.k], ss = sessions().filter((x) => x.k < sh.k && x.ex.length), adv = gymAdvice(sh.k);
          if (!ex && !sh.plan && R && R.planTable) sh.plan = R.planTable();     // план Спортвідсіку
          const tpl = ex ? ex : sh.plan && sh.plan.length ? { ex: sh.plan.map((e) => ({ n: e.n, sets: e.sets.map((x) => ({ r: x.r, w: x.w })) })) } : { ex: (adv && ss.length ? ss[ss.length - 1].ex : [{ n: "", sets: [{}] }]).map((e) => ({ n: e.n, sets: (e.sets || [{}]).map((x) => ({ r: x.r == null ? null : x.r, w: x.w == null ? null : x.w })) })) };
          sh.gym = JSON.parse(JSON.stringify({ ex: tpl.ex, note: tpl.note || "" })); sh.gymTpl = gymSig(sh.gym);
        }
        if (tableOn && sh.pick != null) {                                         // вибір вправи зі списку Спортвідсіку
          const cat = R && R.catalog ? R.catalog() : [], G = Object.assign({}, (D().ARMORY || {}).groups || {}, { other: "Інші" }), cur = sh.pick === "new" ? null : (sh.gym.ex[sh.pick] || {}).n;
          const inPlan = new Set(sh.gym.ex.map((e) => (e.n || "").toLowerCase()));
          h += `<div class="gs-h">${sh.pick === "new" ? "Додати вправу" : "Замінити вправу"}</div>`;
          Object.keys(G).forEach((g) => { const L = cat.filter((e) => e.g === g); if (!L.length) return;
            h += `<div class="gy-pg">${esc(G[g])}</div><div class="gy-pick">${L.map((e) => `<button type="button" data-ds="gpickx" data-n="${esc(e.n)}" class="${cur === e.n ? "is-on" : inPlan.has(e.n.toLowerCase()) ? "is-in" : ""}">${esc(e.n)}<em>${e.day === "*" ? "" : e.day}</em></button>`).join("")}</div>`; });
          h += `<div class="gy-own"><input class="dy-in" id="gyOwn" placeholder="Своя вправа"><button type="button" class="btn btn--line" data-ds="gpickown">Додати</button></div>
            <button type="button" class="btn btn--ghost" data-ds="gpickno">Назад до таблиці</button>`;
        } else if (tableOn) {
          const P = R && R.plan && sh.k === today() ? R.plan() : null, g = sh.gym;
          if (g.custom) h += `<div class="gy-head"><b>Довільний день</b><span>вправа за вправою — що робиш сьогодні</span><button type="button" class="gy-alt" data-ds="gplan">← план Спортвідсіку</button></div>`;
          else if (P && P.k === sh.k && !GYM.log[sh.k]) h += `<div class="gy-head"><b>День ${P.type}</b><span>${esc(P.label)}</span>${P.note ? `<p class="ar-note">${esc(P.note)}</p>` : ""}${P.warn.map((w) => `<p class="ar-warn">${esc(w)}</p>`).join("")}${P.soft && !P.strong ? `<button type="button" class="btn btn--line gy-strong" data-ds="gstrong">💪 Сила є — ${P.home ? "усі три кола" : "звичайні ваги"} · +50 % досвіду за зал</button>` : P.strong ? `<p class="ar-warn ar-warn--ok">💪 Сила є — ${P.home ? "усі три кола" : "звичайні ваги"}, +50 % досвіду за зал. <button type="button" class="gy-alt" data-ds="gweak">скасувати</button></p>` : ""}${!g.ex.some((e) => e.sets.some((x) => x.d)) ? `<button type="button" class="gy-alt" data-ds="gcustom">Довільний день — свої вправи</button>` : ""}</div>`;
          else if (!GYM.log[sh.k] && !g.ex.some((e) => e.sets.some((x) => x.d))) h += `<div class="gy-head"><button type="button" class="gy-alt" data-ds="gcustom">Довільний день — свої вправи</button></div>`;
          h += `<ol class="gy-how"><li>${P && P.home && P.k === sh.k && !g.custom ? "Роби колами: підхід 1 кожної вправи, тоді підхід 2. Повтори вже стоять." : "Роби вправи по черзі — підходи, повтори й вага вже стоять (повтори × кг)."}</li><li>Зробив підхід — тап на його номер: ✓. Усі підходи ✓ — вправа згортається.</li><li>Зробив інакше — виправ число. Менше підходів — «− підхід». Не робив — ×. Інша вправа — тап на назву, порядок — ↑ ↓.</li><li>Наприкінці — «Готово». Писати текст не обовʼязково.</li></ol>`;
          const lastTxt = (n) => { const e = R && R.catalog ? R.catalog().find((x) => x.n.toLowerCase() === (n || "").toLowerCase()) : null; if (!e) return ""; const st = R.stats(e).last, was = st ? `минулого: ${e.plan && !st.w ? "" : `${fmtN(st.w)}${e.inv ? " кг компенс." : e.per ? " кг/стор" : " кг"} · `}${st.reps.join("/")}` : ""; return [e.tip, was].filter(Boolean).join(" · "); };
          const exDone = (e) => e.sets.length && e.sets.every((x) => x.d), doneN = g.ex.filter(exDone).length;
          if (g.ex.some((e) => e.sets.some((x) => x.d))) h += `<div class="gy-prog"><div class="gl-bar"><i style="width:${Math.round((doneN / Math.max(1, g.ex.length)) * 100)}%"></i></div><span>${doneN} з ${g.ex.length} вправ</span></div>`;
          h += g.ex.map((e, i) => `<div class="gy-ex${exDone(e) && !e.open ? " is-done" : ""}" data-i="${i}"><div class="gy-ex__h"><input type="hidden" class="gy-n" value="${esc(e.n)}"><button type="button" class="gy-name" data-ds="${exDone(e) && !e.open ? "gopen" : "gpick"}" data-i="${i}">${exDone(e) ? "✓ " : ""}${e.n ? esc(e.n) : "Обрати вправу"}<small>${exDone(e) && !e.open ? esc(e.sets.map((x) => `${x.r || "?"}×${x.w == null ? "" : fmtN(x.w)}`).join(" · ")) : esc(lastTxt(e.n))}</small></button>
              <span class="gy-mv">${i > 0 ? `<button type="button" data-ds="gup" data-i="${i}" aria-label="Вище">↑</button>` : ""}${i < g.ex.length - 1 ? `<button type="button" data-ds="gdown" data-i="${i}" aria-label="Нижче">↓</button>` : ""}</span><button type="button" class="gy-x" data-ds="gdel" data-i="${i}" aria-label="Прибрати">×</button></div>
            <div class="gy-sets">${e.sets.map((x, j) => `<span class="gy-set${x.d ? " is-d" : ""}"><button type="button" class="gy-no" data-ds="gchk" data-i="${i}" data-j="${j}" aria-label="Підхід ${j + 1} зроблено">${x.d ? "✓" : j + 1}</button><input class="dy-in gy-r" inputmode="numeric" placeholder="повт" value="${x.r == null ? "" : x.r}"><i>×</i><input class="dy-in gy-w" inputmode="decimal" placeholder="кг" value="${x.w == null ? "" : x.w}"></span>`).join("")}
            <button type="button" class="gy-plus" data-ds="gset" data-i="${i}">+ підхід</button>${e.sets.length > 1 ? `<button type="button" class="gy-plus gy-minus" data-ds="gunset" data-i="${i}">− підхід</button>` : ""}</div></div>`).join("") +
            `<button type="button" class="gl-new" data-ds="gpicknew"><svg><use href="#i-plus"/></svg>Вправа зі списку</button>
            <textarea class="dy-in dy-in--note" id="gyNote" rows="2" placeholder="Як пройшло (необовʼязково): самопочуття, що боліло, що вдалось">${esc(g.note || "")}</textarea>`;
        } else if (t && CARDIO_RE.test(t.t || "")) {
          if (!sh.cardio) sh.cardio = GYM.cd[sh.k] ? { n: GYM.cd[sh.k].n, iv: JSON.parse(JSON.stringify(GYM.cd[sh.k].iv)) } : lastCardio();
          const c = sh.cardio, tot = c.iv.reduce((a, x) => a + (x.m || 0), 0);
          if (S.loh && S.loh[sh.k]) h += `<p class="dy-note dy-loh-note">✋ Тривожний протокол: досить 10 хвилин легко — режим нижчий, ніж зазвичай.</p>`;
          h += `<div class="dy-f"><label>Вправа</label><input class="dy-in" id="cdN" value="${esc(c.n || "")}" placeholder="напр. Велик вдома"><div class="dy-chips dy-chips--wrap cd-names">${cardioNames().map((n) => `<button type="button" data-ds="cdname" data-n="${esc(n)}" class="${n === c.n ? "is-on" : ""}">${esc(n)}</button>`).join("")}</div></div>
            <div class="cd-iv">${c.iv.map((x, i) => `<div class="cd-row"><span class="cd-no">${i + 1}</span><input class="dy-in cd-m" data-cvm="${i}" inputmode="numeric" value="${x.m == null ? "" : x.m}" placeholder="хв"><span>хв · режим</span><input class="dy-in cd-l" data-cvl="${i}" inputmode="numeric" value="${x.l == null ? "" : x.l}" placeholder="—">${c.iv.length > 1 ? `<button type="button" class="gy-x" data-ds="cddel" data-i="${i}" aria-label="Прибрати">×</button>` : ""}</div>`).join("")}</div>
            <button type="button" class="gy-plus" data-ds="cdadd">+ інтервал</button><p class="dy-note cd-tot">разом <b>${fmtN(tot)} хв</b></p>
            <textarea class="dy-in dy-in--note" id="gyText" rows="2" placeholder="Як пройшло (необовʼязково)">${esc(w.cnote || "")}</textarea>`;
        } else {
          h += `<p class="dy-note">Пиши по ходу: вправа, підходи, відчуття. Кожна літера зберігається сама — можна закривати й повертатися.</p>
          <textarea class="dy-in gy-text" id="gyText" rows="9" placeholder="напр.: велик 30 хв, режим 4">${esc(w.text || "")}</textarea>
          <div class="gy-saved" id="gySaved">${w.at ? `збережено о ${clock(w.at)}` : ""}</div>`;
          if (lift) h += `<button type="button" class="btn btn--ghost" data-ds="gtable">+ підходи таблицею (для порад на наступний зал)</button>`;
        }
        if (!(tableOn && sh.pick != null)) {
        h += done ? `<button class="btn btn--gold" type="button" data-ds="gdone">Зберегти</button><button class="btn btn--line" type="button" data-ds="gundo">Зняти відмітку</button>`
          : `<button class="btn btn--gold" type="button" data-ds="gdone">Готово — тренування завершено</button>`;
        h += `<button class="btn btn--line" type="button" data-ds="gcopy">Скопіювати для тренера</button>
          <div class="dy-acts"><button class="btn btn--ghost" type="button" data-ds="gmore">Перенести / правити</button><button class="btn btn--ghost" type="button" data-ds="close">Закрити</button></div>`;
        }
      }
    } else if (sh.mode === "loh") {
      const t0 = today(), cut = Object.values(S.tasks).filter((t) => occurs(t, t0)).map((t) => ver(t, t0)).map((t) => {
        if (t.type === "count" && t.target > 1) return `${esc(t.t)}: ${fmtN(t.target)} → <b>${fmtN(lohHalf(t.target))}</b>`;
        if (t.type !== "count" && t.src === "app" && t.app && !t.app.lim && t.app.min > 1) return `${esc(t.t)}: ${t.app.min} → <b>${Math.ceil(t.app.min / 2)} хв</b>`;
        return null; }).filter(Boolean);
      h += `<div class="gs-kicker">Протокол на сьогодні</div><div class="sheet__title dy-sht">✋ Тривожний протокол</div>
        <p class="dy-note">Хвороба, безсонна ніч, усе навалилось — корабель зменшує ношу дня, а не скасовує його.</p>
        <ul class="loh-list">${cut.length ? cut.slice(0, 8).map((x) => `<li>${x}</li>`).join("") : ""}<li>Зал — легкий: ваги −15%, по 2 підходи; кардіо — 10 хв</li><li>Нагороди ×0,5 — місія «Відновлення» поверне сповна; завтра повний день — ×1,5</li><li>Протоколи — без змін</li></ul>
        <div class="loh-slide" id="lohSlide"><div class="loh-slide__fill"></div><span class="loh-slide__t">проведи — увімкнути тривожний протокол</span><div class="loh-slide__k">✋</div></div>
        <button class="btn btn--ghost" type="button" data-ds="close">Не зараз</button>`;
    } else if (sh.mode === "watch") {
      const W = watch(), on = W.filter((x) => x.st !== "off"), off = W.filter((x) => x.st === "off"), bad = on.filter((x) => x.st === "bad");
      h += `<div class="gs-kicker">Сторож · ${clock(Date.now())}</div><div class="sheet__title dy-sht">${bad.length ? "Щось замовкло" : "Усе на місці"}</div>
        <p class="dy-note">Стежу лише за тим, що вже колись приходило. Замовкне довше звичайного — скажу тут і зверху на екрані дня.</p>
        <ul class="wt-list">${on.sort((a, b) => (b.st === "bad") - (a.st === "bad")).map((x) => `<li class="wt--${x.st}"><i></i><div><b>${esc(x.name)}</b><span>${esc(x.what)}</span>${x.st === "bad" ? `<p>${esc(x.fix)}</p>` : ""}</div></li>`).join("")}</ul>
        ${off.length ? `<p class="dy-note wt-off">Поки не стежу — даних ще не було або замало (потрібно хоча б два дні): ${off.map((x) => esc(x.name)).join(", ")}.</p>` : ""}
        ${W.some((x) => x.id === "errors" && x.st === "bad") ? `<button class="btn btn--line" type="button" data-ds="wclear">Позначити помилки прочитаними</button>` : ""}
        <button class="btn btn--ghost" type="button" data-ds="close">Закрити</button>`;
    } else if (sh.mode === "journal") {
      const J = S.journal[sh.k] || {}, sent = !!J.sent;
      h += `<div class="gs-kicker">Доповідь · ${rel(sh.k)}, ${human(sh.k)}</div><div class="sheet__title dy-sht">${sent && !sh.edit ? "Доповідь прийнято" : "Як минув день?"}</div>`;
      if (sent && !sh.edit) {
        h += `${J.mood ? `<p class="dy-note">настрій: <b>${(MOODS.find((m) => m[0] === J.mood) || [])[1] || ""}</b>${(J.tags || []).length ? ` · ${J.tags.map((x) => JTAGS[x] || x).join(", ")}` : ""}</p>` : ""}
          ${J.meal ? `<p class="dy-note">їжа: ${mealHTML(J.meal, J.food)}</p>` : ""}
          <div class="gy-report">${esc((J.text || "").trim()).replace(/\n/g, "<br>") || "<i>без тексту</i>"}</div>
          <p class="dy-note">Писар прочитає це до наступного нічного запуску й зважить у дорученнях, подіях і листі-зведенні.</p>
          <button class="btn btn--line" type="button" data-ds="jedit">Доповнити</button>`;
      } else {
        h += `<div class="dy-f"><label>Настрій</label><div class="dy-chips dy-chips--wrap" data-dk="jmood">${MOODS.map(([v, n]) => `<button type="button" data-dv="${v}" class="${J.mood === v ? "is-on" : ""}">${n}</button>`).join("")}</div></div>
          ${foodHTML()}
          ${JTAG_G.map(([g, o]) => `<div class="dy-f"><label>${g}</label><div class="dy-chips dy-chips--wrap" data-dk="jtag">${Object.entries(o).map(([v, n]) => `<button type="button" data-dv="${v}" class="${(J.tags || []).includes(v) ? "is-on" : ""}">${n}</button>`).join("")}</div></div>`).join("")}
          <textarea class="dy-in gy-text" id="jText" rows="10" placeholder="Що було сьогодні? Що вдалось, що ні, що відчуваєш? Пиши як є — це бачиш ти й писар.">${esc(J.text || "")}</textarea>
          <div class="gy-saved" id="jSaved">${J.at ? `збережено о ${clock(J.at)}` : "зберігається саме, можна закривати й повертатися"}</div>
          <button class="btn btn--gold" type="button" data-ds="jsend">${sent ? "Зберегти доповнення" : "Віддати доповідь"}</button>`;
      }
      const past = Object.keys(S.journal).filter((d) => d !== sh.k && jSent(d)).sort().reverse().slice(0, 7);
      if (past.length) h += `<div class="gs-h">Попередні доповіді</div><ul class="j-past">${past.map((d) => `<li data-jday="${d}"><b>${human(d)}</b><span>${esc(((S.journal[d].text || "").trim().split("\n")[0] || "").slice(0, 70))}</span></li>`).join("")}</ul>`;
      h += `<button class="btn btn--ghost" type="button" data-ds="close">Закрити</button>`;
    } else if (sh.mode === "hfix") {                  // 14.12.2026: правка показника доби (sh.id — показник; порожньо — вибрати)
      const k = sh.k, m = sh.id, raw0 = ((HL0 && HL0.days) || {})[k] || {}, f = (S.hFix || {})[k] || {};
      h += `<div class="gs-kicker">${rel(k)}, ${human(k)}</div>`;
      if (!m) {
        const have = Object.keys(Object.assign({}, raw0.apps || {}, (hDay(k) || {}).apps || {}));
        const L = [["up", "Підйом"], ["sleep", "Сон"], ["steps", "Кроки"], ["weight", "Вага"]].concat([...new Set(["reddit", "youtube", "duolingo", "meditation", "reading"].concat(have))].map((n) => ["app:" + n, appName(n) === n && MEDIT_RE.test(n) ? "Медитація" : appName(n).replace(/^./, (c) => c.toUpperCase())]));
        h += `<div class="sheet__title dy-sht">Виправити показник</div><p class="dy-note">Що порахувалось не так? Правка сильніша за телефон.</p>
          <div class="dy-chips dy-chips--wrap hf-pick">${L.map(([v, n]) => `<button type="button" data-ds="hfpick" data-m="${esc(v)}"${hFixOf(k, v) != null ? ' class="is-on"' : ""}>${esc(n)}${hFixOf(k, v) != null ? " ✎" : ""}</button>`).join("")}</div>
          <button class="btn btn--ghost" type="button" data-ds="close">Закрити</button>`;
      } else {
        const app = m.startsWith("app:") ? m.slice(4) : null, cur = hFixOf(k, m), fixed = cur != null;
        const autoV = app ? (((raw0.apps || {})[app] || {}).min || (app === "duolingo" && raw0.duo && raw0.duo.min) || 0)
          : m === "steps" ? raw0.steps : m === "weight" ? raw0.weight : m === "up" ? upOf(k, 1) || null
          : (() => { const x = hDay(k) || {}; return x.sleepFix ? x.sleepAuto : x.sleepMin || null; })();
        const show = (v) => (v == null || v === "" ? "нічого" : app ? `${Math.floor(v)} хв` : m === "steps" ? `${fmtN(v)} кроків` : m === "weight" ? `${fmtN(v)} кг` : m === "sleep" ? hm(Math.round(v)).replace(" 00 хв", "") : v);
        const now = fixed ? cur : autoV, title = app ? (MEDIT_RE.test(app) ? "Медитація" : appName(app).replace(/^./, (c) => c.toUpperCase())) : { up: "Підйом", sleep: "Сон", steps: "Кроки", weight: "Вага" }[m];
        const inp = m === "up" ? `<input class="dy-in hf-in" id="hfV" type="time" value="${esc(now || "")}">`
          : m === "sleep" ? `<div class="hf-row"><input class="dy-in dy-in--n hf-in" id="hfH" inputmode="numeric" value="${now ? Math.floor(now / 60) : ""}" placeholder="7"><span>год</span><input class="dy-in dy-in--n hf-in" id="hfM" inputmode="numeric" value="${now ? Math.round(now % 60) : ""}" placeholder="30"><span>хв</span></div>`
          : `<div class="hf-row"><input class="dy-in dy-in--n hf-in" id="hfV" inputmode="${m === "weight" ? "decimal" : "numeric"}" value="${now != null ? (app ? Math.floor(now) : String(now).replace(".", ",")) : ""}" placeholder="${app ? "20" : m === "weight" ? "90,5" : "8 000"}"><span>${app ? "хв" : m === "weight" ? "кг" : "кроків"}</span></div>`;
        h += `<div class="sheet__title dy-sht">${esc(title)}</div>
          <p class="hf-was">${m === "up" ? "Порахувалось саме" : "Телефон порахував"}: <b>${esc(show(autoV))}</b>${fixed ? `<br>Зараз — твоя правка: <b>${esc(show(cur))}</b>` : ""}</p>
          ${inp}
          <p class="dy-note hf-note">${app && byScr(app, k) ? "Береться з Екранного часу щоразу, як закриваєш програму. Правка сильніша за нього." : app ? "Звір з Екранним часом (Параметри → Екранний час → Уся активність): iOS не каже, коли екран заблоковано, тож програма, лишена відкритою, тікає хвилинами." : m === "sleep" ? "Тривалість ночі — сильніша за фокус «Сон», «Здоровʼя» й ранковий звіт." : m === "up" ? "Час, коли насправді встав. Сам береться з ранкового звіту, без нього — з фокуса «Сон», далі — з першого відкриття. Від нього ранні підйоми й вахта світанку." : "Сильніше за «Здоровʼя»."} Справи дня, місії, цілі, медалі, досвід і кредити перерахуються.</p>
          <button class="btn btn--gold" type="button" data-ds="hfsave">Записати</button>
          ${fixed ? `<button class="btn btn--ghost" type="button" data-ds="hfauto">Повернути як рахує телефон</button>` : ""}
          ${m === "sleep" && k === today() ? `<button class="btn btn--ghost" type="button" data-ds="hfsleep">Ранковий звіт ›</button>` : ""}
          <button class="btn btn--ghost" type="button" data-ds="close">Закрити</button>`;
      }
    } else if (sh.mode === "xp") {                    // розшифровка: за що нараховано досвід (і кредити) того дня
      const k = sh.k, GD = window.ORDO_GOLD, coin = GD ? GD.coin() : "";
      const CAT = [["t", "Справи дня"], ["q", "Місії"], ["g", "Цілі"], ["gm", "Цілі"], ["v", "Протоколи"], ["vm", "Віхи протоколів"], ["rt", "Шлях повернення"], ["hl", "Герметизація"], ["pd", "Ідеальний день"], ["gy", "Тіло й дух"], ["st", "Тіло й дух"], ["sl", "Тіло й дух"], ["er", "Тіло й дух"], ["nw", "Тіло й дух"], ["jr", "Тіло й дух"], ["a", "Нагороди"], ["mo", "Слова офіцерів"]];
      const cat = (id) => (CAT.find(([p]) => id.split(":")[0] === p) || [0, "Інше"])[1];
      const lbl = (id, e) => id.startsWith("v:") ? `${e.why} — чистий день` : id.startsWith("pd:") ? "усі справи дня виконано" : e.why || id;
      const rows = Object.entries(X.e).filter(([, e]) => e.d === k).map(([id, e]) => ({ id, e, c: cat(id), g: GD && GD.goldFor ? GD.goldFor(id) : 0 })).sort((a, b) => b.e.xp - a.e.xp);
      const groups = [...new Set(rows.map((r) => r.c))].map((c) => ({ c, rows: rows.filter((r) => r.c === c) })).sort((a, b) => b.rows.reduce((s, r) => s + r.e.xp, 0) - a.rows.reduce((s, r) => s + r.e.xp, 0));
      const sx = rows.reduce((a, r) => a + r.e.xp, 0), sg = rows.reduce((a, r) => a + r.g, 0);
      h += `<div class="gs-kicker">${rel(k)}, ${human(k)}</div><div class="sheet__title dy-sht">За що досвід</div>
        <div class="xp-tot"><b>+${fmtN(sx)}</b> досвіду${sg ? ` · ${coin}<b>+${fmtN(sg)}</b> ${CRED(sg)}` : ""}</div>
        ${groups.map((g) => `<div class="st-h st-h--sub">${g.c} <em>+${fmtN(g.rows.reduce((s, r) => s + r.e.xp, 0))}</em></div><ul class="tr-top xp-list">${g.rows.map((r) => `<li><span>${esc(lbl(r.id, r.e))}</span><b>+${r.e.xp}</b>${r.g ? `<em>${coin}${r.g}</em>` : "<em></em>"}</li>`).join("")}</ul>`).join("")}
        <p class="tr-at">справи: звичайна 8 · рідкісна 15 · легендарна 30 · міфічна 60, ланцюжок днів підряд — до +30%; «з поправкою» — частка зробленого, не більше 70%</p>
        <button type="button" class="btn btn--ghost" data-ds="close">Закрити</button>`;
    } else if (sh.mode === "night") {
      const N = S.night[sh.k] || {};
      if (sh.step === "breath") {
        const P = PATS[sh.pat || 478];
        h += `<div class="gs-kicker">Нічна вахта</div><div class="sheet__title dy-sht">Дихання ${P.name}</div>
          <div class="nb"><div class="nb__orb" id="nbOrb"></div><div class="nb__t" id="nbT">вдих через ніс</div><div class="nb__n" id="nbN">4</div></div>
          <p class="dy-note">${P.note}</p>
          <button class="btn btn--ghost" type="button" data-ds="nbend">Досить, лягаю</button>`;
      } else if (sh.step === "rest") {
        h += `<div class="gs-kicker">Нічна вахта</div><div class="sheet__title dy-sht">${N.parked ? "Тривога під замком" : "Тепер — спати"}</div>
          <p class="dy-note dy-note--t">${N.parked ? "Вранці я принесу її назад, і вирішимо на свіжу голову. Зараз з нею нічого не треба робити." : "Не дивись на годинник. Екран донизу."}</p>
          <button class="btn btn--gold" type="button" data-ds="close">Добраніч</button>`;
      } else {
        const ns = window.ORDO_GOLD && window.ORDO_GOLD.scene("night");
        h += `<div class="gs-kicker">Нічна вахта${N.at ? ` · ${N.at}` : ""}</div>${ns ? `<img class="gd-scene" src="${ns}" alt="">` : ""}<div class="sheet__title dy-sht">${N.kind === "bug" ? "Що муляє?" : "Про що тривога?"}</div>
          <div class="dy-chips dy-chips--wrap" data-dk="ntopic">${Object.entries(TOPICS).map(([v, n]) => `<button type="button" data-dv="${v}" class="${N.topic === v ? "is-on" : ""}">${n}</button>`).join("")}</div>
          <textarea class="dy-in dy-in--note" id="nTxt" rows="2" placeholder="одним реченням — можна й пропустити">${esc(N.text || "")}</textarea>
          <p class="dy-note">Записане я покладу на ранок. Зараз з ним нічого не треба робити.</p>
          <button class="btn btn--gold" type="button" data-ds="npark">Покласти на ранок</button>
          <button class="btn btn--ghost" type="button" data-ds="nskip">Без запису — просто подихати</button>`;
      }
    } else if (sh.mode === "rank") {                    // звання: що дає, рівні з нагородами, розділ хроніки
      const ri = +sh.id, R = RANKS[ri], nx = RANKS[ri + 1], lv = levelOf(totalXP()), to = nx ? nx.lv - 1 : 30, ch = (D().CHRONICLE || []).find((c) => c.rank === ri);
      if (window.ORDO_GOLD && window.ORDO_GOLD.want) window.ORDO_GOLD.want(["rank:" + ri].concat(ch ? ["chron:" + ch.n] : []));
      const st = ri < lv.ri ? "пройдено" : ri === lv.ri ? `ти тут · рівень ${lv.L}` : `попереду · ще ${fmtN(Math.max(0, need(R.lv) - lv.xp))} досвіду`;
      const perks = rankPerks(ri);
      h += `<div class="rk-big">${rankFace(ri, true)}</div><div class="gs-kicker">звання · з ${R.lv}-го рівня · ${esc(st)}</div><div class="sheet__title dy-sht">${esc(R.name)}</div>
        ${perks.length ? `<div class="gs-h">Що дає звання</div><ul class="ar-rules">${perks.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
        <div class="gs-h">Рівні</div><ul class="rk-lv">${Array.from({ length: Math.max(1, to - R.lv + 1) }, (_, i) => R.lv + i).map((L) => `<li class="${L <= lv.L ? "is-got" : ""}"><b>${L}</b><span>${lvGold(L) ? `+${lvGold(L)} ${CRED(lvGold(L))} · ` : ""}${L % 2 ? (L % 4 === 1 ? "жетон перекидання" : "жетон відстрочки") : "контейнер"}${chapterOf(L) ? " · сторінка хроніки" : ""}</span><i>${L <= lv.L ? "✓" : ""}</i></li>`).join("")}</ul>
        ${ch ? `<button class="btn btn--gold" type="button" data-ds="chron" data-ch="${ch.n}" ${lv.L >= Math.min(...Object.keys(ch.pages).map(Number)) ? "" : "disabled"}>Хроніка · розділ ${ch.n}: «${esc(ch.t)}»</button>` : ""}
        <button class="btn btn--ghost rk-close" type="button" data-ds="close">Закрити</button>`;
    } else if (sh.mode === "chron") {                   // хроніка корабля: розділ з артом, сторінки відкриваються рівнями
      const C = D().CHRONICLE || [], ch = C.find((c) => c.n === +sh.id) || C[0], lv = levelOf(totalXP()), GD = window.ORDO_GOLD;
      if (GD && GD.want) GD.want(["chron:" + ch.n]);
      const a = GD && GD.art ? GD.art("chron:" + ch.n) : null, prev = C.find((c) => c.n === ch.n - 1), next = C.find((c) => c.n === ch.n + 1);
      h += `${a ? `<img class="ch-art" src="${a}" alt="">` : ""}<div class="gs-kicker">Хроніка корабля · розділ ${ch.n}</div><div class="sheet__title dy-sht">${esc(ch.t)}</div>
        <div class="ch-pages">${Object.keys(ch.pages).map(Number).sort((x, y) => x - y).map((L) => L <= lv.L ? `<p class="ch-p"><em>рівень ${L}</em>${esc(ch.pages[L])}</p>` : `<p class="ch-p is-lock"><em>рівень ${L}</em>Сторінка відкриється на ${L}-му рівні.</p>`).join("")}</div>
        <p class="tr-at">пише Командор Сольвейг</p>
        <div class="dy-acts">${prev ? `<button class="btn btn--ghost" type="button" data-ds="chron" data-ch="${prev.n}">‹ Розділ ${prev.n}</button>` : ""}${next && lv.L >= Math.min(...Object.keys(next.pages).map(Number)) ? `<button class="btn btn--ghost" type="button" data-ds="chron" data-ch="${next.n}">Розділ ${next.n} ›</button>` : ""}</div>
        <button class="btn btn--ghost" type="button" data-ds="close">Закрити</button>`;
    } else if (sh.mode === "ach") {                     // картка нагороди: за що, коли, скільки дала (або скільки лишилось)
      const a = ACHS.find((x) => x.id === sh.id) || ACHS[0], got = ACH[a.id], pr = got ? null : progOf(a, ctx()), gname = (ACH_G.find(([g]) => g === achG(a)) || [])[1] || "";
      const gold = !got || got >= "2026-11-08" ? ECON.achGold(a.xp, got || null) : 0; if (window.ORDO_GOLD && window.ORDO_GOLD.wantAch && !a.shut) window.ORDO_GOLD.wantAch([a.art || a.id]);
      h += `<div class="ach-big tier-${got ? a.tier || "gold" : "ash"}${got ? " is-on" : ""}">${achFace(a, true)}</div>
        <div class="gs-kicker ach-k rar-${(!a.shut && { legend: "legend", myth: "myth", sing: "sing" }[a.tier]) || "common"}">${a.shut ? "" : `${TIERN[a.tier] || "золота"} нагорода · `}${esc(gname.toLowerCase())}</div>
        <div class="sheet__title dy-sht">${esc(a.n)}</div><p class="dy-note dy-note--t">${esc(a.h)}</p>
        ${(() => { const w = window.ORDO_ARM && window.ORDO_ARM.achWhy ? window.ORDO_ARM.achWhy(a.id) : ""; return w ? `<p class="ach-src">${esc(w)}</p>` : ""; })()}
        ${got ? `<p class="ach-when">здобуто ${human(got)}</p>` : pr && pr[1] > 1 ? `<div class="gl-bar ach-bar"><i style="width:${Math.round((pr[0] / pr[1]) * 100)}%"></i></div><p class="ach-when">${fmtN(pr[0])} з ${fmtN(pr[1])}</p>` : `<p class="ach-when">${a.shut && !a.lock ? "десь на маршруті" : "ще попереду"}</p>`}
        <p class="ach-rew">${a.shut ? "Нагорода — теж поки таємниця" : a.xp || gold ? `${got ? "Дала" : "Дасть"}${gold ? ` <b>+${fmtN(gold)}</b> ${CRED(gold)}` : ""}${a.xp ? `${gold ? " ·" : ""} <b>+${fmtN(a.xp)}</b> досвіду` : ""}` : "Почесна — без досвіду, на згадку"}</p>
        ${got ? achSceneBtn(a.id, "btn--gold") : ""}<button class="btn btn--ghost" type="button" data-ds="close">Закрити</button>`;
    } else if (sh.mode === "fix") {
      const t = S.tasks[sh.id], r = rec(sh.k, sh.id);
      h += `<div class="gs-kicker">Виконано з поправкою</div><div class="sheet__title dy-sht">${esc(t.t)}</div>
        <p class="dy-note">Що пішло не так, як планувалось? ${t.type === "count" && t.target ? `Зараховується частка зробленого — ${fmtN((r && r.cur) || 0)} з ${fmtN(t.target)}${t.unit ? " " + esc(t.unit) : ""}: <b>${Math.round(fixPct(t, r) * 100)}%</b> досвіду (не більше 70%).` : "Зараховується 70% досвіду."} Ланцюжок днів, чистий день, медалі й цілі — лише за повне виконання.</p>
        <textarea class="dy-in dy-in--note" id="dsF" rows="3" placeholder="наприклад: 30 хвилин замість години">${esc((r && r.note) || "")}</textarea>
        <button class="btn btn--gold" type="button" data-ds="fix">Зарахувати</button><button class="btn btn--ghost" type="button" data-ds="back">Назад</button>`;
    } else if (sh.mode === "move") {
      const k = sh.k, t1 = add(today(), 1), base = k < today() ? today() : k;
      const nextMon = add(base, 8 - wd(base));
      const ahead = k > today(), mw = k >= MOVE_FROM && !ahead ? (moveIdx().wk[wkKey(k)] || { n: 0, free: R.moveFree(wkKey(k)) + GEAR("moveGuard") }) : null;
      const mNote = ahead ? `<p class="dy-note">Справа ще попереду: перенос вільний, у ліміт не йде.</p>` : !mw ? "" : mw.n >= mw.free ? `<p class="dy-note dy-note--t">Це вже ${mw.n + 1}-й перенос цього тижня (без наслідків — ${mw.free}). Перенесеш — ${k === today() ? "сьогодні" : human(k)} не буде ідеальним днем.</p>`
        : `<p class="dy-note">Відкладено цього тижня: ${mw.n} з ${mw.free} без наслідків.</p>`;
      const extN = Object.keys(S.log).filter((d) => d >= MOVE_FROM && wkKey(d) === wkKey(k)).reduce((n, d) => n + Object.values(S.log[d] || {}).filter((r) => r && r.ext && extMatters(d, r)).length, 0);
      h += `<div class="gs-kicker">Перенести</div><div class="sheet__title dy-sht">${esc(S.tasks[sh.id].t)}</div>${mNote}
        ${ahead ? "" : `<label class="dy-ext"><input type="checkbox" id="dsExt"><span>Причина не від мене — без наслідків${extN ? ` <em>(цього тижня вже ${extN})</em>` : ""}</span></label>`}
        <div class="dy-acts dy-acts--col">
          ${k < today() || (ahead && !items(today()).some((x) => x.t.id === sh.id)) ? `<button type="button" class="btn btn--line" data-dmv="${today()}">На сьогодні</button>` : ""}
          <button type="button" class="btn btn--line" data-dmv="${k < t1 ? t1 : add(k, 1)}">На ${k < t1 ? "завтра" : "наступний день"}</button>
          <button type="button" class="btn btn--line" data-dmv="${nextMon}">На понеділок, ${human(nextMon)}</button></div>
        <div class="dy-f dy-f--row"><label>Інша дата</label><input class="dy-in" id="dsM" type="date" min="${today()}" value=""></div>
        <button class="btn btn--ghost" type="button" data-ds="back">Назад</button>`;
    }
    el.innerHTML = h;
    if (sh.mode === "journal") foodPaint();
    const gt = $("gyText"); if (gt) gt.oninput = () => gyAutosave(gt.value);
    /* кардіо: «разом» — одразу під час вводу (25.11: показувало суму з моменту відкриття — 17 замість 20) */
    if (sh && sh.cardio) el0().querySelectorAll("[data-cvm]").forEach((i) => { i.oninput = () => { readCardio(); const b = el0().querySelector(".cd-tot b"); if (b) b.textContent = `${fmtN(sh.cardio.iv.reduce((a, x) => a + (x.m || 0), 0))} хв`; }; });
    if (sh && sh.mode === "sleep") el0().querySelectorAll("[data-slt]").forEach((i) => { i.onchange = () => { if (i.value) { sh[i.dataset.slt] = i.value; renderSheet(); } }; });     // тап на час — системний вибір часу
    if (sh && sh.mode === "gym" && sh.gym) el0().querySelectorAll(".gy-r, .gy-w, #gyNote").forEach((i) => { i.onchange = () => readGym(); });     // числа — у чернетку
    const jt = $("jText"); if (jt) jt.oninput = () => jAutosave(jt.value);
  }
  /* запис тренування зберігається з кожною літерою (з невеликою затримкою) */
  let gyT = 0;
  function gyAutosave(v) {
    if (!sh || sh.mode !== "gym") return;
    const wk = wKey(sh.k, sh.id), w = GYM.w[wk] = GYM.w[wk] || { start: Date.now() };
    w.text = v; w.at = Date.now();
    clearTimeout(gyT); gyT = setTimeout(() => { gyT = 0; saveG(); const s = $("gySaved"); if (s) s.textContent = `збережено о ${clock(w.at)}`; }, 400);
  }
  const gyFlush = () => { if (gyT) { clearTimeout(gyT); gyT = 0; saveG(); } };
  const el0 = () => $("dSheet");
  /* Тривожний протокол: вікно з переліком того, що зменшиться, і повзунком — провести до кінця (випадково не ввімкнеш) */
  function lohConfirm() { if (S.loh && S.loh[today()]) { lohScene(true); return; } openSheet("loh", null, today()); renderSheet(); lohSlider(); }
  function lohSlider() {
    const sl = $("lohSlide"); if (!sl) return;
    const k = sl.querySelector(".loh-slide__k"), fill = sl.querySelector(".loh-slide__fill"); let x0 = null, p = 0, done = false;
    const set = (v) => { p = Math.max(0, Math.min(1, v)); const w = sl.clientWidth - k.offsetWidth - 8; k.style.transform = `translateX(${p * w}px)`; fill.style.width = `${k.offsetWidth + 8 + p * w}px`; sl.style.setProperty("--p", p.toFixed(3)); };
    k.addEventListener("pointerdown", (e) => { if (done) return; x0 = e.clientX - p * (sl.clientWidth - k.offsetWidth - 8); k.setPointerCapture(e.pointerId); sl.classList.add("is-drag"); });
    k.addEventListener("pointermove", (e) => { if (x0 == null || done) return; set((e.clientX - x0) / (sl.clientWidth - k.offsetWidth - 8)); });
    const up = () => { if (x0 == null || done) return; x0 = null; sl.classList.remove("is-drag");
      if (p >= 0.92) { done = true; set(1); sl.classList.add("is-done"); buzz("heavy");
        const f = document.createElement("div"); f.className = "loh-flash"; document.body.appendChild(f); setTimeout(() => f.remove(), 2200);
        setTimeout(() => { closeSheet(); layOnHands(); const A = API(); if (A.renderBoard) A.renderBoard(); }, 700); }
      else { sl.classList.add("is-back"); set(0); setTimeout(() => sl.classList.remove("is-back"), 300); } };
    k.addEventListener("pointerup", up); k.addEventListener("pointercancel", up);
  }
  function readGym() {
    if (!sh || !sh.gym) return;
    el0().querySelectorAll(".gy-ex").forEach((box) => {
      const e = sh.gym.ex[+box.dataset.i]; if (!e) return;
      e.n = box.querySelector(".gy-n").value.trim();
      e.sets = [...box.querySelectorAll(".gy-set")].map((st, j) => ({ r: numIn(st.querySelector(".gy-r").value), w: numIn(st.querySelector(".gy-w").value), d: !!(e.sets[j] && e.sets[j].d) }));
    });
    const n = $("gyNote"); if (n) sh.gym.note = n.value.trim();
    gymDraft();
  }
  /* підсумок одразу після «Готово»: обʼєм, рекорди, порівняння з минулим разом */
  function gymBefore(k) {
    const R = window.ORDO_ARM; if (!R || !R.catalog) return {};
    const o = {}; R.catalog().forEach((e) => { const s = R.stats(e); o[e.n.toLowerCase()] = { best: s.best ? { w: s.best.w, reps: s.best.reps } : null, last: s.last ? { w: s.last.w, reps: s.last.reps, k: s.last.k } : null, inv: !!e.inv, body: !!e.body }; });
    return o;
  }
  function gymSummary(k, B) {
    const g = GYM.log[k]; if (!g || !g.ex || !g.ex.length) return "";
    B = B || {}; let vol = 0, sets = 0; const lines = [];
    g.ex.forEach((e) => {
      const S = e.sets.filter((x) => x.r), w = Math.max(0, ...S.map((x) => +x.w || 0)), b = B[e.n.toLowerCase()] || {}, reps = S.filter((x) => (+x.w || 0) === w).map((x) => x.r);
      sets += S.length; if (!b.inv) vol += S.reduce((a, x) => a + x.r * (+x.w || 0), 0);       // компенсація — не вага, в обʼєм не йде
      let tag = "";
      if (b.best && !b.body) { const better = b.inv ? w < b.best.w : w > b.best.w || (w === b.best.w && reps.reduce((a, r) => a + r, 0) > b.best.reps.reduce((a, r) => a + r, 0)); if (better) tag = "★ рекорд"; }
      if (!tag && b.last && !b.body) tag = (b.inv ? w < b.last.w : w > b.last.w) ? "↑ важче" : (b.inv ? w > b.last.w : w < b.last.w) ? "↓ легше" : "= як минулого";
      lines.push(`<li class="${tag.startsWith("★") ? "is-pr" : ""}"><span>${esc(e.n)}</span><b>${S.map((x) => `${x.r}${x.w ? "×" + fmtN(x.w) : ""}`).join(" · ")}</b><em>${tag}</em></li>`);
    });
    return `<div class="gy-sum"><div class="gy-sum__h"><b>${g.ex.length}</b> ${R.pl(g.ex.length, ["вправа", "вправи", "вправ"])} · <b>${sets}</b> ${R.pl(sets, ["підхід", "підходи", "підходів"])}${vol ? ` · обʼєм <b>${fmtN(Math.round(vol))}</b> кг` : ""}</div><ul>${lines.join("")}</ul></div>`;
  }
  /* чернетка тренування: відмітки й числа не губляться, якщо закрив аркуш посеред залу */
  function gymDraft() { if (!sh || !sh.gym || sh.mode !== "gym" || GYM.log[sh.k]) return; GYM.draft = { k: sh.k, id: sh.id, ex: sh.gym.ex, note: sh.gym.note || "", at: Date.now() }; saveG(); }
  function readDraft() {
    const d = sh.draft, v = (id) => { const e = $(id); return e ? e.value : null; };
    if ($("dsT")) d.t = v("dsT").trim();
    if ($("dsN")) d.target = numIn(v("dsN"));
    if ($("dsU")) d.unit = v("dsU").trim();
    if ($("dsP")) d.step = numIn(v("dsP")) || 1;
    if ($("dsE")) d.rep.n = Math.max(1, Math.round(numIn(v("dsE")) || 1));
    if ($("dsD") && v("dsD")) d.start = v("dsD");
    if ($("dsF")) { const e = v("dsF"); if (e) d.end = e; else delete d.end; }            // 30.11.2026: повторювана справа до якогось числа (включно)
    if ($("dsH")) d.time = v("dsH") || "";
    if ($("dsO")) d.notes = v("dsO").trim();
    if ($("dsAN")) { d.app = Object.assign({}, appOf(d), { n: appKey(v("dsAN")) }); }
    if ($("dsAM")) { d.app = Object.assign({}, appOf(d), { min: Math.max(0, Math.round(numIn(v("dsAM")) || 0)) }); }
    if ($("dsBL")) { d.bank = d.bank || { cats: [], limit: 0 }; d.bank.limit = Math.max(0, Math.round((numIn(v("dsBL")) || 0) * 100)); }
  }
  function onSheetChange(e) {
    if (!sh) return;
    if (e.target.id === "dsM" && e.target.value) moveTo(e.target.value);
    if (e.target.id === "dsExt2" && sh.extK) { const before = totalXP(), sr = rec(sh.extK, sh.id); if (sr && sr.st === "moved") { setRec(sh.extK, sh.id, { ext: e.target.checked ? 1 : null }); moveMemo = null; buzz("light"); after(before); } }
  }
  function moveTo(k2) {
    const id = sh.id, k = sh.k, before = totalXP();
    if (k2 === k) return;
    const ext = !!($("dsExt") && $("dsExt").checked);          // 2.12.2026: причина не від власника (нараду перенесли) — перенос не рахується
    setRec(k, id, { st: "moved", to: k2, ext: ext ? 1 : null, pre: k > today() ? 1 : null });      // pre: справа ще не сьогоднішня — у ліміт не йде
    setRec(k2, id, { from: k, st: null });
    buzz("light"); closeSheet(); after(before);
  }
  async function onSheet(e) {
    if (!sh) return;
    const ch = e.target.closest("[data-dv]");
    if (ch && sh.mode === "journal") {
      const J = S.journal[sh.k] = S.journal[sh.k] || {}, tx = $("jText"), key = ch.parentElement.dataset.dk; if (tx) J.text = tx.value;
      if (key === "jmood") J.mood = J.mood === ch.dataset.dv ? null : ch.dataset.dv;
      if (key === "jtag") { const s2 = new Set(J.tags || []); s2.has(ch.dataset.dv) ? s2.delete(ch.dataset.dv) : s2.add(ch.dataset.dv); J.tags = [...s2]; }
      J.at = Date.now(); saveS(); buzz("light"); renderSheet(); return;
    }
    if (ch && sh.mode === "night") {
      const N = S.night[sh.k] = S.night[sh.k] || {}, tx = $("nTxt"); if (tx) N.text = tx.value.trim();
      N.topic = ch.dataset.dv; saveS(); buzz("light"); renderSheet(); return;
    }
    if (ch && sh.mode === "sleep") {
      const k = ch.parentElement.dataset.dk, v = ch.dataset.dv;
      if (k === "q") sh.q = v;
      if (k === "dream") sh.dream = sh.dream === v ? "" : v;
      if (ch.dataset.dk === "sltog") sh.siren = !sh.siren;
      buzz("light"); renderSheet(); return;
    }
    if (ch && sh.mode === "edit") {
      readDraft();
      const d = sh.draft, k = ch.parentElement.dataset.dk, v = ch.dataset.dv;
      if (k === "type") d.type = v;
      if (k === "rep") { d.rep = { f: v, n: 1 }; if (v === "week") d.rep.days = [wd(d.start)]; }
      if (k === "days") { const s = new Set(d.rep.days || []); const n = +v; s.has(n) ? s.delete(n) : s.add(n); d.rep.days = [...s].sort(); if (!d.rep.days.length) d.rep.days = [n]; }
      if (k === "diff") d.diff = v;
      if (k === "flags" && v === "gym") d.gym = !isGym(d);
      if (k === "src") {
        d.src = v; d.health = v === "steps" ? "steps" : null;
        if (v === "steps") { d.type = "count"; d.unit = d.unit || "кроків"; d.target = d.target || 10000; }
        if (v === "poker") { d.type = "count"; d.unit = /роздач/i.test(d.unit || "") ? d.unit : "роздач"; d.target = d.target || 1000; }
        if (v === "mind" || v === "bank" || v === "weight" || v === "journal") d.type = "do";
        if (v === "bank") d.bank = d.bank || { cats: [], limit: 0 };
        if (v === "app") d.app = Object.assign({}, appOf(d));
      }
      if (k === "alim") d.app = Object.assign({}, appOf(d), { lim: !!v });
      if (k === "bcat") { d.bank = d.bank || { cats: [], limit: 0 }; const c = new Set(d.bank.cats); c.has(v) ? c.delete(v) : c.add(v); d.bank.cats = [...c]; }
      buzz("light"); renderSheet(); return;
    }
    const jd = e.target.closest("[data-jday]"); if (jd && sh.mode === "journal") { jFlush(); mealBack(); sh.mealWas = undefined; sh.k = jd.dataset.jday; sh.edit = false; renderSheet(); return; }
    const mv = e.target.closest("[data-dmv]"); if (mv) { moveTo(mv.dataset.dmv); return; }
    const bkc = e.target.closest("[data-bk]"); if (bkc && BK.list[bkc.dataset.bk]) { BK.cur = bkc.dataset.bk; BK.curAt = Date.now(); sh.bkNew = false; saveBK(); buzz("light"); renderSheet(); render(); return; }
    const b = e.target.closest("[data-ds]"); if (!b) return;
    const a = b.dataset.ds, k = sh.k, id = sh.id, before = totalXP();
    if (a === "chron") { sh.mode = "chron"; sh.id = +b.dataset.ch; renderSheet(); el0().scrollTop = 0; return; }
    if (a === "bknew" || a === "bkcancel") { sh.bkNew = a === "bknew"; sh.bkSure = false; renderSheet(); return; }
    if (a === "bksure") { sh.bkSure = true; buzz("light"); renderSheet(); return; }
    if (a === "bkadd") {
      const tt = (($("bkT") || {}).value || "").trim(), pages = Math.round(numIn(($("bkN") || {}).value) || 0), from = Math.round(numIn(($("bkF") || {}).value) || 0);
      if (!tt) { const i = $("bkT"); if (i) i.focus(); return; }
      const nid = "b" + uid(); BK.list[nid] = { id: nid, t: tt, pages: pages || null, from: Math.max(0, from), start: k, mt: Date.now() }; BK.cur = nid; BK.curAt = Date.now();
      saveBK(); sh.bkNew = false; fx("yes"); buzz("medium"); renderSheet(); render(); return;
    }
    if (a === "bkset" || a === "bkend") {
      const bk = curBook(); if (!bk) return;
      const pg = a === "bkend" ? bk.pages || bookPage(bk.id) : numIn(($("bkP") || {}).value);
      if (!(pg >= 0)) { const i = $("bkP"); if (i) i.focus(); return; }
      setPage(bk.id, pg, k); if (a === "bkend") { bk.end = bk.end || k; bk.mt = Date.now(); if (BK.cur === bk.id) { BK.cur = null; BK.curAt = Date.now(); } saveBK(); sh.bkNew = true; } sh.bkSure = false;
      fx("yes"); buzz("medium"); renderSheet(); after(before); const A = API(); if (A.goalsSync) A.goalsSync(); return;
    }
    if (a === "close") { closeSheet(); return; }
    if (a === "hfpick") { sh.id = b.dataset.m; buzz("light"); renderSheet(); const i = $("hfV") || $("hfH"); if (i && i.type !== "time") i.focus(); return; }
    if (a === "hfsleep") { closeSheet(); openSheet("sleep", null, today()); return; }
    if (a === "hfauto") { const m = id; closeSheet(); setHFix(k, m, null); toast("знову як рахує телефон"); return; }
    if (a === "hfsave") {
      const m = id, app = m.startsWith("app:"), num = (x) => { const v = numIn(x); return v != null && isFinite(v) ? v : NaN; };
      let v;
      if (m === "up") { v = (($("hfV") || {}).value || "").trim(); if (!/^\d{2}:\d{2}$/.test(v)) { const i = $("hfV"); if (i) i.focus(); return; } }
      else if (m === "sleep") { const hh = num(($("hfH") || {}).value || "0"), mm = num(($("hfM") || {}).value || "0"); v = Math.round((hh || 0) * 60 + (mm || 0)); if (!(v >= 0 && v <= 24 * 60) || (isNaN(hh) && isNaN(mm))) { const i = $("hfH"); if (i) i.focus(); return; } }
      else { v = num(($("hfV") || {}).value); if (!(v >= 0) || (m === "weight" && !(v >= 20 && v <= 400))) { const i = $("hfV"); if (i) i.focus(); return; } v = m === "weight" ? Math.round(v * 10) / 10 : Math.round(v); }
      closeSheet(); setHFix(k, m, v); fx("yes"); buzz("medium");
      toast(`${app ? esc(appName(m.slice(4))) : { up: "підйом", sleep: "сон", steps: "кроки", weight: "вага" }[m]}: записано ${m === "sleep" ? hm(v).replace(" 00 хв", "") : app ? v + " хв" : m === "up" ? v : fmtN(v)}`); return;
    }
    if (a === "wclear") { LS.set("ordo.k.errs", []); renderSheet(); render(); return; }
    if (a === "back") { sh.mode = "item"; renderSheet(); return; }
    if (a === "save") {
      readDraft(); const d = sh.draft;
      if (!d.t) { const i = $("dsT"); if (i) i.focus(); return; }
      if (d.type === "count" && !(d.target > 0)) { const i = $("dsN"); if (i) i.focus(); return; }
      if (!d.rep || d.rep.f === "none") delete d.end;
      else if (d.end && d.end < d.start) { toast("Дата «до» раніша за початок"); const i = $("dsF"); if (i) i.focus(); return; }
      if (srcOf(d) === "bank" && !(d.bank && d.bank.cats.length)) { toast("Обери хоча б одну категорію витрат"); return; }
      if (srcOf(d) === "app") { const a = appOf(d); if (!a.n) { const i = $("dsAN"); if (i) i.focus(); return; } if (!a.lim && !(a.min > 0) && d.type !== "count") { const i = $("dsAM"); if (i) i.focus(); return; } d.src = "app"; d.app = a; }
      const nid = sh.id || uid(), old = sh.id && S.tasks[sh.id], y = add(today(), -1);
      /* зліпок: якщо змінилось число, розклад, тип чи складність, а справа вже має минуле, — старі налаштування діють по вчора */
      const pick = (x) => JSON.stringify(VKEYS.map((f) => x[f] === undefined ? null : x[f]));
      if (old && !old.del && old.start <= y && pick(old) !== pick(d)) {
        const vers = (old.vers || []).slice();
        if (!vers.length || vers[vers.length - 1].until < y) vers.push({ until: y, snap: JSON.parse(JSON.stringify(Object.fromEntries(VKEYS.map((f) => [f, old[f] === undefined ? null : old[f]])))) });
        d.vers = vers;
      }
      if (!old || rarOf(old) !== rarOf(d)) {                    // нова рідкість — з завтра, якщо вища (нижча — одразу); закон рідкості
        const RK = { common: 0, rare: 1, legend: 2, myth: 3, sing: 4 }, prev = old ? effRar(old, today()) : (RK[rarOf(d)] <= 1 ? rarOf(d) : "rare");     // 18.12: від рідкості, що діє сьогодні (міфічна з завтра → легендарна не стає «нижчою» й не платить уже сьогодні)
        d.lawful = 1; if (RK[rarOf(d)] > RK[prev]) { d.rarPrev = prev; d.rarAt = add(today(), 1); } else { delete d.rarPrev; delete d.rarAt; }
      }
      S.tasks[nid] = Object.assign({}, d, { id: nid, mt: Date.now(), created: d.created || today() });
      saveS(); fx("yes"); buzz("medium"); closeSheet(); after(before); return;
    }
    if (a === "del") {
      const t = S.tasks[id]; if (!t) return;
      if (window.ORDO_WHY && !(await window.ORDO_WHY({ what: "task", t: t.t, title: "Видалити справу", ok: "Видалити справу" }))) return;     // «Чому?» — у Журнал
      if (t.rep && t.rep.f !== "none" && t.start < today()) { t.end = add(today(), -1); t.mt = Date.now(); }        // історія лишається
      else { t.del = Date.now(); t.mt = t.del; }
      saveS(); buzz("medium"); closeSheet(); after(before); return;
    }
    if (a === "edit") { openSheet("edit", id, k); return; }
    if (a === "done") { const r0 = rec(k, id); setRec(k, id, Object.assign({ st: "done" }, r0 && r0.early ? { early: null } : null)); fx("yes"); buzz("medium"); closeSheet(); after(before); if (isGym(S.tasks[id])) setTimeout(() => openSheet("gym", id, k), 500); return; }
    if (a === "undo") { setRec(k, id, { st: null, note: null }); buzz("light"); closeSheet(); after(before); return; }
    if (a === "fixq") { sh.mode = "fix"; renderSheet(); setTimeout(() => { const f = $("dsF"); if (f) f.focus(); }, 300); return; }
    if (a === "fix") { const n = ($("dsF") || {}).value || ""; setRec(k, id, { st: "fix", note: n.trim() || null }); fx("yes"); buzz("medium"); closeSheet(); after(before); if (isGym(S.tasks[id])) setTimeout(() => openSheet("gym", id, k), 500); return; }
    if (a === "gym") { openSheet("gym", id, k); return; }
    if (a === "slst") { const f = b.dataset.f, d = +b.dataset.d;                 // ‹ › — 15 хв
      if (f === "bed" || f === "wakeV") sh[f] = shiftT(sh[f], d * 15); else sh[f] = Math.max(0, (+sh[f] || 0) + d * 15);
      buzz("light"); renderSheet(); return; }
    if (a === "slsave" || a === "slskip") {
      const t0 = today();
      if (a === "slskip") S.sleep[t0] = { skip: 1, at: Date.now() };
      else {
        const old = S.sleep[t0] || {}, tot = slTotal(sh), N = S.night[t0];
        S.sleep[t0] = { bed: sh.bed || "", wake: sh.wakeV || "", q: sh.q ? +sh.q : old.q || null, min: tot || null, gap: +sh.awake || 0, nap: +sh.nap || 0, manual: 1,
          siren: sh.siren ? 1 : 0, wakes: +sh.awake ? Math.max(1, old.wakes || 0, N && N.at ? 1 : 0) : 0, dream: sh.dream || null, at: Date.now() };
        fx("yes"); buzz("medium");
      }
      saveS(); closeSheet(); after(before); setTimeout(scenes, 900); return;
    }
    if (a === "goals") { closeSheet(); const A = API(); if (A.showTab) setTimeout(() => A.showTab("goals"), 300); return; }
    if (a === "gsave") { readGym(); const g = sh.gym; g.ex = g.ex.filter((e) => e.n && e.sets.some((x) => x.r)); g.at = Date.now();
      if (g.ex.length) GYM.log[k] = g; else delete GYM.log[k]; saveG(); fx("yes"); buzz("medium"); closeSheet(); after(before); return; }
    if (a === "jsend") {
      jFlush(); const J = S.journal[k] = S.journal[k] || {}, tx = $("jText"); if (tx) J.text = tx.value;
      if (!(J.text || "").trim() && !J.mood && !J.meal) { const t2 = $("jText"); if (t2) t2.focus(); return; }
      const first = !J.sent; J.sent = J.sent || Date.now(); J.at = Date.now(); saveS();
      if (API().mealVow && (J.food != null || !J.meal)) API().mealVow(k, J.food);       // стара доповідь лише із зоною — вікна не чіпаємо
      applyJournal(); if (first) fx("yes"); buzz("medium"); sh.edit = false; sh.mealWas = undefined;
      after(before); writerSync(true); confessStatus(); renderSheet();
      if (first && momentsAt("confession").length) setTimeout(() => { closeSheet(); setTimeout(() => momentScene("confession"), 500); }, 1600);
      return;
    }
    if (a === "winplus") { if (window.ORDO_GOLD.useWin("temperance")) { fx("yes"); buzz("medium"); foodPaint(); } return; }
    if (a === "food") { const n = +e.target.closest("[data-food]").dataset.food; foodSet((S.journal[sh.k] || {}).food === n ? null : n); foodSave(); buzz("light"); foodPaint(); return; }     // ще тап по обраній — прибрати
    if (a === "early") { closeSheet(); earlyDone(id, k); return; }
    if (a === "jedit") { sh.edit = true; { const J = S.journal[k] || {}; sh.mealWas = { meal: J.meal || null, food: J.food }; } renderSheet(); return; }
    if (a === "npark" || a === "nskip") {
      const N = S.night[k] = S.night[k] || {}, tx = $("nTxt");
      if (a === "npark") { N.text = tx ? tx.value.trim() : N.text || ""; N.parked = 1; }
      saveS(); sh.step = "breath"; renderSheet(); breathe(); return;
    }
    if (a === "nbend") { clearInterval(nbTimer); nightRest(1); return; }
    if (a === "gdone" || a === "gundo") {
      gyFlush(); readGym();
      const t = S.tasks[id], wk = wKey(k, id), w = GYM.w[wk] = GYM.w[wk] || { start: Date.now() }, gt = $("gyText");
      if (gt) { w.text = gt.value; w.at = Date.now(); }
      if (sh.gym) { const g = sh.gym, marked = g.ex.some((e) => e.sets.some((x) => x.d));
        if (marked) g.ex.forEach((e) => { e.sets = e.sets.filter((x) => x.d); });            // відмічав підходи — у звіт ідуть лише зроблені
        g.ex.forEach((e) => { delete e.open; e.sets.forEach((x) => delete x.d); });
        sh.before = gymBefore(k);
        g.ex = g.ex.filter((e) => e.n && e.sets.some((x) => x.r)); g.at = Date.now(); if (g.ex.length) GYM.log[k] = g; else if (GYM.log[k] && sh.table) delete GYM.log[k]; }
      if (sh.cardio) { readCardio(); const c = { n: sh.cardio.n || "Кардіо", iv: sh.cardio.iv.filter((x) => x.m > 0) };
        if (c.iv.length) { GYM.cd[k] = Object.assign(c, { at: Date.now() }); w.cnote = gt ? gt.value.trim() : w.cnote || ""; w.text = cardioTxt(c) + (w.cnote ? "\n" + w.cnote : ""); } }
      if (GYM.draft && GYM.draft.k === k) delete GYM.draft;
      const wasDone = !!(t && isWin(stOf(t, rec(k, id), k)));
      if (a === "gundo") { w.fin = null; setRec(k, id, { st: null, note: null }); saveG(); buzz("light"); after(before); renderSheet(); return; }
      w.fin = w.fin || Date.now(); saveG();
      /* тренування в день, коли справи за розкладом нема (кардіо в середу, а справа — по понеділках): найближчий день справи переїжджає сюди, як «зробити наперед» —
         денна справа закривається й рахується в привʼязаних цілях */
      if (!wasDone && t && !items(k).some((x) => x.t.id === id)) {
        let nk = null; for (let i = 1; i <= 10 && !nk; i++) { const c = add(k, i), rc = rec(c, id); if (occurs(t, c) && !(rc && (rc.st === "moved" || isFull(stOf(t, rc, c))))) nk = c; }
        if (nk) setRec(nk, id, { st: "moved", to: k, early: 1 }); setRec(k, id, { from: nk || k });
      }
      if (!wasDone) { setRec(k, id, { st: "done" }); fx("yes"); buzz("medium"); }
      after(before); sh.fin = true; renderSheet(); return;
    }
    if (a === "gtable") { sh.table = true; renderSheet(); return; }
    if (a === "gcustom") { readGym(); sh.gym = { ex: [], note: (sh.gym && sh.gym.note) || "", custom: 1 }; sh.gymTpl = gymSig(sh.gym); sh.pick = "new"; buzz("light"); renderSheet(); el0().scrollTop = 0; return; }
    if (a === "gplan") { sh.gym = null; sh.pick = null; buzz("light"); renderSheet(); return; }
    if (a === "gstrong" || a === "gweak") {                                       // «Сила є»: план без зниження ваг — непройдені підходи беруть ваги нового плану
      const R = window.ORDO_ARM; if (!R || !R.setStrong) return;
      readGym(); R.setStrong(a === "gstrong"); const np = R.planTable() || [];
      if (sh.gym && !sh.gym.custom) sh.gym.ex.forEach((e) => { const n = np.find((x) => (x.n || "").toLowerCase() === (e.n || "").toLowerCase()); if (!n) return;
        e.sets.forEach((x, i) => { if (!x.d && n.sets[i]) { x.w = n.sets[i].w; x.r = n.sets[i].r; } }); });
      sh.plan = np; fx(a === "gstrong" ? "yes" : null); buzz("medium"); renderSheet(); return;
    }
    if (a === "cdadd") { readCardio(); const l = sh.cardio.iv[sh.cardio.iv.length - 1] || {}; sh.cardio.iv.push({ m: null, l: l.l == null ? null : l.l }); renderSheet(); setTimeout(() => { const i = el0().querySelectorAll(".cd-m"); if (i.length) i[i.length - 1].focus(); }, 50); return; }
    if (a === "cddel") { readCardio(); sh.cardio.iv.splice(+b.dataset.i, 1); renderSheet(); return; }
    if (a === "cdname") { readCardio(); sh.cardio.n = b.dataset.n; renderSheet(); return; }
    if (a === "gmore") { gyFlush(); openSheet("item", id, k); return; }
    if (a === "gcopy") {
      gyFlush(); readGym();
      const wt = (GYM.w[wKey(k, id)] || {}).text || "", tb = sh.gym && (GYM.log[k] || gymSig(sh.gym) !== sh.gymTpl) ? JSON.parse(JSON.stringify(sh.gym)) : { ex: [], note: "" };
      const t0 = S.tasks[id], txt = gymText(Object.assign({ k }, tb, { text: wt.trim() ? `${t0 ? t0.t + ": " : ""}${wt.trim()}` : "" }));
      const ask = () => prompt("Скопіюй і встав у чат:", txt);
      if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => { b.textContent = "Скопійовано — встав у чат із тренером"; buzz("light"); }, ask); else ask();
      return;
    }
    if (a === "gpick" || a === "gpicknew") { readGym(); sh.pick = a === "gpicknew" ? "new" : +b.dataset.i; renderSheet(); el0().scrollTop = 0; return; }
    if (a === "gpickno") { sh.pick = null; renderSheet(); return; }
    if (a === "gpickx" || a === "gpickown") {
      const n = a === "gpickx" ? b.dataset.n : (($("gyOwn") || {}).value || "").trim(); if (!n) return;
      const R = window.ORDO_ARM, e = R && R.catalog ? R.catalog().find((x) => x.n === n) : null, last = e ? R.stats(e).last : null;
      const sets = last ? last.reps.map((r) => ({ r, w: e.body ? null : last.w })) : [{ r: null, w: null }, { r: null, w: null }, { r: null, w: null }];
      if (sh.pick === "new") sh.gym.ex.push({ n, sets }); else { const x = sh.gym.ex[sh.pick]; if (x) { const same = x.n === n, begun = x.sets.some((z) => z.d); x.n = n; if (!same && !begun) x.sets = sets; } }
      sh.pick = null; buzz("light"); renderSheet(); return;
    }
    if (a === "gadd") { readGym(); sh.gym.ex.push({ n: "", sets: [{ r: null, w: null }] }); renderSheet(); setTimeout(() => { const i = el0().querySelectorAll(".gy-n"); if (i.length) i[i.length - 1].focus(); }, 50); return; }
    if (a === "gset") { readGym(); const e = sh.gym.ex[+b.dataset.i]; const l = e.sets[e.sets.length - 1] || {}; e.sets.push({ r: l.r, w: l.w }); renderSheet(); return; }
    if (a === "gchk") { readGym(); const e = sh.gym.ex[+b.dataset.i], x = e && e.sets[+b.dataset.j]; if (x) { x.d = !x.d; if (x.d && !x.r) x.r = 1; if (e.sets.every((z) => z.d)) { e.open = false; buzz("medium"); } else buzz("light"); } gymDraft(); renderSheet(); return; }
    if (a === "gopen") { readGym(); const e = sh.gym.ex[+b.dataset.i]; if (e) e.open = true; renderSheet(); return; }
    if (a === "gup" || a === "gdown") { readGym(); const i = +b.dataset.i, j = a === "gup" ? i - 1 : i + 1, X = sh.gym.ex; if (X[i] && X[j]) { [X[i], X[j]] = [X[j], X[i]]; } gymDraft(); renderSheet(); return; }
    if (a === "gunset") { readGym(); const e = sh.gym.ex[+b.dataset.i]; if (e && e.sets.length > 1) e.sets.pop(); renderSheet(); return; }
    if (a === "gdel") { readGym(); sh.gym.ex.splice(+b.dataset.i, 1); renderSheet(); return; }
    if (a === "cur" || a === "part") {
      const c = numIn(($("dsC") || {}).value); setRec(k, id, { cur: c == null ? (rec(k, id) || {}).cur || 0 : Math.max(0, c), st: a === "part" ? "part" : null });
      buzz("medium"); closeSheet(); after(before); return;
    }
    if (a === "move") { sh.mode = "move"; renderSheet(); return; }
    if (a === "cancel") { setRec(k, id, { st: "cancel" }); buzz("light"); closeSheet(); after(before); return; }
    if (a === "uncancel") { setRec(k, id, { st: null }); buzz("light"); closeSheet(); after(before); return; }
  }

  /* ------------------------------------------------------------ кліки ------ */
  /* перемикання днів одразу на дотик: на iPhone «клік» інколи не доходить; повторний клік після дотику ігноруємо */
  let navTapAt = 0;
  function goDay(nv) {
    if (nv.dataset.dday) view = nv.dataset.dday;
    else { const n = +nv.dataset.dnav; view = n === 0 ? today() : add(view || today(), n); }
    buzz("light"); renderSoon();
  }
  let rq = 0;
  const renderSoon = () => { if (!rq) rq = requestAnimationFrame(() => { rq = 0; render(); }); };      // кілька швидких тапів — один показ
  function onBodyTouch(e) {
    const nv = e.target.closest && e.target.closest("[data-dnav], [data-dday]"); if (!nv || e.pointerType === "mouse") return;
    navTapAt = Date.now(); e.preventDefault(); goDay(nv);
  }
  function onBody(e) {
    if (e.target.closest("[data-hsync]")) { phoneSync(); return; }
    const nv0 = e.target.closest("[data-dnav], [data-dday]");
    if (nv0) { if (Date.now() - navTapAt > 700) goDay(nv0); return; }
    const g = e.target.closest("[data-dgo]"); if (g) { const A = API(); if (A.showTab) A.showTab("stats"); return; }
    const nv = e.target.closest("[data-dnav]");
    if (nv) { const n = +nv.dataset.dnav; view = n === 0 ? today() : add(view || today(), n); buzz("light"); render(); return; }
    const mk = e.target.closest("[data-dmark]"); if (mk) { mark(mk.dataset.dmark, view); return; }
    const pl = e.target.closest("[data-dplus]"); if (pl) { plus(pl.dataset.dplus, view); return; }
    const af = e.target.closest("[data-appfix]");
    if (af) { e.stopPropagation(); const [k, n] = af.dataset.appfix.split("|"); openSheet("hfix", "app:" + n, k); return; }     // 14.12.2026: лист замість prompt
    const hfx = e.target.closest("[data-hfix]");
    if (hfx) { e.stopPropagation(); openSheet("hfix", hfx.dataset.hfix || null, hfx.dataset.hk || view || today()); return; }
    const qd = e.target.closest("[data-dqdone]"); if (qd) { qDone(qd.dataset.dqdone); return; }
    const qp = e.target.closest("[data-dqplus]"); if (qp) { qPlus(qp.dataset.dqplus); return; }
    const nw = e.target.closest("[data-dnew]"); if (nw) { openSheet("edit", null, view); return; }
    const xb = e.target.closest("[data-dxp]"); if (xb) { openSheet("xp", null, xb.dataset.dxp); return; }
    if (e.target.closest("[data-dsleep]") && (view || today()) === today()) { openSheet("sleep", null, today()); return; }
    if (e.target.closest("[data-dwatch]")) { openSheet("watch", null, today()); return; }
    { const rp = e.target.closest("[data-dreply]"); if (rp) { buzz("light"); replyLine(+rp.dataset.dreply); return; } }     // 3.12: оголошення з розмовою
    if (e.target.closest("[data-dnews]")) { if (!newsOpen) newsOpen = true; else newsI++; buzz("light"); render(); return; }     // перший тап — розгорнути, далі — наступне слово
    if (e.target.closest("[data-dqtog]")) { LS.set("ordo.k.qOpen", !qOpenNow()); buzz("light"); render(); return; }
    if (e.target.closest("[data-dnight]")) { nightOpen = !nightOpen; buzz("light"); render(); return; }
    if (e.target.closest("[data-dmore]")) { dayMore = !dayMore; buzz("light"); render(); return; }
    if (e.target.closest("[data-dloh]")) { buzz("medium"); lohConfirm(); return; }
    { const lt = e.target.closest("[data-dletter]"); if (lt) { buzz("light"); openLetter(lt.dataset.dletter); return; } }
    const gg = e.target.closest("[data-dgymgo]"); if (gg) { buzz("light"); openSheet("gym", gg.dataset.dgymgo, view || today()); return; }
    const op = e.target.closest("[data-dopen]"); if (op) { const t = S.tasks[op.dataset.dopen]; if (srcOf(t) === "journal" && (view || today()) <= today()) { openJournal(view); return; } openSheet(isGym(t) && (view || today()) <= today() ? "gym" : "item", op.dataset.dopen, view); return; }
    const q = e.target.closest("[data-dq]"); if (q) { qSheet(q.dataset.dq); }
  }
  /* «Друге дихання» (жетон з крамниці): провалений квест — ще 2 дні; лічильник — 85% мети, зроблене зараховано */
  const canBreath = (q) => q.st === "fail" && !q.stake && !q.revived && q.end && diff(q.end, today()) < 1 && !!(window.ORDO_GOLD && window.ORDO_GOLD.can && window.ORDO_GOLD.can("breath"));
  function secondWind(q) {
    q.revived = 1; q.at = Date.now();
    if (q.type === "count" && q.target) {
      const tg = Math.ceil(q.target * 0.85);
      Q.list.push(Object.assign({}, q, { id: q.id + "b", pid: q.pid + "~b", t: `Друге дихання: ${q.t}`, target: tg, st: "active", from: q.from, until: add(today(), 1), retry: 1, revived: 0, end: null, offerOn: today(),
        desc: `Ще два дні: ${fmtN(tg)} ${uShow(q.unit)} замість ${fmtN(q.target)}. Зроблене зараховано.`, at: Date.now() }));
    } else Q.list.push(Object.assign({}, q, { id: q.id + "b", pid: q.pid + "~b", t: `Друге дихання: ${q.t}`, st: "active", from: today(), until: add(today(), 1), retry: 1, revived: 0, end: null, offerOn: today(), at: Date.now() }));
    saveQ();
  }
  /* «Пломба відпочинку»: учора пропущено повторювану справу з ланцюжком 3+ — день записано як відпочинок (ланцюжок не рветься); одна пломба — один день */
  function restSeal() {
    const t0 = today(), y = add(t0, -1), G = window.ORDO_GOLD;
    if (Q.clock.rest === t0 || !G || !G.tokens || G.tokens("rest") <= 0) return;
    Q.clock.rest = t0;
    const hit = items(y).filter(({ t, r }) => t.rep && t.rep.f !== "none" && ["miss", "part"].includes(stOf(t, r, y)) && chainBefore(t, y) >= 3);
    if (!hit.length || !G.use("rest")) { saveQ(); return; }
    hit.forEach(({ t }) => setRec(y, t.id, { st: "cancel", rest: 1 })); saveQ();
    setTimeout(() => toast(`Пломба відпочинку: ${hit.map(({ t }) => `«${esc(t.t)}»`).join(", ")} — ланцюжок цілий`, "is-gift"), 1800);
  }
  /* квест: шторка з подробицями */
  function qSheet(id) {
    const q = Q.list.find((x) => x.id === id); if (!q) return;
    const el = sheetEl(); sh = { mode: "quest", id };
    const left = q.until ? diff(today(), q.until) : 0;
    el.innerHTML = `<div class="sheet__grip"></div><div class="gs-kicker dy-kick--${q.rar}">${RAR[q.rar].n.slice(0, -2)}а місія</div><div class="sheet__title dy-sht">${esc(q.t)}</div>
      ${q.desc ? `<p class="dy-note">${esc(q.desc)}</p>` : ""}
      <div class="sheet__stat">${q.st === "active" ? (left < 0 ? "строк минув — звіряю останні дані" : left === 0 ? "сьогодні останній день" : `до ${human(q.until)}`) : q.st === "done" ? "виконано" : q.st === "fail" ? (q.broke ? `порушено: ${esc(q.broke)}` : "не встиг") : ""} · ${coinXs()}+${fmtN(qGold(q))} ${CRED(qGold(q))} · +${fmtN(q.xp)} досвіду</div>
      ${canBreath(q) ? `<button class="btn btn--gold" type="button" data-dqs="breath">${window.ORDO_GOLD.tkIc ? window.ORDO_GOLD.tkIc("breath", "gd-tk--btn") : ""}Друге дихання — ще 2 дні, 85% мети</button>` : ""}
      ${q.st === "active" && q.type === "count" ? `<div class="dy-f dy-f--row dy-f--cur"><label>Зараз</label><input class="dy-in dy-in--n" id="dqC" inputmode="decimal" value="${q.cur || 0}"><span class="dy-unit">/ ${fmtN(q.target)} ${esc(uShow(q.unit))}</span></div>` : ""}
      ${q.stake ? `<p class="dy-note dy-note--t">Маневр: застава ${fmtN(q.stake)} ${q.st === "active" ? "заморожена" : q.st === "done" ? "вернулась подвоєною" : "згоріла"}. Виконаєш — ${fmtN(q.stake * 3)} ${CRED(q.stake * 3)} разом; ні — застава згорає. Відмовитись — теж згорає.</p>` : ""}
      ${gearHTML(q)}
      ${q.st === "active" && q.hold ? `<p class="dy-note dy-note--t">Це протокол на строк: виконано — коли витримаєш до ${human(q.until)} включно. Корабель зарахує сам${q.from ? ` · день ${Math.min(diff(q.from, today()) + 1, diff(q.from, q.until) + 1)} з ${diff(q.from, q.until) + 1}` : ""}.</p>` : ""}
      ${q.st === "active" ? `<div class="dy-acts">${q.type === "count" ? `<button class="btn btn--gold" type="button" data-dqs="cur">Записати</button>` : q.hold ? "" : `<button class="btn btn--gold" type="button" data-dqs="done">Виконано</button>`}
        <button class="btn btn--ghost" type="button" data-dqs="drop">Відмовитись</button></div>` : ""}
      ${canBreath(q) ? `<button class="btn btn--ghost" type="button" data-dqs="letgo">Відпустити — без другого дихання</button>` : ""}
      <button class="btn btn--ghost" type="button" data-dqs="close">Закрити</button>`;
    el.onclick = async (e) => {
      const b = e.target.closest("[data-dqs]"); if (!b) return; e.stopPropagation();
      const a = b.dataset.dqs;
      if (a === "close") { closeSheet(); el.onclick = null; return; }
      if (a === "done") { closeSheet(); el.onclick = null; qDone(q.id); return; }
      if (a === "cur") { const c = numIn(($("dqC") || {}).value); if (c != null) { q.cur = Math.max(0, c); q.at = Date.now(); if (q.target && q.cur >= q.target) { closeSheet(); el.onclick = null; qDone(q.id); return; } saveQ(); } closeSheet(); el.onclick = null; render(); return; }
      if (a === "re" || a === "up") { closeSheet(); el.onclick = null; setTimeout(() => swapQuest(q, a === "up"), 420); return; }
      if (a === "ext") { const paid = q.type !== "budget" && !q.flash && !q.hold && window.ORDO_GOLD.use("extend", true); if (paid) { q.until = add(q.until, 1); q.at = Date.now(); saveQ(); fx("yes"); toast(`місія — до <b>${human(q.until)}</b> · ${paid}`); } closeSheet(); el.onclick = null; render(); return; }
      if (a === "breath") { if (canBreath(q) && window.ORDO_GOLD.use("breath")) { secondWind(q); fx("yes"); buzz("medium"); toast(`Друге дихання: <b>${esc(q.t)}</b> — до ${human(add(today(), 1))}`, "is-gift"); } closeSheet(); el.onclick = null; render(); return; }
      if (a === "drop" && q.stake && q.st === "active" && !confirm(`Маневр: застава ${fmtN(q.stake)} ${CRED(q.stake)} згорить. Відмовитись?`)) return;
      if (a === "drop" && q.st === "active" && window.ORDO_WHY && !(await window.ORDO_WHY({ what: "quest", t: q.t, title: "Відпустити місію", ok: "Відпустити місію" }))) return;     // «Чому?» — у Журнал
      if (a === "drop") { q.st = "declined"; q.at = Date.now(); saveQ(); buzz("light"); closeSheet(); el.onclick = null; render(); toast(`Місію «${esc(q.t)}» відпущено`); }
      if (a === "letgo") { q.revived = 1; q.at = Date.now(); q.stAt = Date.now(); saveQ(); buzz("light"); closeSheet(); el.onclick = null; render(); }
    };
    fx("open"); buzz("light");
    const sc = $("scrim"); if (sc) sc.classList.add("open");
    requestAnimationFrame(() => el.classList.add("open"));
  }

  /* ============================================ ЖУРНАЛ: імпульс й нагороди === */
  /* 23.12.2026: зведення «на один погляд» для ряду показників і меню вкладок (panel.js) — лише читання */
  function glance() {
    const k = today(), L = items(k), f = faith(), lv = levelOf(totalXP());
    return { done: L.filter(({ t, r }) => isWin(stOf(t, r, k))).length, all: L.filter(({ t, r }) => inPlay(stOf(t, r, k))).length, quests: Q.list.filter((q) => q.st === "active" && (q.from || q.offerOn || "9999") >= "2026-11-30").length,
      valor: valor(k), d30: f.d30, n30: f.n30, lv: lv.L, rank: lv.rank.name, lvp: Math.max(0, Math.min(1, (lv.xp - lv.from) / (lv.to - lv.from))) };
  }
  function gloryHTML() {
    const lv = levelOf(totalXP()), p = Math.min(1, (lv.xp - lv.from) / (lv.to - lv.from));
    const last14 = []; for (let i = 13; i >= 0; i--) { const k = add(today(), -i); last14.push({ k, xp: Object.values(X.e).filter((e) => e.d === k).reduce((a, e) => a + e.xp, 0) }); }
    const mx = Math.max(50, ...last14.map((x) => x.xp));
    const qn = (r) => Q.list.filter((q) => q.st === "done" && q.rar === r && (q.from || q.offerOn || "9999") >= "2026-11-30").length;
    let h = `<section class="st-sec dy-glory"><div class="st-h">Імпульс</div>
      <div class="dy-g__top">${emblem(lv.ri, "em--big")}<div><b class="dy-g__rank">${esc(lv.rank.name)}</b><span class="dy-g__lv">рівень ${lv.L} · ${fmtN(lv.xp)} досвіду</span>
        <div class="dy-rank__bar"><i style="width:${Math.round(p * 100)}%"></i></div>
        <span class="dy-g__next">до ${lv.L + 1}-го рівня — ${fmtN(lv.to - lv.xp)}${lv.next ? ` · звання «${esc(lv.next.name)}» з ${lv.next.lv}-го` : ""}</span></div></div>
      <div class="dy-g__bars" aria-label="Досвід за 14 днів">${last14.map((x) => `<i style="height:${Math.round(4 + 40 * x.xp / mx)}px" title="${human(x.k)}: ${x.xp}"></i>`).join("")}</div>
      <div class="dy-g__qs"><span class="dy-q--rare"><b>${qn("rare")}</b>рідкісних</span><span class="dy-q--legend"><b>${qn("legend")}</b>легендарних</span><span class="dy-q--myth"><b>${qn("myth")}</b>міфічних</span></div>
      ${(() => { const f = faith(); return `<div class="dy-g__qs dy-g__faith"><span><b>${f.total}</b>${R.pl(f.total, ["доба", "доби", "діб"])} на курсі</span><span><b>${f.d30}/${f.n30}</b>за 30 днів</span><span><b>${f.best}</b>найдовше поспіль</span></div>`; })()}
      ${medalsLink()}`;
    const done = Q.list.filter((q) => q.st === "done" && (q.from || q.offerOn || "9999") >= "2026-11-30").slice(-6).reverse();
    if (done.length) h += `<div class="st-h st-h--sub">Хроніка місій</div><ul class="dy-qlog">${done.map((q) => `<li class="dy-q--${q.rar}"><b><i class="dy-qlog__ok">✓</i>${q.path ? PTH("місія основного шляху") : ""}${esc(q.t)}</b><span>${human(q.end)} · ${qRew(q)}</span></li>`).join("")}</ul>`;
    return h + `</section>`;
  }

  /* ============================================================ МЕДАЛІ =====
     23.12.2026: окремий екран (Журнал із ними був на 13 екранів). У Журналі — картка з трьома останніми; тут — останні здобутки,
     найближчі три, групи (розгортаються тапом: здобуті видно завжди, решта — після «показати») і шлях звань */
  const achGot = () => ACHS.filter((a) => ACH[a.id]).sort((a, b) => (ACH[a.id] < ACH[b.id] ? 1 : ACH[a.id] > ACH[b.id] ? -1 : 0));
  const achPast = (a) => ACH[a.id] && ACH[a.id] < S2;
  const achName = (a) => (achPast(a) ? FEATS_N[a.id] || a.n : a.n);
  const achNew = (a) => ACH[a.id] && !achPast(a) && ACH[a.id] >= add(today(), -1) && !(LS.get("ordo.k.achSeen", {}) || {})[a.id];
  function medalsLink() {
    const got = achGot(); if (window.ORDO_GOLD && window.ORDO_GOLD.wantAch) window.ORDO_GOLD.wantAch(got.slice(0, 3).map((a) => a.art || a.id));
    return `<button type="button" class="md-open" data-medals><span class="md-open__f">${got.slice(0, 3).map((a) => `<span class="dy-a is-on tier-${a.tier || "gold"}">${achFace(a)}</span>`).join("")}</span>
      <span class="md-open__t"><b>Медалі <span class="md-n">${got.length}<i>/${ACHS.length}</i></span></b><em>${got.length ? `${achNew(got[0]) ? "нова" : "остання"}: ${esc(achName(got[0]))}` : "перша ще попереду"}</em></span><i class="md-open__go">›</i></button>`;
  }
  let mdOpen = {};                                                        // які групи розгорнуто повністю (до закриття застосунку)
  function medalsHTML() {
    const GD = window.ORDO_GOLD, lv = levelOf(totalXP()), c = ctx(), got = achGot();
    if (GD && GD.wantAch) { GD.wantAch(ACHS.filter((a) => !a.shut).map((a) => a.art || a.id)); if (GD.want) GD.want(RANKS.map((r, i) => "rank:" + i)); }
    const medal = (a, big) => { const at = ACH[a.id], past = achPast(a), pr = at ? null : progOf(a, c), show = pr && pr[1] > 1 && pr[0] > 0;
      return `<div class="dy-a${at ? " is-on" : ""}${achNew(a) ? " is-new" : ""}${past ? " is-past" : ""}${a.path ? ` dy-a--path t-${a.tier}${a.shut ? " is-shut" : ""}` : ""} tier-${at ? a.tier || "gold" : "ash"}" data-ach="${a.id}" role="button" tabindex="0">${achFace(a)}<b>${esc(achName(a))}</b><span>${at ? (big && past ? "сезон Ордену · " : "") + human(at) : esc(a.h)}</span>${show ? `<span class="dy-a__p"><i style="width:${Math.max(4, Math.round(100 * pr[0] / pr[1]))}%"></i></span>` : ""}</div>`; };
    let h = "";
    if (got.length) h += `<section class="md-sec"><div class="st-h">Останні</div><div class="md-top">${got.slice(0, 3).map((a) => medal(a, 1)).join("")}</div></section>`;
    const near = ACHS.filter((a) => !ACH[a.id]).map((a) => ({ a, p: progOf(a, c) })).filter((x) => x.p && x.p[1] > 1 && x.p[0] > 0 && x.p[0] < x.p[1]).sort((x, y) => y.p[0] / y.p[1] - x.p[0] / x.p[1]).slice(0, 3);
    if (near.length) h += `<section class="md-sec"><div class="st-h">Найближчі</div><ul class="md-near">${near.map(({ a, p }) => `<li data-ach="${a.id}" role="button" tabindex="0"><span class="tier-ash dy-a">${achFace(a)}</span><span class="md-near__b"><b>${esc(a.n)}</b><em>${esc(a.h)}</em><span class="dy-a__p"><i style="width:${Math.round(100 * p[0] / p[1])}%"></i></span></span><span class="md-near__n">${fmtN(p[0])}<i>/${fmtN(p[1])}</i></span></li>`).join("")}</ul></section>`;
    const vows = (D().VOWS || []).map((v) => { const s = API().streak ? API().streak(v) : 0, t = [30, 90, 180, 365].filter((n) => s >= n); return t.length ? { v, n: t[t.length - 1] } : null; }).filter(Boolean);
    if (vows.length) h += `<section class="md-sec"><div class="st-h">Пломби протоколів <em class="md-c">${vows.length}</em></div><div class="dy-ach">${vows.map((m) => `<div class="dy-a is-on dy-a--vow"><svg><use href="#i-${m.v.icon}"/></svg><b>${esc(m.v.name)} · ${m.n}</b><span>пломба протоколу</span></div>`).join("")}</div></section>`;
    h += pathHTML(medal);
    h += ACH_G.map(([g, name]) => { if (g === "path") return ""; const L = ACHS.filter((a) => achG(a) === g); if (!L.length) return "";
      const n = L.filter((a) => ACH[a.id]).length, on = L.filter((a) => ACH[a.id] && !achPast(a)), off = L.filter((a) => !ACH[a.id]), all = !!mdOpen[g];
      return `<section class="md-sec md-g"><div class="st-h">${esc(name)} <em class="md-c">${n}/${L.length}</em></div><span class="md-bar"><i style="width:${Math.round(100 * n / L.length)}%"></i></span>
        ${on.length || (all && off.length) ? `<div class="dy-ach">${on.concat(all ? off : []).map((a) => medal(a)).join("")}</div>` : ""}
        ${off.length ? `<button type="button" class="md-more" data-mdg="${g}">${all ? "згорнути" : `ще ${off.length} ›`}</button>` : ""}</section>`; }).join("");
    const old = got.filter(achPast);                                        // здобуте до 1.12 — окремою згорнутою полицею, щоб не заступало нове
    if (old.length) h += `<section class="md-sec"><div class="st-h">Архів Ордену <em class="md-c">${old.length}</em></div>${mdOpen.past ? `<div class="dy-ach">${old.map((a) => medal(a)).join("")}</div>` : ""}<button type="button" class="md-more" data-mdg="past">${mdOpen.past ? "сховати" : `${old.length} ${R.pl(old.length, ["медаль", "медалі", "медалей"])} до 1 грудня ›`}</button></section>`;
    h += `<section class="md-sec"><div class="st-h">Шлях звань</div><ol class="dy-ranks">${RANKS.map((r, i) => `<li class="${i < lv.ri ? "is-past" : i === lv.ri ? "is-on" : ""}" data-rank="${i}" role="button">${rankFace(i)}<b>${esc(r.name)}</b><span>з ${r.lv}-го</span></li>`).join("")}</ol></section>`;
    return h;
  }
  function renderMedals() {
    const box = $("medalsBody"); if (!box) return;
    const sub = $("mdSub"), n = ACHS.filter((a) => ACH[a.id]).length; if (sub) sub.textContent = `${n} з ${ACHS.length} здобуто`;
    box.innerHTML = medalsHTML();
    box.onclick = (e) => { const b = e.target.closest("[data-mdg]"); if (!b) return; const g = b.dataset.mdg; mdOpen[g] = !mdOpen[g]; buzz("light"); renderMedals(); };
  }
  function renderStatsIfOpen() { const A = API(); if (A.tab && A.tab() === "medals") renderMedals(); if (A.tab && A.tab() === "stats" && A.renderStats) A.renderStats(); if (A.tab && A.tab() === "treasury" && A.renderTreasury) A.renderTreasury(); }

  /* ============================================================ ПИСАР ====== */
  /* зведення для нічного писаря: що відбувається в житті корабля (шифрується ключем сховища) */
  /* ====================================================== БАНЕР МЕДАЛІ ====
     Здобута нагорода — банер із її зображенням, за що й що дала. Показано — позначка в спільному стані (S.ban, синхронізується):
     банер, який уже бачив на телефоні, на компі не зʼявиться. Перший запуск — лише сьогоднішні. */
  let banBusy = false;
  function medalCheck() {
    if (banBusy) return;
    const old = LS.get("ordo.k.achBan", null);                                  // стара позначка цього пристрою — раз доливаємо у спільну
    if (old) { S.ban = Object.assign(S.ban || {}, old); try { localStorage.removeItem("ordo.k.achBan"); } catch (e) {} saveS(); }
    if (!S.ban) { S.ban = {}; Object.keys(ACH).forEach((id) => { if (ACH[id] < today()) S.ban[id] = 1; }); saveS(); }
    const seen = S.ban;
    const due = ACHS.filter((a) => ACH[a.id] && !seen[a.id]).sort((a, b) => (ACH[a.id] < ACH[b.id] ? -1 : 1));
    if (!due.length) return;
    const taken = () => { const x = H(); return (x && x.isOpen()) || document.querySelector(".sheet.open, .confirm.open, .rite.open, .kc, .sty-intro") || document.hidden || busy; };
    if (taken()) { setTimeout(medalCheck, 2500); return; }
    if (held()) { setTimeout(medalCheck, 2500); return; }                      // іде синк: можливо, цей банер уже показано на іншому пристрої
    { const V = window.ORDO_VAULT;                                              // і ще раз питаємо сервер просто перед показом
      if (V && V.fresh && !medalCheck.ok) { banBusy = true; V.fresh().then((ok) => { banBusy = false; if (ok) medalCheck.ok = 1; setTimeout(medalCheck, ok ? 0 : 2500); }).catch(() => { banBusy = false; }); return; }
      medalCheck.ok = 0; if (S.ban[due[0].id]) { setTimeout(medalCheck, 50); return; } }
    banBusy = true; S.ban[due[0].id] = 1; saveS();                               // позначаємо, щойно показали (а не після тапу) — інший пристрій дізнається одразу
    claimOk("ban:" + due[0].id).then((ok) => { if (!ok) { banBusy = false; setTimeout(medalCheck, 50); return; }
      /* 24.11: арт медалі — спершу просимо й чекаємо до ~4 с (банер без картинки виглядав порожнім); не встиг — підставимо, коли доїде */
      const GD = window.ORDO_GOLD, a = due[0]; if (GD && GD.want && !(GD.achArt && GD.achArt(a.art || a.id))) GD.want(["ach:" + (a.art || a.id)]);
      let n = 0; const go = () => { if (GD && GD.achArt && !GD.achArt(a.art || a.id) && n++ < 8) { setTimeout(go, 500); return; } if (taken() || held()) { setTimeout(go, 1200); return; } showBanner(a, due.length - 1, () => { banBusy = false; setTimeout(medalCheck, 350); }); }; go(); });
  }
  function showBanner(a, more, done) {
    const gname = (ACH_G.find(([g]) => g === achG(a)) || [])[1] || "", gold = ACH[a.id] >= "2026-11-08" ? ECON.achGold(a.xp, ACH[a.id]) : 0;
    const el = document.createElement("div"); el.className = `ach-ban tier-${a.tier || "gold"}`; el.setAttribute("role", "dialog");
    el.innerHTML = `<div class="ach-ban__card"><div class="ach-ban__rays"></div>
      <div class="ach-ban__k">${TIERN[a.tier] || "золота"} нагорода · ${esc(gname.toLowerCase())}</div>
      <div class="ach-big tier-${a.tier || "gold"} is-on">${achFace(a, true)}</div>
      <div class="ach-ban__t">Нагороду здобуто</div><div class="ach-ban__n">${esc(a.n)}</div>
      <p class="ach-ban__h">${esc(a.h)}</p>
      ${a.xp || gold ? `<p class="ach-ban__r">${gold ? `<b>+${fmtN(gold)}</b> ${CRED(gold)}` : ""}${a.xp ? `${gold ? " · " : ""}<b>+${fmtN(a.xp)}</b> досвіду` : ""}</p>` : `<p class="ach-ban__r">почесна — на згадку</p>`}
      <button class="btn btn--gold" type="button">${more > 0 ? `Далі · ще ${more}` : "Прийняти"}</button></div>`;
    document.body.appendChild(el); void el.offsetWidth; el.classList.add("on"); fx("date"); buzz("heavy");
    const late = () => { const b = el.querySelector(".ach-big"); if (b && !b.querySelector("img") && window.ORDO_GOLD && window.ORDO_GOLD.achArt && window.ORDO_GOLD.achArt(a.art || a.id)) b.innerHTML = achFace(a, true); };
    window.addEventListener("ordo-art", late);
    const t0 = performance.now();
    el.addEventListener("click", (e) => { if (performance.now() - t0 < 600 || (!e.target.closest("button") && e.target.closest(".ach-ban__card"))) return;
      el.classList.remove("on"); window.removeEventListener("ordo-art", late); setTimeout(() => { el.remove(); done(); }, 260); });
  }

  /* ====================================================== ЛИСТИ-ЗВІТИ =====
     Писар пише лист-звіт у неділю (тиждень) і в останній день місяця (місяць). Лист приходить раз на день сам
     («зламати пломбу» або «пізніше»), відкладений — чекає карткою в «Дні». Пройдений до кінця — позначка в S.lt
     (синхронізується) і зарахування справи «Weekly review» / «Monthly review» на дату листа. */
  const LTR_FROM = "2026-11-08";
  const LTRS = () => ((window.ORDO_DATA && window.ORDO_DATA.LETTERS) || []).filter((l) => l && l.id >= LTR_FROM);
  const ltKind = (L) => L.kind || (L.id === endOfMonth(L.id) ? "month" : wd(L.id) === 7 ? "week" : null);
  const ltRead = (id) => !!(S.lt && S.lt[id]);
  /* лист для дня k: на сам день; на сьогодні — ще й непрочитаний за останні 6 днів (відкладений) */
  function letterFor(k) {
    const L = LTRS().find((l) => l.id === k); if (L) return L;
    if (k !== today()) return null;
    return LTRS().filter((l) => l.id < k && l.id >= add(k, -6) && !ltRead(l.id)).sort((a, b) => (a.id < b.id ? 1 : -1))[0] || null;
  }
  function ltFrom(L) {
    const D = window.ORDO_DATA || {}, K = D.KEEPERS || {};
    if (L.from === "seneschal") return (D.SENESCHAL || {}).name || "Інтендант";
    return (K[L.from] || {}).name || "Командор";
  }
  function letterCard(k) {
    const L = letterFor(k); if (!L || L.id <= "2026-11-30") return "";          // листи Ордену — лише в Архіві Ордену (Журнал)
    const kind = ltKind(L), what = kind === "month" ? "звіт місяця" : kind === "week" ? "звіт тижня" : "лист";
    if (ltRead(L.id)) return `<button type="button" class="dy-letter is-read" data-dletter="${esc(L.id)}"><span>✉</span><b>${esc(L.title || "Лист корабля")}</b><em>${what} · прочитано — перечитати</em></button>`;
    const task = kind ? reviewTask(kind, L.id) : null;
    return `<button type="button" class="dy-letter" data-dletter="${esc(L.id)}"><span>✉</span><b>${esc(L.title || "Лист корабля")}</b><em>${what} від: ${esc(ltFrom(L))}${L.id !== k ? ` · від ${human(L.id)}` : ""}${task ? ` · зарахує «${esc(task.t)}»` : ""}</em><i>зламати пломбу ›</i></button>`;
  }
  /* справа-ревю: за назвою (Weekly review / Monthly review, або «тижневе / місячне ревю») */
  function reviewTask(kind, k) {
    const re = kind === "month" ? /month(ly)?\s*review|місячн\S*\s+(ревю|огляд|звіт)/i : /week(ly)?\s*review|тижнев\S*\s+(ревю|огляд|звіт)/i;
    return Object.values(S.tasks).find((x) => !x.del && x.start <= k && (!x.end || x.end >= k) && re.test(ver(x, k).t || "")) || null;
  }
  function reviewDone(kind, k) {
    const t = reviewTask(kind, k); if (!t) return null;
    const id = t.id; if (isWin(stOf(t, rec(k, id), k))) return null;
    const before = totalXP();
    if (!items(k).some((x) => x.t.id === id)) {          // справа на інший день (ревю місяця — 1-го, а лист — 30-го): найближчий її день переїжджає сюди
      let nk = null; for (let i = 1; i <= 40 && !nk; i++) { const c = add(k, i), rc = rec(c, id); if (occurs(t, c) && !(rc && (rc.st === "moved" || isFull(stOf(t, rc, c))))) nk = c; }
      if (nk) setRec(nk, id, { st: "moved", to: k, early: 1 }); setRec(k, id, { from: nk || k });
    }
    setRec(k, id, { st: "done" });
    if (k < add(today(), -3) && k >= add(today(), -6)) { const x = items(k).find((y) => y.t.id === id); if (x) putXP(`t:${id}:${k}`, xpTask(x.t, x.r, k), "task", t.t, k); }     // 24.12.2026: відкладений лист (4–6 діб) — settle() рахує лише 3 доби, і ревю «зараховувалось» без досвіду
    fx("yes"); buzz("medium"); after(before);
    return t;
  }
  /* лист пройдено до кінця (кличе ORDO_HALL.letter — з картки, з автопоказу й з пуша) */
  function letterRead(id) {
    const L = LTRS().find((l) => l.id === id); if (!L) return;
    S.lt = S.lt || {}; if (S.lt[id]) return;
    S.lt[id] = Date.now(); saveS();
    const kind = ltKind(L), t = kind ? reviewDone(kind, id) : null;
    render(); toast(t ? `✉ Лист прочитано — <b>${esc(t.t)}</b> зараховано` : "✉ Лист прочитано", "is-gift");
  }
  async function openLetter(id) {
    const h = H(); if (!h || !h.letter || h.isOpen()) return;
    S.ltOff = today(); saveS();
    await h.letter(id);
  }
  /* сам приходить раз на день: «зламати пломбу» або «пізніше» (тоді — картка в «Дні») */
  async function letterScene() {
    const L = letterFor(today()); if (!L || ltRead(L.id) || (S.ltOff || LS.get("ordo.k.ltOff", "")) === today()) return true;
    if (!(await claimOk("lt:" + L.id + ":" + today()))) { S.ltOff = today(); saveS(); return true; }
    S.ltOff = today(); saveS();
    const r = await H().letter(L.id, { offer: true });
    return r !== false;
  }
  /* вибори в діалогах писаря (m: момент, e: подія, l: лист): що саме натиснуто й чи дійшов до кінця — писар бачить це у зведенні.
     Пройдене до кінця вдруге не переписується (перечитування з архіву чи картки) */
  function picker(k, n) {
    if (!Array.isArray(n) || !n.some((x) => x && x.c && x.c.length)) return null;
    S.pick = S.pick || {}; if (S.pick[k] && S.pick[k].end) return null;
    const old = add(today(), -60); Object.keys(S.pick).forEach((x) => { if (!S.pick[x] || S.pick[x].d < old) delete S.pick[x]; });
    S.pick[k] = { d: today(), c: [], end: 0 }; saveS();
    const cur = () => { S.pick = S.pick || {}; return S.pick[k] || (S.pick[k] = { d: today(), c: [], end: 0 }); };
    return { on: (t) => { cur().c.push(String(t || "").slice(0, 90)); saveS(); }, end: (ok) => { if (ok) { cur().end = 1; saveS(); } } };
  }
  function writerState() {
    const A = API(), t0 = today(), vows = D().VOWS || [], LOG = LS.get("ordo.log", []), lv = levelOf(totalXP());
    const since = (n) => add(t0, -n), days14 = []; for (let i = 13; i >= 0; i--) days14.push(add(t0, -i));
    /* виконання за 2 тижні — з тих самих справ дня, що й у списку (перенесені рахуються там, де зроблені) */
    const rate = (t) => { let o = 0, w = 0; days14.forEach((k) => { if (k > t0) return; const x = items(k).find((y) => y.t.id === t.id); if (!x) return; const st = stOf(t, x.r, k); if (st === "moved" || st === "cancel") return; o++; if (isWin(st)) w++; }); return o ? `${w}/${o}` : null; };
    const G = LS.get("ordo.goals", { y: {}, m: {} }), mk = t0.slice(0, 7), yk = t0.slice(0, 4);
    const goals = (P) => P ? (P.items || []).map((it) => Object.assign({ t: it.t, type: it.type || "once", done: !!it.done, cur: it.cur, target: it.target, rar: it.rar || "rare" }, it.lost ? { lost: it.lost } : {}, it.note ? { note: it.note } : {}, it.src ? { src: it.src } : {})) : [];
    /* 30.11.2026: писарю — і наступний період (цілі, виставлені наперед), і сюжет: етап, сюжетні місії, що пілот уже дізнався про екіпаж */
    const nm = (() => { const d = new Date(+t0.slice(0, 4), +t0.slice(5, 7), 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; })(), ny = String(+yk + 1);
    const SY = window.ORDO_STORY, story = (() => { try { const p = SY && SY.period ? SY.period() : null, g = p && SY.gateOf ? SY.gateOf(p) : null;
      return p ? { period: { id: p.id, t: p.t, from: p.from, to: p.to }, stops: (p.stops || []).map((x) => ({ d: x.d, t: x.t })), launched: SY.launched ? !!SY.launched() : null,
        gate: g ? { id: g.id, t: g.t, need: g.need, done: g.done, passed: g.passed, pending: g.pending || undefined, from: g.from, to: g.to, left: g.left, items: g.items.map((x) => ({ t: x.t, k: x.k, n: x.n, v: Math.round(x.v || 0), ok: x.ok })) } : null,
        scenesSeen: (((D().STORY || {}).scenes || []).filter((m) => S.mom && S.mom[m.id]).map((m) => m.id)) } : null; } catch (e) { return null; } })();
    const crew = (() => { const L = D().LIFE || {}, o = {}, CR = window.ORDO_CREW; Object.keys(L).forEach((w) => { let h = []; try { h = JSON.parse(localStorage.getItem("ordo.hall.life." + w) || "[]") || []; } catch (e) {} o[w] = { heard: h.length, of: L[w].length, bios: h.map((i) => (L[w][i] || {}).bio).filter(Boolean) }; if (CR) { o[w].ap = CR.ap(w); o[w].level = CR.level(w); } });
      if (CR) { const C = CR.get(); o.flags = Object.fromEntries(Object.entries(C.flags || {}).filter(([, v]) => v)); o.apLog = (CR.hist ? CR.hist() : Object.values(C.log || {})).filter((e) => e && e.d >= add(t0, -21)).sort((a, b) => (a.d < b.d ? -1 : 1)).slice(-30); }
      return o; })();
    const T = window.ORDO_TREASURY;
    return {
      at: new Date().toISOString(), today: t0, weekday: WDL[wd(t0)],
      rank: { name: lv.rank.name, level: lv.L, xp: lv.xp, toNext: lv.to - lv.xp },
      loh: Object.keys(S.loh || {}).filter((k) => k >= add(t0, -30)).sort(),                       // дні Тривожний протокол за місяць
      lettersRead: Object.keys(S.lt || {}).filter((k) => k >= add(t0, -60)).sort(),            // листи-звіти, пройдені до кінця (ревю зараховано)
      exiles: Object.values((LS.get("ordo.exiles", { list: {} }) || {}).list || {}).filter((e) => e.st === "on").map((e) => ({ n: e.n, left: e.days - diff(e.from, t0) })),
      gear: (() => { const G = window.ORDO_GOLD, g = LS.get("ordo.gold", {}) || {}, R = D().RELICS || []; return { on: (g.eq || []).map((id) => (R.find((r) => r.id === id) || {}).n).filter(Boolean), own: Object.keys(g.own || {}).filter((id) => R.some((r) => r.id === id)).length, gold: G && G.balance ? G.balance() : null, shopWeek: G && G.showcase ? G.showcase().map((r) => `${r.n} (${r.rar})${(g.own || {})[r.id] ? " — куплено" : ""}`) : [] }; })(),
      xp7: days14.slice(-7).map((k) => ({ d: k, xp: Object.values(X.e).filter((e) => e.d === k).reduce((a, e) => a + e.xp, 0) })),
      vows: vows.map((v) => ({ id: v.id, name: v.name, streak: A.streak ? A.streak(v) : null, start: (LS.get("ordo.starts", {})[v.id]) || v.start, best: Math.max((LS.get("ordo.best", {})[v.id]) || 0, v.best || 0) || null, win: A.winInfo ? A.winInfo(v) || undefined : undefined })),
      breaches30: LOG.filter((e) => e.k === "breach" && e.d >= since(30)).map((e) => ({ v: e.v, d: e.d, why: e.why || "" })),
      holds30: [...Array(30)].map((_, i) => add(t0, -i)).map((k) => { const o = holdOf(k); return o && { d: k, st: o.st, hits: o.hits, lost: o.lost }; }).filter(Boolean),      // «герметизація»: дні зі зривом, де він тримав решту
      calls30: LOG.filter((e) => e.k === "call" && e.d >= since(30)).map((e) => ({ v: e.v, d: e.d, st: e.st })),
      tasks: Object.values(S.tasks).filter((t) => !t.del && (!t.end || t.end >= t0)).map((t) => ({ t: t.t, type: t.type, target: t.target, unit: t.unit, rep: repText(t) || "раз", time: t.time || "", gym: isGym(t), rate14: rate(t),
        auto: srcOf(t) ? SRC[srcOf(t)] + (srcOf(t) === "app" ? ` ${appOf(t).n} ${appOf(t).lim ? "≤" : "≥"} ${appOf(t).min} хв` : "") : null })),
      scrFrom: (HL0 && HL0.scrFrom) || undefined,      // з цього дня YouTube / Reddit / Duolingo — зі Screen Time, до нього — завищений лічильник
      apps: days14.map((k) => { const h = hDay(k) || {}, o = {}; Object.keys(Object.assign({}, h.apps || {}, (S.appFix || {})[k] || {})).map((n) => [n, { min: appMin(k, n) }]).forEach(([n, a]) => { if (a.min >= 1) o[n] = Math.floor(a.min); }); return Object.keys(o).length ? Object.assign({ d: k }, o) : null; }).filter(Boolean),
      /* 14.12.2026: ручні правки показників (тап на Добі) — tools/writer.mjs freshen не затирає їх сирими даними бази */
      hfix: days14.reduce((o, k) => { const f = (S.hFix || {})[k] || {}, ap = Object.assign({}, (S.appFix || {})[k] || {}, f.apps || {}), x = {};
        ["steps", "weight", "sleep", "up"].forEach((m) => { if (f[m] != null) x[m] = f[m]; }); if (Object.keys(ap).length) x.apps = ap; if (Object.keys(x).length) o[k] = x; return o; }, {}),
      perfectDays14: days14.filter((k) => perfect(k)).length,
      quests: Q.list.slice(-25).map((q) => ({ pid: q.pid, rar: q.rar, giver: q.giver, t: q.t, st: q.st, from: q.from || q.offerOn, until: q.until, cur: q.cur, target: q.target, path: q.path || undefined })),
      pledges: Object.values((LS.get("ordo.pledge", null) || {}).list || {}).filter((x) => x && x.t).map((x) => ({ id: x.id, t: x.t, tab: x.tab, d: x.d, from: x.from || x.d, vow: x.vow || null, broken: x.broken || null, hidden: !!x.hide,
        days: x.broken ? diff(x.from || x.d, x.broken) : diff(x.from || x.d, t0) + 1 })),     // присяги власника (з 24.11): для квестів «днів присяги» й слова на віхах
      achievements: Object.keys(ACH),
      armory: window.ORDO_ARM && window.ORDO_ARM.writer ? (() => { try { return window.ORDO_ARM.writer(); } catch (e) { return null; } })() : null,   // Спортвідсік й бібліотека: план залу, ваги, місяць, книжки, ігри
      goals: { month: goals(G.m && G.m[mk]), year: goals(G.y && G.y[yk]), nextMonth: { key: nm, items: goals(G.m && G.m[nm]) }, nextYear: { key: ny, items: goals(G.y && G.y[ny]) } },
      story, crew,
      gym: sessions().slice(-6).map((x) => ({ d: x.k, ex: x.ex.map((e) => `${e.n} ${e.sets.map((z) => `${z.r || "?"}×${z.w || 0}`).join(",")}`), note: x.note || "", text: (x.text || "").slice(0, 500) })),
      steps: { month: periodSteps(t0.slice(0, 7)), year: periodSteps(t0.slice(0, 4)) },
      faith: Object.assign(faith(), { comeback: comeback() }),
      weight: { last: weightOn(t0, "last"), avg7: weightOn(t0, "avg7") },
      journal: Object.keys(S.journal).filter((k) => k >= since(14) && jSent(k)).sort().map((k) => { const J = S.journal[k]; return { d: k, mood: J.mood ? +J.mood : null, meal: J.meal || null, food: J.food != null ? J.food : null, tags: (J.tags || []).map((x) => JTAGS[x] || x), text: (J.text || "").trim().slice(0, 1500) }; }),
      nights: Object.keys(S.night).filter((k) => k >= since(14)).sort().map((k) => { const N = S.night[k]; return { d: k, at: N.at, kind: N.kind || "", topic: N.topic || "", text: (N.text || "").slice(0, 140), dealt: N.dealt || "" }; }),
      poker: { days: days14.map((k) => Object.assign({ d: k }, pDay(k) || {})).filter((x) => x.hands), month: periodHands(t0.slice(0, 7)), year: periodHands(t0.slice(0, 4)) },
      health: days14.map((k) => ({ d: k, steps: (hDay(k) || {}).steps, sleepMin: (hDay(k) || {}).sleepMin, weight: (hDay(k) || {}).weight, up: upOf(k) || null, feel: (S.sleep[k] || {}).q || null, siren: (S.sleep[k] || {}).siren || null, wakes: (S.sleep[k] || {}).wakes ?? null, bed: (S.sleep[k] || {}).bed || null, wake: (S.sleep[k] || {}).wake || null, awakeMin: (S.sleep[k] || {}).gap || null, napMin: (S.sleep[k] || {}).nap || null, sleepHealth: (hDay(k) || {}).sleepHealth || null, sleepFocus: (focusSleep(k) || {}).txt || null, dream: (S.sleep[k] || {}).dream || null })).filter((x) => x.steps != null || x.sleepMin || x.up || x.siren || x.dream),
      binance: T && T.bn && T.bn() ? (() => { const BN = T.bn(), F30 = T.bnFlows(since(30), t0) || [];
        return { uah: BN.uah, usdt: BN.usdt, invested: (BN.inUah || 0) - (BN.outUah || 0), assets: (BN.assets || []).slice(0, 5).map((a) => a.a), plans: (BN.plans || []).length,
          in30: F30.filter((f) => ["p2p", "fiat", "dep", "ai"].includes(f.k)).length, out30: F30.filter((f) => ["p2psell", "wd", "fiatout"].includes(f.k)).length,
          last: (BN.flows || []).filter((f) => f.st === "COMPLETED").slice(-1).map((f) => ({ k: f.k, d: keyOf(new Date(f.t)) }))[0] || null, since: keyOf(new Date(BN.first || Date.now())) }; })() : null,
      worth: (() => { const X = T && T.worth ? T.worth() : null; return X ? { eur: Math.round(X.total / 100), by: X.rows.map((r) => ({ n: r.id ? `${r.n} (${r.id})` : r.n, eur: Math.round(r.e / 100) })) } : null; })(),   // 15.12.2026: чистий капітал у € (усі рахунки + готівка), WRITER §13
      freedom: T && T.freedom ? T.freedom() : null,                                            // 11.12.2026: фінансова свобода — облігації, DCA, стеля BTC, BRM і порушення (WRITER §13)
      bank: T && T.ready() ? { week: T.spentIn("*", since(7), t0), prevWeek: T.spentIn("*", since(14), since(8)), courier7: T.spentIn(["courier"], since(7), t0), verdicts: LS.get("ordo.bank", {}).seen || {} } : null,
      books: { now: curBook() ? { t: curBook().t, page: bookPage(curBook().id), pages: curBook().pages } : null, done: Object.values(BK.list).filter((b) => b.end).map((b) => ({ t: b.t, end: b.end })), pages14: days14.map((k) => ({ d: k, p: pagesOn(k) })).filter((x) => x.p) },
      seenEvents: Object.keys(S.ev || {}),
      ship: (() => { const e = skyNow(), L = Object.entries(S.sky || {}).sort((x, y) => (x[1].d < y[1].d ? -1 : 1)), l = L[L.length - 1]; return { now: e ? { id: e.id, title: e.title, rar: e.rar, until: e.until } : null, last: l ? { id: l[0], d: l[1].d, ago: diff(l[1].d, t0) } : null, met: L.filter(([id]) => S.mom && S.mom[id]).map(([id]) => id), missed: L.filter(([id, x]) => !(S.mom && S.mom[id]) && x.until < t0).map(([id]) => id), shelf: (D().SHIPEV || []).filter((m) => !(S.sky || {})[m.id]).length }; })(),      // події за бортом (3D)
      picks: Object.entries(S.pick || {}).filter(([, p]) => p && p.d >= since(21)).sort((a, b) => (a[1].d < b[1].d ? -1 : a[1].d > b[1].d ? 1 : 0)).map(([k, p]) => ({ k, d: p.d, c: p.c || [], end: p.end ? 1 : 0 })),
      seenMoments: Object.keys(S.mom || {}), heardNews: Object.keys(S.heard || {}).map((k) => k.split(":")[0] + ":" + k.split(":")[1])
    };
  }
  let wAt = LS.get("ordo.k.writerAt2", 0);      // 30.11.2026: нове ім'я — нове зведення (сюжет, цілі грудня, екіпаж) іде писарю одразу після оновлення
  /* зведення для писаря: з 20.11.2026 — у базу (srv writer_state, зашифроване ключем вмісту), не на GitHub */
  async function writerSync(force) {
    const V = window.ORDO_VAULT, C = CLD(); if (!V || !V.seal || !C || (!force && Date.now() - wAt < 45 * 60e3)) return;      // писар уночі бачить останнє зведення — не старше ~45 хв від останнього відкриття
    try { const box = await V.seal(writerState()); if (box && (await C.srvSet("writer_state", box))) { wAt = Date.now(); LS.set("ordo.k.writerAt2", wAt); } } catch (e) {}
  }
  /* те, що написав писар: нові квести (у пул), репліки офіцерів, листи, події-сцени */
  let DROP = LS.get("ordo.k.drop", null), dAt = 0;
  function applyDrop() {
    if (!DROP) return;
    backfillArchive();
    const K = D().KEEPERS || {};
    /* репліки писаря — лише «Слово дня» на екрані Дня; у вічні фрази офіцерів не домішуємо, бо вони про конкретний день */
    if (Array.isArray(DROP.letters) && D().LETTERS) DROP.letters.forEach((l) => { if (!D().LETTERS.some((x) => x.id === l.id)) D().LETTERS.push(l); });
  }
  /* видача писаря й зриви квестів-протоколів: з 20.11.2026 — з бази, наживо (писар публікує їх одразу після запису; раніше — файли з GitHub раз на 30 хв) */
  const takeDrop = async (box) => { const V = window.ORDO_VAULT; if (!box || !V || !V.unseal) return; try { const d = await V.unseal(box); if (d && d.at !== (DROP && DROP.at)) { DROP = d; LS.set("ordo.k.drop", d); applyDrop(); render(); const A = API(); if (A.renderBoard) A.renderBoard(); } } catch (e) {} };
  const takeBreaks = async (box) => { const V = window.ORDO_VAULT; if (!box || !V || !V.unseal) return; try { const b = await V.unseal(box); if (b && b.at !== (BREAKS && BREAKS.at)) { BREAKS = b; LS.set("ordo.k.breaks", b); settle(); render(); } } catch (e) {} };
  let dWatch = false;
  async function loadDrop() {
    const C = CLD(); if (!C) return;
    if (!dWatch) { dWatch = true; C.srvOn("drop", takeDrop); C.srvOn("breaks", takeBreaks); }
    if (Date.now() - dAt < 5 * 60e3) return;
    dAt = Date.now();
    await takeDrop(await C.srvGet("drop")); await takeBreaks(await C.srvGet("breaks"));
  }
  /* порушені обітниці-квести: «Не міняти Орден» — коли власник попросив нову фішку (не фікс), Claude записує це в writer/breaks.json, і квест провалюється сам */
  let BREAKS = LS.get("ordo.k.breaks", null);
  function applyBreaks() {
    const L = (BREAKS && BREAKS.items) || []; if (!L.length) return;
    Q.list.forEach((q) => {
      if (q.st !== "active") return;
      const b = L.find((x) => x.pid === q.pid && x.d >= (q.from || "") && x.d <= (q.until || "9999"));
      if (!b) return;
      q.st = "fail"; q.end = today(); q.at = Date.now(); q.broke = b.why || "нова фішка"; q.revived = 1;      // без «Другого дихання»: протокол порушено, а не не встиг
      pendingBroke.push(q); setTimeout(scenes, 1500);                                                  // Командор скаже це в залі — не тостом, що загубиться
    });
  }
  async function eventScene() {
    const h = H(); if (!h || !DROP || !Array.isArray(DROP.events)) return true;
    S.ev = S.ev || {};
    const ev = DROP.events.find((e) => e.on <= today() && (!e.until || e.until >= today()) && !S.ev[e.id] && e.n && e.n.length);
    if (!ev) return true;
    if (!(await claimOk("e:" + ev.id))) { S.ev[ev.id] = S.ev[ev.id] || today(); saveS(); return true; }
    S.ev[ev.id] = today(); saveS();
    h.stage(ev.giver || "supreme", ev.glow ? { glow: ev.glow } : {});
    const pk = picker("e:" + ev.id, ev.n);
    const res = await h.runDialog({ n: ev.n }, pk && pk.on);
    if (pk) pk.end(res);
    if (ev.gift && window.ORDO_GOLD) window.ORDO_GOLD.gift(ev.gift, ev.id);          // офіцер дарує реліквію
    return res;
  }

  /* ============================================================ СТАРТ ====== */
  let started = false;
  function init() {
    setTimeout(medalCheck, 4000);                // здобута медаль, якої ще не бачив на цьому пристрої — банером
    if (started) return; started = true;
    loadState(); pathBuild();
    const box = $("dayBody"); if (box) { box.addEventListener("click", onBody); box.addEventListener("pointerup", onBodyTouch); }
    const sc = $("scrim"); if (sc) sc.addEventListener("click", () => { if (sh) closeSheet(); });
    const seed = (D().DAY || {}).seed;
    if (seed && seed.tasks && S.seeded !== seed.v) {
      seed.tasks.forEach((t) => { if (!S.tasks[t.id]) S.tasks[t.id] = Object.assign({ diff: "normal", rep: { f: "none" }, created: today() }, t, { mt: 0 }); });     // 26.11: заготовка — mt 0: при злитті будь-яка справжня правка сильніша (порожній старт компа перезаписав справи власника)
      S.seeded = seed.v; saveS();
    }
    appMigrate();
    Q.list.forEach((q) => { const v = ECON.quest[q.rar]; if (v && q.xp !== v[0]) { q.xp = v[0]; q.at = Date.now(); saveQ(); } });     // досвід квестів — за таблицею економіки
    if (!(S.mig && S.mig.read10)) { Object.values(S.tasks).forEach((t) => { if (!t.del && !t.end && t.type === "do" && !t.src && /^read\b|^читан/i.test((t.t || "").trim())) Object.assign(t, { src: "app", app: { n: "reading", min: 10, lim: false }, mt: Date.now() }); }); S.mig = Object.assign({}, S.mig, { read10: 1 }); saveS(); }     // денне читання — 10 хв у фокусі «Читання»
    /* медитація — як Duolingo й читання: «час у програмі», 10 хв у фокусі «Усвідомленість» за день (з прогрес-баром); жовтень — за старими налаштуваннями (версія по 31.10) */
    if (!(S.mig && S.mig.mind10)) { Object.values(S.tasks).forEach((t) => { if (!t.del && (!t.end || t.end >= MIND_CUT) && t.type === "do" && srcOf(t) === "mind") {
      const snap = Object.fromEntries(VKEYS.map((f) => [f, t[f] === undefined ? null : t[f]])), y = add(MIND_CUT, -1), V = (t.vers || []).slice();
      if (t.start <= y && (!V.length || V[V.length - 1].until < y)) V.push({ until: y, snap });
      Object.assign(t, { vers: V, src: "app", app: { n: "meditation", min: MIND_MIN, lim: false }, mt: Date.now() }); } }); S.mig = Object.assign({}, S.mig, { mind10: 1 }); saveS(); }
    Object.values(S.tasks).forEach((t) => { const r = { easy: "common", normal: "rare", hard: "legend" }[t.diff]; if (r || !t.diff) { t.diff = r || "rare"; t.mt = Date.now(); saveS(); } });     // «вага» → рідкість
    /* «Monthly review» — разом із ревю місяця, зранку 1-го (раніше — останній день місяця) */
    const mr = S.tasks["rm-monthly-review"];
    if (mr && mr.rep && mr.rep.f === "mlast" && !(S.mig && S.mig.mr1)) { mr.rep = { f: "month", n: 1 }; mr.start = "2026-11-01"; mr.mt = Date.now(); S.mig = Object.assign({}, S.mig, { mr1: 1 }); saveS(); }
    /* квести повернення, прийняті до виправлення, рахували й день зриву — зсуваємо на день уперед */
    Q.list.forEach((q) => { if (q.st === "active" && !q.shifted && !q.cur && q.from === (q.offerOn || q.from) && ((pool().find((p) => p.id === q.pid) || {}).tags || []).includes("return")) {
      q.from = add(q.from, 1); q.until = add(q.until, 1); q.shifted = 1; q.at = Date.now(); saveQ(); } });
    lastLevel = levelOf(totalXP());
    carryOver(); applyHealth(); applyPoker(); applyBank(); applyJournal(); settle(); lastLevel = levelOf(totalXP());
    if (window.ORDO_GOLD) window.ORDO_GOLD.tick();
    const lb2 = $("lohBtn"); if (lb2) lb2.addEventListener("click", () => { buzz("medium"); lohConfirm(); });
    const cb2 = $("confessBtn"); if (cb2) cb2.addEventListener("click", () => openJournal(jDay())); confessStatus();
    render(); loadHealth(true); afterPhoneSync(); loadPoker(true); applyDrop(); loadDrop(); setTimeout(writerSync, 8000); setTimeout(stamp, 1200);
    let day = today();
    /* 24.12.2026: після ночі чи сну вкладка ще не знає, що зроблено на іншому пристрої (комп «переносив» на сьогодні вже зроблене з телефона) — тож спершу
       база (не довше 4 с; без мережі — одразу), потім перенесення й підсумок. Прийшло нове — усе зробить перезапуск зі свіжим станом.
       Сьогоднішній день показуємо не чекаючи: відмітка вранці не має піти у вчора */
    const turn = () => { if (today() === day) return false; if (view === day) view = today(); day = today(); render(); return true; };
    const caught = (fn) => { const C = window.ORDO_CLOUD, V = window.ORDO_VAULT; (C && C.sync ? C.sync(4000) : Promise.resolve()).then(() => { if (V && V.hold && V.hold()) return; fn(); }); };
    setInterval(() => {
      if (turn()) { caught(() => { carryOver(); applyHealth(); settle(); render(); }); return; }
      /* сесія стає «завершеною» через 20 хв після кінця — без нових даних з HM3; не чекаємо перевідкриття */
      if (!document.hidden) { skyWake(); teaserDots(); }              // вість чи сцена з часом (from/to) — крапка й портрет загоряються без перезапуску
      if (!document.hidden && Q.list.some((q) => isSessQ(q) && (() => { const t = sessTally(q); return t.bust || t.n !== (q.cur || 0); })())) { settle(); render(); }
    }, 60000);
    setInterval(() => { if (!document.hidden) loadHealth(); }, 90e3);                 // поки корабель відкритий — кроки й хвилини з телефона підтягуються самі
    document.addEventListener("visibilitychange", () => { if (!document.hidden) { turn(); caught(() => { carryOver(); confessStatus(); stamp(); loadHealth(); afterPhoneSync(); loadPoker(); loadDrop(); settle(); render(); skyWake(); setTimeout(scenes, 1500); }); } else writerSync(); });
    setTimeout(scenes, 2500); [300, 3500, 9000].forEach((ms) => setTimeout(() => { skyWake(); teaserDots(); }, ms)); window.addEventListener("pageshow", (e) => { if (e.persisted) skyWake(); });      // повернувся з 3D — вибір застосовуємо одразу
  }
  /* перше відкриття дня = підйом; до 8:00 — питаємо, як спав (після ритуалу, коли нічого не відкрито) */
  function stamp() {
    const n = new Date(), hm = `${p2(n.getHours())}:${p2(n.getMinutes())}`, t0 = today();
    if (!S.wake[t0] && hm >= DAWN && !isNight()) { S.wake[t0] = hm; saveS(); }
    if ((!S.sleep[t0] || S.sleep[t0].reset) && hm >= DAWN && hm < "13:00" && !isNight()) morning(Date.now());          // ранковий звіт — щоранку, не лише до восьмої
  }
  function morning(t0) {
    /* 27.11: ритуал — першим. Поки ранковий ритуал сьогодні не вирішено (ще питаємо базу, чи він був на іншому пристрої, чи він іде) —
       звіт про сон чекає; раніше він встигав відкритись у ці кілька секунд очікування */
    const busy = () => { const i = $("intro"); return (i && !i.hasAttribute("hidden")) || LS.get("ordo.lastIntro", "") !== today() || document.querySelector(".rite.open, .sheet.open, .confirm.open, .kc, .hall.open"); };
    if ((S.sleep[today()] && !S.sleep[today()].reset) || Date.now() - t0 > 15 * 60e3 || (S.slAsk || LS.get("ordo.k.slAsk", "")) === today()) return;
    if (busy() || held()) { setTimeout(() => morning(t0), 1500); return; }
    S.slAsk = today(); saveS(); claimOk("sl:" + today()).then((ok) => { if (ok) openSheet("sleep", null, today()); });          // сам — раз на день; змахнув — далі через «ранковий звіт ›»
  }
  function shown() { settle(); render(); setTimeout(scenes, 700); }

  window.ORDO_DAY = { init, playLine, glance, skyMark, skyTick, skyWake, liftDue: () => !!liftDue(), rarAt: (id, k) => { const t = S.tasks[id]; return t ? effRar(ver(t, k), k) : null; }, health: () => HL, hFix: (k, m) => hFixOf(k, m), arcs, cond: (c) => momentIf(c), writerState: () => writerState(), orderArchiveHTML, letterSeen: (id) => !!ltRead(id), perfect, renderMedals, holdOf, holdHTML, moveInfo: () => moveIdx(), pagesOn, goalLaw, picker, smartQuests, letterRead, openLetter, ltAt: (id) => (S.lt && S.lt[id]) || 0, ltMark: (id) => { S.lt = S.lt || {}; if (S.lt[id]) return; S.lt[id] = Date.now(); saveS(); render(); }, layOnHands, lohConfirm, cardioOpen, cardioLog: () => Object.keys(GYM.cd || {}).sort().slice(-14).map((k) => ({ k, n: GYM.cd[k].n, iv: GYM.cd[k].iv })), lohOn: () => !!(S.loh && S.loh[today()]), shown, render, gloryHTML, trigger, scenes, levelOf: () => levelOf(totalXP()), emblem, valor, valorMax: VALOR_MAX, offerQuest: (id) => { const q = Q.list.find((x) => x.id === id && x.st === "offer"); return q ? offerScene(q) : null; }, isNight, faithCount, journalCount, spanDays, gateSets: () => (DROP && DROP.gates) || null, openJournal, periodSteps, periodHands, periodMind, pokerDays: () => (PK && PK.days) || {}, periodPages, booksFor, bookNow: () => { const b = curBook(); return b ? { t: b.t, page: bookPage(b.id), pages: b.pages || 0 } : null; }, newsFor, heard, teaserHTML, boardSig, playMomentId, playTeaser, pending, teaserDots, archiveFor, replayArchive, linkables, linkCount, weightOn, bankSync: () => { applyBank(); render(); }, xpSync: () => after(totalXP()),
    nextGym: (from) => nextMarked(from, (t) => isGym(t) && !CARDIO_RE.test(t.t || "")), nextCardio: (from) => nextMarked(from, (t) => CARDIO_RE.test(t.t || "")),
    rwAt: () => (X && X.rw && X.rw[RW_DAY]) || 0, rwAt2: () => (X && X.rw && X.rw[RW_DAY + ":2"]) || 0, purge, sleepMin: (k) => { const h = hDay(k) || {}; return h.sleepMin || (S.sleep[k] && S.sleep[k].min) || null; }, ranks: () => RANKS, openChron: (L) => { const c = chapterOf(L) || (D().CHRONICLE || [])[0]; if (c) openSheet("chron", c.n); }, trainDays, gymOpen, sessions, roughNight, nightKind: (k) => (S.night[k] || {}).kind || null, isFullDay: (k) => perfect(k),
    books: () => BK, bookStart: (t, pages, art) => { const nid = "b" + uid(); BK.list[nid] = { id: nid, t, pages: pages || null, from: 0, start: today(), mt: Date.now(), art: art || null }; BK.cur = nid; BK.curAt = Date.now(); saveBK(); render(); return nid; },
    _state: () => ({ S, Q, X, ACH }), _writer: writerState };
})();
