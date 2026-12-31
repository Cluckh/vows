/* ============================================================================
   ORDO — Трюм: витрати з банку в паладинських термінах.
   Виписка — у базі (з 20.11.2026): монобанк сам повідомляє про кожну транзакцію, підсумок приходить сюди наживо.
   Тут — лише показ, коментарі офіцерів,
   сторожа протоколів (розмова, не вирок) і дані для бюджетних квестів.
   Тексти — у зашифрованому вмісті (D.DAY.bank).
   ========================================================================== */
(function () {
  "use strict";
  const API = () => window.ORDO_API || {};
  const D = () => window.ORDO_DATA || {};
  const H = () => window.ORDO_HALL;
  const lost = (id) => !!(window.ORDO_CREW && window.ORDO_CREW.lost && window.ORDO_CREW.lost(id)), alive = (id) => (lost(id) ? window.ORDO_CREW.alive(id) : id);      // 31.12.2026: пішов з історії (hall.js lostAt)
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const LS = {
    get(k, f) { try { const v = localStorage.getItem(k); return v == null ? f : JSON.parse(v); } catch (e) { return f; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  const pick = (a) => a && a.length ? a[Math.floor(Math.random() * a.length)] : "";
  const fill = (s, o) => String(s || "").replace(/\{(\w+)\}/g, (_, k) => o[k] != null ? o[k] : "");
  const p2 = (n) => String(n).padStart(2, "0");
  const keyOf = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
  const today = () => keyOf(new Date());
  const add = (k, n) => { const [y, m, d] = k.split("-").map(Number); const x = new Date(y, m - 1, d + n, 12); return keyOf(x); };
  const MN = ["січень", "лютий", "березень", "квітень", "травень", "червень", "липень", "серпень", "вересень", "жовтень", "листопад", "грудень"];
  const ML = ["січні", "лютому", "березні", "квітні", "травні", "червні", "липні", "серпні", "вересні", "жовтні", "листопаді", "грудні"];
  const MG = ["січня", "лютого", "березня", "квітня", "травня", "червня", "липня", "серпня", "вересня", "жовтня", "листопада", "грудня"];
  const CUR = { 980: "₴", 840: "$", 978: "€" };
  const money = (k, cur) => `${Math.round(Math.abs(k) / 100).toLocaleString("uk-UA")} ${CUR[cur || 980] || ""}`.trim();

  let B = LS.get("ordo.k.bank", null);                      // зведення (лише на пристрої)
  let W = LS.get("ordo.bank", null) || {};                   // рішення сторожі (синхронізується)
  W.seen = W.seen || {}; W.ok = W.ok || []; W.week = W.week || "";
  const saveW = () => LS.set("ordo.bank", W);
  let view = 0;                                               // 0 — поточний місяць, -1 — попередній…

  /* ---------------------------------------------------------- завантаження */
  let loadedAt = 0;
  /* з 20.11.2026 виписка — у базі: монобанк сам повідомляє про кожну транзакцію (вебхук), підсумок приходить сюди наживо. Без входу в базу — файл на GitHub */
  const CLB = () => window.ORDO_CLOUD && window.ORDO_CLOUD.active() ? window.ORDO_CLOUD : null;
  const take = (s) => { if (s && s.at && s.at !== (B && B.at)) { B = s; LS.set("ordo.k.bank", s); try { finSnap(); } catch (e) {} const A = API(); if (A.tab && A.tab() === "treasury" && A.renderTreasury) A.renderTreasury(); else if (A.tab && A.tab() === "goals" && A.goalsSync) A.goalsSync(); if (window.ORDO_DAY && window.ORDO_DAY.bankSync) window.ORDO_DAY.bankSync(); } };
  /* Binance (з 11.12.2026): функція бази binance читає гаманці лише на читання раз на 20 хв → srv «binance», сюди — наживо */
  let BN = LS.get("ordo.k.binance", null);
  const takeBn = (s) => { if (s && s.at && s.at !== (BN && BN.at)) { BN = s; LS.set("ordo.k.binance", s); const A = API(); if (A.tab && A.tab() === "treasury" && A.renderTreasury) A.renderTreasury(); else if (A.tab && A.tab() === "goals" && A.goalsSync) A.goalsSync(); } };
  let bWatch = false;
  async function load(force) {
    const C = CLB();
    if (C && !bWatch) { bWatch = true; C.srvOn("bank", take); C.srvOn("binance", takeBn); }
    if (!force && Date.now() - loadedAt < 10 * 60e3) return;
    loadedAt = Date.now();
    if (C) { take(await C.srvGet("bank")); takeBn(await C.srvGet("binance")); }
  }
  /* «Оновити» / чекаю поповнення білої: база питає банк сама (крок звірки), відповідь прийде наживо */
  async function refresh(white) { const C = CLB(); if (!C) return false; await Promise.all([C.call("bank", { sync: true, white: !!white }), white ? null : C.call("binance", { sync: true }).catch(() => null)]); await load(true); return true; }

  /* ---------------------------------------------------------------- Binance */
  const usd = (v) => `$${(+v || 0).toLocaleString("uk-UA", { maximumFractionDigits: v >= 100 ? 0 : 2 })}`;
  const qty = (q) => (+q || 0).toLocaleString("uk-UA", { maximumSignificantDigits: 4 });
  const FLOW = { p2p: "P2P · купівля", p2psell: "P2P · продаж", dep: "поповнення", wd: "виведення", fiat: "поповнення карткою", fiatout: "виведення на картку", ai: "Auto-Invest" };
  const CYC = { DAILY: "щодня", WEEKLY: "щотижня", BI_WEEKLY: "раз на 2 тижні", MONTHLY: "щомісяця", H1: "щогодини", H4: "раз на 4 год", H8: "раз на 8 год", H12: "раз на 12 год" };
  const bnIn = (f) => ["p2p", "fiat", "dep", "ai"].includes(f.k);
  /* потоки за період (дні Києва від–до) — для місій Матеуса */
  function bnFlows(from, to) {
    if (!BN || !BN.flows) return null;
    const dk = (ms) => keyOf(new Date(ms));
    return BN.flows.filter((f) => f.st === "COMPLETED" && dk(f.t) >= from && dk(f.t) <= to);
  }
  function bnHTML(mk) {
    if (!BN || !BN.at) return "";
    const net = (BN.inUah || 0) - (BN.outUah || 0), pnl = net > 0 ? (BN.uah - net) / net : null;
    const M = B && B.months && B.months[mk], recent = (BN.flows || []).filter((f) => f.st === "COMPLETED").slice(-4).reverse();
    const plans = (BN.plans || []).filter((p) => /ONGOING|ACTIVE|RUNNING/i.test(p.st || ""));
    const old = Date.now() - Date.parse(BN.at) > 3 * 3600e3;
    return `<div class="tr-jar tr-bn"><div class="tr-jar__h"><span>Binance · лише перегляд</span><b>криптотрюм</b><strong>${money(BN.uah * 100)}</strong></div>
      <div class="tr-row"><span>≈ <b>${usd(BN.usdt)}</b></span>${net > 0 ? `<span>вкладено <b>${money(net * 100)}</b></span><span class="tr-bn__pnl ${pnl >= 0 ? "is-up" : "is-down"}">${pnl >= 0 ? "+" : "−"}${Math.abs(pnl * 100).toLocaleString("uk-UA", { maximumFractionDigits: 1 })} %</span>` : ""}${M && M.inv ? `<span>у ${ML[+mk.slice(5) - 1]} покладено <b>${money(M.inv)}</b></span>` : ""}</div>
      ${(BN.assets || []).length ? `<ul class="tr-top">${BN.assets.slice(0, 5).map((a) => `<li><span>${esc(a.a)} · ${qty(a.q)}</span><b>${usd(a.usdt)}</b></li>`).join("")}</ul>` : ""}
      ${plans.length ? `<div class="tr-row tr-bn__ai">${plans.map((p) => `<span>Auto-Invest: <b>${qty(p.amt)} ${esc(p.cur)}</b> ${CYC[p.cycle] || esc(String(p.cycle || "").toLowerCase())}${p.coins && p.coins.length ? " · " + esc(p.coins.join(", ")) : ""}</span>`).join("")}</div>` : ""}
      ${recent.length ? `<ul class="tr-top tr-bn__fl">${recent.map((f) => { const d = new Date(f.t); return `<li><span>${d.getDate()} ${MG[d.getMonth()]} · ${FLOW[f.k] || f.k} ${esc(f.asset || "")}</span><b>${bnIn(f) ? "+" : "−"}${f.uah != null ? money(f.uah * 100) : usd(f.usdt)}</b></li>`; }).join("")}</ul>` : ""}
      ${BN.err ? `<p class="tr-at">Binance не відповів: ${esc(BN.err)}</p>` : ""}
      <p class="tr-at">${old ? "⚠ " : ""}оновлено ${new Date(BN.at).toLocaleString("uk-UA", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })} · курс ${(+BN.rate || 0).toLocaleString("uk-UA", { maximumFractionDigits: 2 })} ₴/$</p></div>`;
  }

  /* -------------------------------------------------------- покерний банкрол */
  /* 11.12.2026 (Андрій: «можеш трекати мій банкрол покерний?»): HM3 не знає балансу рахунку — лише роздачі.
     Тож банкрол = остання звірка (ordo.roll, синхронізується: { k: "anchor", v: центи, ts, d, fix: поправка в центах }) + виграш сесій HM3 після неї.
     День звірки — лише сесії, що почалися пізніше (s.n — центи, якщо скрипт їх шле; інакше bb × великий блайнд ліміту); наступні дні — точний net дня.
     Кешбек, депозити, виведення HM3 не бачить — їх ловить наступна звірка (різниця пишеться як fix). Усе в $ (столи в $; перша звірка — € переведено в $ за курсом 11.12). */
  /* BRM (11.12.2026, правила Андрія): апгрейд — коли банкрол ≥ 20 БІ наступного ліміту, даунгрейд — коли менше 12 БІ свого; стоп-лос — 3 БІ за сесію. Числа — у вмісті (DAY.bank.freedom.brm), тут — запасні */
  const BRM = () => Object.assign({ up: 20, down: 12, stop: 3 }, ((BK().freedom || {}).brm) || {});
  const LIMITS = [2, 5, 10, 25, 50, 100, 200];
  const eur = (c, sign) => `${sign && c > 0 ? "+" : c < 0 ? "−" : ""}$${(Math.abs(c) / 100).toLocaleString("uk-UA", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;     // банкрол — у $, як столи (Андрій 11.12: «в доларах»)
  const hm = (ms) => { const d = new Date(ms); return `${p2(d.getHours())}:${p2(d.getMinutes())}`; };
  const rollList = () => (LS.get("ordo.roll", []) || []).filter((x) => x && x.k === "anchor" && x.ts).sort((a, b) => a.ts - b.ts);
  const pkDays = () => (window.ORDO_DAY && window.ORDO_DAY.pokerDays ? window.ORDO_DAY.pokerDays() : {}) || {};
  const bbOf = (p) => { const m = /(\d+)/.exec((p && p.stakes) || ""); return m ? +m[1] : 0; };   // NL5 → 5 центів великий блайнд
  /* ліміт сесії (центи великого блайнда). 20.12.2026 (Андрій: «Хіро не зміг визначити, що я грав NL25 не по банкролу»): stakes дня — найчастіший ліміт,
     тож постріл на вищому ліміті ховався за NL5 дня. Тепер: s.L від скрипта ПК (з 20.12), інакше — з самої сесії: центи / bb (−9524 / −381 = 25) */
  const sessL = (s, p) => {
    if (+s.L > 0) return +s.L;
    if (s.n != null && Math.abs(+s.bb || 0) >= 10) { const r = Math.abs(+s.n / +s.bb), m = LIMITS.find((l) => Math.abs(r - l) <= l * 0.08); if (m) return m; }
    return bbOf(p);
  };
  const sessC = (s, p) => s.n != null ? +s.n : Math.round((+s.bb || 0) * sessL(s, p));
  /* виграш (центи) від моменту ts до кінця днів; { c, hands, sess } */
  function wonSince(ts) {
    const P = pkDays(), d0 = keyOf(new Date(ts)), t0 = hm(ts);
    let c = 0, hands = 0, sess = 0;
    Object.keys(P).filter((k) => k >= d0).forEach((k) => {
      const p = P[k];
      if (k > d0) { c += +p.net || 0; hands += +p.hands || 0; sess += (p.sess || []).length; return; }
      (p.sess || []).filter((s) => s.s && s.s >= t0).forEach((s) => { c += sessC(s, p); hands += +s.h || 0; sess++; });
    });
    return { c, hands, sess };
  }
  /* сесії дня звірки до неї (центи) — щоб відновити криву назад */
  const before = (ts) => { const P = pkDays(), p = P[keyOf(new Date(ts))], t0 = hm(ts); return p ? (p.sess || []).filter((s) => s.s && s.s < t0).reduce((a, s) => a + sessC(s, p), 0) : 0; };
  function rollNow() {
    const L = rollList(), A = L[L.length - 1]; if (!A) return null;
    const w = wonSince(A.ts);
    return { A, w, bal: A.v + w.c, L };
  }
  /* баланс на кінець кожного з останніх n днів: від останньої звірки, що вже була того дня, — вперед; до найпершої — назад з HM3 (пунктиром).
     27.12.2026: раніше минуле рахувалось назад від найновішої звірки — депозит «з'являвся» заднім числом, завищив пік і дав хибну медаль NL10. Тепер він видний лише з дня звірки */
  function rollCurve(R, n) {
    const P = pkDays(), ks = Object.keys(P), out = [], sum = (f) => ks.reduce((a, x) => a + (f(x) ? +P[x].net || 0 : 0), 0);
    const L = R.L.map((A) => ({ A, d: keyOf(new Date(A.ts)), end: A.v + wonSince(A.ts).c })), F0 = L[0], start = F0.A.v - before(F0.A.ts);
    for (let k = add(today(), -(n - 1)); k <= today(); k = add(k, 1)) {
      const a = L.filter((x) => x.d <= k).pop();
      out.push({ k, v: a ? a.end - sum((x) => x > k) : start - sum((x) => x > k && x < F0.d), past: !a });
    }
    return out;
  }
  /* банкрол на початок дня k — для правил BRM: за звіркою, що діяла тоді, і за наступною після неї, більше з двох
     (коли саме між ними був депозит, невідомо — сумнів на користь). 24.12.2026: раніше все рахувалось назад від останньої звірки, тож кешаут заднім числом робив зриви в минулих днях */
  function rollAt(R) {
    const P = pkDays(), ks = Object.keys(P), upTo = (k) => ks.reduce((a, x) => a + (x <= k ? +P[x].net || 0 : 0), 0);
    const L = R.L.map((A) => { const d = keyOf(new Date(A.ts)), end = upTo(d); return { d, after: A.v + wonSince(A.ts).c - ks.reduce((a, x) => a + (x > d ? +P[x].net || 0 : 0), 0) - end, back: A.v - before(A.ts) - upTo(add(d, -1)) }; });
    return (k) => { const e = add(k, -1), s = upTo(e); let i = 0; L.forEach((x, j) => { if (x.d <= e) i = j; }); return Math.max(...L.slice(i, i + 2).map((x) => s + (e >= x.d ? x.after : x.back))); };
  }
  /* депозити (31.12.2026, Андрій: «обмежимо 50 баксів в місяць максимум депозит»): ліміт на календарний місяць — у вмісті freedom.deposit.max ($); без нього будь-який депозит — зрив.
     Сума — точки звірки: x.dep (центи депозиту), у давніших — уся поправка з «депозит»; x.on — день депозиту, якщо звірено пізніше */
  const depMax = () => Math.round((+((BK().freedom || {}).deposit || {}).max || 0) * 100);
  const depOf = (x) => x.dep != null ? +x.dep : x.why === "депозит" ? Math.max(0, +x.fix || 0) : 0;
  const depUsed = (m) => rollList().filter((x) => (x.on || x.d || "").slice(0, 7) === m).reduce((a, x) => a + depOf(x), 0);
  function sparkSVG(pts) {
    if (pts.length < 2) return "";
    const W0 = 300, H0 = 56, vs = pts.map((p) => p.v), lo = Math.min(...vs), hi = Math.max(...vs), sp = Math.max(1, hi - lo);
    const xy = (p, i) => `${(i * W0 / (pts.length - 1)).toFixed(1)},${(H0 - 4 - (p.v - lo) * (H0 - 8) / sp).toFixed(1)}`;
    const cut = pts.findIndex((p) => !p.past), past = cut < 0 ? pts : pts.slice(0, cut + 1), live = cut < 0 ? [] : pts.slice(cut);
    const line = (arr, off, cls) => arr.length > 1 ? `<polyline class="${cls}" points="${arr.map((p, i) => xy(p, i + off)).join(" ")}"/>` : "";
    return `<svg class="tr-roll__sp" viewBox="0 0 ${W0} ${H0}" preserveAspectRatio="none" aria-hidden="true">${line(past, 0, "is-past")}${line(live, Math.max(0, cut), "is-live")}</svg>`;
  }
  function rollHTML() {
    const R = rollNow();
    const form = `<form class="tr-roll__fix" data-rollfix><input name="v" inputmode="decimal" autocomplete="off" placeholder="баланс на Старз, $"><button type="submit">звірити</button></form>`;
    if (!R) return `<div class="tr-jar tr-roll"><div class="tr-jar__h"><span>покер · HM3</span><b>банкрол</b><strong>—</strong></div><p class="tr-at">Впиши баланс рахунку — далі банкрол рахуватиметься з сесій HM3.</p>${form}</div>`;
    const P = pkDays(), last = Object.keys(P).sort().pop(), bb = bbOf(P[last]) || 5, bi = bb * 100;
    const i = LIMITS.indexOf(bb), up = LIMITS[i + 1], nBI = R.bal / bi;
    const { up: ROLL_UP, down: ROLL_DOWN } = BRM(), upNeed = up ? up * 100 * ROLL_UP - R.bal : 0;
    const fixes = R.L.filter((x) => x.fix), lastFix = fixes[fixes.length - 1];
    const curve = rollCurve(R, 14), wk = Object.keys(P).reduce((a, k) => a + (k > add(today(), -7) ? +P[k].net || 0 : 0), 0);      // лише гра: депозит — не виграш
    const tip = W.roll ? "впиши новий баланс — далі рахую від нього" : nBI < ROLL_DOWN ? `менше ${ROLL_DOWN} БІ — за правилом даунгрейд на NL${LIMITS[i - 1] || 2}` : up && upNeed <= 0 ? `≥ ${ROLL_UP} БІ NL${up} — за правилом апгрейд відкрито` : up ? `до NL${up} (${ROLL_UP} БІ) — ще ${eur(Math.max(0, upNeed))} · даунгрейд нижче ${eur(bi * ROLL_DOWN)}` : "";
    return `<div class="tr-jar tr-roll"><div class="tr-jar__h"><span>покер · HM3 · NL${bb}</span><b>банкрол</b><strong>≈ ${eur(R.bal)}</strong></div>
      <div class="tr-row"><span><b>${nBI.toLocaleString("uk-UA", { maximumFractionDigits: 1 })}</b> БІ</span><span>від звірки <b class="${R.w.c >= 0 ? "pk-up" : "pk-down"}">${eur(R.w.c, 1)}</b>${R.w.hands ? ` · ${R.w.hands.toLocaleString("uk-UA")} ${window.ORDO_RULES.pl(R.w.hands, ["роздача", "роздачі", "роздач"])}` : ""}</span><span>за тиждень <b class="${wk >= 0 ? "pk-up" : "pk-down"}">${eur(wk, 1)}</b></span></div>
      ${sparkSVG(curve)}
      ${tip ? `<p class="tr-roll__tip">${tip}</p>` : ""}
      <p class="tr-at">звірка ${new Date(R.A.ts).toLocaleString("uk-UA", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}: ${eur(R.A.v)}${lastFix ? ` · остання поправка ${eur(lastFix.fix, 1)}` : ""}${depUsed(today().slice(0, 7)) && depMax() ? ` · депозити за місяць ${eur(depUsed(today().slice(0, 7)))} з ${eur(depMax())}` : ""} · рахується з HM3 приблизно, звіряти — коли захочеш</p>
      ${form}</div>`;
  }
  /* ------------------------------------------------------ фінансова свобода */
  /* 11.12.2026 — «ФІНАНСОВА СВОБОДА — правила» Андрія. Самі числа (DCA, стеля BTC, BRM) — у зашифрованому вмісті DAY.bank.freedom.
     DCA у біткоїн (Binance, лише перегляд), покерний банкрол (HM3 + звірки). 25.12.2026 Андрій: цілі по облігаціях більше нема, купує готівкові євро —
     куплені облігації (банка моно) лишаються рядком капіталу, без цілі, норми й питань. Матеус перевіряє правила, Каллі бачить state.freedom. */
  const FR = () => BK().freedom || null;
  const MK = (k) => k.slice(0, 7), prevM = (m) => { const [y, mm] = m.split("-").map(Number), d = new Date(y, mm - 2, 15); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}`; };
  const jarOf = (F) => ((B && B.accs) || []).find((a) => a.kind === "jar" && a.label === F.ovdp.jar) || null;
  /* банка ОВДП не має історії балансу в банку — знімок на день (центи валюти банки), синхронізується: ordo.fin.jar[день] */
  function finSnap() {
    const F = FR(), a = F && jarOf(F); if (!a || a.bal == null || !B.at) return;
    const L = LS.get("ordo.fin", {}) || {}, d = keyOf(new Date(B.at)); L.jar = L.jar || {};
    if (L.jar[d] === a.bal) return;
    L.jar[d] = a.bal; Object.keys(L.jar).sort().slice(0, -420).forEach((k) => delete L.jar[k]);
    LS.set("ordo.fin", L);
  }
  /* облігації: лише скільки їх є — частина капіталу */
  function ovdpOf() {
    const F = FR(), a = F && jarOf(F);
    return a && a.bal ? { cur: a.cur, bal: a.bal } : null;
  }
  /* DCA: покупки монети з правил (P2P, Auto-Invest, поповнення монетою) по місяцях; продажі й виведення — для «не чіпай» */
  function dcaOf() {
    const F = FR(); if (!F || !BN || !BN.at) return null;
    const A = F.dca.asset, ok = (f) => f.st === "COMPLETED" && f.asset === A;
    const buys = (BN.flows || []).filter((f) => ok(f) && ["p2p", "ai", "dep"].includes(f.k)), sells = (BN.flows || []).filter((f) => ok(f) && ["p2psell", "wd"].includes(f.k));
    const by = {}; buys.forEach((f) => { const m = MK(keyOf(new Date(f.t))); const o = by[m] = by[m] || { n: 0, uah: 0 }; o.n++; o.uah += f.uah != null ? +f.uah : (+f.usdt || 0) * (+f.rate || +BN.rate || 0); });
    const mk = MK(today()), firstM = buys.length ? MK(keyOf(new Date(buys[0].t))) : null;
    const run = (pred) => { let n = 0, m = by[mk] && pred(by[mk]) ? mk : prevM(mk); while (firstM && m >= firstM && by[m] && pred(by[m])) { n++; m = prevM(m); } return n; };
    const lastSell = sells.length ? sells[sells.length - 1].t : 0, holdFrom = Math.max(buys.length ? buys[0].t : 0, lastSell);
    const asset = (BN.assets || []).find((x) => x.a === A) || { q: 0, usdt: 0 };
    const eurR = +BN.eur || 0, cur = by[mk] || { n: 0, uah: 0 };
    return { asset: A, q: +asset.q || 0, usd: +asset.usdt || 0, month: { n: cur.n, uah: Math.round(cur.uah), eur: eurR ? Math.round(cur.uah / eurR) : null }, target: F.dca.eur,
      months: Object.keys(by).length, run: run((x) => x.n >= 1), runOne: run((x) => x.n === 1), by,
      last: buys.length ? keyOf(new Date(buys[buys.length - 1].t)) : null, sold: lastSell ? keyOf(new Date(lastSell)) : null,
      holdDays: holdFrom ? Math.floor((Date.now() - holdFrom) / 864e5) : 0 };
  }
  /* BRM: де банкрол відносно правил + порушення від дати правил (стоп-лос — за сесію HM3; ліміт — за банкролом на початок дня) */
  function brmOf() {
    const R = rollNow(); if (!R) return null;
    const F = FR(), br = BRM(), P = pkDays(), play = Object.keys(P).filter((k) => +P[k].hands > 0).sort();
    const L = bbOf(P[play[play.length - 1]]) || 5, i = LIMITS.indexOf(L), up = LIMITS[i + 1] || null, dn = LIMITS[i - 1] || null;
    const upAt = up ? up * 100 * br.up : null, downAt = L * 100 * br.down;
    const since = (F && F.since) || today(), n = Math.max(2, Math.round((Date.parse(today()) - Date.parse(add(since, -1))) / 864e5) + 1);
    const curve = rollCurve(R, n), startOf = rollAt(R);
    const issues = [], days = play.filter((k) => k >= since); let prevL = (play.filter((k) => k < since).map((k) => bbOf(P[k])).pop()) || L, honest = 0;
    days.forEach((k) => {
      const p = P[k], l = bbOf(p) || L, bi = l * 100, start = startOf(k);
      const ss = (p.sess || []).filter((x) => x.s).slice().sort((a, b) => (a.s < b.s ? -1 : 1));
      const top = Math.max(l, ...ss.map((x) => sessL(x, p)));                                              // найвищий ліміт дня — і окрема сесія-«постріл» теж
      if (top > prevL && start < br.up * top * 100) issues.push({ d: k, k: "early", L: top, bal: start });   // піднявся без 20 БІ нового ліміту
      else if (l <= prevL && start < br.down * bi && LIMITS[LIMITS.indexOf(l) - 1]) issues.push({ d: k, k: "down", L: l, bal: start });   // лишився, хоча менше 12 БІ
      if (l < prevL) honest++;
      ss.forEach((x, j) => { const c = sessC(x, p), sl = sessL(x, p), bi = sl * 100;                      // стоп і тілт — у БІ ліміту самої сесії
        if (c <= -(br.stop + 1) * bi) issues.push({ d: k, k: "stop", L: sl, s: x.s, c });
        else if (c <= -br.stop * bi && ss[j + 1]) { const [h1, m1] = x.s.split(":").map(Number), [h2, m2] = ss[j + 1].s.split(":").map(Number); if ((h2 * 60 + m2) - (h1 * 60 + m1 + (+x.m || 0)) < 60) issues.push({ d: k, k: "tilt", L: sl, s: ss[j + 1].s, c }); }
      });
      prevL = l;
    });
    const bad = new Set(issues.map((x) => x.d).concat((LS.get("ordo.log", []) || []).filter((e) => e.k === "breach" && e.v === "gambling" && e.why === "brm").map((e) => e.d)));      // записаний зрив BRM нова звірка заднім числом не «очищає»
    let clean = 0; for (let j = days.length - 1; j >= 0 && !bad.has(days[j]); j--) clean++;
    return { bal: R.bal, L, bi: R.bal / (L * 100), up, dn, upAt, downAt, toUp: upAt != null ? Math.max(0, upAt - R.bal) : null,
      st: upAt != null && R.bal >= upAt ? "up" : R.bal < downAt && dn ? "down" : "ok", stopC: L * 100 * br.stop, rules: br,
      issues, bad: [...bad], days: days.length, playDays: days, clean, honest, peak: Math.max(R.bal, ...curve.filter((x) => x.k >= since).map((x) => x.v)), fixes: R.L.filter((x) => x.fix && x.d >= since).map((x) => Object.assign({ d: x.d, fix: x.fix }, depOf(x) ? { dep: depOf(x) } : x.q ? { q: 1 } : {})), deposit: { used: depUsed(today().slice(0, 7)), max: depMax() } };
  }
  /* частка BTC у капіталі (облігації + готівка € + Binance + банкрол; у доларах за курсом монобанку). Готівка € — з 25.12.2026: він купує її замість облігацій */
  function capOf(o, d, b) {
    if (!BN || !+BN.rate) return null;
    const eu = +BN.eur ? BN.eur / BN.rate : null, cash = (cashOf().eur && +cashOf().eur.v) || 0;
    const all = (eu ? (((o && o.bal) || 0) + cash) / 100 * eu : 0) + (+BN.usdt || 0) + (b ? b.bal / 100 : 0);
    return all > 0 ? { usd: Math.round(all), btc: d ? d.usd : 0, share: d ? d.usd / all : 0, max: (FR() || {}).btcMax || 0.1, eurUsd: eu } : null;
  }
  function freedom() {
    const F = FR(); if (!F) return null;
    const o = ovdpOf(), d = dcaOf(), b = brmOf(), c = capOf(o, d, b);
    return { since: F.since, ovdp: o, dca: d, poker: b, cap: c, over: !!(c && c.share > c.max) };
  }
  /* голос Матеуса під блоком — за найважливішим, що зараз відбувається (один на день, без мерехтіння) */
  function freeSay(X) {
    const S = (FR() || {}).say || {}, day = +today().slice(8), b = X.poker, d = X.dca;
    const key = b && b.st === "down" ? "down" : b && b.issues.some((x) => x.k !== "early" && x.d >= add(today(), -6)) ? "stop" : X.over ? "btc"
      : d && !d.month.n && day >= 15 ? "dca" : b && b.st === "up" ? "up" : "good";
    const L = S[key] || S.good || []; return L.length ? L[(day + key.length) % L.length] : "";
  }
  function freeHTML() {
    const X = freedom(); if (!X || (!X.ovdp && !X.dca && !X.poker)) return "";
    const o = X.ovdp, d = X.dca, b = X.poker, c = X.cap, mon = ML[new Date().getMonth()], sym = (cur) => CUR[cur] || "";
    const eu = (v, cur) => `${Math.round(v / 100).toLocaleString("uk-UA")} ${sym(cur || 978)}`;
    const row = (cls, name, main, sub) => `<li class="fr-r ${cls}"><span class="fr-r__n">${name}</span><b>${main}</b>${sub ? `<em>${sub}</em>` : ""}</li>`;
    let h = `<div class="tr-jar tr-free"><div class="tr-jar__h"><span>правила з ${new Date(X.since).toLocaleDateString("uk-UA", { day: "numeric", month: "long" })} · веде Матеус</span><b>фінансова свобода</b>${c ? `<strong>${usd(c.usd)}</strong>` : ""}</div><ul class="fr-list">`;
    if (o) h += row("", "облігації", eu(o.bal, o.cur), "лежать у капіталі");
    if (d) h += row(d.month.n === 1 ? "is-ok" : d.month.n > 1 ? "is-warn" : "", `DCA · ${esc(d.asset)}`,
      d.month.n ? `у ${mon} — ${d.month.n === 1 ? "одна покупка" : d.month.n + " покупки"} ✓` : `у ${mon} — ще не було`,
      `${d.month.n ? `${money(d.month.uah * 100)}${d.month.eur ? ` ≈ ${d.month.eur} €` : ""} · ` : ""}${qty(d.q)} ${esc(d.asset)} ≈ ${usd(d.usd)}${d.run > 1 ? ` · ${d.run} міс. поспіль` : ""}${d.month.n > 1 ? " · правило — одна покупка" : ""}`);
    if (c) h += row(X.over ? "is-bad" : "is-ok", "стеля BTC", `${(c.share * 100).toLocaleString("uk-UA", { maximumFractionDigits: 1 })} % капіталу`, `межа ${Math.round(c.max * 100)} % · капітал = облігації + готівка € + Binance + банкрол`);
    if (b) { const last = b.issues[b.issues.length - 1], K = { stop: "стоп-лос пробито", tilt: "нова сесія одразу після стоп-лосу", down: "мав бути даунгрейд", early: "апгрейд раніше 20 БІ" };
      h += row(b.st === "down" ? "is-bad" : b.st === "up" ? "is-ok" : "", `BRM · NL${b.L}`, `${b.bi.toLocaleString("uk-UA", { maximumFractionDigits: 1 })} БІ`,
        `${b.st === "up" ? `NL${b.up} відкрито за правилом` : b.up ? `до NL${b.up} ще ${eur(b.toUp)}` : ""}${b.dn ? ` · даунгрейд нижче ${eur(b.downAt)}` : ""} · стоп-лос ${eur(b.stopC)} за сесію`);
      if (last && last.d >= add(today(), -13)) h += `<li class="fr-r is-bad"><span class="fr-r__n">порушення</span><b>${K[last.k] || last.k}</b><em>${new Date(last.d).toLocaleDateString("uk-UA", { day: "numeric", month: "long" })}${last.s ? `, сесія ${last.s}` : ""}${b.issues.length > 1 ? ` · з початку правил — ${b.issues.length}` : ""}</em></li>`;
      else if (b.clean) h += `<li class="fr-r is-ok"><span class="fr-r__n">дисципліна</span><b>${b.clean} ігр. ${API().daysWord ? API().daysWord(b.clean) : "днів"} без порушень</b></li>`; }
    h += `</ul>`;
    const K = lost("treasury") ? window.ORDO_CREW.face("treasury") : (D().KEEPERS || {}).treasury, say = freeSay(X);
    if (say && K) h += `<div class="md md--voice tr-voice fr-voice"><div class="md__fig"${K.art ? ` data-card="treasury"` : ""}>${K.art ? `<img class="md__img" src="${esc(K.art)}" alt="">` : ""}</div><div class="md__txt"><div class="md__who">${esc(K.name)}</div><p class="md__say">${esc(say)}</p></div></div>`;
    return h + `</div>`;
  }

  /* ------------------------------------------------------------ net worth */
  /* 15.12.2026, Андрій: «загальний net worth у євро — сума всіх рахунків разом». Автоматично: монобанк (усі картки й банки — власні кошти, функція bank шле B.worth),
     Binance, покерний банкрол; вручну: готівка €, готівка ₴, ПриватБанк — ordo.fin.cash (синхронізується; оновлює Андрій у Трюмі або Claude записом у базу).
     Гривні й долари → євро курсом монобанку з srv binance (BN.eur / BN.rate — ₴ за €/$, оновлюється раз на 3 год). Знімок на день — ordo.fin.nw[день], центи €. */
  const CASH = [{ id: "eur", n: "готівка", cur: 978 }, { id: "uah", n: "готівка", cur: 980 }, { id: "privat", n: "ПриватБанк", cur: 980 }];
  const cashOf = () => ((LS.get("ordo.fin", {}) || {}).cash) || {};
  function worth() {
    if (!BN || !+BN.rate || !+BN.eur) return null;
    const per = { 980: 1, 978: +BN.eur, 840: +BN.rate }, toE = (c, cur) => per[cur] ? Math.round(c * per[cur] / per[978]) : 0;
    const rows = [], mono = (B && (B.worth || B.accs)) || [];
    const cards = mono.filter((a) => a.kind === "card" && a.bal), cardCur = [...new Set(cards.map((a) => a.cur))];
    if (cards.length) rows.push({ g: "mono", n: "монобанк · картки", c: cardCur.length === 1 ? cards.reduce((x, a) => x + a.bal, 0) : null, cur: cardCur.length === 1 ? cardCur[0] : 978, e: cards.reduce((x, a) => x + toE(a.bal, a.cur), 0) });
    mono.filter((a) => a.kind === "jar" && a.bal).forEach((a) => { const F = FR(); const ov = F && F.ovdp && a.label === F.ovdp.jar; rows.push({ g: ov ? "ovdp" : "mono", n: `${ov ? "облігації" : "банка"} ${a.label}`, c: a.bal, cur: a.cur, e: toE(a.bal, a.cur) }); });
    if (BN.at && +BN.usdt) rows.push({ g: "bn", n: "Binance", c: Math.round(BN.usdt * 100), cur: 840, e: toE(Math.round(BN.usdt * 100), 840) });
    const R = rollNow(); if (R && R.bal) rows.push({ g: "poker", n: "покер · банкрол", c: R.bal, cur: 840, e: toE(R.bal, 840), approx: true });
    const C = cashOf(); CASH.forEach((x) => { const v = C[x.id]; if (v && +v.v) rows.push({ g: "cash", n: x.n, id: x.id, c: +v.v, cur: x.cur, e: toE(+v.v, x.cur), at: v.at }); });
    const total = rows.reduce((a, r) => a + r.e, 0);
    return { total, rows, eur: +BN.eur, usd: +BN.rate, at: B && B.at, rateAt: BN.rateAt || BN.at, cash: C };
  }
  function nwSnap(W0) {
    if (!W0 || !B || !B.at) return;
    const L = LS.get("ordo.fin", {}) || {}, d = today(); L.nw = L.nw || {};
    if (L.nw[d] === W0.total) return;
    L.nw[d] = W0.total; Object.keys(L.nw).sort().slice(0, -800).forEach((k) => delete L.nw[k]);
    LS.set("ordo.fin", L);
  }
  /* для цілі «чистий капітал»: цілі євро; період минув — останній знімок у ньому; банку чи курсу ще нема — null (ціль лишає попереднє число) */
  function worthAt(end) {
    if (end < today()) { const N = (LS.get("ordo.fin", {}) || {}).nw || {}, k = Object.keys(N).filter((x) => /^\d{4}-/.test(x) && x <= end).sort().pop(); return k ? Math.round(N[k] / 100) : null; }
    if (!B || !B.at) return null;
    const X = worth(); return X ? Math.round(X.total / 100) : null;
  }
  const GN = { ovdp: "облігації", mono: "монобанк", bn: "Binance", poker: "покер", cash: "готівка й Приват" };
  function nwHTML() {
    const X = worth(); if (!X) return "";
    try { nwSnap(X); } catch (e) {}
    const eu = (c) => `${Math.round(c / 100).toLocaleString("uk-UA")} €`, nat = (r) => r.c == null ? "" : r.cur === 840 ? usd(r.c / 100) : money(r.c, r.cur);
    /* склад: смужка за групами — видно, на чому стоїть корабель */
    const grp = {}; X.rows.forEach((r) => { grp[r.g] = (grp[r.g] || 0) + r.e; });
    const parts = Object.entries(grp).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
    const bar = X.total > 0 ? `<div class="nw-bar">${parts.map(([g, v]) => `<i class="nw-g--${g}" style="width:${(100 * v / X.total).toFixed(2)}%"></i>`).join("")}</div>
      <ul class="nw-leg">${parts.map(([g, v]) => `<li><i class="nw-g--${g}"></i>${GN[g] || g} <b>${(100 * v / X.total).toLocaleString("uk-UA", { maximumFractionDigits: v / X.total < 0.01 ? 1 : 0 })} %</b></li>`).join("")}</ul>` : "";
    /* динаміка зі знімків: за 7 діб і від першого */
    const N = (LS.get("ordo.fin", {}) || {}).nw || {}, ks = Object.keys(N).sort(), wkK = ks.filter((k) => k <= add(today(), -7)).pop();
    const dl = (v) => `<b class="${v >= 0 ? "pk-up" : "pk-down"}">${v >= 0 ? "+" : "−"}${eu(Math.abs(v))}</b>`;
    const dyn = wkK ? `<span>за тиждень ${dl(X.total - N[wkK])}</span>` : ks.length > 1 && ks[0] < today() ? `<span>з ${+ks[0].slice(8)} ${MG[+ks[0].slice(5, 7) - 1]} ${dl(X.total - N[ks[0]])}</span>` : "";
    const pts = ks.slice(-30).map((k) => ({ k, v: N[k], past: false }));
    const row = (r) => `<li class="nw-r${r.g === "cash" ? " nw-r--cash" : ""}"${r.id ? ` data-cash="${r.id}"` : ""}><span>${esc(r.n)}${r.c != null ? ` <em>${r.approx ? "≈ " : ""}${nat(r)}</em>` : ""}</span><b>${eu(r.e)}</b></li>`;
    const C = X.cash;
    const lastCash = Math.max(0, ...CASH.map((x) => (C[x.id] && C[x.id].at) || 0));
    const form = opFormHTML(C);
    return `<div class="tr-jar tr-nw"><div class="tr-jar__h"><span>усі рахунки разом · у євро</span><b>чистий капітал</b><strong>${eu(X.total)}</strong></div>
      ${bar}${dyn ? `<div class="tr-row">${dyn}</div>` : ""}${pts.length > 2 ? sparkSVG(pts).replace("tr-roll__sp", "tr-roll__sp nw-sp") : ""}
      <ul class="nw-list">${X.rows.slice().sort((a, b) => b.e - a.e).map(row).join("")}</ul>
      ${form}
      <p class="tr-at">курс монобанку: ${X.eur.toLocaleString("uk-UA", { maximumFractionDigits: 2 })} ₴/€ · ${X.usd.toLocaleString("uk-UA", { maximumFractionDigits: 2 })} ₴/$${lastCash ? ` · готівку оновлено ${new Date(lastCash).toLocaleDateString("uk-UA", { day: "numeric", month: "long" })}` : ""} · кредити корабля не рахуються, доки не виведені</p></div>`;
  }
  /* ------------------------------------------------------------ ручні операції (17.12.2026, Андрій: «ручне внесення не працює на айфоні:
     поля криво, кнопки не реагують — щоб нормально вносити і з компа, і з телефона»). Було: три поля балансу в рядок (на телефоні вилазили
     за картку) і кнопка, яку на iPhone перекривав перемикач вібрації (app.js hapticOverlays — тепер кнопки форм без накладки).
     Тепер операція: надійшло / витратив / новий залишок → рахунок → сума (+ за що). Баланс — як і раніше ordo.fin.cash[рахунок] = { v, at };
     кожна операція — ordo.fin.ops[id] = { acc, k: in|out|set, v: зміна (копійки/центи, ±), prev, bal, n, day, at, by } (by: app | claude),
     скасована — x: мітка часу (баланс повертається на −v).
     Купівля готівкових євро (25.12.2026): «надійшло» на готівку € + u (віддані гривні, копійки) і from: mono | uah | privat. Готівка ₴ й Приват
     зменшуються тією ж операцією; для mono функція bank знаходить те зняття чи переказ і не рахує його витратою (bank-core.mjs fxTx). Той самий запис робить конектор Claude (tools/life-ops.mjs treasuryOp). */
  const OPK = { in: "+ надійшло", out: "− витратив", set: "= залишок" };
  const FXSRC = { mono: "монобанк", uah: "готівка ₴", privat: "ПриватБанк" };     // звідки гривні на готівкові євро
  const UI = { open: false, k: "in", acc: "privat", src: "mono", armX: "" };                 // переживає перемальовування Трюму
  const numIn = (raw) => {
    let t = String(raw || "").replace(/[\s\u00a0\u202f']/g, "").replace(/^[+−-]/, "");
    if (/^\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "");            // 9.000 — тисячі
    t = t.replace(",", "."); if (!/^\d*\.?\d+$/.test(t)) return NaN;
    return Math.round(parseFloat(t) * 100);
  };
  const cMoney = (c, cur, sign) => `${sign ? (c > 0 ? "+" : c < 0 ? "−" : "") : c < 0 ? "−" : ""}${(Math.abs(c) / 100).toLocaleString("uk-UA", { maximumFractionDigits: Math.abs(c) % 100 ? 2 : 0, minimumFractionDigits: Math.abs(c) % 100 ? 2 : 0 })} ${CUR[cur]}`;
  const accOf = (id) => CASH.find((x) => x.id === id) || CASH[2];
  const opsOf = () => Object.entries(((LS.get("ordo.fin", {}) || {}).ops) || {}).filter(([k, o]) => k !== "~" && o && o.acc).map(([id, o]) => Object.assign({ id }, o)).sort((a, b) => b.at - a.at);
  const isFx = (acc, k) => acc === "eur" && k === "in";
  function opFormHTML(C) {
    const bal = (id) => (C[id] && +C[id].v) || 0, a = accOf(UI.acc);
    const ops = opsOf().filter((o) => !o.x).slice(0, 5), dd = (o) => `${+o.day.slice(8)} ${MG[+o.day.slice(5, 7) - 1].slice(0, 4)}.`;
    const list = ops.length ? `<ul class="nw-ops">${ops.map((o) => { const x = accOf(o.acc);
      return `<li><span class="nw-ops__d">${dd(o)}</span><span class="nw-ops__t">${esc(x.n)}${x.id !== "privat" ? ` ${CUR[x.cur]}` : ""}${o.u && o.acc === "eur" ? ` <em>за ${cMoney(o.u, 980)}</em>` : ""}${o.n ? ` <em>${esc(o.n)}</em>` : ""}${o.by === "claude" ? ` <i title="вніс Claude">◆</i>` : ""}</span><b class="${o.v >= 0 ? "pk-up" : "pk-down"}">${o.k === "set" ? "= " + cMoney(o.bal, x.cur) : cMoney(o.v, x.cur, true)}</b><button type="button" class="nw-ops__x${UI.armX === o.id ? " is-arm" : ""}" data-cashx="${esc(o.id)}" aria-label="скасувати">${UI.armX === o.id ? "скасувати?" : "✕"}</button></li>`; }).join("")}</ul>` : "";
    return `<details class="nw-edit"${UI.open ? " open" : ""}><summary>внести операцію — готівка й Приват</summary>
      <form class="nw-op" data-cashop novalidate autocomplete="off">
        <div class="nw-seg nw-seg--k">${Object.entries(OPK).map(([k, t]) => `<label><input type="radio" name="k" value="${k}"${UI.k === k ? " checked" : ""}><span>${t}</span></label>`).join("")}</div>
        <div class="nw-seg nw-seg--acc">${CASH.map((x) => `<label><input type="radio" name="acc" value="${x.id}"${a.id === x.id ? " checked" : ""}><span>${esc(x.n)} ${CUR[x.cur]}<em>${cMoney(bal(x.id), x.cur)}</em></span></label>`).join("")}</div>
        <div class="nw-op__row"><input name="v" type="text" inputmode="decimal" enterkeyhint="done" placeholder="сума, ${CUR[a.cur]}" aria-label="сума"><button type="submit">внести</button></div>
        <div class="nw-fx" data-cashfx${isFx(a.id, UI.k) ? "" : " hidden"}><input name="u" type="text" inputmode="decimal" enterkeyhint="done" placeholder="якщо купив — скільки гривень віддав" aria-label="скільки гривень віддав">
          <div class="nw-seg nw-seg--src">${Object.entries(FXSRC).map(([k, t]) => `<label><input type="radio" name="src" value="${k}"${UI.src === k ? " checked" : ""}><span>${t}</span></label>`).join("")}</div></div>
        <input name="n" type="text" enterkeyhint="done" maxlength="80" placeholder="за що / звідки — необовʼязково" aria-label="опис">
        <p class="nw-op__pv" data-cashpv></p>
      </form>${list}</details>`;
  }
  /* підказка під формою: що станеться з рахунком — без перемальовування (поле не втрачає фокус) */
  function opPreview(f) {
    const pv = f.querySelector("[data-cashpv]"), a = accOf(f.acc.value), C = cashOf(), was = (C[a.id] && +C[a.id].v) || 0, v = numIn(f.v.value), k = f.k.value;
    const fx = f.querySelector("[data-cashfx]"), buy = isFx(a.id, k); if (fx) fx.hidden = !buy;
    f.v.placeholder = `${k === "set" ? "залишок" : "сума"}, ${CUR[a.cur]}`;
    if (!pv) return;
    if (!isFinite(v)) { pv.textContent = f.v.value.trim() ? "сума — числом, напр. 9000 або 120,50" : ""; pv.classList.toggle("is-err", !!f.v.value.trim()); return; }
    const now = k === "set" ? v : k === "in" ? was + v : was - v;
    pv.classList.remove("is-err"); pv.textContent = `${a.n}${a.id !== "privat" ? " " + CUR[a.cur] : ""}: ${cMoney(was, a.cur)} → ${cMoney(now, a.cur)}`;
    if (!buy || !f.u.value.trim()) return;
    const u = numIn(f.u.value), src = FXSRC[f.src.value] ? f.src.value : "mono"; if (!(u > 0)) { pv.textContent = "гривні — числом, напр. 24500"; pv.classList.add("is-err"); return; }
    const from = (C[src] && +C[src].v) || 0;
    pv.textContent += ` · курс ${(u / v).toLocaleString("uk-UA", { maximumFractionDigits: 2 })} ₴/€ · ${src === "mono" ? "зняття чи переказ з монобанку не піде у витрати" : `${FXSRC[src]}: ${cMoney(from, 980)} → ${cMoney(from - u, 980)}`}`;
  }
  function opSave(f) {
    const a = accOf(f.acc.value), k = OPK[f.k.value] ? f.k.value : "in", v = numIn(f.v.value);
    if (!isFinite(v) || (v === 0 && k !== "set")) { const pv = f.querySelector("[data-cashpv]"); if (pv) { pv.textContent = "сума — числом, напр. 9000 або 120,50"; pv.classList.add("is-err"); } f.v.focus(); return; }
    const buy = isFx(a.id, k) && f.u && f.u.value.trim(), u = buy ? numIn(f.u.value) : 0, src = FXSRC[f.src && f.src.value] ? f.src.value : "mono";
    if (buy && !(u > 0)) { opPreview(f); f.u.focus(); return; }
    const L = LS.get("ordo.fin", {}) || {}, C = L.cash = L.cash || {}, O = L.ops = L.ops || {}, now = Date.now();
    const prev = (C[a.id] && +C[a.id].v) || 0, bal = k === "set" ? v : k === "in" ? prev + v : prev - v;
    C[a.id] = { v: bal, at: now };
    if (buy && src !== "mono") C[src] = { v: ((C[src] && +C[src].v) || 0) - u, at: now };
    O[now.toString(36) + Math.random().toString(36).slice(2, 5)] = { acc: a.id, k, v: bal - prev, prev, bal, n: String(f.n.value || "").trim().slice(0, 80) || undefined, u: buy ? u : undefined, from: buy ? src : undefined, day: today(), at: now, by: "app" };
    LS.set("ordo.fin", L);
    Object.assign(UI, { open: true, k, acc: a.id, src, armX: "" });
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    const A = API(); if (A.renderTreasury) A.renderTreasury(); if (A.FX) A.FX.buzz("light");
  }
  function opCancel(id) {
    const L = LS.get("ordo.fin", {}) || {}, O = L.ops || {}, o = O[id]; if (!o || o.x) return;
    const C = L.cash = L.cash || {}, cur = (C[o.acc] && +C[o.acc].v) || 0;
    C[o.acc] = { v: cur - (+o.v || 0), at: Date.now() };
    if (o.u && (o.from === "uah" || o.from === "privat")) C[o.from] = { v: ((C[o.from] && +C[o.from].v) || 0) + o.u, at: Date.now() };     // купівля євро — гривні назад
    o.x = Date.now();
    LS.set("ordo.fin", L);
  }
  /* кредити готівкою з банкомата (29.12.2026, gold.js cashOut): готівка ₴ + сума. u і from: mono — щоб функція bank знайшла це зняття
     (bank-core fxTx) і не рахувала витратою; gd — id виведення: скасування в будь-якому місці скасовує обидва записи */
  function cashIn(v, gd) {
    const L = LS.get("ordo.fin", {}) || {}, C = L.cash = L.cash || {}, O = L.ops = L.ops || {}, now = Date.now(), prev = (C.uah && +C.uah.v) || 0;
    C.uah = { v: prev + v, at: now };
    O[now.toString(36) + Math.random().toString(36).slice(2, 5)] = { acc: "uah", k: "in", v, prev, bal: prev + v, n: "кредити корабля", u: v, from: "mono", gd, day: today(), at: now, by: "app" };
    LS.set("ordo.fin", L);
  }
  function cashUndo(gd) { const o = opsOf().find((x) => x.gd === gd && !x.x); if (o) opCancel(o.id); }
  /* зняття, яке щойно стало кредитами готівкою: банк перерахує за кілька хвилин, а питати про нього вже нема про що */
  const ownCash = (t) => t.k === "cash" && opsOf().some((o) => !o.x && o.gd && Math.abs(-t.a - o.u) <= 0.02 * o.u && Math.abs(t.t * 1000 - o.at) <= 3 * 864e5);
  document.addEventListener("submit", (e) => {
    const f = e.target.closest && e.target.closest("[data-cashop]"); if (!f) return;
    e.preventDefault(); opSave(f);
  });
  document.addEventListener("input", (e) => { const f = e.target.closest && e.target.closest("[data-cashop]"); if (f) opPreview(f); });
  document.addEventListener("change", (e) => {
    const f = e.target.closest && e.target.closest("[data-cashop]"); if (!f) return;
    if (e.target.name === "k") UI.k = e.target.value;
    if (e.target.name === "acc") UI.acc = e.target.value;
    if (e.target.name === "src") UI.src = e.target.value;
    opPreview(f);
  });
  document.addEventListener("toggle", (e) => { if (e.target.classList && e.target.classList.contains("nw-edit")) UI.open = e.target.open; }, true);
  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest("[data-cashx], [data-cash]"); if (!t) return;
    const A = API();
    if (t.dataset.cashx) {                                                  // ✕ → «скасувати?» → скасовано (баланс назад)
      e.preventDefault();
      if (UI.armX !== t.dataset.cashx) { UI.armX = t.dataset.cashx; t.classList.add("is-arm"); t.textContent = "скасувати?"; return; }
      const gd = ((((LS.get("ordo.fin", {}) || {}).ops) || {})[t.dataset.cashx] || {}).gd;
      opCancel(t.dataset.cashx); if (gd && window.ORDO_GOLD) window.ORDO_GOLD.cashOff(gd, true); UI.armX = ""; if (A.renderTreasury) A.renderTreasury(); if (A.FX) A.FX.buzz("light"); return;
    }
    /* тап по рядку готівки / Привату — форма вже з цим рахунком, курсор у сумі */
    const box = t.closest(".tr-nw"), d = box && box.querySelector(".nw-edit"); if (!d) return;
    d.open = true; UI.open = true; UI.acc = t.dataset.cash;
    const f = d.querySelector("[data-cashop]"), r = f && f.querySelector(`input[name="acc"][value="${t.dataset.cash}"]`); if (r) r.checked = true;
    if (f) { opPreview(f); f.v.focus(); }
  });

  /* звірка: справжній баланс → нова точка відліку; різниця з порахованим — поправка (те, чого HM3 не бачить) */
  document.addEventListener("submit", (e) => {
    const f = e.target.closest && e.target.closest("[data-rollfix]"); if (!f) return;
    e.preventDefault();
    const v = Math.round(parseFloat(String(f.v.value).replace(/\s/g, "").replace(",", ".")) * 100);
    if (!isFinite(v) || v < 0) { f.v.value = ""; f.v.placeholder = "число, напр. 108,78"; return; }
    const R = rollNow(), now = Date.now(), L = LS.get("ordo.roll", []) || [];
    const x = { k: "anchor", v, ts: now, d: today(), fix: R ? v - R.bal : 0 }, w = W.roll;
    if (w && w.dep) { x.on = w.d; if (x.fix > 0) x.q = 2; } else if (RA() && !w && x.fix >= 500) x.q = 1;      // 2 — що це депозит, уже сказано: Хіро лише звіряє з місячним лімітом
    if (w) { delete W.roll; saveW(); }
    L.push(x); LS.set("ordo.roll", L);
    const A = API(); if (A.renderTreasury) A.renderTreasury(); if (A.FX) A.FX.buzz("light");
    if (x.q) rollFixScene().then(() => { const h = H(); if (h && h.isOpen()) h.close(); });
  });

  /* ------------------------------------------------------------ обчислення */
  const EXCL = ["home", "healer", "tithe"];                   // обовʼязкове — не рахуємо в «ощадливість»
  function spentIn(cats, from, to) {
    if (!B || !B.days) return null;
    let s = 0;
    for (let k = from; k <= to; k = add(k, 1)) {
      const d = B.days[k]; if (!d) continue;
      Object.keys(d).forEach((c) => { if (cats === "*" ? !EXCL.includes(c) : cats.includes(c)) s += d[c]; });
    }
    return s;
  }
  /* середні витрати за тиждень у категоріях — за останні три повні місяці */
  function avgWeek(cats) {
    if (!B || !B.months) return null;
    const cur = today().slice(0, 7), ms = Object.keys(B.months).filter((m) => m < cur).sort().slice(-3);
    if (!ms.length) return null;
    const tot = ms.reduce((a, m) => a + Object.entries(B.months[m].by || {}).reduce((x, [c, v]) => x + ((cats === "*" ? !EXCL.includes(c) : cats.includes(c)) ? v : 0), 0), 0);
    return tot / ms.length / 4.35;
  }
  /* скільки збережено завдяки протоколам: середнє «до» × місяці «після» − фактичне «після» */
  const BK = () => (D().DAY || {}).bank || {};               // привʼязки протоколів до категорій — у зашифрованому вмісті
  function savings() {
    const VOW_CATS = BK().vowCats || {};
    if (!B || !B.months) return [];
    const starts = LS.get("ordo.starts", {}), out = [];
    (D().VOWS || []).forEach((v) => {
      const cats = VOW_CATS[v.id]; if (!cats) return;
      const st = (starts[v.id] || v.start).slice(0, 7);
      const ms = Object.keys(B.months).sort(), pre = ms.filter((m) => m < st), post = ms.filter((m) => m >= st);
      if (pre.length < 2 || !post.length) return;
      const sumC = (m) => cats.reduce((a, c) => a + ((B.months[m].by || {})[c] || 0), 0);
      const avg = pre.reduce((a, m) => a + sumC(m), 0) / pre.length;
      const now = new Date(), part = now.getDate() / new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();      // нинішній місяць — лише частка, що минула (24.12.2026: раніше — ціле середнє вже з першого числа)
      const saved = Math.round(avg * post.reduce((a, m) => a + (m === today().slice(0, 7) ? part : 1), 0) - post.reduce((a, m) => a + sumC(m), 0));
      if (avg > 0 && saved > 0) out.push({ v, saved, avg });
    });
    return out;
  }

  /* --------------------------------------------------------- Журнал ----- */
  function comment(M, P, mk) {
    const L = ((D().DAY || {}).bank || {}).comment || {};
    const top = Object.entries(M.by || {}).sort((a, b) => b[1] - a[1])[0];
    const o = { sum: money(M.spent), cat: top ? (B.cats[top[0]] || top[0]) : "", catsum: top ? money(top[1]) : "" };
    const who = new Date().getDate() % 2 ? BK().giver || "supreme" : "supreme";
    if (!M.n && !M.spent) return { who, text: mk === today().slice(0, 7) ? "Сторінка місяця ще чиста — у книзі жодної витрати." : "Того місяця — жодної витрати." };
    let sit = "steady";
    if (P && P.spent) {
      const day = new Date().getDate(), dim = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
      const pace = mk === today().slice(0, 7) ? M.spent / Math.max(1, day) * dim : M.spent;
      const d = (pace - P.spent) / P.spent; o.pct = Math.round(Math.abs(d) * 100) + "%";
      sit = d < -0.1 ? "less" : d > 0.15 ? "more" : "steady";
    }
    if ((M.by || {}).courier > 0.08 * M.spent) sit = sit === "more" ? "more" : "courier", o.cour = money(M.by.courier);
    return { who, text: fill(pick(L[sit]) || pick(L.steady) || "Трюм під наглядом.", o) };
  }
  function statsHTML() {
    if (!B || !B.months) return `<section class="st-sec tr"><div class="st-h">Гроші</div><p class="gl-empty">Книга трюму відкриється після першої виписки з банку.</p></section>`;
    const cur = today().slice(0, 7), BM = B.months[cur] ? B.months : Object.assign({}, B.months, { [cur]: { spent: 0, income: 0, n: 0, by: {} } });     // перші дні місяця без транзакцій — порожній місяць, а не минулий під виглядом нинішнього
    const ms = Object.keys(BM).sort();
    const idx = Math.max(0, Math.min(ms.length - 1, ms.indexOf(cur) + view));
    const mk = ms[idx], M = BM[mk], P = BM[ms[idx - 1]];
    const cats = Object.entries(M.by || {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
    const mx = cats.length ? cats[0][1] : 1;
    const c = comment(M, P, mk);
    const K = lost(c.who) ? window.ORDO_CREW.face(c.who) : c.who === "supreme" ? (D().KEEPERS || {}).supreme : (D().KEEPERS || {})[c.who];
    let h = `<section class="st-sec tr"><div class="st-h">Гроші</div>${(() => { try { return nwHTML(); } catch (e) { return ""; } })()}
      <div class="tr-nav"><button type="button" data-tr="-1" ${idx <= 0 ? "disabled" : ""} aria-label="Попередній місяць">‹</button>
        <b>${MN[+mk.slice(5) - 1]} ${mk.slice(0, 4)}</b><button type="button" data-tr="1" ${idx >= ms.length - 1 ? "disabled" : ""} aria-label="Наступний місяць">›</button></div>
      <div class="tr-big"><span>витрачено</span><b>${money(M.spent)}</b>${P && P.spent ? `<em>у ${ML[+ms[idx - 1].slice(5) - 1]} — ${money(P.spent)}</em>` : ""}</div>
      <div class="tr-row"><span>надійшло <b>${money(M.income)}</b></span>${M.cb ? `<span>кешбек <b>${money(M.cb)}</b></span>` : ""}<span>покупок <b>${M.n}</b></span></div>`;
    const accs = B.accs || [];
    if (accs.length) {
      h += `<div class="tr-accs">${accs.filter((a) => a.kind === "card").map((a) => `<span class="tr-acc"><em>картка ${esc(a.label)}</em><b>${money(a.bal, a.cur)}</b></span>`).join("")}</div>`;
      accs.filter((a) => a.kind === "jar").forEach((a) => {
        const J = (B.jars || {})[a.label] || { months: {}, recent: [] }, JM = J.months[mk] || { in: 0, out: 0 };
        const p = a.goal ? Math.min(1, a.bal / a.goal) : 0;
        h += `<div class="tr-jar tr-box"><div class="tr-jar__h"><span>скарбничка</span><b>${esc(a.label)}</b><strong>${money(a.bal, a.cur)}</strong></div>
          ${a.goal ? `<div class="gl-bar"><i style="width:${Math.round(p * 100)}%"></i></div><em class="tr-jar__g">${Math.round(p * 100)}% від мети ${money(a.goal, a.cur)}</em>` : ""}
          <div class="tr-row"><span>${mk === cur ? "цього місяця" : `у ${ML[+mk.slice(5) - 1]}`} покладено <b>${money(JM.in, a.cur)}</b></span>${JM.out ? `<span>знято <b>${money(JM.out, a.cur)}</b></span>` : ""}</div>
          ${J.recent.length ? `<ul class="tr-top">${J.recent.slice(0, 4).map((t) => { const d = new Date(t.t * 1000); return `<li><span>${d.getDate()} ${MG[d.getMonth()]} · ${esc(t.d)}</span><b>${t.a > 0 ? "+" : "−"}${money(t.a, a.cur)}</b></li>`; }).join("")}</ul>` : ""}</div>`;
      });
    }
    if (view === 0) { try { finSnap(); h += freeHTML(); } catch (e) {} }
    h += bnHTML(mk);
    h += rollHTML();
    if (K) h += `<div class="md md--voice tr-voice"><div class="md__fig"${K.art ? ` data-card="${c.who}"` : ""}>${K.art ? `<img class="md__img" src="${esc(K.art)}" alt="">` : ""}</div><div class="md__txt"><div class="md__who">${esc(K.name)}</div><p class="md__say">${esc(c.text)}</p></div></div>`;
    const risk = BK().risk || [];
    h += `<ul class="tr-cats">${cats.map(([k, v]) => `<li class="tr-c${risk.includes(k) ? " tr-c--risk" : k === BK().warm ? " tr-c--warm" : ""}"><span class="tr-c__n">${esc(B.cats[k] || k)}</span><span class="tr-c__v">${money(v)}</span><i style="width:${Math.max(2, Math.round(100 * v / mx))}%"></i></li>`).join("")}</ul>`;
    const top = (B.top || {})[mk] || [];
    if (top.length) h += `<div class="st-h st-h--sub">Найбільші витрати</div><ul class="tr-top">${top.slice(0, 5).map((t) => { const d = new Date(t.t * 1000); return `<li><span>${d.getDate()} ${MG[d.getMonth()]} · ${esc(t.d)}</span><b>${money(t.a)}</b></li>`; }).join("")}</ul>`;
    const sv = savings();
    if (sv.length) h += `<div class="st-h st-h--sub">Збережено протоколами</div><ul class="tr-save">${sv.map((x) => `<li><svg><use href="#i-${x.v.icon}"/></svg><span>${esc(x.v.name)}</span><b>≈ ${money(x.saved)}</b></li>`).join("")}<li class="tr-save__all"><span>Разом</span><b>≈ ${money(sv.reduce((a, x) => a + x.saved, 0))}</b></li></ul>`;
    const wl = (B.watch || []).slice(-6).reverse();
    if (wl.length) h += `<div class="st-h st-h--sub">Сторожа</div><ul class="tr-watch">${wl.map((t) => { const d = new Date(t.t * 1000), s = W.seen[t.id]; return `<li class="${s ? "is-" + s : "is-new"}"><span>${d.getDate()} ${MG[d.getMonth()]} · ${esc(t.d)}</span><b>${money(t.a)}</b><em>${s === "ok" ? "гідно" : s === "breach" ? "зрив" : s === "later" ? "відкладено" : "не розглянуто"}</em></li>`; }).join("")}</ul>`;
    const cards = accs.filter((a) => a.kind === "card").map((a) => a.label);
    if (cards.length) h += `<p class="tr-at">враховано ${cards.length > 1 ? "картки" : "картку"} ${cards.join(" і ")}; перекази між своїми рахунками й поповнення скарбничок — не витрати</p>`;
    return h + `<p class="tr-at">виписка від ${new Date(B.at).toLocaleString("uk-UA", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}</p></section>`;
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-tr]"); if (!b) return;
    view += +b.dataset.tr; const A = API(); if (A.renderTreasury) A.renderTreasury(); if (A.FX) A.FX.buzz("light");
  });

  /* --------------------------------------------------------------- сцени */
  /* хто отримав переказ: монобанк дає імʼя в описі («Анна Х.»), а не в counterName; «Переказ на картку» без імені — не запамʼятовуємо */
  /* 23.11: свій переказ «на білу» — банк шле дві половини окремо, і питання «кому переказав?» встигало вискочити між ними.
     Тож переказ людині питаємо не раніше ніж за 2 хв, і не питаємо, якщо сума й час збігаються з виведенням кредитів на білу */
  const ownWhite = (t) => { const G = window.ORDO_GOLD, L = G && G.whiteOuts ? G.whiteOuts() : [];
    return L.some((o) => Math.round(o.amt * 100) === -t.a && Math.abs(o.at - t.t * 1000) <= 864e5); };
  const tooFresh = (t) => t.w === "dignity" && Date.now() / 1000 - t.t < 120;
  const whoKey = (t) => { const k = (t.cn || t.d || "").trim(); return /^переказ на картку$/i.test(k) ? "" : k; };
  /* Трюм: того ж дня — вікно чи зрив Помірності або червона/жовта трапеза? */
  const mealDay = (k) => { const log = LS.get("ordo.log", []); if (log.some((e) => e.v === "temperance" && e.d === k && (e.k === "mark" || e.k === "breach"))) return true;
    const Dy = window.ORDO_DAY, S = Dy && Dy._state ? Dy._state().S : null, j = S && S.journal && S.journal[k]; return !!(j && (j.meal === "r" || j.meal === "y")); };
  /* «переклав суму з білої на чорну того ж дня»: перекази з білої на свої рахунки від покупки до кінця дня покривають суму (з запасом на курс) */
  const repaid = (t) => { const W0 = B && B.white, k = keyOf(new Date(t.t * 1000)); if (!W0 || !W0.out) return false;
    const got = W0.out.filter((o) => o.t >= t.t - 1800 && keyOf(new Date(o.t * 1000)) === k).reduce((a, o) => a - o.a, 0); return got >= -t.a * 0.95; };
  async function watchScene(t) {
    const h = H(), A = API(); if (!h) return false;
    const L = (((D().DAY || {}).bank || {}).watch || {})[t.w] || {};
    const d = new Date(t.t * 1000), day = keyOf(d);
    const o = { sum: money(t.a), what: t.d || "покупка", who: (whoKey(t) || "на картку без імені").replace(/[.\s]+$/, ""), when: `${d.getDate()} ${MG[d.getMonth()]}`, white: t.wb != null ? money(t.wb) : "—" };
    h.stage(alive(t.w));
    if ((await h.say(fill((L.byK && L.byK[t.k]) || L.ask || "Пілоте, бачу в книзі трюму: {when} — {what}, {sum}. Розкажеш?", o))) === "closed") return false;
    /* Трюм: контекст, що робить відповідь чесною — вікно Помірності того ж дня, порожня біла */
    if (t.w === "treasury") {
      const poor = t.wb != null && t.wb < -t.a;
      const extra = ["food", "cafe", "sweet"].includes(t.k) && mealDay(day) ? L.meal : poor ? L.poor : "";
      if (extra && (await h.say(fill(extra, o))) === "closed") return false;
    }
    let opts = L.c || [{ t: "Усе гідно", v: "ok", r: "Добре. Вірю." }, { t: "Це був зрив", v: "breach", r: "Дякую за чесність. Відміть його — і починаємо знову." }, { t: "Не зараз", v: "later", r: "Гаразд. Повернемось до цього." }];
    if (!whoKey(t) || (t.w === "treasury" && t.k !== "digital")) opts = opts.filter((x) => x.v !== "family");   // запамʼятати можна людину чи підписку — не бургерну й не Steam
    if (t.w === "treasury" && !["food", "cafe", "sweet"].includes(t.k)) opts = opts.filter((x) => !/спільне замовлення/i.test(x.t));
    const i = await h.choose(fill((L.qK && L.qK[t.k]) || L.q || "Що це було?", o), opts.map((x) => fill(x.t, o)), "hall__acts--list");
    if (i === "closed") return false;
    const ch = opts[i], wk = whoKey(t);
    if (ch.v === "repay" && !repaid(t)) { await h.say(fill(L.repayNo || "Не бачу переказу з білої. Переклади — і відповіси ще раз.", o)); return true; }   // не позначаємо — спитаю знову
    W.seen[t.id] = ch.v === "family" || ch.v === "repay" ? "ok" : ch.v; if (ch.v === "family" && wk && !W.ok.includes(wk)) W.ok.push(wk);
    if (ch.v === "later") asked(t.id);                                  // обіцяли повернутись — повернемось завтра (у межах трьох днів)
    saveW();
    await h.say(ch.v === "family" && !wk ? "Добре. Імені отримувача банк не показав, тож запамʼятати не можу — наступного разу спитаю знову." : fill(ch.r, o));
    if (ch.v === "breach" && A.openVow) { h.close(); setTimeout(() => A.openVow(t.w), 450); return false; }
    return true;
  }
  /* понеділок: тижневе зведення від офіцера гідності */
  async function weekScene() {
    const h = H(); if (!h || !B || !B.days) return false;
    const t0 = today(), wd = (new Date().getDay() + 6) % 7;
    const mon = add(t0, -wd), from = add(mon, -7), to = add(mon, -1);
    if (W.week === mon || wd > 2) return false;
    const s = spentIn("*", from, to), prev = spentIn("*", add(from, -7), add(to, -7));
    if (!s) { W.week = mon; saveW(); return false; }
    const by = {}; for (let k = from; k <= to; k = add(k, 1)) Object.entries(B.days[k] || {}).forEach(([c, v]) => { by[c] = (by[c] || 0) + v; });
    const top = Object.entries(by).filter(([c]) => !EXCL.includes(c)).sort((a, b) => b[1] - a[1])[0];
    const L = ((D().DAY || {}).bank || {}).week || {};
    const o = { sum: money(s), cat: top ? B.cats[top[0]] : "", catsum: top ? money(top[1]) : "", prev: prev ? money(prev) : "", pct: prev ? Math.round(Math.abs(s - prev) / prev * 100) + "%" : "" };
    W.week = mon; saveW();
    h.stage(alive(BK().giver || "supreme"));
    if ((await h.say(fill(pick(L.open) || "Пілоте, тиждень у трюму закрито: {sum}.", o))) === "closed") return false;
    if (prev && (await h.say(fill(pick(s <= prev ? L.less : L.more) || "", o))) === "closed") return false;
    return true;
  }
  /* Трюм (протокол): на білу прийшло не виведене кредити — Скарбник питає, звідки */
  async function vaultScene(u) {
    const h = H(), A = API(), G = window.ORDO_GOLD; if (!h || !G) return false;
    const L = ((D().DAY || {}).bank || {}).vault || {}, d = new Date(u.at);
    const o = { sum: money(u.amt * 100), when: `${d.getDate()} ${MG[d.getMonth()]}` };
    h.stage(alive(L.giver || "treasury"));
    if ((await h.say(fill(L.ask || "Пілоте, на білу картку прийшло {sum} — {when}. Це не виведене кредити корабля. Звідки воно?", o))) === "closed") return false;
    const opts = L.c || [{ t: "Кешаут з покеру", v: "poker", r: "Добре. Кешаут — чесна здобич. Записав у книгу." },
      { t: "Повернення, кешбек, випадкове", v: "ok", r: "Добре, записав. Випадкове — не збій." },
      { t: "Поповнив сам — це зрив", v: "breach", r: "Дякую за правду. Відміть зрив Трюму — і з завтра знову лише заслужене." },
      { t: "Не зараз", v: "later", r: "Гаразд. Спитаю пізніше." }];
    const i = await h.choose(fill(L.q || "Що це було?", o), opts.map((x) => fill(x.t, o)), "hall__acts--list");
    if (i === "closed") return false;
    const ch = opts[i]; G.setUnsealed(u.id, ch.v);
    await h.say(fill(ch.r, o));
    if (ch.v === "breach" && A.openVow) { h.close(); setTimeout(() => A.openVow("treasury"), 450); return false; }
    return true;
  }
  /* 24.12.2026: текст питання лежить у вмісті серед сторожі (bank.watch.honest) — код шукав його в bank.honest і не питав жодного разу.
     Трюм: раз на тиждень (пн–ср) — чесне питання про те, чого банк не бачить: снеки в звичайному магазині, готівка, чужа картка */
  const ISO = (k) => { const d = new Date(k + "T12:00:00"); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return keyOf(d); };
  async function honestScene() {
    const h = H(), A = API(), L = BK().honest || (BK().watch || {}).honest; if (!h || !L || !(D().VOWS || []).some((v) => v.id === "treasury")) return true;
    const t0 = today(), wd = (new Date().getDay() + 6) % 7, prev = add(ISO(t0), -7);
    if (wd > 2 || prev < "2026-11-23" || (W.honest || {})[prev] || (W.frLater || {}).honest === t0) return true;     // перший тиждень протоколу — з 23.11 (питання — 30.11–2.12)
    h.stage(alive("treasury"));
    if ((await h.say(L.ask)) === "closed") return false;
    const i = await h.choose(L.q, L.c.map((x) => x.t), "hall__acts--list");
    if (i === "closed") return false;
    const ch = L.c[i];
    if (ch.v !== "later") W.honest = Object.assign({}, W.honest || {}, { [prev]: ch.v }); else asked("honest");      // «Не зараз» — ще раз завтра (до середи)
    saveW();
    await h.say(ch.r);
    if (ch.v === "breach" && A.openVow) { h.close(); setTimeout(() => A.openVow("treasury"), 450); return false; }
    return true;
  }
  /* миттєва вість про переказ (./?call=xfer&id=<tx>): одразу питання «що це?» — не чекаючи, поки дійде черга сцен */
  async function xfer(id) {
    const h = H(); if (!h) return;
    let t = null;
    for (let i = 0; i < 4 && !t; i++) { if (i) await new Promise((r) => setTimeout(r, 1500)); await load(true); t = B && B.watch ? B.watch.find((x) => x.id === id) : null; }
    if (!t) return;
    if (ownCash(t) || (t.w === "dignity" && ownWhite(t))) return;                                 // це виведення кредитів на білу — питати нема про що
    if (W.seen[t.id]) return;                                                     // 3.12.2026: уже відповів (у застосунку чи з іншого пуша) — мовчки, без зайвої сцени
    if (await watchScene(t)) { const h2 = H(); if (h2 && h2.isOpen()) h2.close(); }
  }
  /* ---------------------------------------- фінансова свобода: зриви й питання */
  /* 11.12.2026 (Андрій: «давай питати; і порушення якісь жорсткі фіксувати, саме по покеру»):
     жорстке (ліміт понад BRM, апгрейд раніше 20 БІ, нова сесія < 60 хв після мінуса 3 БІ) — зрив «Контролю ризику» ставиться сам, Хіро каже чому;
     решта (сесія −4 БІ і гірше — це може бути кулер; дві покупки BTC за місяць; продаж/виведення BTC; частка BTC понад стелю) — лише питання, зрив ставить пілот. */
  const fmtD = (k) => `${+k.slice(8)} ${MG[+k.slice(5, 7) - 1]}`;
  function frItems() {
    const F = FR(), X = F && freedom(); if (!X) return { hard: [], ask: [] };
    const hard = [], ask = [], b = X.poker, d = X.dca, mk = MK(today()), m0 = MK(F.since);
    if (b) b.issues.forEach((x) => { const id = `fr:${x.k}:${x.d}${x.s ? ":" + x.s : ""}`, bi = x.k === "stop" || x.k === "tilt" ? Math.abs(x.c) / (x.L * 100) : x.bal / (x.L * 100);
      const o2 = { d: fmtD(x.d), L: x.L, s: x.s || "", bi: bi.toLocaleString("uk-UA", { maximumFractionDigits: 1 }) };
      (x.k === "stop" ? ask : hard).push({ id, k: x.k, d: x.d, o: o2 }); });
    if (d) { Object.keys(d.by).filter((m) => m >= m0 && d.by[m].n > 1).forEach((m) => ask.push({ id: `fr:dca2:${m}`, k: "dca2", o: { m: ML[+m.slice(5) - 1], n: d.by[m].n } }));
      if (d.sold && d.sold >= F.since) ask.push({ id: `fr:sell:${d.sold}`, k: "sell", o: { d: fmtD(d.sold) } }); }
    if (X.over && X.cap) ask.push({ id: `fr:cap:${mk}`, k: "cap", o: { pct: `${(X.cap.share * 100).toLocaleString("uk-UA", { maximumFractionDigits: 1 })} %` } });
    const wait = (x) => W.roll && (x.k === "down" || x.k === "early");                            // чекаю на новий баланс — за старим не судимо
    return { hard: hard.filter((x) => !W.seen[x.id] && !wait(x)), ask: ask.filter((x) => !W.seen[x.id] || W.seen[x.id] === "later") };
  }
  /* ПИТАННЯ ПРО ДЕПОЗИТ (27.12.2026; HM3 депозитів не бачить — старий баланс дав хибний зрив BRM). Правило Андрія: депозит понад місячний ліміт — зрив, гра за новим балансом — ні.
     1) зрив за ліміт (down / early), а баланс після того дня не звіряли — Хіро спершу питає; «депозит» чи «інший баланс» → форма «звірити», до неї ці порушення мовчать (W.roll);
     2) «звірити» дало на $5+ більше, ніж пораховано, — депозит чи кешбек (незакрите питання лишається в точці, q: 1, і повернеться з наступними сценами);
     3) 31.12.2026: депозит — зрив, лише коли разом за місяць понад ліміт (depMax). Різниця більша за залишок ліміту — питаємо, бо в ній буває й кешбек. Депозит у день програшу — теж зрив (T.loss).
     Вимкнути: прибрати блок rollAsk з DAY.bank.freedom (content/quests-v4.js) і зробити seal — усе як до 27.12 */
  const RA = () => (FR() || {}).rollAsk || null;
  const depBreach = (d) => { const A = API(); return A.breachAuto ? A.breachAuto("gambling", "deposit", d) : false; };
  function toRoll() { const h = H(), A = API(); if (h && h.isOpen()) h.close();
    setTimeout(() => { if (A.showTab && !(A.tab && A.tab() === "treasury")) A.showTab("treasury"); if (window.ORDO_FOLD) window.ORDO_FOLD.open("treasury:tr-roll");      // блок банкролу типово згорнутий
      const f = document.querySelector("[data-rollfix]"); if (f) { f.scrollIntoView({ block: "center" }); f.v.focus({ preventScroll: true }); } }, 600); }
  async function rollFixScene() {
    const Q = RA(), a = rollList().pop(), h = H(); if (!Q || !a || !a.q || !h) return true;
    h.stage(alive("gambling"));
    let c = Q.fix.c.find((y) => y.dep);
    if (a.q !== 2) { const i = await h.choose(fill(Q.fix.q, { sum: eur(a.fix) }), Q.fix.c.map((y) => y.t)); if (i === "closed") return false; c = Q.fix.c[i]; }
    const day = a.on || a.d, max = depMax(), left = Math.max(0, max - depUsed(day.slice(0, 7))), T = Q.dep || {};
    let dep = a.fix, bad = !max;
    if (c.dep && max && T.over && a.fix > left) {                                                            // більше, ніж лишалось: у різниці може бути кешбек — межу називає пілот
      const j = left ? await h.choose(fill(T.over.q, { sum: eur(a.fix), left: eur(left) }), [T.over.in, T.over.out].map((y) => fill(y, { left: eur(left) }))) : 1;
      if (j === "closed") return false;
      if (j === 0) dep = left; else bad = true;
    }
    /* депозит не в день програшу (31.12.2026): сам день депозиту знає лише пілот, тож питаємо, коли день звірки чи попередній — у мінусі */
    let lossDay = "";
    if (c.dep && !bad && T.loss) {
      const P = pkDays(), k = [day, add(day, -1)].find((y) => P[y] && +P[y].net < 0);
      if (k) { const j = await h.choose(fill(T.loss.q, { d: fmtD(k), net: eur(-P[k].net) }), [T.loss.no, T.loss.yes]); if (j === "closed") return false; if (j === 1) { bad = true; lossDay = k; } }
    }
    const L = LS.get("ordo.roll", []) || [], x = L.find((y) => y && y.k === "anchor" && y.ts === a.ts);
    if (x) { delete x.q; x.why = c.dep ? "депозит" : "кешбек"; if (c.dep) x.dep = dep; LS.set("ordo.roll", L); }
    if (c.dep && bad) depBreach(lossDay || day);
    const A = API(); if (A.renderTreasury) A.renderTreasury();
    return (await h.say(c.dep ? fill((lossDay ? T.loss.bad : bad ? T.bad : T.ok) || c.r, { used: eur(depUsed(day.slice(0, 7))), max: eur(max) }) : c.r)) !== "closed";
  }
  /* жорсткі — без питання: зрив «Контролю ризику» тим днем (якщо того дня зриву ще нема), Хіро пояснює */
  async function frHardScene(x) {
    const h = H(), A = API(), T = ((FR() || {}).hard || {})[x.k], Q = RA(); if (!h) return false;
    const a = rollList().pop();
    if (Q && (x.k === "down" || x.k === "early") && a && a.d < x.d && !(W.same >= x.d)) {
      h.stage(alive("gambling"));
      const i = await h.choose(fill(Q.hard.q, Object.assign({ since: fmtD(a.d) }, x.o)), Q.hard.c.map((c) => c.t), "hall__acts--list"); if (i === "closed") return false;
      const v = Q.hard.c[i].v;
      if (v !== "same") {
        W.roll = { d: x.d, dep: v === "dep" ? 1 : 0 }; if (v === "dep") W.seen[x.id] = "dep"; saveW();
        await h.say(fill(Q.hard.c[i].r, { max: eur(depMax()) })); toRoll(); return false;
      }
      W.same = today();                                                                             // баланс підтверджено — про інші дні до сьогодні вдруге не питаємо
    }
    W.seen[x.id] = "auto"; saveW();
    const done = A.breachAuto ? A.breachAuto("gambling", "brm", x.d) : false;
    const dup = !done && ((FR() || {}).hardDup || {})[x.k];                                        // зрив того дня пілот уже поставив сам — Хіро не «записує» вдруге
    h.stage(alive("gambling"));
    if ((await h.say(fill(dup || T || "Порушення BRM {d}: NL{L}. Записую зрив «Контролю ризику».", x.o))) === "closed") return false;
    if (done && window.ORDO_HALL && window.ORDO_HALL.fall) { h.close(); setTimeout(() => window.ORDO_HALL.fall("gambling"), 450); return false; }
    return true;
  }
  async function frAskScene(x) {
    const h = H(), A = API(), L = ((FR() || {}).ask || {})[x.k]; if (!h || !L) return true;
    h.stage(alive(L.who || "treasury"));
    if ((await h.say(fill(L.say, x.o))) === "closed") return false;
    const i = await h.choose(fill(L.q, x.o), L.c.map((c) => fill(c.t, x.o)), "hall__acts--list");
    if (i === "closed") return false;
    const ch = L.c[i]; W.seen[x.id] = ch.v; if (ch.v === "later") asked(x.id); saveW();
    await h.say(fill(ch.r, x.o));
    if (ch.v === "breach" && A.openVow) { h.close(); setTimeout(() => A.openVow(x.k === "stop" ? "gambling" : "treasury"), 450); return false; }
    return true;
  }
  /* «Не зараз» — спитаємо ще раз, але не того самого дня */
  const asked = (id) => { W.frLater = Object.assign({}, W.frLater || {}, { [id]: today() }); };
  const waits = (id) => W.seen[id] === "later" && (W.frLater || {})[id] === today();
  async function frScenes() {
    if (!(await rollFixScene())) return false;
    let I; try { I = frItems(); } catch (e) { return true; }
    for (const x of I.hard.slice(0, 2)) { if (!(await frHardScene(x))) return false; }
    for (const x of I.ask.filter((y) => !waits(y.id)).slice(0, 1)) {
      if (W.seen[x.id] === "later") { asked(x.id); saveW(); }
      if (!(await frAskScene(x))) return false;
    }
    return true;
  }

  async function scenes() {
    const U = window.ORDO_GOLD && window.ORDO_GOLD.unsealed ? window.ORDO_GOLD.unsealed() : [];
    for (const u of U.slice(0, 2)) { if (!(await vaultScene(u))) return; }
    if (!B || !B.watch) { const h = H(); if (U.length && h && h.isOpen()) h.close(); return; }
    const cutoff = Date.now() / 1000 - 3 * 86400;                  // питаємо лише про свіже; старше — у списку сторожі
    const ask = BK().ask || [], named = BK().named || [];
    const todo = B.watch.filter((t) => ask.includes(t.w) && (!W.seen[t.id] || (W.seen[t.id] === "later" && !waits(t.id) && (W.frLater || {})[t.id])) && t.t >= cutoff && !tooFresh(t) && !(t.w === "dignity" && ownWhite(t)) && !ownCash(t) && !(named.includes(t.w) && W.ok.includes(whoKey(t)))).slice(0, 2);
    for (const t of todo) { if (!(await watchScene(t))) return; }
    if (!(await frScenes())) return;
    await weekScene();
    if (!(await honestScene())) return;
    const h = H(); if (h && h.isOpen()) h.close();
  }

  window.ORDO_TREASURY = { spentNow: () => { const M = B && B.months && B.months[today().slice(0, 7)]; return M ? M.spent : B && B.months ? 0 : null; }, refresh, load, cashIn, cashUndo, cashUah: () => { const c = cashOf().uah; return (c && +c.v) || 0; }, statsHTML, scenes, xfer, spentIn, avgWeek, savings, ready: () => !!(B && B.days), at: () => B && B.at ? B.at.slice(0, 10) : "", money, cats: () => (B && B.cats) || {}, accs: () => ((B && B.accs) || []).concat(BN && BN.at ? [{ label: "Binance", kind: "bn", cur: 980, bal: (BN.uah || 0) * 100, goal: null }] : []), bn: () => BN, bnFlows, freedom: () => { try { finSnap(); return freedom(); } catch (e) { return null; } }, frItems: () => { try { return frItems(); } catch (e) { return null; } }, roll: () => rollNow(), worth: () => { try { return worth(); } catch (e) { return null; } }, worthAt: (end) => { try { return worthAt(end); } catch (e) { return null; } }, white: () => (B && B.white) || null };
})();
