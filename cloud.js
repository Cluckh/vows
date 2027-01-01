/* ============================================================================
   ORDO_CLOUD — синхронізація через базу Supabase (з 19.11.2026).
   Модулі корабля й далі працюють із localStorage; тут кожен ключ даних розкладається на дрібні записи
   (справа дня, запис книги досвіду, квест, ціль, рух кредитів…) і кожен змінений запис за ~0,5 с їде в таблицю docs.
   Інші пристрої отримують його живою підпискою (realtime) — без опитувань і без злиття цілих знімків.
   «Один показ»: claim(key) — атомарний запис у таблицю claims; перший пристрій виграє, решта бачить «уже показано».
   Приватність — гібрид: числа й стани відкрито під акаунтом власника (захист рядків RLS), а тексти доповідей,
   нічної варти, імена Заглушених і коментарі шифруються ключем корабля (той самий, що й увесь вміст) ще на пристрої.
   ========================================================================== */
(function () {
  "use strict";
  const URL0 = "https://auqvqwgmywrlnrqjgpht.supabase.co";
  const KEY0 = "sb_publishable_KQnzz5cbLPRjNGg3lmkntA_e-MGXtzL";
  const rawSet = Storage.prototype.setItem, rawGet = Storage.prototype.getItem, rawDel = Storage.prototype.removeItem;   // до перехоплень boot.js
  const get = (k, f) => { try { const v = rawGet.call(localStorage, k); return v == null ? f : JSON.parse(v); } catch (e) { return f; } };
  const put = (k, v) => { save(k, JSON.stringify(v)); };
  /* 24.12.2026: памʼять браузера скінченна (iPhone — 5 МБ, кирилиця по 2 байти на знак; з темпом грудня це літо 2027). Раніше запис, що не вліз, мовчки зникав.
     Тепер: спершу геть кеші, які база віддасть знову; не вистачило — розділ живе в памʼяті вкладки (over) і так само їде в базу, а пілот бачить попередження.
     sessionStorage — щоб перезапуск сторінки не повернув старе; full = 0 — після закриття повна звірка принесе свіже з бази */
  const CACHES = ["ordo.k.trainer", "ordo.k.binance", "ordo.k.bank", "ordo.k.drop", "ordo.k.breaks", "ordo.k.poker", "ordo.k.health"];
  const over = new Map(); try { for (const [k, v] of JSON.parse(rawGet.call(sessionStorage, "ordo.over") || "[]")) over.set(k, v); } catch (e) {}
  const read = (k) => (over.has(k) ? over.get(k) : rawGet.call(localStorage, k));
  const keep = () => { try { if (over.size) rawSet.call(sessionStorage, "ordo.over", JSON.stringify([...over])); else rawDel.call(sessionStorage, "ordo.over"); } catch (e) {} };
  const drop = (k) => { if (over.delete(k)) keep(); rawDel.call(localStorage, k); };
  let lens = false;
  function overlay() { if (lens) return; lens = true; Storage.prototype.getItem = function (k) { return this === localStorage && over.has(k) ? over.get(k) : rawGet.call(this, k); }; }
  if (over.size) overlay();
  /* true — запис на диску */
  function save(k, str) {
    for (let i = -1; i < CACHES.length; i++) {
      if (i >= 0) { if (CACHES[i] === k || rawGet.call(localStorage, CACHES[i]) == null) continue; rawDel.call(localStorage, CACHES[i]); }
      try { rawSet.call(localStorage, k, str); if (over.delete(k)) keep(); return true; } catch (e) {}
    }
    if (DATA_KEY(k)) { over.set(k, str); overlay(); keep(); try { rawSet.call(localStorage, "ordo.k.cloud.full", "0"); } catch (e) {} full(); }
    return false;
  }
  let told = false;
  function full() {
    if (told) return; told = true;
    const show = () => { const el = document.createElement("div"); el.className = "vt-full"; el.setAttribute("role", "alert");
      el.style.cssText = "position:fixed;left:12px;right:12px;bottom:calc(84px + env(safe-area-inset-bottom));z-index:400;max-width:460px;margin:auto;padding:14px 16px;border-radius:14px;background:#2a1512;border:1px solid #c8553d;color:#ffe9e2;font-size:14px;line-height:1.45";
      el.textContent = "Памʼять застосунку на цьому пристрої скінчилась. Нове зберігається лише в базі: не закривай застосунок без інтернету й скажи Claude — він звільнить місце."; el.addEventListener("click", () => el.remove()); document.body.appendChild(el); };
    if (document.body) show(); else document.addEventListener("DOMContentLoaded", show);
  }
  /* скільки зайнято, у байтах, як рахує iPhone (рядок із кирилицею — 2 байти на знак) */
  function used() { let n = 0; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i), v = rawGet.call(localStorage, k) || ""; n += k.length + v.length * (/[^\x00-\xff]/.test(v) ? 2 : 1); } return n; }
  const LOCAL_ONLY = ["ordo.statsMode", "ordo.ver", "ordo.sound", "ordo.music"];
  const DATA_KEY = (k) => k.startsWith("ordo.") && !k.startsWith("ordo.k.") && !k.startsWith("ordo.bk.") && !LOCAL_ONLY.includes(k);
  /* стан даних на мить завантаження сторінки (до того, як модулі щось записали): 23.11 — телефон уранці стартував, поки вхід у базу ще
     не встиг (> 6 с), і все записане в ці секунди («ритуал сьогодні пройдено») база так і не отримала — бо при вході порівнювали з уже зміненим */
  const BOOT = {}; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith("ordo.") && !k.startsWith("ordo.k.") && !k.startsWith("ordo.bk.")) BOOT[k] = read(k); } } catch (e) {}
  const dev = () => { let d = get("ordo.k.dev", ""); if (!d) { d = Math.random().toString(36).slice(2, 12); put("ordo.k.dev", d); } return d; };

  /* ----------------------------------------------------- розкладання на записи
     число — скільки рівнів словника розкладати в окремі записи; "id" — масив обʼєктів за полем id (порядок у _o);
     "period" — цілі: період → метадані + кожна ціль окремо. Усе, чого нема в схемі, — один запис на поле */
  const SPLIT = {
    "ordo.day": { tasks: 1, log: 2, wake: 1, sleep: 1, night: 1, journal: 1, ev: 1, mom: 1, lt: 1, heard: 1, arch: 1, pick: 1, sky: 1, loh: 1, ban: 1, hFix: 2 },     // hFix (14.12.2026) — ручні правки показників доби: день → показник
    "ordo.quests": { list: "id", clock: 1, tdone: 1 },
    "ordo.xp": { e: 1 },
    "ordo.gold": { out: 1, inc: 1, bon: 1, proc: 1, tk: 1, use: 1, wk: 1, uns: 1, own: 1, elix: 1, eql: 1 },
    "ordo.goals": { y: "period", m: "period", gone: 1 },
    "ordo.exiles": { list: 1 },
    "ordo.books": { list: 1, log: 2 },
    "ordo.lib": { games: 1, books: 1, watch: 1 },
    "ordo.arm": { ex: 1 },
    "ordo.gym": { log: 1, w: 1, cd: 1 },
    "ordo.bank": { seen: 1 },
    "ordo.pledge": { list: 1 },
    "ordo.crew": { log: 1, flags: 1 },
    "ordo.scn": { seen: 1, trail: 1 },          // 1.01.2027: стан 3D-сцен (story.js ORDO_SCN)
    "ordo.log": "list", "ordo.logdel": "set", "ordo.roll": "list", "ordo.fin": { jar: 1, cash: 1, nw: 1, ops: 1 },   // cash, nw — 15.12.2026: ручні рахунки й знімок net worth; ops — 17.12.2026: ручні операції
    "ordo.calls": 1, "ordo.starts": 1, "ordo.best": 1, "ordo.ach": 1, "ordo.spent": 1
  };
  /* 9.12.2026: ключі, що раніше лежали в базі одним записом. ordo.crew (стосунки з екіпажем) — два пристрої затирали один одному схвалення й прапорці */
  const LEGACY = ["ordo.crew"];
  const enc = (s) => encodeURIComponent(String(s)).replace(/\./g, "%2E");
  const dec = (s) => decodeURIComponent(s);
  const plain = (v) => v && typeof v === "object" && !Array.isArray(v);
  const logId = (e) => [e.k, e.v, e.d, e.ts, e.gid || ""].join("|");
  function flatten(key, str) {
    const out = new Map(); let v; try { v = JSON.parse(str); } catch (e) { out.set(key, { $raw: str }); return out; }     // не JSON — як є
    const sp = SPLIT[key];
    const down = (p, val, n) => { if (n <= 0 || !plain(val)) { out.set(p, val); return; } out.set(p + "/~", 1); for (const k in val) down(p + "/" + enc(k), val[k], n - 1); };
    if (sp === "list" && Array.isArray(v)) { out.set(key + "/~", "list"); v.forEach((x, i) => out.set(key + "/" + enc(plain(x) ? logId(x) : String(x)), plain(x) ? Object.assign({}, x, { _o: i }) : x)); return out; }
    if (sp === "set" && Array.isArray(v)) { out.set(key + "/~", "set"); v.forEach((x) => out.set(key + "/" + enc(x), 1)); return out; }
    if (typeof sp === "number") { down(key, v, sp); return out; }
    if (!plain(sp) || !plain(v)) { out.set(key, v); return out; }
    out.set(key + "/~", 1);
    for (const f in v) {
      const r = sp[f], p = key + "/" + enc(f), val = v[f];
      if (r === "id" && Array.isArray(val)) { out.set(p + "/~", "id"); val.forEach((x, i) => { if (plain(x) && x.id != null) out.set(p + "/" + enc(x.id), Object.assign({}, x, { _o: i })); }); }
      else if (r === "period" && plain(val)) {
        out.set(p + "/~", 1);
        for (const per in val) { const P = val[per], pp = p + "/" + enc(per);
          if (!plain(P)) { out.set(pp, P); continue; }
          const meta = Object.assign({}, P); delete meta.items; out.set(pp + "/meta", meta);
          (Array.isArray(P.items) ? P.items : []).forEach((x, i) => { if (plain(x) && x.id != null) out.set(pp + "/i/" + enc(x.id), Object.assign({}, x, { _o: i })); }); }
      }
      else if (typeof r === "number") down(p, val, r);
      else out.set(p, val);
    }
    return out;
  }
  function unflatten(key, map) {
    const sp = SPLIT[key], rows = [...map.entries()].filter(([p]) => p.startsWith(key + "/")).map(([p, v]) => [p.slice(key.length + 1).split("/").map(dec), v]);
    const whole = () => { const v = map.get(key); return plain(v) && typeof v.$raw === "string" ? v.$raw : JSON.stringify(v); };
    if (map.has(key) && !rows.length) return whole();
    /* 9.12.2026: ключ, що перейшов з одного запису на дрібні (LEGACY), може ще мати старий цілий запис поруч (пристрій зі старою версією):
       обʼєднуємо — з цілого беремо те, чого нема серед дрібних; дрібні сильніші. Інакше цілий просто ігноруємо */
    if (map.has(key) && LEGACY.includes(key)) { const m2 = new Map(); for (const [p, v] of flatten(key, whole())) if (p !== key) m2.set(p, v); for (const [p, v] of map) if (p !== key) m2.set(p, v); return unflatten(key, m2); }
    if (!rows.length) return null;
    const marker = map.get(key + "/~");
    if (marker === "list") return JSON.stringify(rows.filter(([s]) => s[0] !== "~").map(([, v]) => v).sort((a, b) => (a && a._o) - (b && b._o) || (a.ts || 0) - (b.ts || 0)).map((x) => { if (plain(x)) { const y = Object.assign({}, x); delete y._o; return y; } return x; }));
    if (marker === "set") return JSON.stringify(rows.filter(([s]) => s[0] !== "~").map(([s]) => s[0]));
    const root = {};
    const setAt = (o, segs, v) => { let c = o; for (let i = 0; i < segs.length - 1; i++) { if (!plain(c[segs[i]])) c[segs[i]] = {}; c = c[segs[i]]; } c[segs[segs.length - 1]] = v; };
    const ensure = (o, segs) => { let c = o; for (const s of segs) { if (!plain(c[s])) c[s] = {}; c = c[s]; } };
    const lists = {}, periods = {};
    for (const [s, v] of rows) {
      if (s[s.length - 1] === "~") { if (s.length > 1) { const f = s[0], r = plain(sp) ? sp[f] : null; if (r === "id") lists[f] = lists[f] || []; else ensure(root, s.slice(0, -1)); } continue; }
      const f = s[0], r = plain(sp) ? sp[f] : null;
      if (r === "id") { (lists[f] = lists[f] || []).push(v); continue; }
      if (r === "period" && s.length >= 3) { const per = s[1], P = (periods[f] = periods[f] || {})[per] = periods[f][per] || { meta: null, items: [] }; if (s[2] === "meta") P.meta = v; else if (s[2] === "i") P.items.push(v); continue; }
      setAt(root, s, v);
    }
    for (const f in lists) root[f] = lists[f].filter(plain).sort((a, b) => (a._o || 0) - (b._o || 0)).map((x) => { const y = Object.assign({}, x); delete y._o; return y; });
    for (const f in periods) { root[f] = root[f] && plain(root[f]) ? root[f] : {}; for (const per in periods[f]) { const P = periods[f][per];
      root[f][per] = Object.assign({}, P.meta || {}, { items: P.items.filter(plain).sort((a, b) => (a._o || 0) - (b._o || 0)).map((x) => { const y = Object.assign({}, x); delete y._o; return y; }) }); } }
    return JSON.stringify(root);
  }

  /* ----------------------------------------------------- шифрування текстів (гібрид) */
  const SENS = [[/^ordo\.day\/journal\/[^/]+$/, ["text"]], [/^ordo\.day\/night\/[^/]+$/, ["text", "topic", "dealt"]], [/^ordo\.exiles\/list\/[^/]+$/, ["n"]],
    [/^ordo\.lib\/(games|books|watch)\/[^/]+$/, ["cm"]], [/^ordo\.books\/list\/[^/]+$/, ["cm"]]];
  let ckey = null;
  const b64 = (u8) => { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
  async function key() { if (ckey) return ckey; const raw = get("ordo.k.content", null); if (!raw) return null; ckey = await crypto.subtle.importKey("raw", unb64(raw), "AES-GCM", false, ["encrypt", "decrypt"]); return ckey; }
  async function sealVal(path, v) {
    const r = SENS.find(([re]) => re.test(path)); if (!r || !plain(v)) return v; const k = await key(); if (!k) return v;
    const o = Object.assign({}, v);
    for (const f of r[1]) if (typeof o[f] === "string" && o[f]) { const iv = crypto.getRandomValues(new Uint8Array(12)); const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, k, new TextEncoder().encode(o[f]))); o[f] = { $e: b64(iv) + "." + b64(ct) }; }
    return o;
  }
  async function openVal(v) {
    if (!plain(v)) return v; let k = null, o = v;
    for (const f in v) if (plain(v[f]) && typeof v[f].$e === "string") {
      k = k || await key(); if (!k) continue; if (o === v) o = Object.assign({}, v);
      try { const [iv, ct] = v[f].$e.split("."); o[f] = new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(iv) }, k, unb64(ct))); } catch (e) { o[f] = ""; }
    }
    return o;
  }

  /* ----------------------------------------------------- стан синку */
  let sb = null, user = null, active = false, chan = null, status = "off", lastErr = "";
  const cache = {};                                  // ключ → Map(шлях → значення), яке вже є на сервері (чи щойно туди поїхало)
  const pend = new Map(get("ordo.k.cloud.pend", []));        // шлях → { v, del, at, b } — ще не дійшло (офлайн, помилка); at — коли змінено, b — яким було в базі до зміни
  const savePend = () => put("ordo.k.cloud.pend", [...pend.entries()]);
  const canon = (x) => JSON.stringify(x, (k, v) => (plain(v) ? Object.keys(v).sort().reduce((o, kk) => { o[kk] = v[kk]; return o; }, {}) : v));
  const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b) || (plain(a) && plain(b) && canon(a) === canon(b));     // база (jsonb) міняє порядок полів — це не зміна
  /* 22.12.2026 (ревʼю): хто новіший, коли відповідь бази й власна відправка розминулись у дорозі.
     sentAt — коли база підтвердила власний запис (дозапит, що почався раніше, міг прочитати ще старе — таким рядкам не віримо);
     farTs — мітка бази останнього чужого рядка, застосованого тут (старіший за нього — запізнілий, не беремо) */
  const sentAt = new Map(), farTs = new Map(), ms = (t) => Date.parse(t) || 0;
  /* ready — уміст бази вже звірено з тим, що на пристрої. До того нічого не відправляємо: недочекана перша звірка (слабкий інтернет)
     інакше послала б у базу початковий порожній стан поверх справжнього */
  let ready = false, mergeFn = null;
  /* 24.12.2026: gap — пристрій міг проґавити чужі зміни (старт без мережі, сон, обірвана підписка, невдалий запит): перед відправкою спершу дозапит.
     beat — биття раз на 20 с; спізнилось більш як на 2 хв — сторінка спала. okAt — коли база востаннє відповіла на дозапит */
  let gap = false, okAt = 0, beat = Date.now();
  const slept = () => { if (Date.now() - beat > 120e3) gap = true; return gap; };
  /* відповідь бази чекаємо не довше ms: після сну чи в метро запит може висіти без кінця, а з ним — і вся черга */
  const lim = (q, ms) => { const c = new AbortController(); let t = 0; return Promise.race([q.abortSignal(c.signal), new Promise((_, no) => { t = setTimeout(() => { c.abort(); no(new Error("база не відповідає")); }, ms); })]).finally(() => clearTimeout(t)); };
  let lastTs = get("ordo.k.cloud.ts", "");
  const keyOf = (p) => p.split("/")[0];
  const emit = (keys) => { try { window.dispatchEvent(new CustomEvent("ordo-cloud", { detail: { keys } })); } catch (e) {} };

  function client() {
    if (sb) return sb; if (!window.supabase || !window.supabase.createClient) return null;
    sb = window.supabase.createClient(URL0, KEY0, { auth: { persistSession: true, autoRefreshToken: true, storageKey: "ordo.k.sbauth", detectSessionInUrl: true }, realtime: { params: { eventsPerSecond: 20 } } });
    return sb;
  }
  function localKeys() { const ks = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (DATA_KEY(k)) ks.push(k); } over.forEach((v, k) => { if (!ks.includes(k)) ks.push(k); }); return ks; }

  /* локальна зміна ключа → різниця з тим, що вже на сервері → черга відправки */
  const dirty = new Set(); let dirtyT = 0, gapT = 0, sending = false;
  function onSet(k) { if (!(active || ready) || !DATA_KEY(k)) return; slept(); dirty.add(k); clearTimeout(dirtyT); dirtyT = setTimeout(sendDirty, 350); }
  function diffKey(k) {
    const str = read(k), now = str == null ? new Map() : flatten(k, str), old = cache[k] || new Map();
    const was = (p) => { const x = pend.get(p); return x && !sending ? (x.at ? { at: Date.now(), b: x.b } : {}) : { at: Date.now(), b: old.get(p) }; };
    for (const [p, v] of now) if (!old.has(p) || !eq(old.get(p), v)) { pend.set(p, Object.assign({ v }, was(p))); farTs.delete(p); }
    for (const [p] of old) if (!now.has(p)) { pend.set(p, Object.assign({ del: true }, was(p))); farTs.delete(p); }
    cache[k] = now;
  }
  /* незаписані зміни → черга на диску; синхронно, тож встигає й тоді, коли застосунок саме згортають чи перезапускають */
  function stash() { if (!ready || !dirty.size) return; [...dirty].forEach((k) => diffKey(k)); dirty.clear(); savePend(); }
  async function sendDirty(now) {
    if (!ready) return;
    stash();
    if (!active) return;
    if (sending) { clearTimeout(dirtyT); dirtyT = setTimeout(sendDirty, 300); return; }
    if (!pend.size) return;
    if (gap && now !== true) { await catchUp(); if (gap) { status = "err"; lastErr = "нема звʼязку"; clearTimeout(gapT); gapT = setTimeout(sendDirty, 15000); emit([]); return; } if (sending || !pend.size) return sendDirty(); }     // база не відповіла — черга чекає на диску
    sending = true; status = "saving"; emit([]);
    try {
      const items = [...pend.entries()], d = dev();
      for (let i = 0; i < items.length; i += 400) {
        const part = items.slice(i, i + 400);
        const rows = await Promise.all(part.map(async ([p, x]) => ({ user_id: user.id, path: p, val: x.del ? null : await sealVal(p, x.v), del: !!x.del, dev: d })));
        const { error } = await lim(sb.from("docs").upsert(rows, { onConflict: "user_id,path", returning: "minimal" }), 30e3);
        if (error) throw error;
        const at = Date.now(); part.forEach(([p, x]) => { sentAt.set(p, at); if (pend.get(p) === x) pend.delete(p); });
      }
      savePend(); status = "ok"; lastErr = "";
    } catch (e) { gap = true; status = "err"; lastErr = (e && e.message) || String(e); setTimeout(() => onSet("ordo.day"), 15000); }
    finally { sending = false; emit([]); }
  }

  /* 24.12.2026: ту саму справу змінено і тут (ще не відправлено), і деінде. Чия сильніша — за тими самими правилами, що й злиття (boot.js mergeData:
     новіша відмітка, справжня сильніша за автоперенесення, найраніший підйом…); де правила нема — пізніша за часом.
     Чужий рядок, від якого ця зміна й почалась (x.b), — не розбіжність: своя сильніша, як і завжди */
  function beats(r, theirs) {
    const x = pend.get(r.path); if (!x || !x.at || sending) return false;
    if (r.del ? x.b === undefined : x.b !== undefined && eq(x.b, theirs)) return false;
    const late = ms(r.ts) > x.at; if (r.del || x.del || !mergeFn) return late;
    const k = keyOf(r.path), list = cache[k] && cache[k].get(k + "/~"), one = (v) => ({ [k]: unflatten(k, new Map(k === r.path ? [[k, v]] : [[k + "/~", list || 1], [r.path, v]])) });
    const bare = (v) => { if (!plain(v)) return v; const o = Object.assign({}, v); delete o._o; return o; }, pick = (a, b) => bare(flatten(k, mergeFn(one(a), one(b))[k]).get(r.path));
    try { const a = pick(theirs, x.v), b = pick(x.v, theirs); return eq(a, b) ? eq(a, bare(theirs)) : late; } catch (e) { return late; }
  }
  /* записи з сервера → localStorage (без перехоплень) → подія для застосунку */
  /* t0 — коли почався дозапит (для живої підписки — нема); heal — диск міг лишитись зі старим (не влізло), тож віримо базі й у власних записах */
  async function applyRows(rows, t0, heal) {
    if (!ready) return [];                                     // перша звірка ще йде — вона візьме все сама
    const touched = new Set(), d = dev(), vals = new Map();
    for (const r of rows) if (!r.del) vals.set(r, await openVal(r.val));
    /* звідси й до кінця — без await: щойно зроблена тут зміна (ще не в черзі) спершу стає в чергу, інакше чужий рядок того самого ключа її стер би */
    const ks = new Set(rows.map((r) => keyOf(r.path))); let own = false;
    [...dirty].forEach((k) => { if (ks.has(k)) { diffKey(k); dirty.delete(k); own = true; } });
    if (own) { savePend(); clearTimeout(dirtyT); dirtyT = setTimeout(sendDirty, 350); }
    let lost = false;
    for (const r of rows) {
      if (r.ts && r.ts > lastTs) lastTs = r.ts;
      if (t0 && sentAt.get(r.path) >= t0) continue;            // своє дійшло, поки дозапит був у дорозі, — у відповіді ще могло бути старе
      if (pend.has(r.path)) {
        if (r.dev === d || !beats(r, vals.get(r))) continue;   // своя ще не відправлена зміна сильніша
        const x = pend.get(r.path); pend.delete(r.path); lost = true;
        if (x.v && x.v.auto && x.v.to) {                       // відпало автоперенесення (справу вже зроблено деінде) — відпадає і його слід на новому дні
          const q = r.path.replace(/[^/]+(\/[^/]+)$/, x.v.to + "$1"), y = pend.get(q), m = cache[keyOf(q)];
          if (y && y.b === undefined && y.v && y.v.from && !y.v.st && m) { pend.delete(q); m.delete(q); touched.add(keyOf(q)); }
        }
      }
      const far = farTs.get(r.path);
      if (r.dev === d && !heal) { if (!far || ms(r.ts) <= ms(far)) continue; farTs.delete(r.path); }      // власний запис, що повернувся з бази: він уже тут (крім випадку, коли його перекрив запізнілий чужий)
      else { if (far && ms(r.ts) < ms(far)) continue; if (r.ts) farTs.set(r.path, r.ts); }
      const k = keyOf(r.path); if (!DATA_KEY(k)) continue;
      const m = cache[k] || (cache[k] = new Map());
      if (r.del) { if (m.has(r.path)) { m.delete(r.path); touched.add(k); } continue; }
      const v = vals.get(r);
      if (!m.has(r.path) || !eq(m.get(r.path), v)) { m.set(r.path, v); touched.add(k); }
    }
    put("ordo.k.cloud.ts", lastTs); if (lost) savePend();
    const changed = [];
    for (const k of touched) {
      const s = unflatten(k, cache[k]), cur = read(k);
      if (s == null) { if (cur != null) { drop(k); changed.push(k); } continue; }
      let same = s === cur; if (!same && cur != null) { try { same = canon(JSON.parse(s)) === canon(JSON.parse(cur)); } catch (e) {} }     // той самий зміст в іншому порядку полів — не зміна
      if (!same) { save(k, s); changed.push(k); }
    }
    if (changed.length) emit(changed);
    return changed;
  }
  async function pullSince(ts) {
    const all = [];
    for (let from = 0; ; from += 1000) {
      let q = sb.from("docs").select("path,val,del,ts,dev").order("ts", { ascending: true }).order("path", { ascending: true }).range(from, from + 999);
      if (ts) q = q.gt("ts", ts);
      const { data, error } = await lim(q, 30e3); if (error) throw error;
      all.push(...data); if (data.length < 1000) break;
    }
    return all;
  }
  /* 24.11.2026: курсор «новіші за lastTs» пропускав записи, що закомітились пізніше за свою мітку часу (сервер банку ставить ts
     на старті операції, а комітить за кілька секунд — тим часом пристрій уже бачив новіший запис з телефона). Так комп
     «не побачив» виведення 100 кредитів й показував на 100 більше. Тепер: (1) кожен дозапит бере з перекриттям 10 хв
     (повтори безпечні — applyRows порівнює значення); (2) раз на добу — повна звірка з базою, вона й лікує вже пропущене */
  const OVERLAP = 10 * 60e3, FULL_EVERY = 24 * 3600e3;
  const since = () => { const t = Date.parse(lastTs); return lastTs && t ? new Date(t - OVERLAP).toISOString() : lastTs; };
  let fullAt = 0; const fullDone = () => { fullAt = Date.now(); put("ordo.k.cloud.full", over.size ? 0 : fullAt); };      // щось не влізло на диск — наступний запуск знову звірить усе
  const fullDue = () => Math.abs(Date.now() - (fullAt || get("ordo.k.cloud.full", 0))) > FULL_EVERY;     // годинник пристрою міг стрибнути й назад
  const fine = () => { gap = false; okAt = beat = Date.now(); if (status === "err" && !pend.size) { status = "ok"; lastErr = ""; } if (pend.size && !sending) { clearTimeout(gapT); gapT = setTimeout(sendDirty, 350); } };
  let catching = null, caughtAt = 0;
  function catchUp() {
    if (!active) return linked() ? connect().then((r) => r.changed || [], () => []) : Promise.resolve([]);
    if (catching) return catching;
    if (!ready) { catching = firstPass().then((ch) => { status = "ok"; fine(); if (ch.length) emit(ch); return ch; }).catch(() => []).finally(() => { catching = null; caughtAt = Date.now(); }); return catching; }     // перша звірка не вдалась — ще раз
    const full = fullDue(), heal = full && !fullAt && !get("ordo.k.cloud.full", 0), t0 = Date.now();
    catching = pullSince(full ? "" : since()).then(async (rows) => { const ch = await applyRows(rows, t0, heal); fine(); if (full) fullDone(); return ch; })
      .catch(() => { gap = true; return []; }).finally(() => { catching = null; caughtAt = Date.now(); });
    return catching;
  }
  /* дочекатися свіжого з бази, але не довше t: перед перенесенням справ і підсумком дня після сну чи ночі (без мережі чи входу — одразу далі) */
  async function sync(t) {
    const t0 = Date.now(), left = () => t - (Date.now() - t0), nap = (n) => new Promise((ok) => setTimeout(ok, Math.max(0, Math.min(n, left()))));
    while (linked() && navigator.onLine !== false && left() > 0) { await Promise.race([catchUp(), nap(t)]); if (okAt >= t0) return true; await nap(500); }
    return false;
  }

  /* перший вхід пристрою: що на сервері + що тут → злиття за правилами boot.js (mergeData) → обидва боки однакові */
  async function firstSync(mergeData) {
    const rows = await pullSince(""), byKey = {}; gap = false;
    for (const [p, x] of pend) if (!x.del) pend.delete(p);     // своє невідправлене — уже в даних пристрою; у черзі воно могло застаріти (був вихід із бази)
    for (const r of rows) { if (r.ts > lastTs) lastTs = r.ts; if (r.del || pend.has(r.path)) continue; const k = keyOf(r.path); (byKey[k] = byKey[k] || new Map()).set(r.path, await openVal(r.val)); }
    const server = {}; for (const k in byKey) { const s = unflatten(k, byKey[k]); if (s != null) server[k] = s; }
    const local = {}; localKeys().forEach((k) => { local[k] = read(k); });
    const merged = Object.keys(server).length ? (mergeData ? mergeData(server, local) : Object.assign({}, local, server)) : local;
    for (const k in byKey) cache[k] = byKey[k];
    const changed = [];
    for (const k of new Set(Object.keys(merged).concat(Object.keys(local)))) {
      if (!DATA_KEY(k)) continue;
      const v = merged[k]; if (v == null) continue;
      if (v !== local[k]) { save(k, v); changed.push(k); }
      dirty.add(k);
    }
    put("ordo.k.cloud.ts", lastTs); put("ordo.k.cloud.init", Date.now());
    ready = true; await sendDirty(true);
    return changed;
  }
  /* дані на пристрої щойно замінено копією (Сховище → відновити): база має стати такою самою, а не повернути попереднє.
     Порівнюємо з базою й відправляємо різницю. Ключ, якого в копії нема зовсім (копія старша за цей розділ застосунку), лишається з бази, а не стирається */
  async function pushSync() {
    const rows = await pullSince(""), byKey = {};
    for (const r of rows) { if (r.ts > lastTs) lastTs = r.ts; if (r.del) continue; const k = keyOf(r.path); if (DATA_KEY(k)) (byKey[k] = byKey[k] || new Map()).set(r.path, await openVal(r.val)); }
    pend.clear(); dirty.clear(); gap = false; const changed = [];
    new Set(localKeys().concat(Object.keys(byKey))).forEach((k) => {
      cache[k] = byKey[k] || new Map();
      if (read(k) != null) { diffKey(k); return; }
      const s = unflatten(k, cache[k]); if (s != null) { save(k, s); changed.push(k); }
    });
    savePend(); put("ordo.k.cloud.ts", lastTs); fullDone(); put("ordo.k.cloud.init", Date.now()); put("ordo.k.cloud.push", 0);
    ready = true; await sendDirty(true);
    return changed;
  }
  const firstPass = () => (get("ordo.k.cloud.push", 0) ? pushSync() : firstSync(mergeFn));

  /* перший вхід версії з дрібними записами: відправити ВСЕ своє (upsert лише додає — обʼєднання з іншими пристроями, нічого не губиться)
     і прибрати старий цілий запис. Позначка — після успішної відправки (не вийшло — спробуємо на наступному запуску) */
  function migrate() {
    const todo = LEGACY.filter((k) => !get("ordo.k.cloud.mig." + k, 0) && rawGet.call(localStorage, k) != null);
    if (!todo.length) return;
    todo.forEach((k) => { cache[k] = new Map([[k, 1]]); dirty.add(k); });
    sendDirty().then(() => { if (status === "ok" && ![...pend.keys()].some((p) => todo.includes(keyOf(p)))) todo.forEach((k) => put("ordo.k.cloud.mig." + k, Date.now())); });
  }
  function subscribe() {
    if (chan) { try { sb.removeChannel(chan); } catch (e) {} chan = null; }
    chan = sb.channel("docs-" + user.id).on("postgres_changes", { event: "*", schema: "public", table: "docs", filter: `user_id=eq.${user.id}` }, (m) => {
      const r = m.new && m.new.path ? m.new : null; if (r) applyRows([r]);
    }).on("postgres_changes", { event: "*", schema: "public", table: "srv", filter: `user_id=eq.${user.id}` }, (m) => {
      const r = m.new && m.new.k ? m.new : null; if (r) srvEmit(r.k, r.val, r.ts);
    }).subscribe((st) => { if (st !== "SUBSCRIBED") gap = true; else { catchUp(); Object.keys(srvL).forEach((k) => srvGet(k).then((v) => { if (v != null) srvEmit(k, v, null); })); } });
  }

  /* ----------------------------------------------------- вхід */
  async function session() { const c = client(); if (!c) return null; try { const { data } = await Promise.race([c.auth.getSession(), new Promise((ok) => setTimeout(() => ok({}), 40e3))]); return data && data.session; } catch (e) { return null; } }
  /* дочекатися входу в базу (не довше ms): ритуал і сцени питають «чи вже показано на іншому пристрої» лише після нього */
  let initP = null;
  const whenReady = (ms) => Promise.race([navigator.onLine === false ? null : initP || null, new Promise((r) => setTimeout(r, ms || 8000))]).then(() => active);
  /* цей пристрій увійшов у базу, навіть якщо звʼязку зараз нема (вхід лежить на пристрої; відкликаний — бібліотека стирає сама) */
  const linked = () => active || !!((get("ordo.k.cloud.init", 0) || get("ordo.k.cloud.push", 0)) && rawGet.call(localStorage, "ordo.k.sbauth"));
  function init(mergeData) { initP = initReal(mergeData); return initP; }
  async function initReal(mergeData) {
    mergeFn = mergeData;
    /* 24.12.2026: облік змін починається одразу, ще до звʼязку. Раніше корабель, відкритий без мережі, до кінця сторінки жив поза базою, а наступний
       запуск вважав зроблене за «те, що було на старті», — відмітки до бази не доходили ніколи. Порівнюємо з тим, що було на старті, а не з уже зміненим.
       Новий чи щойно відновлений з копії пристрій сюди не йде: йому спершу повна звірка (firstPass) */
    if (get("ordo.k.cloud.init", 0) && !get("ordo.k.cloud.push", 0)) {
      localKeys().forEach((k) => { const b = Object.prototype.hasOwnProperty.call(BOOT, k) ? BOOT[k] : null; cache[k] = b == null ? new Map() : flatten(k, b); if (read(k) !== b) diffKey(k); });
      if (pend.size) savePend(); ready = gap = true;
    }
    document.addEventListener("visibilitychange", () => { if (!document.hidden) { slept(); catchUp(); } else sendDirty(); });
    window.addEventListener("pagehide", stash);
    window.addEventListener("online", () => { catchUp(); sendDirty(); });
    window.addEventListener("offline", () => { gap = true; });
    setInterval(() => { const z = slept(); if (Date.now() - okAt > 20e3 && (z || !active) && !document.hidden) catchUp(); beat = Date.now(); }, 20e3);     // прокинулись чи досі без звʼязку — пробуємо знову
    return connect();
  }
  let linking = null;
  function connect() { if (!linking) linking = connect0().finally(() => { linking = null; }); return linking; }
  async function connect0() {
    if (active) return { active: true };
    if (navigator.onLine === false) return { active: false };
    const s = await session(); if (!s) { status = "out"; return { active: false }; }
    user = s.user; active = true; status = "sync";
    let changed = [];
    try {
      if (!ready) { changed = await firstPass(); fine(); if (changed.length) emit(changed); }
      else {
        const full = fullDue(), heal = full && !fullAt && !get("ordo.k.cloud.full", 0), t0 = Date.now(); changed = await applyRows(await pullSince(full ? "" : since()), t0, heal); fine(); if (full) fullDone();
        if (pend.size) sendDirty(); }
      status = "ok";
    } catch (e) { gap = true; status = "err"; lastErr = (e && e.message) || String(e); if (pend.size) { clearTimeout(gapT); gapT = setTimeout(sendDirty, 15000); } }
    migrate();
    /* 24.12.2026: без цього канал заходив у базу раніше за ключ входу, як незнайомець, і база відмовляла («invalid column for filter user_id»):
       живі зміни з іншого пристрою вмикались лише після першого оновлення ключа (до години) */
    try { await sb.realtime.setAuth(); } catch (e) {}
    subscribe();
    try { window.dispatchEvent(new Event("ordo-cloud-on")); } catch (e) {}      // 1.01.2027: звʼязок є — арти, що чекали на базу (gold.js)
    return { active: true, changed };
  }
  async function signIn(email, password) {
    const c = client(); if (!c) throw new Error("бібліотека бази не завантажилась");
    const { error } = await c.auth.signInWithPassword({ email, password }); if (error) throw error; return true;
  }
  async function signUp(email, password) {
    const c = client(); if (!c) throw new Error("бібліотека бази не завантажилась");
    const { data, error } = await c.auth.signUp({ email, password, options: { emailRedirectTo: "https://cluckh.github.io/vows/" } }); if (error) throw error;
    return !!(data && data.session);                      // false — чекаємо підтвердження з пошти
  }
  async function signOut() { const c = client(); if (c) await c.auth.signOut(); active = ready = false; status = "out"; put("ordo.k.cloud.init", 0); }

  /* ----------------------------------------------------- один показ */
  const won = get("ordo.k.claims", {});
  async function claim(k) {
    if (!active) return true;
    if (won[k] != null) return won[k];
    try {
      const r = await Promise.race([sb.rpc("claim", { k, d: dev() }), new Promise((res) => setTimeout(() => res({ timeout: 1 }), 2500))]);
      if (r.timeout || r.error) return true;                   // база не відповіла — показуємо (краще двічі, ніж ніколи)
      won[k] = !!r.data; const ks = Object.keys(won); if (ks.length > 600) ks.slice(0, ks.length - 600).forEach((x) => delete won[x]); put("ordo.k.claims", won);
      return won[k];
    } catch (e) { return true; }
  }

  /* 30.11.2026: велика одноразова сцена (вступ епохи, заставка етапу) — лише коли база точно відповіла «твоє»; не відповіла — null (спробуємо пізніше, а не покажемо вдруге) */
  async function claimStrict(k) {
    if (!active) return null;
    if (won[k] != null) return won[k];
    try {
      const r = await Promise.race([sb.rpc("claim", { k, d: dev() }), new Promise((res) => setTimeout(() => res({ timeout: 1 }), 4000))]);
      if (r.timeout || r.error) return null;
      won[k] = !!r.data; put("ordo.k.claims", won); return won[k];
    } catch (e) { return null; }
  }

  /* ------------------------------------- серверні дані (19.11.2026: замість файлів на GitHub)
     srv — те, що пишуть функції бази: health (журнал здоровʼя з iPhone), inbox (капсула вістей), push_state (що надіслав глашатай).
     Читати може лише власник; змінюються наживо (realtime) — srvOn(k, cb) кличе cb(val) щоразу. */
  const srvL = {};
  function srvEmit(k, val) { (srvL[k] || []).forEach((cb) => { try { cb(val); } catch (e) {} }); }
  async function srvGet(k) {
    if (!active) return null;
    try { const { data, error } = await sb.from("srv").select("val").eq("user_id", user.id).eq("k", k).maybeSingle(); return error || !data ? null : data.val; } catch (e) { return null; }
  }
  function srvOn(k, cb) { (srvL[k] = srvL[k] || []).push(cb); }
  /* функції бази (herald) — від імені власника */
  async function call(fn, body) {
    if (!active) return false;
    try { const { error } = await sb.functions.invoke(fn, { body: body || {} }); return !error; } catch (e) { return false; }
  }
  /* функції SQL (з 24.12.2026: trainer_stats, trainer_key, trainer_off); false — помилка чи нема звʼязку */
  async function rpc(fn, args) {
    if (!active) return false;
    try { const { data, error } = await sb.rpc(fn, args || {}); return error ? false : data; } catch (e) { return false; }
  }
  /* «Швидкі команди»: адреса й токен для подій з iPhone */
  async function ingestKey() {
    if (!active) return null;
    try { const { data } = await sb.from("ingest_keys").select("token").eq("user_id", user.id).maybeSingle(); return data ? { url: URL0 + "/functions/v1/ingest", token: data.token } : null; } catch (e) { return null; }
  }
  /* власний запис у srv — лише зведення для писаря (writer_state; так дозволяє політика бази) */
  async function srvSet(k, val) {
    if (!active) return false;
    try { const { error } = await sb.from("srv").upsert({ user_id: user.id, k, val, ts: new Date().toISOString() }, { onConflict: "user_id,k" }); return !error; } catch (e) { return false; }
  }
  /* адреса пушів пристрою (глашатай бази читає звідси) */
  async function pushSub(dev, row) {
    if (!active) return false;
    try { const { error } = await sb.from("push_subs").upsert(Object.assign({ user_id: user.id, dev, at: new Date().toISOString() }, row), { onConflict: "user_id,dev" }); return !error; } catch (e) { return false; }
  }

  /* арти (з 20.11.2026): Storage, бакет art, <user_id>/<name>; читає лише власник. null — такої картинки ще нема; undefined — не дійшли (мережа, вхід): спитати ще раз (1.01.2027) */
  async function artBlob(n) {
    if (!active) return undefined;
    try { const { data, error } = await sb.storage.from("art").download(`${user.id}/${n}`); if (!error) return data && data.size ? data : null;
      return error.status === 400 || error.status === 404 ? null : undefined; } catch (e) { return undefined; }
  }

  /* «Звірити з базою» (26.11.2026): пристрій стає точно таким, як база. Тягнемо все; кожен ключ даних збираємо з рядків бази;
     ще не відправлене (pend) лишаємо своє. Локальне, чого в базі нема, — геть (так зникають «зайві» записи, що лишились після збою) */
  async function resyncAll() {
    if (!active || !ready) return { ok: false };
    await sendDirty().catch(() => {});
    const t0 = Date.now(), rows = await pullSince(""), byKey = {};
    for (const r of rows) { if (r.ts > lastTs) lastTs = r.ts; if (r.del) continue; const k = keyOf(r.path); if (!DATA_KEY(k)) continue; (byKey[k] = byKey[k] || new Map()).set(r.path, await openVal(r.val)); }
    stash();                                                                 // зміни, зроблені, поки база відповідала, — теж своє
    const keys = new Set(Object.keys(byKey).concat(localKeys().filter(DATA_KEY)));
    let n = 0;
    for (const k of keys) {
      const m = byKey[k] || new Map();
      for (const [p, x] of pend) if (keyOf(p) === k) { if (x.del) m.delete(p); else m.set(p, x.v); }     // своє невідправлене — сильніше
      for (const [p, at] of sentAt) if (at >= t0 && keyOf(p) === k && !pend.has(p)) { const c = cache[k]; if (c && c.has(p)) m.set(p, c.get(p)); else m.delete(p); }     // і те, що дійшло вже після запиту
      const sv = m.size ? unflatten(k, m) : null, cur = read(k);
      if (sv == null) { if (cur != null && ![...pend.keys()].some((p) => keyOf(p) === k)) { drop(k); n++; } continue; }
      if (sv !== cur) { save(k, sv); n++; }
      cache[k] = m;
    }
    put("ordo.k.cloud.ts", lastTs); fullDone();
    return { ok: true, changed: n };
  }
  /* резервні копії бази (23.12.2026): щоночі їх робить функція backup → Storage `backup`/<user_id>/<день>.json, зашифровано ключем вмісту.
     backupRead → { ключ даних: рядок } — те саме, що лежить у localStorage; решту (заміна, відправка в базу) робить Сховище (boot.js restoreData) */
  async function backupList() {
    const { data, error } = await sb.storage.from("backup").list(user.id, { limit: 400, sortBy: { column: "name", order: "desc" } }); if (error) throw error;
    return data.map((f) => f.name.replace(/\.json$/, "")).filter((d) => /^\d{4}-\d\d-\d\d$/.test(d)).sort().reverse();
  }
  async function backupRead(day) {
    const { data, error } = await sb.storage.from("backup").download(`${user.id}/${day}.json`); if (error) throw error;
    return backupOpen(await data.text());
  }
  async function backupOpen(text) {
    const f = JSON.parse(text), k = await key(); if (f.ordo !== "db" || !k) throw new Error("не копія бази");
    const z = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(f.iv) }, k, unb64(f.ct));
    const pt = await new Response(new Blob([z]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
    const rows = JSON.parse(new TextDecoder().decode(pt)).docs; if (!Array.isArray(rows) || rows.length !== f.n.docs) throw new Error("копія пошкоджена");
    const byKey = {}, out = {};
    for (const r of rows) { const kk = keyOf(r.path); if (DATA_KEY(kk)) (byKey[kk] = byKey[kk] || new Map()).set(r.path, await openVal(r.val)); }
    for (const kk in byKey) { const s = unflatten(kk, byKey[kk]); if (s != null) out[kk] = s; }
    return out;
  }
  window.ORDO_CLOUD = {
    backupList, backupRead, backupOpen,
    artBlob, srvGet, srvSet, srvOn, call, rpc, ingestKey, pushSub,
    init, whenReady, linked, sync, save, used, signIn, signUp, signOut, claim, claimStrict, catchUp, onSet, flush: sendDirty, resyncAll, restored: () => put("ordo.k.cloud.push", 1),
    active: () => active, user: () => user && user.email, status: () => ({ status, err: lastErr, pend: pend.size, ts: lastTs, caughtAt }),
    _t: { flatten, unflatten, applyRows }
  };
})();
