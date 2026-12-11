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
  const take = (s) => { if (s && s.at && s.at !== (B && B.at)) { B = s; LS.set("ordo.k.bank", s); const A = API(); if (A.tab && A.tab() === "treasury" && A.renderTreasury) A.renderTreasury(); if (window.ORDO_DAY && window.ORDO_DAY.bankSync) window.ORDO_DAY.bankSync(); } };
  /* Binance (з 11.12.2026): функція бази binance читає гаманці лише на читання раз на 20 хв → srv «binance», сюди — наживо */
  let BN = LS.get("ordo.k.binance", null);
  const takeBn = (s) => { if (s && s.at && s.at !== (BN && BN.at)) { BN = s; LS.set("ordo.k.binance", s); const A = API(); if (A.tab && A.tab() === "treasury" && A.renderTreasury) A.renderTreasury(); } };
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
  const ROLL_UP = 40, ROLL_DOWN = 15;                         // орієнтир: 40 БІ наступного ліміту — можна пробувати вище; менше 15 БІ свого — подумати про нижчий
  const LIMITS = [2, 5, 10, 25, 50, 100, 200];
  const eur = (c, sign) => `${sign && c > 0 ? "+" : c < 0 ? "−" : ""}$${(Math.abs(c) / 100).toLocaleString("uk-UA", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;     // банкрол — у $, як столи (Андрій 11.12: «в доларах»)
  const hm = (ms) => { const d = new Date(ms); return `${p2(d.getHours())}:${p2(d.getMinutes())}`; };
  const rollList = () => (LS.get("ordo.roll", []) || []).filter((x) => x && x.k === "anchor" && x.ts).sort((a, b) => a.ts - b.ts);
  const pkDays = () => (window.ORDO_DAY && window.ORDO_DAY.pokerDays ? window.ORDO_DAY.pokerDays() : {}) || {};
  const bbOf = (p) => { const m = /(\d+)/.exec((p && p.stakes) || ""); return m ? +m[1] : 0; };   // NL5 → 5 центів великий блайнд
  const sessC = (s, p) => s.n != null ? +s.n : Math.round((+s.bb || 0) * bbOf(p));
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
  /* баланс на кінець кожного з останніх n днів: після звірки — вперед, до неї — назад з HM3 (без депозитів і бонусів, тому пунктиром) */
  function rollCurve(R, n) {
    const P = pkDays(), dA = keyOf(new Date(R.A.ts)), out = [];
    const startA = R.A.v - before(R.A.ts);
    for (let k = add(today(), -(n - 1)); k <= today(); k = add(k, 1)) {
      let v;
      if (k >= dA) v = R.A.v + wonSince(R.A.ts).c - Object.keys(P).filter((x) => x > k).reduce((a, x) => a + (+P[x].net || 0), 0);
      else v = startA - Object.keys(P).filter((x) => x > k && x < dA).reduce((a, x) => a + (+P[x].net || 0), 0);
      out.push({ k, v, past: k < dA });
    }
    return out;
  }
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
    const upNeed = up ? up * 100 * ROLL_UP - R.bal : 0;
    const fixes = R.L.filter((x) => x.fix), lastFix = fixes[fixes.length - 1];
    const curve = rollCurve(R, 14), wk = curve.length > 7 ? R.bal - curve[curve.length - 8].v : null;
    const tip = nBI < ROLL_DOWN ? `менше ${ROLL_DOWN} БІ — варто подумати про NL${LIMITS[i - 1] || 2}` : up ? `до NL${up} (${ROLL_UP} БІ) — ще ${eur(Math.max(0, upNeed))}` : "";
    return `<div class="tr-jar tr-roll"><div class="tr-jar__h"><span>покер · HM3 · NL${bb}</span><b>банкрол</b><strong>${eur(R.bal)}</strong></div>
      <div class="tr-row"><span><b>${nBI.toLocaleString("uk-UA", { maximumFractionDigits: 1 })}</b> БІ</span><span>від звірки <b class="${R.w.c >= 0 ? "pk-up" : "pk-down"}">${eur(R.w.c, 1)}</b>${R.w.hands ? ` · ${R.w.hands.toLocaleString("uk-UA")} роздач` : ""}</span>${wk != null ? `<span>за тиждень <b class="${wk >= 0 ? "pk-up" : "pk-down"}">${eur(wk, 1)}</b></span>` : ""}</div>
      ${sparkSVG(curve)}
      ${tip ? `<p class="tr-roll__tip">${tip}</p>` : ""}
      <p class="tr-at">звірка ${new Date(R.A.ts).toLocaleString("uk-UA", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" })}: ${eur(R.A.v)}${lastFix ? ` · остання поправка ${eur(lastFix.fix, 1)} (кешбек, депозит чи виведення)` : ""} · пунктир — до звірки, відновлено з HM3</p>
      ${form}</div>`;
  }
  /* звірка: справжній баланс → нова точка відліку; різниця з порахованим — поправка (те, чого HM3 не бачить) */
  document.addEventListener("submit", (e) => {
    const f = e.target.closest && e.target.closest("[data-rollfix]"); if (!f) return;
    e.preventDefault();
    const v = Math.round(parseFloat(String(f.v.value).replace(/\s/g, "").replace(",", ".")) * 100);
    if (!isFinite(v) || v < 0) { f.v.value = ""; f.v.placeholder = "число, напр. 108,78"; return; }
    const R = rollNow(), now = Date.now(), L = LS.get("ordo.roll", []) || [];
    L.push({ k: "anchor", v, ts: now, d: today(), fix: R ? v - R.bal : 0 });
    LS.set("ordo.roll", L);
    const A = API(); if (A.renderTreasury) A.renderTreasury(); if (A.FX) A.FX.buzz("light");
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
      const saved = Math.round(avg * post.length - post.reduce((a, m) => a + sumC(m), 0));
      if (avg > 0 && saved > 0) out.push({ v, saved, avg });
    });
    return out;
  }

  /* --------------------------------------------------------- Журнал ----- */
  function comment(M, P, mk) {
    const L = ((D().DAY || {}).bank || {}).comment || {};
    const top = Object.entries(M.by || {}).sort((a, b) => b[1] - a[1])[0];
    const o = { sum: money(M.spent), cat: top ? (B.cats[top[0]] || top[0]) : "", catsum: top ? money(top[1]) : "" };
    let sit = "steady";
    if (P && P.spent) {
      const day = new Date().getDate(), dim = new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0).getDate();
      const pace = mk === today().slice(0, 7) ? M.spent / Math.max(1, day) * dim : M.spent;
      const d = (pace - P.spent) / P.spent; o.pct = Math.round(Math.abs(d) * 100) + "%";
      sit = d < -0.1 ? "less" : d > 0.15 ? "more" : "steady";
    }
    if ((M.by || {}).courier > 0.08 * M.spent) sit = sit === "more" ? "more" : "courier", o.cour = money(M.by.courier);
    const who = new Date().getDate() % 2 ? BK().giver || "supreme" : "supreme";
    return { who, text: fill(pick(L[sit]) || pick(L.steady) || "Трюм під наглядом.", o) };
  }
  function statsHTML() {
    if (!B || !B.months) return `<section class="st-sec tr"><div class="st-h">Трюм</div><p class="gl-empty">Книга трюму відкриється після першої виписки з банку.</p></section>`;
    const ms = Object.keys(B.months).sort(), cur = today().slice(0, 7);
    const idx = Math.max(0, Math.min(ms.length - 1, (ms.includes(cur) ? ms.indexOf(cur) : ms.length - 1) + view));
    const mk = ms[idx], M = B.months[mk], P = B.months[ms[idx - 1]];
    const cats = Object.entries(M.by || {}).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
    const mx = cats.length ? cats[0][1] : 1;
    const c = comment(M, P, mk);
    const K = c.who === "supreme" ? (D().KEEPERS || {}).supreme : (D().KEEPERS || {})[c.who];
    let h = `<section class="st-sec tr"><div class="st-h">Трюм</div>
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
        h += `<div class="tr-jar"><div class="tr-jar__h"><span>скарбничка</span><b>${esc(a.label)}</b><strong>${money(a.bal, a.cur)}</strong></div>
          ${a.goal ? `<div class="gl-bar"><i style="width:${Math.round(p * 100)}%"></i></div><em class="tr-jar__g">${Math.round(p * 100)}% від мети ${money(a.goal, a.cur)}</em>` : ""}
          <div class="tr-row"><span>цього місяця покладено <b>${money(JM.in, a.cur)}</b></span>${JM.out ? `<span>знято <b>${money(JM.out, a.cur)}</b></span>` : ""}</div>
          ${J.recent.length ? `<ul class="tr-top">${J.recent.slice(0, 4).map((t) => { const d = new Date(t.t * 1000); return `<li><span>${d.getDate()} ${MG[d.getMonth()]} · ${esc(t.d)}</span><b>${t.a > 0 ? "+" : "−"}${money(t.a, a.cur)}</b></li>`; }).join("")}</ul>` : ""}</div>`;
      });
    }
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
    h.stage(t.w);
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
    h.stage(BK().giver || "supreme");
    if ((await h.say(fill(pick(L.open) || "Пілоте, тиждень у трюму закрито: {sum}.", o))) === "closed") return false;
    if (prev && (await h.say(fill(pick(s <= prev ? L.less : L.more) || "", o))) === "closed") return false;
    return true;
  }
  /* Трюм (протокол): на білу прийшло не виведене кредити — Скарбник питає, звідки */
  async function vaultScene(u) {
    const h = H(), A = API(), G = window.ORDO_GOLD; if (!h || !G) return false;
    const L = ((D().DAY || {}).bank || {}).vault || {}, d = new Date(u.at);
    const o = { sum: money(u.amt * 100), when: `${d.getDate()} ${MG[d.getMonth()]}` };
    h.stage(L.giver || "treasury");
    if ((await h.say(fill(L.ask || "Пілоте, на білу картку прийшло {sum} — {when}. Це не виведене кредити корабля. Звідки воно?", o))) === "closed") return false;
    const opts = L.c || [{ t: "Кешаут з покеру", v: "poker", r: "Добре. Кешаут — чесна здобич. Записав у книгу." },
      { t: "Повернення, кешбек, випадкове", v: "ok", r: "Добре, записав. Випадкове — не гріх." },
      { t: "Поповнив сам — це зрив", v: "breach", r: "Дякую за правду. Відміть зрив Трюму — і з завтра знову лише заслужене." },
      { t: "Не зараз", v: "later", r: "Гаразд. Спитаю пізніше." }];
    const i = await h.choose(fill(L.q || "Що це було?", o), opts.map((x) => fill(x.t, o)), "hall__acts--list");
    if (i === "closed") return false;
    const ch = opts[i]; G.setUnsealed(u.id, ch.v);
    await h.say(fill(ch.r, o));
    if (ch.v === "breach" && A.openVow) { h.close(); setTimeout(() => A.openVow("treasury"), 450); return false; }
    return true;
  }
  /* Трюм: раз на тиждень (пн–ср) — чесне питання про те, чого банк не бачить: снеки в звичайному магазині, готівка, чужа картка */
  const ISO = (k) => { const d = new Date(k + "T12:00:00"); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return keyOf(d); };
  async function honestScene() {
    const h = H(), A = API(), L = ((D().DAY || {}).bank || {}).honest; if (!h || !L || !(D().VOWS || []).some((v) => v.id === "treasury")) return true;
    const t0 = today(), wd = (new Date().getDay() + 6) % 7, prev = add(ISO(t0), -7);
    if (wd > 2 || prev < "2026-11-23" || (W.honest || {})[prev]) return true;     // перший тиждень протоколу — з 23.11 (питання — 30.11–2.12)
    h.stage("treasury");
    if ((await h.say(L.ask)) === "closed") return false;
    const i = await h.choose(L.q, L.c.map((x) => x.t), "hall__acts--list");
    if (i === "closed") return false;
    const ch = L.c[i];
    if (ch.v !== "later") { W.honest = Object.assign({}, W.honest || {}, { [prev]: ch.v }); saveW(); }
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
    if (t.w === "dignity" && ownWhite(t)) return;                                 // це виведення кредитів на білу — питати нема про що
    if (W.seen[t.id]) return;                                                     // 3.12.2026: уже відповів (у застосунку чи з іншого пуша) — мовчки, без зайвої сцени
    if (await watchScene(t)) { const h2 = H(); if (h2 && h2.isOpen()) h2.close(); }
  }
  async function scenes() {
    const U = window.ORDO_GOLD && window.ORDO_GOLD.unsealed ? window.ORDO_GOLD.unsealed() : [];
    for (const u of U.slice(0, 2)) { if (!(await vaultScene(u))) return; }
    if (!B || !B.watch) { const h = H(); if (U.length && h && h.isOpen()) h.close(); return; }
    const cutoff = Date.now() / 1000 - 3 * 86400;                  // питаємо лише про свіже; старше — у списку сторожі
    const ask = BK().ask || [], named = BK().named || [];
    const todo = B.watch.filter((t) => ask.includes(t.w) && !W.seen[t.id] && t.t >= cutoff && !tooFresh(t) && !(t.w === "dignity" && ownWhite(t)) && !(named.includes(t.w) && W.ok.includes(whoKey(t)))).slice(0, 2);
    for (const t of todo) { if (!(await watchScene(t))) return; }
    await weekScene();
    if (!(await honestScene())) return;
    const h = H(); if (h && h.isOpen()) h.close();
  }

  window.ORDO_TREASURY = { refresh, load, statsHTML, scenes, xfer, spentIn, avgWeek, savings, ready: () => !!(B && B.days), at: () => B && B.at ? B.at.slice(0, 10) : "", money, cats: () => (B && B.cats) || {}, accs: () => ((B && B.accs) || []).concat(BN && BN.at ? [{ label: "Binance", kind: "bn", cur: 980, bal: (BN.uah || 0) * 100, goal: null }] : []), bn: () => BN, bnFlows, roll: () => rollNow(), white: () => (B && B.white) || null };
})();
