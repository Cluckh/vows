/* ORDO — статистика покерного тренажера в Журналі (24.12.2026, Андрій: «дані з нього вигружати в супабейз, щоб була статистика»).
   Тренажер — окремий застосунок (Cluckh/poker-ascendancy). Він лише додає відповіді в базу за кодом звідси (supabase/sql/trainer.sql);
   тут — показ зведення trainer_stats() і видача коду. На кредити, досвід і стріки не впливає. */
(() => {
  "use strict";
  const API = () => window.ORDO_API, CL = () => (window.ORDO_CLOUD && window.ORDO_CLOUD.active() ? window.ORDO_CLOUD : null);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const pl = (n, f) => { const a = Math.abs(n) % 100, b = a % 10; return a > 10 && a < 20 ? f[2] : b === 1 ? f[0] : b > 1 && b < 5 ? f[1] : f[2]; };
  const num = (n) => Math.round(n).toLocaleString("uk-UA"), pct = (a, n) => Math.round((100 * a) / n), DEC = ["рішення", "рішення", "рішень"];
  const URL = "https://cluckh.github.io/poker-ascendancy/", MIN = 10;                       // менше MIN відповідей — відсоток ще нічого не каже
  const NAMES = { pre: "Відкриття префлоп", vs3: "Проти 3-бета", my3: "Наш 3-бет", cbet: "Сибет", late: "Тьорн і рівер", blinds: "Блайнди", fish: "Проти фіша", head: "Голова", "": "Інше" };
  let D = null, at = 0, busy = false, code = "", msg = "", arm = 0;
  try { D = JSON.parse(localStorage.getItem("ordo.k.trainer") || "null"); } catch (e) {}

  function draw() { const el = document.querySelector("#statsBody > .tn"); if (el) el.outerHTML = html(true); }
  async function load(force) {
    const C = CL(); if (!C || busy || (!force && Date.now() - at < 60e3)) return;
    busy = true; const v = await C.rpc("trainer_stats"); busy = false; at = Date.now();
    if (!v || typeof v.n !== "number") return;
    const s = JSON.stringify(v); if (s === JSON.stringify(D)) return;
    D = v; try { localStorage.setItem("ordo.k.trainer", s); } catch (e) {}
    draw();
  }

  function chart() {
    const t0 = API().todayKey(), L = [];
    for (let i = 29; i >= 0; i--) { const d = new Date(t0 + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() - i); const k = d.toISOString().slice(0, 10); L.push([k, ...(D.by[k] || [0, 0])]); }
    const max = Math.max(10, ...L.map((x) => x[1])), day = (k) => `${+k.slice(8)}.${k.slice(5, 7)}`;
    return `<div class="tn-ch" role="img" aria-label="Рішення за 30 діб, найбільше за добу ${Math.max(...L.map((x) => x[1]))}">${L.map(([k, n, ok]) => `<i title="${day(k)}: ${n} ${pl(n, DEC)}, сильних ${ok}"${n ? ` style="height:${Math.max(6, (100 * n) / max)}%"` : ' class="is-0"'}>${n ? `<u style="height:${(100 * ok) / n}%"></u>` : ""}</i>`).join("")}</div>
      <div class="tn-ax"><span>${day(L[0][0])}</span><span class="tn-key"><i></i>сильні <i class="r"></i>решта</span><span>сьогодні</span></div>`;
  }
  function pair() {
    if (!CL()) return `<p class="st-note">Щоб підключити тренажер, увійди в базу у Сховищі.</p>`;
    if (code) return `<div class="tn-code"><code>${esc(code)}</code><p class="st-note">Відкрий тренажер, натисни «Що тренуємо?» і встав код унизу. Він показується лише зараз; для іншого пристрою створи новий.</p>
      <button class="btn btn--gold" type="button" data-tn="copy">Скопіювати код</button><a class="btn btn--ghost" href="${URL}" target="_blank" rel="noopener">Відкрити тренажер</a></div>`;
    const on = D && D.keys;
    return `<div class="tn-act"><button class="btn btn--${on ? "ghost" : "gold"}" type="button" data-tn="key">${on ? "Підключити ще пристрій" : "Підключити тренажер"}</button>${on ? `<button class="btn btn--ghost" type="button" data-tn="off">${arm ? "Точно відключити всі?" : "Відключити"}</button>` : ""}</div>`;
  }
  function body() {
    if (!D || !D.n) return `<p class="st-note">${D && D.keys ? "Тренажер підключено. Перші відповіді з'являться тут, щойно він їх надішле." : "Тут буде видно, скільки ти тренуєшся, де граєш сильно і де помиляєшся."}</p>`;
    const [n, ok, n0, ok0] = D.w, d = n >= MIN && n0 >= MIN ? pct(ok, n) - pct(ok0, n0) : null, [fn, fo] = D.fresh;
    const share = (o, k) => (k >= MIN ? pct(o, k) + "%" : "—");
    let h = `<div class="st-sum"><div><b>${num(D.today)}</b><span>${pl(D.today, DEC)} сьогодні</span></div>
      <div><b>${share(ok, n)}</b><span>сильних за 7 діб${d == null ? "" : d ? `, ${d > 0 ? "+" : "−"}${Math.abs(d)} п. до минулих` : ", як і раніше"}</span></div>
      <div><b>${share(fo, fn)}</b><span>з першої спроби</span></div></div>` + chart();
    h += `<ul class="tn-l">${[...D.themes].sort((a, b) => (a.n < MIN) - (b.n < MIN)).map((t) => { const few = t.n < MIN; return `<li${few ? ' class="is-few"' : ""}><span>${esc(t.name || NAMES[t.id] || t.id)}</span><em>${t.n} ${pl(t.n, DEC)}</em><b>${few ? "мало даних" : pct(t.ok, t.n) + "%"}</b><div class="gl-bar"><i style="width:${few ? 0 : pct(t.ok, t.n)}%"></i></div></li>`; }).join("")}</ul>`;
    const P = ["UTG", "HJ", "CO", "BTN", "SB", "BB"].filter((p) => D.pos[p]);
    if (P.length) h += `<div class="tn-pos">${P.map((p) => `<div><span>${p}</span><b>${share(D.pos[p][1], D.pos[p][0])}</b><em>${D.pos[p][0]}</em></div>`).join("")}</div>`;
    if (D.weak.length) h += `<p class="tn-sub">Ще не виправлено</p><ul class="tn-w">${D.weak.map((w) => `<li><span>${esc(w.name)}${w.step ? `, рішення ${w.step + 1}` : ""}</span><em>${w.bad} ${pl(w.bad, ["помилка", "помилки", "помилок"])}</em></li>`).join("")}</ul>`;
    return h + `<p class="st-note">Усього ${num(D.n)} ${pl(D.n, DEC)} за ${D.days} ${pl(D.days, ["добу", "доби", "діб"])}, остання відповідь ${new Date(D.last).toLocaleDateString("uk-UA", { day: "numeric", month: "long" })}. Відсоток показую від ${MIN} відповідей. «З першої спроби» рахує кожну роздачу раз, без пам'яті про розбір.</p>`;
  }
  function html(quiet) {
    if (!quiet) setTimeout(load, 0);
    return `<section class="st-sec tn"><div class="st-h"><span>Покерний тренажер</span></div>${body()}${pair()}${msg ? `<p class="st-note" role="status">${esc(msg)}</p>` : ""}</section>`;
  }
  document.addEventListener("click", async (e) => {
    const b = e.target.closest && e.target.closest("[data-tn]"); if (!b) return;
    const C = CL(), a = b.dataset.tn; msg = "";
    if (a === "copy") { try { await navigator.clipboard.writeText(code); b.textContent = "Скопійовано"; } catch (x) { msg = "Не вдалося скопіювати. Виділи код пальцем."; draw(); } return; }
    if (!C || busy) return;
    if (a === "off" && !arm) { arm = setTimeout(() => { arm = 0; draw(); }, 4000); draw(); return; }
    b.disabled = true;
    if (a === "key") { const k = await C.rpc("trainer_key"); if (typeof k === "string") code = k; else msg = "База не відповіла. Спробуй ще раз."; }
    if (a === "off") { clearTimeout(arm); arm = 0; code = ""; const r = await C.rpc("trainer_off"); msg = r === false ? "База не відповіла. Спробуй ще раз." : "Відключено. Записана статистика лишилась."; }
    draw(); load(true);
  });
  document.addEventListener("visibilitychange", () => { if (!document.hidden && API() && API().tab() === "stats") load(true); });
  window.ORDO_TRAINER = { html, load };
})();
