/* ORDO — офлайн і миттєві оновлення.
   Стратегія: СПЕРШУ МЕРЕЖА в обхід HTTP-кешу (GitHub Pages тримає файли 10 хв),
   тож нова версія приходить одразу після деплою; кеш — запасний для офлайну.
   Версію бампати при кожній зміні (+1 до номера нижче): так телефон дізнається
   про оновлення й тихо перезавантажить додаток. */
const CACHE = "ordo-v451";
const SLOW = 4000;
let deaf = 0;                    // коли мережа востаннє промовчала: далі пів хвилини чекаємо недовго, інакше паузи складаються
const ASSETS = [
  "./", "./index.html", "./styles.css", "./desk.css", "./rules.js", "./app.js", "./hall.js", "./day.js", "./treasury.js", "./gold.js", "./arm.js", "./boot.js", "./story.js", "./panel.js", "./trainer.js", "./sb.js", "./cloud.js", "./vault.json",
  "./gate.js", "./gate.css", "./ship.html", "./ship.js", "./ship-world.js", "./ship-event.js", "./ship-sound.js", "./three.min.js", "./walk.js", "./walk-crew.js", "./walk-rooms.js", "./walk-space.js", "./walk-out.js", "./walk-toys.js",
  "./manifest.webmanifest", "./art/s/bg-day.webp", "./art/s/bg-night.webp", "./art/s/bg-p1.webp", "./art/s/bg-p2.webp", "./art/s/bg-p3.webp", "./art/s/bg-p4.webp",
  "./art/s/commander.webp", "./art/s/commander-full.webp", "./art/s/doctor.webp", "./art/s/navigator.webp", "./art/s/engineer.webp", "./art/s/alien.webp",
  "./art/s/quartermaster.webp", "./art/s/ai.webp", "./art/s/narrator.webp", "./art/s/letter.webp", "./art/s/hall-day.webp", "./art/s/hall-night.webp",
  "./art/s/map-0.webp", "./art/s/map-1.webp", "./art/s/map-2.webp", "./art/s/map-3.webp", "./art/s/map-4.webp",
  "./art/s/ai-cold.webp", "./art/s/ai-warm.webp", "./art/s/alien-cold.webp", "./art/s/alien-warm.webp", "./art/s/commander-cold.webp", "./art/s/commander-warm.webp", "./art/s/doctor-cold.webp", "./art/s/doctor-warm.webp",
  "./art/s/engineer-cold.webp", "./art/s/engineer-warm.webp", "./art/s/navigator-cold.webp", "./art/s/navigator-warm.webp", "./art/s/quartermaster-cold.webp", "./art/s/quartermaster-warm.webp",
  "./s2-icon-180.png", "./s2-icon-192.png", "./s2-icon-512.png",
  "./fonts/Exo2-cyrillic.woff2", "./fonts/Exo2-latin.woff2", "./fonts/Exo2i-cyrillic.woff2", "./fonts/Exo2i-latin.woff2", "./fonts/Mono-cyrillic.woff2", "./fonts/Mono-latin.woff2", "./music/steller-dreams.mp3", "./music/launch.mp3"
];

self.addEventListener("install", (e) => {
  /* по одному: якщо якийсь файл недоступний, установка все одно не падає */
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.allSettled(ASSETS.map((a) => c.add(new Request(a, { cache: /art\/|fonts\/|music\/|three/.test(a) ? "no-cache" : "reload" })))))   // важке й незмінне — з перевіркою, не качаємо наново
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      /* лише свої (ordo-…): кеші спільні на всю адресу cluckh.github.io, тут живе й покерний тренажер (24.12.2026) */
      /* арти (ordo-art) — не частина версії додатку: при оновленні не стираємо, інакше після кожного оновлення все качається заново */
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("ordo-") && k !== CACHE && k !== "ordo-call" && k !== "ordo-art" && k !== "ordo-deck").map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  /* чужі адреси (GitHub API зі сховищем) не чіпаємо й не кешуємо */
  if (new URL(req.url).origin !== self.location.origin) return;
  /* палуба в 3D (31.12.2026): відсіки й фігури важкі й незмінні, версія — в адресі (?v=). Раз завантажене береться з пристрою, стара версія того ж файлу прибирається */
  if (/\/walk\/[^/]+$/.test(new URL(req.url).pathname)) {
    e.respondWith(caches.open("ordo-deck").then(async (c) => { const hit = await c.match(req.url); if (hit) return hit; const r = await fetch(req); if (r.ok) { const cp = r.clone(); e.waitUntil(c.delete(req.url, { ignoreSearch: true }).then(() => c.put(req.url, cp)).catch(() => {})); } return r; }).catch(() => fetch(req)));
    return;
  }
  /* свої файли — завжди свіжі з мережі (з перевіркою, без 10-хв кешу) */
  let came = false;
  const net = fetch(req.url, { cache: "no-cache", credentials: "same-origin" })
    .then((r) => { came = true; if (r.ok) { const cp = r.clone(); e.waitUntil(caches.open(CACHE).then((c) => c.put(req, cp)).catch(() => {})); } return r; });
  const page = req.mode === "navigate";
  /* копія для офлайну. Сторінку-запаску віддаємо лише на відкриття сторінки: картинка чи скрипт, яких у копії немає, — чесна помилка,
     а не index.html замість них (24.12.2026) */
  const any = () => caches.match(req).then((hit) => hit || caches.match(req, { ignoreSearch: true })).then((hit) => hit || (page ? caches.match("./index.html") : null));
  /* мережа є, але мовчить (ліфт, метро): через SLOW мс — копія, а свіже докачається у фоні. Скрипт чи стиль — лише точнісінько тієї ж версії (?v=),
     щоб не змішати дві збірки */
  const slow = new Promise((ok) => setTimeout(() => (page ? any() : caches.match(req)).then((hit) => { if (hit && !came) { deaf = Date.now(); ok(hit); } }).catch(() => {}), Date.now() - deaf < 30000 ? 400 : SLOW));
  e.respondWith(Promise.race([net.catch(() => any().then((hit) => hit || Response.error())), slow]));
});

/* вісті від екіпажу: показати сповіщення; тап — відкрити «Сталу» на потрібній сцені (11.12.2026: іконка — s2-icon, старої icon-192 вже нема) */
self.addEventListener("push", (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data ? e.data.text() : "" }; }
  /* виклик запамʼятовуємо одразу, ще до тапу: Орден підхопить його, хоч би як його відкрили */
  const keep = d.url && d.url.includes("call=")
    ? caches.open("ordo-call").then((c) => c.put("./__call", new Response(JSON.stringify({ url: new URL(d.url, self.registration.scope).href, at: Date.now(), via: "push" })))).catch(() => {})
    : Promise.resolve();
  e.waitUntil(keep.then(() => self.registration.showNotification(d.title || "Стала", {
    body: d.body || "", icon: "./s2-icon-192.png", badge: "./s2-icon-192.png", tag: d.tag || "ordo", data: { url: d.url || "./" }
  })));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "./", self.registration.scope).href;
  /* iOS інколи відкриває додаток без адреси зі сповіщення — тож виклик кладемо
     в локальний кеш, а Орден забирає його при старті й при поверненні у вікно */
  const keep = caches.open("ordo-call").then((c) => c.put("./__call", new Response(JSON.stringify({ url, at: Date.now(), via: "tap" })))).catch(() => {});
  e.waitUntil(keep.then(() => self.clients.matchAll({ type: "window", includeUncontrolled: true })).then((cs) => {
    for (const c of cs) if ("focus" in c) { c.postMessage({ type: "ordo-call" }); return c.focus(); }
    return self.clients.openWindow(url);
  }));
});
