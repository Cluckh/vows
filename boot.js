/* ============================================================================
   ORDO — ворота і сховище.
   1) Вміст корабля (протоколи, Кодекс, цитати, капсула річниці) лежить у
      публічному репозиторії лише як шифр — vault.json (AES-256-GCM).
      Ключ вмісту зберігається в приватному репозиторії; телефон отримує його
      один раз за токеном доступу GitHub і далі тримає в себе.
   2) Твої дані (журнал, цілі, рекорди) автоматично копіюються в приватний
      репозиторій, зашифровані ТВОЇМ ключем корабля (PBKDF2-SHA256, 600 000
      ітерацій → AES-256-GCM). Ключ корабля не покидає телефон: ні GitHub,
      ні будь-хто інший копію не прочитає.
   ========================================================================== */
(function () {
  "use strict";
  const REPO = "Cluckh/vows-private";
  const API = `https://api.github.com/repos/${REPO}/contents/`;
  const BRANCH = "main";                        // явно: основною в репозиторії може бути інша гілка
  const KDF_IT = 600000;

  const LS = {
    get(k, f) { try { const v = localStorage.getItem(k); return v == null ? f : JSON.parse(v); } catch (e) { return f; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} }
  };
  const K = { content: "ordo.k.content", backup: "ordo.k.backup", salt: "ordo.k.salt", token: "ordo.k.gh" };
  const enc = new TextEncoder(), dec = new TextDecoder();
  const b64 = (buf) => { const a = new Uint8Array(buf); let s = ""; for (let i = 0; i < a.length; i += 0x8000) s += String.fromCharCode.apply(null, a.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  /* ---------------------------------------------------------------- крипто */
  const aesKey = (raw) => crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
  async function seal(raw, text) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aesKey(raw), enc.encode(text));
    return { iv: b64(iv), ct: b64(ct) };
  }
  async function open(raw, box) {
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(box.iv) }, await aesKey(raw), unb64(box.ct));
    return dec.decode(box.z === "gzip" ? await pipe(pt, new DecompressionStream("gzip")) : pt);
  }
  /* копія стискається перед шифруванням (≈300 КБ → ≈50): частіша синхронізація не роздуває сховище. Читаються обидва формати */
  const pipe = async (buf, stream) => new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(stream)).arrayBuffer());
  const canZip = typeof CompressionStream === "function" && typeof DecompressionStream === "function";
  async function sealZ(raw, text) {
    if (!canZip) return seal(raw, text);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aesKey(raw), await pipe(enc.encode(text), new CompressionStream("gzip")));
    return { iv: b64(iv), ct: b64(ct), z: "gzip" };
  }
  async function derive(pass, salt) {
    const base = await crypto.subtle.importKey("raw", enc.encode(pass.normalize("NFC")), "PBKDF2", false, ["deriveBits"]);
    return new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: KDF_IT }, base, 256));
  }

  /* ---------------------------------------------------------------- GitHub */
  const token = () => LS.get(K.token, "");
  async function gh(path, opt) {
    opt = opt || {};
    const r = await fetch(API + path + (opt.method === "PUT" ? "" : `?ref=${BRANCH}`), {
      method: opt.method || "GET", cache: "no-store",
      headers: Object.assign({ Authorization: `Bearer ${opt.token || token()}`, "X-GitHub-Api-Version": "2022-11-28",
        Accept: opt.raw ? "application/vnd.github.raw+json" : "application/vnd.github+json" }, opt.body ? { "Content-Type": "application/json" } : {}),
      body: opt.body ? JSON.stringify(opt.body) : undefined
    });
    if (r.status === 404) return null;
    if (!r.ok) { const e = new Error("gh " + r.status); e.status = r.status; throw e; }
    return opt.raw ? r.text() : r.json();
  }
  const shas = {};
  /* strict: якщо файл тим часом змінив інший пристрій — не перезаписувати, а повернути конфлікт (його спершу треба злити) */
  async function putFile(path, text, message, strict) {
    const body = { message, content: b64(enc.encode(text)), branch: BRANCH };
    for (let attempt = 0; attempt < 2; attempt++) {
      if (!(path in shas)) { const m = await gh(path); shas[path] = m && m.sha; }
      if (shas[path]) body.sha = shas[path]; else delete body.sha;
      try { const res = await gh(path, { method: "PUT", body }); shas[path] = res.content.sha; return; }
      catch (e) {
        if (e.status === 409 || e.status === 422) { delete shas[path]; if (strict) throw Object.assign(new Error("conflict"), { conflict: true }); if (attempt === 0) continue; }
        throw e;
      }
    }
  }

  /* -------------------------------------------------------------- вміст */
  async function loadVault() {
    const r = await fetch("vault.json", { cache: "no-cache" });
    if (!r.ok) throw new Error("vault " + r.status);
    return r.json();
  }
  async function unlockContent(vault) {
    const raw = LS.get(K.content, null); if (!raw) return null;
    try { return JSON.parse(await open(unb64(raw), vault)); } catch (e) { return null; }
  }

  /* ------------------------------------------- копії й синхронізація ----
     Синк між пристроями — база (cloud.js). Тут — зашифрована резервна копія всього стану в приватне сховище
     (раз на день — для відновлення) та злиття mergeData: ним база обʼєднує дані при першому вході.
     Налаштування пристрою (звук, музика, сьогоднішній ритуал) не синхронізуються. */
  /* лише налаштування пристрою; усе інше — спільний стан корабля (зокрема ранковий вступ і черга цитат: відкрив на телефоні — комп уже знає) */
  const LOCAL_ONLY = ["ordo.statsMode", "ordo.ver", "ordo.sound", "ordo.music"];
  const DATA_KEY = (k) => k.startsWith("ordo.") && !k.startsWith("ordo.k.") && !k.startsWith("ordo.bk.") && !LOCAL_ONLY.includes(k);
  function snapshot() {
    const o = {}, keys = [];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (DATA_KEY(k)) keys.push(k); }
    keys.sort().forEach((k) => { o[k] = localStorage.getItem(k); });
    return o;
  }
  const hasLocalData = () => !!(localStorage.getItem("ordo.log") || localStorage.getItem("ordo.goals") || localStorage.getItem("ordo.best"));
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); }
  const snapHash = () => hash(JSON.stringify(snapshot()));
  const day = (d) => { d = d || new Date(); const p = (n) => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  function devId() { let d = LS.get("ordo.k.dev", ""); if (!d) { d = b64(crypto.getRandomValues(new Uint8Array(9))); LS.set("ordo.k.dev", d); } return d; }

  async function makeBackup() {
    let raw = LS.get(K.backup, null); const salt = LS.get(K.salt, null), own = !!(raw && salt);
    if (!own) raw = LS.get(K.content, null);                                         // 23.12: пристрій, відчинений ключем вмісту, ключа корабля не має — копію у файл шифруємо ключем вмісту
    if (!raw) throw new Error("no backup key");
    const box = await sealZ(unb64(raw), JSON.stringify(snapshot())), at = new Date().toISOString();
    return { at, file: JSON.stringify(Object.assign({ ordo: "backup", v: 2, ...(own ? { kdf: "PBKDF2-SHA256", it: KDF_IT, salt } : { key: "content" }), iv: box.iv, ct: box.ct, at, dev: devId() }, box.z ? { z: box.z } : {})) };
  }
  async function readBackup(fileText, pass) {
    const f = JSON.parse(fileText);
    if (f.ordo !== "backup") throw new Error("not a backup");
    const raw = f.key === "content" ? unb64(LS.get(K.content, "")) : pass ? await derive(pass, unb64(f.salt)) : unb64(LS.get(K.backup, ""));
    const data = JSON.parse(await open(raw, f));
    return { data, raw, salt: f.salt, at: f.at, dev: f.dev };
  }
  let applying = false;
  function applyData(data) {
    applying = true; try { applyData0(data); } finally { applying = false; }
  }
  function applyData0(data) {
    const drop = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (DATA_KEY(k)) drop.push(k); }
    drop.forEach((k) => localStorage.removeItem(k));
    Object.keys(data).forEach((k) => { if (DATA_KEY(k)) localStorage.setItem(k, data[k]); });
  }
  /* обʼєднання, коли зміни були на обох пристроях: нічого не губимо */
  function mergeData(L, R) {
    const P = (o, k, f) => { try { return o[k] != null ? JSON.parse(o[k]) : f; } catch (e) { return f; } };
    const out = Object.assign({}, R, L);
    const del = [...new Set([].concat(P(R, "ordo.logdel", []), P(L, "ordo.logdel", [])))].slice(-1500), gone = new Set(del), seen = new Set(), log = [];
    [].concat(P(R, "ordo.log", []), P(L, "ordo.log", [])).forEach((e) => {
      const id = [e.k, e.v, e.d, e.ts, e.gid || ""].join("|"); if (!seen.has(id) && !gone.has(id)) { seen.add(id); log.push(e); }      // видалене на будь-якому пристрої не воскресає
    });
    out["ordo.logdel"] = JSON.stringify(del);
    log.sort((a, b) => (a.ts || 0) - (b.ts || 0));
    out["ordo.log"] = JSON.stringify(log);
    const sL = P(L, "ordo.starts", {}), sR = P(R, "ordo.starts", {}), st = Object.assign({}, sR, sL);
    Object.keys(sR).forEach((k) => { if (sL[k] && sR[k] > sL[k]) st[k] = sR[k]; });     // зрив зсуває старт уперед — пізніша дата свіжіша
    out["ordo.starts"] = JSON.stringify(st);
    const bL = P(L, "ordo.best", {}), bR = P(R, "ordo.best", {}), be = Object.assign({}, bR, bL);
    Object.keys(bR).forEach((k) => { be[k] = Math.max(bL[k] || 0, bR[k] || 0); });
    out["ordo.best"] = JSON.stringify(be);
    /* 9.12.2026: стосунки з екіпажем — обʼєднання журналу схвалень і прапорців (раніше перемагав цілий запис одного пристрою) */
    if (L["ordo.crew"] && R["ordo.crew"]) { const a = P(L, "ordo.crew", {}), b = P(R, "ordo.crew", {});
      out["ordo.crew"] = JSON.stringify(Object.assign({}, b, a, { log: Object.assign({}, b.log, a.log), flags: Object.assign({}, b.flags, a.flags) })); }
    /* 1.01.2027: стан 3D-сцен: зіграна сцена зіграна всюди (найраніша дата), сліди й місце пілота — новіші */
    if (L["ordo.scn"] && R["ordo.scn"]) { const a = P(L, "ordo.scn", {}), b = P(R, "ordo.scn", {}), seen = Object.assign({}, b.seen, a.seen), trail = Object.assign({}, b.trail, a.trail), t = (x) => (x && x.t) || 0;
      Object.keys(b.seen || {}).forEach((k) => { if (b.seen[k] < seen[k]) seen[k] = b.seen[k]; }); Object.keys(b.trail || {}).forEach((k) => { if (t(b.trail[k]) > t(trail[k])) trail[k] = b.trail[k]; });
      out["ordo.scn"] = JSON.stringify(Object.assign({}, b, a, { seen, trail }, t(b.at) > t(a.at) ? { at: b.at } : {})); }
    const gL = P(L, "ordo.goals", { y: {}, m: {} }), gR = P(R, "ordo.goals", { y: {}, m: {} }), g = { y: {}, m: {}, gone: Object.assign({}, gR.gone, gL.gone) };
    ["y", "m"].forEach((kind) => {
      const A = gL[kind] || {}, B = gR[kind] || {};
      new Set(Object.keys(A).concat(Object.keys(B))).forEach((key) => {
        const a = A[key], b = B[key]; if (!a || !b) { g[kind][key] = a || b; return; }
        const items = (a.items || []).slice(), at = new Map(items.map((i, n) => [i.id, n]));
        (b.items || []).forEach((i) => { if (!at.has(i.id)) items.push(i); else if ((i.mt || 0) > (items[at.get(i.id)].mt || 0)) items[at.get(i.id)] = i; });      // та сама ціль — новіша правка
        g[kind][key] = Object.assign({}, b, a, { items, res: a.res || b.res, skip: !!(a.skip && b.skip) });
      });
      Object.values(g[kind]).forEach((P2) => { if (P2 && P2.items) P2.items = P2.items.filter((i) => !g.gone[i.id]); });     // видалене на одному пристрої не воскресає
    });
    out["ordo.goals"] = JSON.stringify(g);
    /* День: цілі — новіша правка; відмітки — новіша за часом; квести — новіший стан; досвід і нагороди — обʼєднання */
    if (L["ordo.day"] || R["ordo.day"]) {
      const a = P(L, "ordo.day", {}), b = P(R, "ordo.day", {}), tasks = Object.assign({}, b.tasks, a.tasks), log = {};
      /* 24.12.2026: опівнічне автоперенесення робить і пристрій, що проспав вечірні відмітки: справжня відмітка сильніша за нього, хоч і раніша */
      const auto = (x) => x.st === "moved" && x.auto, real = (x, y) => auto(y) && !auto(x) && (!!x.st || (x.cur || 0) > (y.cur || 0));
      const newerRec = (x, y) => (real(x, y) ? true : real(y, x) ? false : (x.at || 0) > (y.at || 0));
      Object.keys(b.tasks || {}).forEach((id) => { const x = (a.tasks || {})[id], y = b.tasks[id]; if (x && (y.mt || 0) > (x.mt || 0)) tasks[id] = y; });
      new Set(Object.keys(a.log || {}).concat(Object.keys(b.log || {}))).forEach((k) => {
        const A2 = (a.log || {})[k] || {}, B2 = (b.log || {})[k] || {}; log[k] = Object.assign({}, B2, A2);
        Object.keys(B2).forEach((id) => { if (A2[id] && newerRec(B2[id], A2[id])) log[k][id] = B2[id]; });
      });
      const wake = Object.assign({}, b.wake, a.wake); Object.keys(b.wake || {}).forEach((k) => { if (a.wake && a.wake[k] && b.wake[k] < a.wake[k]) wake[k] = b.wake[k]; });   // підйом — найраніше відкриття
      const journal = Object.assign({}, b.journal, a.journal); Object.keys(b.journal || {}).forEach((k) => { if (a.journal && a.journal[k] && (b.journal[k].at || 0) > (a.journal[k].at || 0)) journal[k] = b.journal[k]; });
      const sleep = Object.assign({}, b.sleep, a.sleep), sv = (x) => (x && !x.skip ? 1e15 : 0) + ((x && x.at) || 0);       // ранковий звіт: заповнений сильніший за «не зараз», далі — новіший
      Object.keys(b.sleep || {}).forEach((k) => { if (a.sleep && a.sleep[k] && sv(b.sleep[k]) > sv(a.sleep[k])) sleep[k] = b.sleep[k]; });
      const night = Object.assign({}, b.night, a.night); Object.keys(b.night || {}).forEach((k) => { if (a.night && a.night[k] && (b.night[k].ts || 0) > (a.night[k].ts || 0)) night[k] = b.night[k]; });
      const pick = Object.assign({}, b.pick, a.pick), pw = (p) => (p && p.end ? 100 : 0) + ((p && p.c) || []).length;      // вибори в діалогах: повніший запис сильніший
      Object.keys(b.pick || {}).forEach((k) => { if (a.pick && a.pick[k] && pw(b.pick[k]) > pw(a.pick[k])) pick[k] = b.pick[k]; });
      const later = (x, y) => (String(x || "") > String(y || "") ? x : y) || undefined;        // позначки «сьогодні вже показано» — пізніша дата
      out["ordo.day"] = JSON.stringify(Object.assign({}, b, a, { tasks, log, wake, night, journal, sleep, pick, ban: Object.assign({}, b.ban, a.ban), ltOff: later(a.ltOff, b.ltOff), slAsk: later(a.slAsk, b.slAsk), ev: Object.assign({}, b.ev, a.ev), loh: Object.assign({}, b.loh, a.loh), lt: Object.assign({}, b.lt, a.lt), mom: Object.assign({}, b.mom, a.mom), sky: Object.assign({}, b.sky, a.sky), heard: Object.assign({}, b.heard, a.heard), arch: Object.assign({}, b.arch, a.arch), hFix: Object.assign({}, b.hFix, a.hFix) }));
    }
    if (L["ordo.exiles"] || R["ordo.exiles"]) {        // Заглушені: та сама людина — новіша правка (mt)
      const a = P(L, "ordo.exiles", {}), b = P(R, "ordo.exiles", {}), list = Object.assign({}, b.list, a.list);
      Object.keys(b.list || {}).forEach((id) => { const x = (a.list || {})[id], y = b.list[id]; if (x && (y.mt || 0) > (x.mt || 0)) list[id] = y; });
      out["ordo.exiles"] = JSON.stringify({ list });
    }
    if (L["ordo.quests"] || R["ordo.quests"]) {
      const a = P(L, "ordo.quests", {}), b = P(R, "ordo.quests", {}), by = {};
      /* стан квесту (прийняв, відмовився, виконав, провалив) має свою мітку часу stAt: пізніша зміна стану перемагає, навіть якщо на іншому
         пристрої квест тим часом лише перерахував поступ (at новіший). Без stAt з обох боків: завершений стан сильніший за «активний» */
      const OPEN_ST = { offer: 1, active: 2 }, newer = (q, o) => {
        if ((q.stAt || 0) !== (o.stAt || 0)) return (q.stAt || 0) > (o.stAt || 0);
        if (!q.stAt && q.st !== o.st && (OPEN_ST[q.st] || 9) !== (OPEN_ST[o.st] || 9)) return (OPEN_ST[q.st] || 9) > (OPEN_ST[o.st] || 9);
        return (q.at || 0) >= (o.at || 0); };
      [].concat(b.list || [], a.list || []).forEach((q) => { const o = by[q.id]; if (!o || newer(q, o)) by[q.id] = q; });
      const clock = Object.assign({}, b.clock, a.clock); Object.keys(b.clock || {}).forEach((k) => { if (String(b.clock[k]) > String(clock[k] || "")) clock[k] = b.clock[k]; });
      const taken = new Set(Object.values(by).filter((q) => q.st !== "offer" && q.offerOn).map((q) => `${q.offerOn}|${q.rar}`));
      const offers = {}, list = Object.values(by).filter((q) => {
        if (q.st !== "offer" || q.swap || q.rr) return true;             // заміна місії (31.12.2026): того дня цієї рідкості вже є інша — так і має бути
        if (taken.has(`${q.offerOn}|${q.rar}`)) return false;           // того дня цієї рідкості вже є прийнятий чи відхилений квест
        const k = `${q.offerOn}|${q.rar}`; if (offers[k] && offers[k] < q.id) return false; offers[k] = q.id; return true;
      }).filter((q) => q.st !== "offer" || q.swap || q.rr || offers[`${q.offerOn}|${q.rar}`] === q.id);
      /* той самий квест, прийнятий на двох пристроях (різні id, один pid і день початку) — лишається прийнятий раніше; пропозиція квесту,
         на який уже відповіли деінде, згасає */
      const acts = {};
      list.forEach((q) => { if (q.st !== "active" || !q.pid || !q.from) return; const k = `${q.pid}|${q.from}`, o = acts[k]; if (!o) { acts[k] = q; return; }
        const keep = (o.stAt || o.at || 0) <= (q.stAt || q.at || 0) ? o : q, drop = keep === o ? q : o;
        drop.st = "void"; drop.dup = 1; drop.stAt = Math.max(o.stAt || 0, q.stAt || 0) + 1; if ((drop.cur || 0) > (keep.cur || 0)) keep.cur = drop.cur; acts[k] = keep; });
      list.forEach((q) => { if (q.st === "offer" && q.pid && list.some((o) => o !== q && o.pid === q.pid && !["offer", "void", "lapsed", "rerolled"].includes(o.st) && Date.now() - (o.stAt || o.at || 0) < 36 * 3600e3)) { q.st = "lapsed"; q.stAt = Date.now(); } });
      /* тригери (зрив, віха, три ідеальні дні): спожитий на одному пристрої — спожитий усюди (tdone), а не «обʼєднання списків», що воскрешало його на іншому */
      const tbase = (t) => String(t).split("~")[0], tdone = Object.assign({}, b.tdone, a.tdone);
      Object.keys(b.tdone || {}).forEach((k) => { if ((b.tdone[k] || 0) > (tdone[k] || 0)) tdone[k] = b.tdone[k]; });
      Object.keys(tdone).forEach((k) => { if (Date.now() - tdone[k] > 14 * 864e5) delete tdone[k]; });
      const tseen = new Set(), trig = [].concat(b.trig || [], a.trig || []).filter((t) => { const k = tbase(t); if (tdone[k] || tseen.has(k)) return false; tseen.add(k); return true; });
      out["ordo.quests"] = JSON.stringify(Object.assign({}, b, a, { list, clock, trig, tdone }));
    }
    if (L["ordo.gold"] || R["ordo.gold"]) {            // кредити: виведення й покупки — обʼєднуємо; «прийшло» сильніше за «скасовано», а те — за «в дорозі»
      const a = P(L, "ordo.gold", {}), b = P(R, "ordo.gold", {}), go = Object.assign({}, b.out, a.out), rk = { done: 3, cancel: 2, pending: 1 };
      Object.keys(b.out || {}).forEach((k) => { if (a.out && a.out[k] && (rk[b.out[k].st] || 0) > (rk[a.out[k].st] || 0)) go[k] = b.out[k]; });
      const un = (k) => Object.assign({}, b[k], a[k]), own = un("own"); Object.keys(b.own || {}).forEach((k) => { if (a.own && a.own[k] && b.own[k].at < a.own[k].at) own[k] = b.own[k]; });
      const eqs = (b.eqAt || 0) > (a.eqAt || 0) ? { eq: b.eq, eqAt: b.eqAt } : { eq: a.eq || b.eq || [], eqAt: a.eqAt || b.eqAt };
      const uns = un("uns"); Object.keys(b.uns || {}).forEach((k) => { if (a.uns && a.uns[k] && a.uns[k].st === "ask" && b.uns[k].st !== "ask") uns[k] = b.uns[k]; });   // відповідь сильніша за «ще не питали»
      const seenE = ((b.seenE || {}).at || 0) > ((a.seenE || {}).at || 0) ? b.seenE : a.seenE || b.seenE;        // «+N кредитів» вже показано — новіший запис
      const G2 = Object.assign({}, b, a, seenE ? { seenE } : {}, { out: go, inc: un("inc"), bon: un("bon"), proc: un("proc"), tk: un("tk"), use: un("use"), wk: un("wk"), uns, own, elix: Object.assign({}, b.elix, a.elix), eql: un("eql"), v2: a.v2 || b.v2, starter: a.starter || b.starter,
        lv: Math.max(a.lv || 0, b.lv || 0) || undefined, ri: Math.max(a.ri || 0, b.ri || 0) || undefined }, eqs);
      if (window.ORDO_GOLD && window.ORDO_GOLD.purge) window.ORDO_GOLD.purge(G2);      // тестові покупки 26.10 не воскресають з іншого пристрою
      out["ordo.gold"] = JSON.stringify(G2);
    }
    /* Спортвідсік й бібліотека: правки вправ, ігор і книжок — новіша за часом (mt); вибір дня A/B — новіший */
    const byMt = (x, y) => { const o = Object.assign({}, y, x); Object.keys(y || {}).forEach((k) => { if (x && x[k] && ((y[k] || {}).mt || 0) > ((x[k] || {}).mt || 0)) o[k] = y[k]; }); return o; };
    if (L["ordo.arm"] || R["ordo.arm"]) {
      const a = P(L, "ordo.arm", {}), b = P(R, "ordo.arm", {}), next = ((b.next || {}).at || 0) > ((a.next || {}).at || 0) ? b.next : a.next || b.next;
      const split = ((b.split || {}).mt || 0) > ((a.split || {}).mt || 0) ? b.split : a.split || b.split;
      out["ordo.arm"] = JSON.stringify(Object.assign({}, b, a, { ex: byMt(a.ex || {}, b.ex || {}), next, split }));
    }
    if (L["ordo.lib"] || R["ordo.lib"]) {
      const a = P(L, "ordo.lib", {}), b = P(R, "ordo.lib", {});
      out["ordo.lib"] = JSON.stringify(Object.assign({}, b, a, { games: byMt(a.games || {}, b.games || {}), books: byMt(a.books || {}, b.books || {}), watch: byMt(a.watch || {}, b.watch || {}) }));
    }
    if (L["ordo.books"] || R["ordo.books"]) {          // книжки: опис — новіша правка; сторінка дня — новіший запис; поточна — новіший вибір
      const a = P(L, "ordo.books", {}), b = P(R, "ordo.books", {}), list = Object.assign({}, b.list, a.list), log = {};
      Object.keys(b.list || {}).forEach((id) => { if (a.list && a.list[id] && (b.list[id].mt || 0) > (a.list[id].mt || 0)) list[id] = b.list[id]; });
      new Set(Object.keys(a.log || {}).concat(Object.keys(b.log || {}))).forEach((d) => {
        const A2 = (a.log || {})[d] || {}, B2 = (b.log || {})[d] || {}; log[d] = Object.assign({}, B2, A2);
        Object.keys(B2).forEach((id) => { if (A2[id] && ((B2[id] || {}).at || 0) > ((A2[id] || {}).at || 0)) log[d][id] = B2[id]; });
      });
      const cur = (b.curAt || 0) > (a.curAt || 0) ? { cur: b.cur, curAt: b.curAt } : { cur: a.cur !== undefined ? a.cur : b.cur, curAt: a.curAt || b.curAt };
      out["ordo.books"] = JSON.stringify(Object.assign({}, b, a, { list, log }, cur));
    }
    if (L["ordo.xp"] || R["ordo.xp"]) {
      const a = P(L, "ordo.xp", {}), b = P(R, "ordo.xp", {});
      const X2 = Object.assign({}, b, a, { e: Object.assign({}, b.e, a.e), knighted: a.knighted || b.knighted });
      if (window.ORDO_DAY && window.ORDO_DAY.purge) window.ORDO_DAY.purge(X2, null);
      out["ordo.xp"] = JSON.stringify(X2);
    }
    if (L["ordo.ach"] || R["ordo.ach"]) {
      const a = P(L, "ordo.ach", {}), b = P(R, "ordo.ach", {}), m = Object.assign({}, b, a);
      Object.keys(b).forEach((k) => { if (a[k] && b[k] < a[k]) m[k] = b[k]; });
      if (window.ORDO_DAY && window.ORDO_DAY.purge) window.ORDO_DAY.purge(null, m);
      out["ordo.ach"] = JSON.stringify(m);
    }
    /* ранковий вступ — пізніша дата; тренування — новіший запис; рішення сторожі, вичерпані вікна, латки — обʼєднання */
    { const a = P(L, "ordo.lastIntro", ""), b = P(R, "ordo.lastIntro", ""); if (a || b) out["ordo.lastIntro"] = JSON.stringify(a > b ? a : b); }
    if (L["ordo.gym"] || R["ordo.gym"]) {
      const a = P(L, "ordo.gym", {}), b = P(R, "ordo.gym", {}), newer = (x, y) => (!x ? y : !y ? x : (y.at || 0) > (x.at || 0) ? y : x);
      const log = {}, w = {};
      new Set(Object.keys(a.log || {}).concat(Object.keys(b.log || {}))).forEach((k) => { log[k] = newer((a.log || {})[k], (b.log || {})[k]); });
      new Set(Object.keys(a.w || {}).concat(Object.keys(b.w || {}))).forEach((k) => { w[k] = newer((a.w || {})[k], (b.w || {})[k]); });
      const cd = {}; new Set(Object.keys(a.cd || {}).concat(Object.keys(b.cd || {}))).forEach((k) => { cd[k] = newer((a.cd || {})[k], (b.cd || {})[k]); });     // кардіо-сесії
      out["ordo.gym"] = JSON.stringify(Object.assign({}, b, a, { log, w, cd }));
    }
    if (L["ordo.bank"] || R["ordo.bank"]) { const a = P(L, "ordo.bank", {}), b = P(R, "ordo.bank", {}); out["ordo.bank"] = JSON.stringify(Object.assign({}, b, a, { seen: Object.assign({}, b.seen, a.seen), ok: [...new Set([].concat(b.ok || [], a.ok || []))], honest: Object.assign({}, b.honest, a.honest), week: (a.week || "") > (b.week || "") ? a.week : b.week || a.week || "" })); }
    if (L["ordo.calls"] || R["ordo.calls"]) {            // виклики зі сповіщень, які вже показано на будь-якому пристрої (2 доби)
      const a = P(L, "ordo.calls", {}), b = P(R, "ordo.calls", {}), c = Object.assign({}, b, a);
      Object.keys(b).forEach((k) => { if (a[k] && b[k] > a[k]) c[k] = b[k]; });
      Object.keys(c).forEach((k) => { if (Date.now() - c[k] > 2 * 864e5) delete c[k]; });
      out["ordo.calls"] = JSON.stringify(c);
    }
    ["ordo.spent"].forEach((k) => { if (L[k] || R[k]) out[k] = JSON.stringify(Object.assign({}, P(R, k, {}), P(L, k, {}))); });
    ["ordo.patches", "ordo.gpatches"].forEach((k) => { if (L[k] || R[k]) out[k] = JSON.stringify([...new Set([].concat(P(R, k, []), P(L, k, [])))]); });
    { const a = P(L, "ordo.since", ""), b = P(R, "ordo.since", ""); if (a || b) out["ordo.since"] = JSON.stringify(!a ? b : !b ? a : a < b ? a : b); }
    Object.keys(out).forEach((k) => { if (out[k] == null) delete out[k]; });
    return out;
  }

  let busy = false, cloudOn = false;
  const cloudActive = () => !!(window.ORDO_CLOUD && window.ORDO_CLOUD.active());
  /* з 19.11.2026 синк між пристроями — лише база (cloud.js). Тут тільки зашифрована резервна копія в приватне сховище — запасна, поза базою.
     23.11: раз на день на всі пристрої (була що 30 хв: зашифроване git не стискає, і сховище росло на ~4,5 МБ на день); "force" — одразу, з кнопки */
  async function syncNow(push) {
    if (busy || !token() || !LS.get(K.backup, null) || navigator.onLine === false) return { pulled: false };
    const last = LS.get("ordo.bk.last", {}), dk = LS.get("ordo.bk.day", {});
    if (push !== "force" && (dk.d === day() || snapHash() === last.h)) return { pulled: false };
    busy = true; status("saving");
    try {
      /* копію дня вже зробив інший пристрій — не дублюємо */
      if (push !== "force") { let have = null; try { have = await gh(`backups/${day()}.json`); } catch (e) {} if (have && have.sha) { LS.set("ordo.bk.day", { d: day(), at: Date.now() }); busy = false; status("ok"); return { pulled: false }; } }
      const b = await makeBackup(); await putFile("backups/latest.json", b.file, "копія");
      if (dk.d !== day()) { await putFile(`backups/${day()}.json`, b.file, "копія дня"); LS.set("ordo.bk.day", { d: day(), at: Date.now() }); }
      LS.set("ordo.bk.last", { h: snapHash(), at: Date.now(), remoteAt: b.at }); LS.del("ordo.bk.err"); busy = false; status("ok");
    } catch (e) { busy = false; LS.set("ordo.bk.err", { at: Date.now(), code: e.status || 0 }); status("err"); }
    return { pulled: false };
  }
  const backupNow = () => syncNow("force");
  /* перед будь-якою сценою, що зʼявляється сама (квест, момент, подія, лист, банер): чи нема в базі свіжішого з іншого пристрою.
     true — можна показувати; false — щойно підтягнули нове (буде перезапуск). Без мережі не блокує: чекає щонайбільше 2,5 с */
  async function fresh() {
    if (cloudActive() && navigator.onLine !== false) await Promise.race([window.ORDO_CLOUD.catchUp(), new Promise((r) => setTimeout(r, 2500))]);
    return !reloadPending;
  }
  /* підтягнуті дані показуємо перезапуском — але не посеред дії */
  const heavy = (ks) => (ks || []).some((k) => k !== "ordo.scn");          // стан 3D-сцен ніхто не тримає в памʼяті — заради нього не перезапускаємось
  let reloadPending = false, visAt = Date.now();
  /* 1.01.2027 (Андрій: «тисну корабель чи палуба — все мигає і не відкривається»): свіже з бази приїздило саме тоді, коли зачинялись двері шлюзу, і
     перезапуск скасовував перехід. Поки двері в русі, на палубі чи на сторінці, відкритій з неї, — чекаємо; довго був деінде (10 хв) — уже ні */
  let hidAt = 0, awayMs = 0;
  const in3d = () => { const G = window.ORDO_GATE, c = document.body.classList; if (G && G.busy) return true;
    if (awayMs > 10 * 60e3 && Date.now() - visAt < 15e3) return false;
    return c.contains("in-walk") || (c.contains("walk-peek") && Date.now() - inputAt < 60e3); };
  const calm = () => { const i = document.getElementById("intro"), a = document.activeElement;
    return !in3d() && !(i && !i.hasAttribute("hidden")) && !document.querySelector(".rite.open, .sheet.open, .confirm.open, .kc, .hall.open") && !(a && /INPUT|TEXTAREA|SELECT/.test(a.tagName)); };
  /* щойно відкрив (≤15 с) і нічого не відкрито — перезапуск одразу, щоб не жити зі старим станом; інакше — коли згорнеш */
  let inputAt = 0, idleT = 0;
  const still = () => Date.now() - inputAt > 1500;          // палець чи миша щойно щось натиснули — не перезапускаємось під рукою, чекаємо 5 с тиші
  ["pointerdown", "keydown", "touchstart", "wheel", "scroll"].forEach((ev) => window.addEventListener(ev, () => { inputAt = Date.now(); }, { passive: true, capture: true }));
  /* чекає спокійної миті: нічого не відкрито, і 5 с жодного дотику чи прокрутки — тоді свіже з іншого пристрою зʼявляється саме, без згортання */
  function reloadWhenCalm() {
    /* 20.11.2026: і перед миттєвим перезапуском — модулі ще можуть встигнути записати старий стан (так стерлось виведення кредитів) — тож зливаємо */
    reloadPending = true; guardWrites();
    if ((document.hidden && !in3d()) || (calm() && still() && (Date.now() - visAt < 15e3 || !document.hasFocus()))) { location.reload(); return; }
    clearInterval(idleT); idleT = setInterval(() => { if (reloadPending && calm() && Date.now() - inputAt > 5000) location.reload(); }, 1000);
  }
  /* вікно на компі лежало під іншими (браузер вважає його видимим) — повернувся в нього: спершу свіже */
  window.addEventListener("focus", () => { visAt = Date.now(); setTimeout(() => { if (reloadPending && calm() && still()) location.reload(); }, 350); });      // клік, що повернув вікно, міг влучити в кнопку
  /* до перезапуску модулі тримають у памʼяті старий стан: кожен їхній запис зливаємо з щойно підтягнутим, а не затираємо його */
  let guarded = false;
  function guardWrites() {
    if (guarded) return; guarded = true;
    const set = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (this === localStorage && reloadPending && DATA_KEY(k) && k !== "ordo.logdel") {
        const cur = localStorage.getItem(k), del = localStorage.getItem("ordo.logdel");
        if (cur != null && cur !== v) { try { const m = mergeData({ [k]: v, "ordo.logdel": del }, { [k]: cur, "ordo.logdel": del }); if (m[k] != null) v = m[k]; } catch (e) {} }
      }
      return set.call(this, k, v);
    };
  }

  /* ---------------------------------------------------------------- ворота */
  function gate(html) {
    let g = $("gate");
    if (!g) { g = document.createElement("div"); g.id = "gate"; g.className = "gate"; document.body.appendChild(g); }
    g.innerHTML = `<div class="gate__in"><svg class="gate__sigil"><use href="#sigil"/></svg><div class="gate__title">Шлюз корабля</div>${html}</div>`;
    g.removeAttribute("hidden");
    return g;
  }
  const closeGate = () => { const g = $("gate"); if (g) g.remove(); };
  const msg = (t) => { const m = $("gtMsg"); if (m) { m.textContent = t || ""; m.hidden = !t; } };
  const btnBusy = (b, on, label) => { if (!b) return; b.disabled = on; if (label) b.textContent = label; };

  function stepToken(vault) {
    gate(`<p class="gate__lead">Вміст корабля зашифровано. Щоб відчинити його на цьому телефоні й увімкнути автоматичні копії, встав токен доступу GitHub або <b>ключ вмісту</b> з іншого пристрою (там: Сховище → «Скопіювати ключ вмісту»).</p>
      <label class="gate__f"><span>Токен доступу</span><input id="gtToken" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="github_pat_…"></label>
      <p class="gate__msg" id="gtMsg" hidden></p>
      <button class="btn btn--gold" id="gtNext" type="button">Далі</button>`);
    const go = async () => {
      const t = ($("gtToken").value || "").trim(); if (!t) { $("gtToken").focus(); return; }
      const b = $("gtNext"); btnBusy(b, true, "Перевіряю…"); msg("");
      /* 26.11.2026: замість токена GitHub — ключ вмісту з іншого пристрою (Сховище → «Скопіювати ключ вмісту»): 44 знаки base64.
         Відчиняє вміст без GitHub; дані приходять з бази після входу в неї (Сховище нагадає) */
      if (!/^(github_pat_|ghp_)/.test(t) && /^[A-Za-z0-9+/]{42,44}=*$/.test(t)) {
        try { const raw = unb64(t), data = JSON.parse(await open(raw, vault)); LS.set(K.content, b64(raw)); afterUnlock(data); return; }
        catch (e) { btnBusy(b, false, "Далі"); msg("Ключ вмісту не підходить. Скопіюй його ще раз на телефоні: Сховище → «Скопіювати ключ вмісту»."); return; }
      }
      try {
        const key = await gh("vault.key", { raw: true, token: t });
        if (!key) throw Object.assign(new Error("nokey"), { status: 404 });
        const raw = unb64(key.trim());
        const data = JSON.parse(await open(raw, vault));
        LS.set(K.token, t); LS.set(K.content, b64(raw));
        const latest = await gh("backups/latest.json", { raw: true });
        stepPass(data, latest);
      } catch (e) {
        btnBusy(b, false, "Далі");
        msg(e.status === 401 ? "Токен не підходить або протермінований."
          : e.status === 404 || e.status === 403 ? "Немає доступу до сховища vows-private. Перевір, що токен має доступ саме до нього (Contents: Read and write)."
          : e instanceof TypeError ? "Немає зв'язку. Для першого входу потрібен інтернет." : "Не вдалося відчинити. Спробуй ще раз.");
      }
    };
    $("gtNext").addEventListener("click", go);
    $("gtToken").addEventListener("keydown", (e) => { if (e.key === "Enter") go(); });
  }

  function stepPass(data, latest) {
    const exists = !!latest;
    let at = ""; try { at = exists ? new Date(JSON.parse(latest).at).toLocaleString("uk-UA", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : ""; } catch (e) {}
    gate(exists
      ? `<p class="gate__lead">Знайдено зашифровану копію твоїх даних від <b>${esc(at)}</b>. Введи свій ключ корабля.</p>
         <label class="gate__f"><span>Ключ корабля</span><input id="gtPass" type="password" autocomplete="current-password"></label>`
      : `<p class="gate__lead">Придумай <b>ключ корабля</b> — ним шифруються копії твоїх даних. Він лишається тільки на цьому телефоні. Запиши його в Паролі чи Нотатки: без нього копію не відкрити нікому, навіть тобі.</p>
         <label class="gate__f"><span>Ключ корабля</span><input id="gtPass" type="password" autocomplete="new-password"></label>
         <label class="gate__f"><span>Ще раз</span><input id="gtPass2" type="password" autocomplete="new-password"></label>`) ;
    $("gate").querySelector(".gate__in").insertAdjacentHTML("beforeend", `<p class="gate__msg" id="gtMsg" hidden></p><button class="btn btn--gold" id="gtOpen" type="button">Відчинити</button>`);
    const go = async () => {
      const p = $("gtPass").value || "";
      if (!exists) {
        if (p.length < 8) { msg("Щонайменше 8 символів — краще кілька слів."); return; }
        if (p !== ($("gtPass2").value || "")) { msg("Ключі не збігаються."); return; }
      }
      const b = $("gtOpen"); btnBusy(b, true, "Відчиняю…"); msg("");
      try {
        if (exists) {
          const r = await readBackup(latest, p);
          LS.set(K.backup, b64(r.raw)); LS.set(K.salt, r.salt);
          applyData(hasLocalData() ? mergeData(snapshot(), r.data) : r.data);   // новий пристрій — усе з копії; є свої дані — обʼєднуємо
          LS.set("ordo.bk.last", { h: "", at: 0, remoteAt: r.at, remoteId: `${r.at}|${r.dev}` });
        } else {
          const salt = crypto.getRandomValues(new Uint8Array(16));
          LS.set(K.backup, b64(await derive(p, salt))); LS.set(K.salt, b64(salt));
        }
        closeGate(); start(data); syncNow("force");
      } catch (e) {
        btnBusy(b, false, "Відчинити");
        msg(exists ? "Ключ не підходить до цієї копії." : "Не вдалося. Спробуй ще раз.");
      }
    };
    $("gtOpen").addEventListener("click", go);
    $("gate").addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.tagName === "INPUT") go(); });
  }

  /* ------------------------------------------------------------- сховище */
  let statusEl = null;
  function status(s) { if (statusEl) renderVault(); const ic = $("vaultBtn"); if (ic) ic.classList.toggle("is-err", s === "err" || !!LS.get("ordo.bk.err", null)); }
  const when = (ms) => { const d = new Date(ms), now = new Date(); const t = d.toLocaleTimeString("uk-UA", { hour: "2-digit", minute: "2-digit" });
    return day(d) === day(now) ? `сьогодні о ${t}` : `${d.toLocaleDateString("uk-UA", { day: "numeric", month: "long" })} о ${t}`; };
  /* ------------------------------------------- вісті від офіцерів (Web Push) --
     Телефон дає адресу для пушів; вона лягає в приватне сховище (push/<пристрій>.json),
     звідки офіцери за розкладом надсилають вісті. Ключ VAPID — публічний. */
  const VAPID = "BDgQcIZGuPq3BAL1TPuHIn1D1qvNMQqS1aID5slOlJ9pXEwg7-nJoTuCe-Ig8F6M7_XQxm5ab4OLdBbpaI2XXXQ";
  const unb64u = (s) => unb64(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
  const pushCan = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  const standalone = () => (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  const pushOn = () => pushCan() && Notification.permission === "granted" && !!LS.get("ordo.k.push", null);
  /* діагностика для відправника: версія service worker, додатка й останній виклик */
  async function diag() {
    let sw = ""; try { sw = (await caches.keys()).filter((k) => /^ordo-v\d+$/.test(k)).join(","); } catch (e) {}
    /* для глашатая: дати найближчих віх (сьогоднішня теж) і чи є цілі місяця — без журналу */
    const A = window.ORDO_API, next = [], ky = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    try { const t = new Date();
      A.D.VOWS.forEach((v) => { const st = A.streak(v), m = (A.D.MILESTONES || []).find((x) => x >= st); if (m) next.push({ v: v.id, n: m, d: ky(new Date(t.getFullYear(), t.getMonth(), t.getDate() + m - st)) }); }); } catch (e) {}
    const G = LS.get("ordo.goals", {}), P = G.m && G.m[ky(new Date()).slice(0, 7)];
    return { sw, app: LS.get("ordo.ver", ""), call: LS.get("ordo.k.call", null), trace: LS.get("ordo.k.trace", []), errs: LS.get("ordo.k.errs", []), next, gm: P ? { n: P.items.length, done: !!P.res } : null };
  }
  /* адреса пушів: у базі (push_subs — звідти шле глашатай бази); без входу в базу — файл у приватному сховищі, як раніше */
  const pushDev = () => devId().replace(/[^a-z0-9]/gi, "");
  async function pushSave(sub) {
    const j = sub.toJSON(), dg = await diag(), CL = window.ORDO_CLOUD && window.ORDO_CLOUD.active() ? window.ORDO_CLOUD : null;
    if (!CL) throw new Error("спершу увійди в базу (Сховище)");
    if (!(await CL.pushSub(pushDev(), { sub: j, ua: navigator.userAgent.slice(0, 160), diag: dg, off: false, gone: null }))) throw new Error("база не прийняла адресу");
    LS.set("ordo.k.push", { ep: j.endpoint, at: Date.now(), dg: JSON.stringify(dg) });
  }
  async function pushEnable() {
    if (!pushCan()) { alert(standalone() ? "Цей пристрій не вміє приймати вісті." : "Вісті працюють лише в кораблі, відкритому з іконки на головному екрані."); return; }
    const perm = await Notification.requestPermission();      // має бути першим кроком після тапу
    if (perm !== "granted") { alert("Сповіщення не дозволені. Їх можна ввімкнути в Параметрах → Сповіщення → Vows."); return; }
    const reg = await navigator.serviceWorker.ready;
    const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: unb64u(VAPID) });
    await pushSave(sub); LS.del("ordo.k.pushNo"); pushDot();
  }
  /* 9.12.2026: у базі жива адреса вістей лише від телефона, яким користувались до 30.11 (після перевстановлення іконки новий не підписався).
     Корабель з іконки на головному екрані без увімкнених вістей — крапка на замочку Сховища, доки не ввімкнеш або свідомо не вимкнеш */
  function pushDot() { const b = $("vaultBtn"); if (!b) return; b.classList.toggle("has-dot", standalone() && pushCan() && !pushOn() && !LS.get("ordo.k.pushNo", 0)); }
  async function pushDisable() {
    LS.set("ordo.k.pushNo", 1);
    try { const reg = await navigator.serviceWorker.ready, sub = await reg.pushManager.getSubscription(); if (sub) await sub.unsubscribe(); } catch (e) {}
    const CL = window.ORDO_CLOUD && window.ORDO_CLOUD.active() ? window.ORDO_CLOUD : null;
    if (CL) await CL.pushSub(pushDev(), { off: true });
    LS.del("ordo.k.push");
  }
  /* адреса пушів інколи змінюється — тихо оновлюємо її в сховищі.
     8.12.2026: разом з адресою їде прогноз віх (diag.next), за яким глашатай шле «завтра 10 діб». Раніше оновлення
     вимагало ordo.k.push у цьому сховищі й бази вже за 4 с (схоже, на телефоні одне з двох не справджувалось) — і прогноз застряг на 30.11 (5–8.12 ішли вісті про віхи протоколів,
     що давно впали). Тепер: досить дозволу й живої підписки; база не готова — пробуємо ще; і щоразу, як корабель на екрані (≤ раз на 5 хв) */
  let pushTry = 0;
  async function pushRefresh(n = 0, quiet = false) {
    if (!pushCan() || Notification.permission !== "granted") return;
    if (!cloudActive()) { if (n < 6 && !quiet) setTimeout(() => pushRefresh(n + 1), 10e3); return; }
    if (quiet && Date.now() - pushTry < 5 * 60e3) return;
    pushTry = Date.now();
    const cl = "db";
    try { const reg = await navigator.serviceWorker.ready, was = LS.get("ordo.k.push", null) || {}; let sub = await reg.pushManager.getSubscription();
      /* 9.12.2026: підписка злетіла (iOS інколи її скидає), а дозвіл є і вісті тут були ввімкнені — відновлюємо мовчки */
      if (!sub && was.ep) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: unb64u(VAPID) });
      /* перший запуск після переїзду на базу — адресу кладемо в базу, навіть якщо вона та сама; прогноз старший за 6 год — теж */
      if (sub && (sub.endpoint !== was.ep || JSON.stringify(await diag()) !== was.dg || (was.to || "gh") !== cl || Date.now() - (was.at || 0) > 6 * 3600e3)) {
        await pushSave(sub); LS.set("ordo.k.push", Object.assign(LS.get("ordo.k.push", {}), { to: cl })); } } catch (e) { pushTry = 0; }
  }
  /* капсула вістей: глашатай кладе кожну вість у push/inbox.json — корабель сам її забирає при відкритті.
     Не залежить від того, чи iOS передав виклик зі сповіщення */
  let inboxAt = 0, inboxWait = 0, inboxT = 0;
  /* ключ виклику — його параметри (той самий на всіх пристроях); показані виклики лежать у синхронізованому «ordo.calls» */
  const callKey = (url) => { try { return [...new URL(url, location.href).searchParams].map(([k, v]) => `${k}=${v}`).sort().join("&"); } catch (e) { return String(url); } };
  const callShown = (url) => { const c = LS.get("ordo.calls", {}) || {}, t = c[callKey(url)]; return !!t && Date.now() - t < 24 * 3600e3; };
  async function checkInbox() {
    if (!cloudActive()) return;
    if (busy && inboxWait < 8) { inboxWait++; setTimeout(checkInbox, 1200); return; }       // спершу хай дійде стан з іншого пристрою
    inboxWait = 0;
    if (reloadPending) return;
    if (Date.now() - inboxAt < 15000) { clearTimeout(inboxT); inboxT = setTimeout(checkInbox, 15200 - (Date.now() - inboxAt)); return; }      // щойно дивились — глянемо трохи згодом, а не ніколи
    inboxAt = Date.now();
    try {
      const box = (await window.ORDO_CLOUD.srvGet("inbox")) || {}, seen = LS.get("ordo.k.inbox", 0);
      const it = (box.items || []).filter((x) => x.url && x.url.includes("call=") && x.at > seen && Date.now() - x.at < 12 * 3600e3 && !callShown(x.url)).sort((a, b) => b.at - a.at)[0];
      if (!it) return;
      LS.set("ordo.k.inbox", it.at);
      const url = new URL(it.url, location.href).href;
      LS.set("ordo.k.pending", { url, at: it.at, via: "inbox" });
      if (window.ORDO_API && window.ORDO_API.pendingCall) window.ORDO_API.pendingCall();
    } catch (e) {}
  }
  /* пульс: коли востаннє відпрацювала кожна ланка (писар, трюм, глашатай, здоровʼя, покер) */
  let herald = null, heraldAt = 0, baseBk = null;
  function pulseHTML() {
    const now = Date.now(), t = day(), y = day(new Date(now - 864e5)), hr = new Date().getHours() * 60 + new Date().getMinutes();
    const ago = (iso) => { if (!iso) return null; const m = Math.round((now - Date.parse(iso)) / 6e4); return m < 60 ? `${m} хв тому` : m < 48 * 60 ? `${Math.round(m / 60)} год тому` : `${Math.round(m / 1440)} дн. тому`; };
    const age = (iso) => iso ? (now - Date.parse(iso)) / 36e5 : Infinity;
    const row = (name, ok, txt, warn) => `<li class="vt-p ${ok ? "is-ok" : warn ? "is-warn" : "is-err"}"><b>${name}</b><span>${txt}</span></li>`;
    const drop = LS.get("ordo.k.drop", null), bank = LS.get("ordo.k.bank", null), hl = LS.get("ordo.k.health", null), pk = LS.get("ordo.k.poker", null);
    const d = herald && herald.done ? herald.done : null;
    const mDue = hr >= 13 * 60, eDue = hr >= 22 * 60 + 30;
    const hOk = d && (!mDue || d[`${t}:morning`]) && (eDue ? d[`${t}:evening`] : d[`${y}:evening`]);
    return `<div class="vt-h">Пульс корабля</div><ul class="vt-pulse">
      ${row("Писар", age(drop && drop.at) < 30, drop && drop.at ? `останній запис ${ago(drop.at)}` : "ще не писав", age(drop && drop.at) < 54)}
      ${row("Трюм", age(bank && bank.at) < 8, bank && bank.at ? `виписка ${ago(bank.at)}` : "виписки ще немає", age(bank && bank.at) < 26)}
      ${row("Глашатай", !!hOk, !d ? "перевіряю…" : `ранок ${d[`${t}:morning`] ? "✓" : mDue ? "✗" : "—"} · вечір ${eDue ? (d[`${t}:evening`] ? "✓" : "✗") : (d[`${y}:evening`] ? "✓ учора" : "✗ учора")}`, !d)}
      ${row("Копії", !!(baseBk && baseBk.ok && age(baseBk.at) < 30), !baseBk ? (heraldAt ? "перевіряю…" : "—") : !baseBk.ok ? "остання не вдалася" : `${ago(baseBk.at)} · ${baseBk.n.docs} записів`, !baseBk)}
      ${row("Здоровʼя", age(hl && hl.at) < 30, hl && hl.at ? `дані ${ago(hl.at)}` : "даних ще немає", age(hl && hl.at) < 54)}
      ${row("Покер", true, pk && pk.at ? `дані ${ago(pk.at)}` : "даних ще немає")}
    </ul>`;
  }
  async function loadHerald() {
    if (Date.now() - heraldAt < 10 * 60e3) return; heraldAt = Date.now();
    try { if (cloudActive()) { [herald, baseBk] = await Promise.all([window.ORDO_CLOUD.srvGet("push_state"), window.ORDO_CLOUD.srvGet("backup")]); if (statusEl) renderVault(); } } catch (e) {}
  }
  function renderVault() {
    const box = $("vaultBody"); if (!box) return;
    /* поки набираєш пошту чи пароль — не чіпаємо форму: перемальовування стирало набране, а iOS сприймав це як відправку й питав «зберегти пароль?» */
    const pwEl = $("vtPw"), mlEl = $("vtMail"), typing = pwEl && (pwEl.value || document.activeElement === pwEl || document.activeElement === mlEl);
    if (typing) return;
    loadHerald();
    const last = LS.get("ordo.bk.last", {}), err = LS.get("ordo.bk.err", null);
    const line = busy ? `<span class="vt-st">зберігаю копію…</span>`
      : err ? `<span class="vt-st is-err">${err.code === 401 ? "токен не підходить — онови його" : "копію не вдалося зберегти — спробую пізніше"}</span>`
      : baseBk && baseBk.ok ? `<span class="vt-st is-ok">копія ${when(Date.parse(baseBk.at))}</span>`
      : last.at ? `<span class="vt-st is-ok">копія ${when(last.at)}</span>` : `<span class="vt-st">копій ще не було</span>`;
    const CL = window.ORDO_CLOUD, cs = CL ? CL.status() : null;
    const cloud = !CL ? "" : CL.active()
      ? `<div class="vt-cloud"><p class="vt-lead"><b>База:</b> увімкнено · ${esc(CL.user() || "")}</p><div class="vt-row"><span class="vt-st ${cs.status === "err" ? "is-err" : "is-ok"}">${cs.status === "err" ? "помилка: " + esc(cs.err || "") : cs.status === "saving" ? "записую…" : cs.pend ? `чекає відправки: ${cs.pend}` : "усе синхронізовано"}</span></div>
          <button class="btn btn--ghost" type="button" data-vt="cloudout">Вийти з бази на цьому пристрої</button></div>`
      : CL.linked && CL.linked() ? `<div class="vt-cloud"><p class="vt-lead"><b>База:</b> нема звʼязку. Усе, що робиш, збережено тут і поїде в базу, щойно зʼявиться інтернет.</p><div class="vt-row"><span class="vt-st is-err">чекає відправки: ${cs.pend}</span></div></div>`
      : `<div class="vt-cloud"><p class="vt-lead"><b>База корабля</b> — миттєвий синк телефона й компа без дублів. Увійди на кожному пристрої один раз.</p>
          <form id="vtForm" onsubmit="return false" style="display:contents">
          <input class="dy-in" id="vtMail" name="email" type="email" autocomplete="username" autocapitalize="off" placeholder="пошта">
          <input class="dy-in" id="vtPw" name="password" type="password" autocomplete="current-password" placeholder="пароль (від 10 символів)">
          </form>
          <button class="btn btn--gold" type="button" data-vt="cloudin">Увійти</button>
          <button class="btn btn--line" type="button" data-vt="cloudup">Перший раз — створити пароль</button>
          <p class="vt-lead" id="vtCloudMsg"></p></div>`;
    const lst = $("vtList");                       // відкритий список копій переживає перемальовування (кожна подія синку стирала його просто з-під пальця)
    const mem = CL && CL.used ? CL.used() / 1048576 : 0;      // iPhone дає 5 МБ
    box.innerHTML = cloud + (mem > 3.5 ? `<p class="vt-lead"><b>Памʼять на цьому пристрої:</b> ${mem.toFixed(1).replace(".", ",")} з 5 МБ. Скажи Claude, щоб звільнив місце, поки вона не скінчилась.</p>` : "") + `<p class="vt-lead">${CL && CL.active() ? "Резервну копію база робить сама щоночі: зашифровану й перевірену. Раз на тиждень ще одна лягає окремо, у приватне сховище." : "Без входу в базу дані живуть лише на цьому пристрої: синку між телефоном і компом нема. Резервна копія все одно йде в приватне сховище."}</p>
      <div class="vt-row">${line}</div>
      ${pulseHTML()}
      <button class="btn btn--gold" type="button" data-vt="now">Зберегти копію зараз</button>
      <button class="btn btn--line" type="button" data-vt="list">Відновити з копії…</button>
      <div id="vtList"></div>
      <button class="btn btn--line" type="button" data-vt="file">Зберегти копію у файл</button>
      <label class="btn btn--ghost vt-file">Відновити з файлу<input type="file" accept=".json,application/json" id="vtImport" hidden></label>
      <div class="vt-push"><span class="vt-st ${pushOn() ? "is-ok" : ""}">${pushOn() ? "вісті від офіцерів увімкнено" : "вісті від офіцерів вимкнено"}</span>
        <button class="btn ${pushOn() ? "btn--ghost" : "btn--line"}" type="button" data-vt="${pushOn() ? "pushoff" : "push"}">${pushOn() ? "Вимкнути вісті" : "Увімкнути вісті від офіцерів"}</button></div>
      <button class="btn btn--ghost" type="button" data-vt="token">Оновити токен</button>
      <button class="btn btn--ghost" type="button" data-vt="ckey">Скопіювати ключ вмісту — для іншого пристрою</button>
      ${CL && CL.active() ? `<button class="btn btn--ghost" type="button" data-vt="resync">Звірити з базою — якщо числа на пристроях різні</button>` : ""}
      ${CL && CL.active() ? `<div class="vt-push"><span class="vt-st">«Швидкі команди» шлють події в базу: адреса й токен</span>
        <button class="btn btn--line" type="button" data-vt="ingurl">Скопіювати адресу</button><button class="btn btn--line" type="button" data-vt="ingtok">Скопіювати токен</button><button class="btn btn--line" type="button" data-vt="ingscr">Скопіювати адресу для Screen Time</button></div>
      <div class="vt-push"><span class="vt-st">Фокуси iPhone: торкнись, щоб скопіювати адресу</span>
        <div class="vt-foc">${FOCUS.map(([n, app]) => `<span>${n}</span>` + [["open", "початок"], ["close", "кінець"]].map(([ev, t]) => `<button class="btn btn--line" type="button" data-vt="ingfoc" data-app="${app}" data-ev="${ev}" aria-label="${n}, ${t}: скопіювати адресу">${t}</button>`).join("")).join("")}</div></div>` : token() ? `<button class="btn btn--ghost" type="button" data-vt="copytok">Токен для «Швидких команд»</button>` : ""}
      <button class="btn btn--ghost" type="button" data-vt="close">Закрити</button>
      ${buildHTML()}`;
    if (lst && lst.firstChild) $("vtList").replaceWith(lst);
  }
  /* 28.12.2026: фокуси шлють початок і кінець самою адресою (GET, час ставить сервер) — без проміжних команд, які легко видалити */
  const FOCUS = [["Сон", "Sleep"], ["Читання", "Reading"], ["Медитація", "Meditation"]];
  /* 7.12.2026 (власник: «писати номер версії в замочку»): номер збірки = номер кешу sw.js; tools/dev/bump.sh піднімає обидва й ставить дату */
  function buildHTML() {
    const m = document.querySelector('meta[name="ordo-build"]'); if (!m) return "";
    const n = m.getAttribute("content"), at = /^(\d{4})-(\d\d)-(\d\d)$/.exec(m.dataset.at || "");
    return `<p class="vt-ver">«${esc(document.title || "Стала")}» · версія ${esc(n)}${at ? ` · ${+at[3]}.${at[2]}.${at[1]}` : ""}</p>`;
  }
  function openVault() {
    const m = $("vaultModal"); if (!m) return;
    const l = $("vtList"); if (l) l.innerHTML = "";
    statusEl = m; renderVault(); m.classList.add("open");
  }
  function closeVault() {
    const m = $("vaultModal"); if (m) m.classList.remove("open"); statusEl = null;
  }
  async function restoreFrom(text, label) {
    let base = false; try { base = JSON.parse(text).ordo === "db"; } catch (e) {}
    restoreData(base ? await window.ORDO_CLOUD.backupOpen(text) : (await readBackup(text, null)).data, label);
  }
  function restoreData(data, label) {
    if (!confirm(`Відновити дані з копії ${label}? Поточні дані буде замінено — тут, у базі й на інших пристроях.`)) return;
    applyData(data);
    /* 22.12.2026: раніше копія лягала лише на пристрій, а база при наступній звірці повертала все назад */
    if (window.ORDO_CLOUD && window.ORDO_CLOUD.restored) window.ORDO_CLOUD.restored();
    { const set = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (this === localStorage && DATA_KEY(k)) return; return set.call(this, k, v); }; }     // модулі ще тримають попередній стан — до перезапуску не пишуть
    location.reload();
  }
  let vaultWired = false;
  function wireVault() {
    const m = $("vaultModal"); if (!m || vaultWired) return; vaultWired = true;      // 26.11: і з воріт входу (до старту) — один раз
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeVault(); });
    m.addEventListener("click", async (e) => {
      if (e.target === m) return closeVault();
      const a = e.target.closest("[data-vt]"), act = a && a.dataset.vt;
      if (act === "close") return closeVault();
      if (act === "cloudin" || act === "cloudup") {
        const CL = window.ORDO_CLOUD, msg = $("vtCloudMsg"), em = ($("vtMail").value || "").trim(), pw = $("vtPw").value || "";
        if (pw.length < 10) { msg.textContent = "Пароль — щонайменше 10 символів."; return; }
        a.disabled = true; msg.textContent = act === "cloudin" ? "Входжу…" : "Створюю…";
        try {
          if (act === "cloudin") { await CL.signIn(em, pw); msg.textContent = "Готово. Переношу дані…"; setTimeout(() => location.reload(), 600); }
          else { const inNow = await CL.signUp(em, pw); if (inNow) { msg.textContent = "Готово. Переношу дані…"; setTimeout(() => location.reload(), 600); }
            else msg.innerHTML = "Лист підтвердження надіслано на пошту. Відкрий посилання з нього (у будь-якому браузері), потім повернись сюди й натисни «Увійти»."; }
        } catch (err) { const m = (err && err.message) || String(err); msg.textContent = /Invalid login/i.test(m) ? "Пароль не підходить." : /not confirmed/i.test(m) ? "Пошту ще не підтверджено — відкрий лист від Supabase." : /already registered/i.test(m) ? "Акаунт уже є — просто «Увійти»." : "Не вдалося: " + m; }
        a.disabled = false; return;
      }
      if (act === "cloudout") { if (!confirm("Вийти з бази на цьому пристрої? Дані лишаться в базі й тут, але синку з іншими пристроями не буде, доки не ввійдеш знову.")) return; await window.ORDO_CLOUD.signOut(); location.reload(); return; }
      if (act === "now") {
        const CL = window.ORDO_CLOUD;
        if (CL && CL.active()) { a.disabled = true; a.textContent = "Зберігаю…"; await CL.flush(); await CL.call("backup"); baseBk = await CL.srvGet("backup"); renderVault(); }
        await syncNow("force"); return;
      }
      if (act === "push") { a.disabled = true; try { await pushEnable(); } catch (err) { alert("Не вдалося ввімкнути вісті: " + (err && err.message || err)); } renderVault(); return; }
      if (act === "pushoff") { a.disabled = true; await pushDisable(); renderVault(); return; }
      if (act === "resync") {                                                         // пристрій = база (невідправлене своє лишається)
        if (!confirm("Привести цей пристрій точно до стану бази? Те, що ще не відправлене, лишиться. Після звірки корабель перезапуститься.")) return;
        a.disabled = true; a.textContent = "Звіряю…";
        try { const r = await window.ORDO_CLOUD.resyncAll(); if (!r || !r.ok) throw new Error("база недоступна"); a.textContent = `Звірено (змін: ${r.changed}) — перезапускаю…`; setTimeout(() => location.reload(), 700); }
        catch (err) { a.disabled = false; a.textContent = "Не вдалося звірити — спробуй ще раз"; }
        return;
      }
      if (act === "ckey") {                                                          // ключ вмісту — відчинити корабель на іншому пристрої без GitHub
        const v = LS.get(K.content, null); if (!v) return;
        if (!confirm("Це ключ до всього вмісту корабля. Вставляй його лише на своєму пристрої й нікому не пересилай. Скопіювати?")) return;
        try { await navigator.clipboard.writeText(v); a.textContent = "Ключ скопійовано — встав у «Шлюз корабля» на іншому пристрої"; } catch (err) { prompt("Скопіюй ключ вмісту:", v); }
        return;
      }
      if (act === "ingfoc") {                                                          // фокус: усе в адресі — в автоматизації одна дія «Отримати вміст URL-адреси» без налаштувань
        const k = await window.ORDO_CLOUD.ingestKey(); if (!k) { alert("Не вдалося отримати з бази. Спробуй ще раз."); return; }
        const v = `${k.url}?k=${encodeURIComponent(k.token)}&app=${a.dataset.app}&ev=${a.dataset.ev}`, was = a.textContent;
        try { await navigator.clipboard.writeText(v); a.disabled = true; a.textContent = "✓ є"; setTimeout(() => { a.disabled = false; a.textContent = was; }, 2500); }
        catch (err) { prompt("Скопіюй адресу:", v); }
        return;
      }
      if (act === "ingurl" || act === "ingtok" || act === "ingscr") {
        const k = await window.ORDO_CLOUD.ingestKey(); if (!k) { alert("Не вдалося отримати з бази. Спробуй ще раз."); return; }
        const v = act === "ingurl" ? k.url : act === "ingscr" ? `${k.url}?k=${encodeURIComponent(k.token)}` : k.token;      // Screen Time: ключ уже в адресі — у команді без заголовків
        try { await navigator.clipboard.writeText(v); a.textContent = act !== "ingtok" ? "Адресу скопійовано — встав у поле URL" : "Токен скопійовано — встав після «Bearer »"; }
        catch (err) { prompt(act !== "ingtok" ? "Скопіюй адресу:" : "Скопіюй токен:", v); }
        return;
      }
      if (act === "copytok") {
        try { await navigator.clipboard.writeText(token()); a.textContent = "Скопійовано — встав у команду після «Bearer »"; }
        catch (err) { prompt("Скопіюй токен:", token()); }
        return;
      }
      if (act === "token") {
        const t = prompt("Новий токен доступу GitHub:"); if (!t) return;
        try { await gh("vault.key", { raw: true, token: t.trim() }); LS.set(K.token, t.trim()); LS.del("ordo.bk.err"); await syncNow("force"); }
        catch (err) { alert("Токен не підходить."); }
        return;
      }
      if (act === "file") {
        const b = await makeBackup(), name = `orden-${day()}.json`;
        const file = new File([b.file], name, { type: "application/json" });
        if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: "Копія корабля" }); } catch (err) {} }
        else { const u = URL.createObjectURL(file), l = document.createElement("a"); l.href = u; l.download = name; l.click(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
        return;
      }
      if (act === "list") {
        const box = $("vtList"); box.innerHTML = `<p class="vt-lead">Завантажую…</p>`;
        try {
          const CL = window.ORDO_CLOUD, nice = (d) => new Date(d + "T12:00").toLocaleDateString("uk-UA", { day: "numeric", month: "long", year: "numeric" });
          const base = CL && CL.active() ? await CL.backupList().catch(() => []) : [];
          if (base.length) { box.innerHTML = `<ul class="vt-days">${base.map((d) => `<li><button type="button" data-bday="${d}">${nice(d)}</button></li>`).join("")}</ul>`; return; }
          const ls = token() ? (await gh("backups")) || [] : [];
          const days = ls.map((f) => f.name).filter((n) => /^\d{4}-\d\d-\d\d\.json$/.test(n)).sort().reverse().slice(0, 30);
          box.innerHTML = days.length ? `<ul class="vt-days">${days.map((n) => `<li><button type="button" data-day="${n}">${new Date(n.slice(0, 10) + "T12:00").toLocaleDateString("uk-UA", { day: "numeric", month: "long", year: "numeric" })}</button></li>`).join("")}</ul>`
            : `<p class="vt-lead">Копій ще немає.</p>`;
        } catch (err) { box.innerHTML = `<p class="vt-lead">Не вдалося отримати список.</p>`; }
        return;
      }
      const bd = e.target.closest("[data-bday]");
      if (bd) { bd.disabled = true; try { restoreData(await window.ORDO_CLOUD.backupRead(bd.dataset.bday), `від ${bd.textContent}`); } catch (err) { alert("Не вдалося відкрити копію."); } bd.disabled = false; return; }
      const d = e.target.closest("[data-day]");
      if (d) { try { const t = await gh("backups/" + d.dataset.day, { raw: true }); await restoreFrom(t, `від ${d.textContent}`); } catch (err) { alert("Не вдалося відкрити копію."); } }
    });
    m.addEventListener("change", async (e) => {
      if (e.target.id !== "vtImport" || !e.target.files[0]) return;
      try { await restoreFrom(await e.target.files[0].text(), "з файлу"); } catch (err) { alert("Цей файл не відкривається твоїм ключем корабля."); }
      e.target.value = "";
    });
  }

  /* ---------------------------------------------------------------- старт */
  /* будь-який запис даних корабля — за ~0,35 с він уже їде в базу, а звідти на інші пристрої.
     24.12.2026: до старту, а не після нього: підсумки, які модулі пишуть у саму мить старту (місії, досвід), до бази не доходили */
  let watched = false;
  function watchWrites() {
    if (watched) return; watched = true;
    const set0 = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      const CL = window.ORDO_CLOUD, own = this === localStorage && DATA_KEY(k); let r;
      if (own && CL && CL.save) CL.save(k, String(v)); else r = set0.call(this, k, v);      // не вліз у памʼять браузера — однаково їде в базу (cloud.js save)
      if (own && !applying && CL) CL.onSet(k);
      return r;
    };
  }
  function start(data) {
    window.ORDO_DATA = data; watchWrites();
    if (typeof window.ORDO_START === "function") window.ORDO_START();
    const vb = $("vaultBtn"); if (vb) vb.addEventListener("click", openVault);
    wireVault(); status(); setTimeout(() => pushRefresh(), 4000); setTimeout(checkInbox, 1200); setTimeout(pushDot, 2500);
    setInterval(() => { if (!document.hidden) { syncNow("now"); pushRefresh(0, true); } }, 5 * 60e3);           // резервна копія (сама вирішує, чи вже час) + свіжий прогноз віх
    document.addEventListener("visibilitychange", () => { if (!document.hidden) setTimeout(() => pushRefresh(0, true), 3000); });
    window.addEventListener("ordo-cloud", (e) => { const ks = (e.detail && e.detail.keys) || []; if (heavy(ks) && window.__ordoStarted) reloadWhenCalm(); if ($("vaultModal") && $("vaultModal").classList.contains("open")) renderVault(); });
    visAt = Date.now();
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) hidAt = Date.now(); else { visAt = Date.now(); awayMs = hidAt ? visAt - hidAt : 0; if (reloadPending) reloadWhenCalm(); }
      if (document.hidden) { if (reloadPending && !in3d()) location.reload(); else syncNow("now"); }
      else checkInbox();
    });
  }
  /* зашифровані ключем сховища файли приватного репозиторію (трюм, писар): прочитати / записати */
  async function readSealed(path) {
    const raw = LS.get(K.content, null); if (!raw || !token()) return null;
    const txt = await gh(path, { raw: true }); if (!txt) return null;
    return JSON.parse(await open(unb64(raw), JSON.parse(txt)));
  }
  /* зашифровані ключем вмісту обʼєкти в базі (видача писаря, зведення для нього): { iv, ct } ⇄ обʼєкт */
  async function sealObj(obj) { const raw = LS.get(K.content, null); if (!raw) return null; const box = await seal(unb64(raw), JSON.stringify(obj)); return { v: 1, alg: "AES-256-GCM", iv: box.iv, ct: box.ct }; }
  async function unsealObj(box) { const raw = LS.get(K.content, null); if (!raw || !box || !box.ct) return null; return JSON.parse(await open(unb64(raw), box)); }
  /* сцени (події, моменти, квести) чекають, поки синхронізація не скаже, що вже бачено на іншому пристрої */
  window.ORDO_VAULT = { callKey, callShown, fresh, hold: () => reloadPending, backupNow, syncNow, open: openVault, pushDiag: () => setTimeout(() => pushRefresh(), 1500), readSealed, seal: sealObj, unseal: unsealObj, _merge: mergeData };

  /* пристрій ще жодного разу не входив у базу (новий чи очищений браузер) — не стартуємо порожній корабель (вітальний сценарій «Цілі на рік»
     поверх справжніх даних); спершу вхід у базу, після нього — перезапуск. «Без бази» — лише свідомо, дрібним посиланням */
  function cloudGate(data) {
    gate(`<p class="gate__lead">Вміст відчинено. Тепер увійди в базу корабля — звідти прийдуть усі твої дані.</p>
      <button class="btn btn--gold" id="gtCloud" type="button">Увійти в базу</button>
      <button class="btn btn--ghost" id="gtLocal" type="button">Продовжити без бази (лише цей пристрій)</button>`);
    wireVault();                                                                    // кнопки Сховища живуть і до старту корабля
    const up = () => { const m = $("vaultModal"); if (m) m.style.zIndex = "300"; openVault(); };      // Сховище — над воротами
    $("gtCloud").addEventListener("click", up);
    $("gtLocal").addEventListener("click", () => { if (confirm("Без бази корабель на цьому пристрої почнеться з нуля й не бачитиме даних з телефона. Точно?")) { LS.set("ordo.k.localOnly", 1); const m = $("vaultModal"); if (m) m.classList.remove("open"); start(data); } });
    setTimeout(up, 300);
  }
  async function afterUnlock(data) {
    const CL = window.ORDO_CLOUD; let cloudOk = false;
    if (CL && navigator.onLine !== false) { const r = await Promise.race([CL.init(mergeData).catch(() => ({ active: false })), new Promise((res) => setTimeout(() => res({ active: CL.active() }), 6000))]); cloudOk = !!(r && r.active); }
    if (cloudOk) { location.reload(); return; }                                    // база вже знає цей пристрій — чистий старт зі свіжими даними
    /* 26.11: ще не увійшов у базу — НЕ стартуємо порожній корабель (він вважав пристрій новим і починав вітальний сценарій «Цілі на рік»):
       спершу вхід у базу, після входу — перезапуск, і дані приходять звідти */
    cloudGate(data);
  }
  async function boot() {
    let vault;
    try { vault = await loadVault(); }
    catch (e) { gate(`<p class="gate__lead">Не вдалося завантажити корабель. Перевір зʼєднання і відкрий знову.</p>`); return; }
    const data = await unlockContent(vault);
    if (data) {
      /* синк — лише через базу (cloud.js): записи замість цілих знімків, живі підписки; перед стартом — свіже з бази (не довше 6 с). GitHub — лише резервна копія */
      const CL = window.ORDO_CLOUD;
      let r = null; watchWrites();
      /* 24.12.2026: пристрій, що ще не прийняв даних із бази (новий чи очищений), не стартує за таймером 6 с: зі слабким інтернетом
         порожній корабель стартував посеред першої звірки й далі стирав у базі щойно прийняте. Чекаємо, скільки треба, і стартуємо начисто */
      if (CL && !LS.get("ordo.k.cloud.init", 0)) {
        const slow = setTimeout(() => gate(`<p class="gate__lead">Приймаю твої дані з бази… Зі слабким звʼязком це може тривати довше.</p>`), 2500);
        r = await CL.init(mergeData).catch(() => ({ active: false }));
        while (CL.active() && !LS.get("ordo.k.cloud.init", 0)) { await new Promise((ok) => setTimeout(ok, 3000)); await CL.catchUp(); }      // звʼязок обірвався посередині — ще раз
        clearTimeout(slow); closeGate();
        if (CL.active()) { location.reload(); return; }
      }
      else if (CL) { r = await Promise.race([CL.init(mergeData).catch(() => ({ active: false })), new Promise((res) => setTimeout(() => res({ active: CL.active() }), 6000))]); cloudOn = !!(r && r.active); }
      /* 25.11.2026: модулі (кредити, Спортвідсік, трюм, книжки) читають свій стан ще під час завантаження сторінки — до того, як база
         принесла свіже з іншого пристрою. Тож комп відкривав учорашню контейнер вдруге. Прийшло нове перед стартом — один чистий перезапуск
         (не частіше ніж раз на 30 с, щоб не зациклитись) */
      const late = !!(cloudOn && CL.active() && r && heavy(r.changed)); let last = 0;
      if (late) {
        try { last = +sessionStorage.getItem("ordo.bootReload") || 0; } catch (e) {}
        if (Math.abs(Date.now() - last) > 30e3) { try { sessionStorage.setItem("ordo.bootReload", String(Date.now())); } catch (e) {} location.reload(); return; }
      }
      if (CL && !CL.active() && !LS.get("ordo.k.cloud.init", 0) && !LS.get("ordo.k.localOnly", 0)) { cloudGate(data); return; }
      if (late) { reloadPending = true; guardWrites(); setTimeout(reloadWhenCalm, 30e3); }      // щойно перезапускались, а прийшло ще: модулі мають старе — їхні записи зливаємо, перезапуск трохи згодом
      start(data); setTimeout(() => syncNow("now"), 20e3);      // резервна копія — у фоні, коли корабель уже відкритий
      if (!(CL && (CL.active() || (CL.linked && CL.linked()))) && LS.get("ordo.k.cloudAsk", "") !== day()) setTimeout(() => { LS.set("ordo.k.cloudAsk", day()); openVault(); }, 2600);   // ще не увійшов у базу — раз на день нагадати
      return;
    }
    stepToken(vault);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
})();
