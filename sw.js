/* ORDO — офлайн і миттєві оновлення.
   Стратегія: СПЕРШУ МЕРЕЖА в обхід HTTP-кешу (GitHub Pages тримає файли 10 хв),
   тож нова версія приходить одразу після деплою; кеш — запасний для офлайну.
   Версію бампати при кожній зміні (+1 до номера нижче): так телефон дізнається
   про оновлення й тихо перезавантажить додаток. */
const CACHE = "ordo-v408";
const ASSETS = [
  "./", "./index.html", "./styles.css", "./desk.css", "./rules.js", "./app.js", "./hall.js", "./day.js", "./treasury.js", "./gold.js", "./arm.js", "./boot.js", "./story.js", "./panel.js", "./trainer.js", "./sb.js", "./cloud.js", "./vault.json",
  "./manifest.webmanifest", "./art/s/bg-day.webp", "./art/s/bg-night.webp",
  "./art/s/commander.webp", "./art/s/commander-full.webp", "./art/s/doctor.webp", "./art/s/navigator.webp", "./art/s/engineer.webp", "./art/s/alien.webp",
  "./art/s/quartermaster.webp", "./art/s/ai.webp", "./art/s/narrator.webp", "./art/s/letter.webp", "./art/s/hall-day.webp", "./art/s/hall-night.webp",
  "./art/s/map-0.webp", "./art/s/map-1.webp", "./art/s/map-2.webp", "./art/s/map-3.webp", "./art/s/map-4.webp",
  "./s2-icon-180.png", "./s2-icon-192.png", "./s2-icon-512.png",
  "./fonts/Exo2-cyrillic.woff2", "./fonts/Exo2-latin.woff2", "./fonts/Exo2i-cyrillic.woff2", "./fonts/Exo2i-latin.woff2", "./fonts/Mono-cyrillic.woff2", "./fonts/Mono-latin.woff2", "./music/steller-dreams.mp3"
];

self.addEventListener("install", (e) => {
  /* по одному: якщо якийсь файл недоступний, установка все одно не падає */
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.allSettled(ASSETS.map((a) => c.add(new Request(a, { cache: "reload" })))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      /* лише свої (ordo-…): кеші спільні на всю адресу cluckh.github.io, тут живе й покерний тренажер (24.12.2026) */
      /* арти (ordo-art) — не частина версії додатку: при оновленні не стираємо, інакше після кожного оновлення все качається заново */
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("ordo-") && k !== CACHE && k !== "ordo-call" && k !== "ordo-art").map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

/* 24.12.2026: інтернет є, але не тягне (метро, ліфт) — запит висить без кінця, і застосунок не відкривався зовсім. Через 6 с беремо кеш, але лише
   точно ту саму адресу (з ?v=…): стара сторінка бере свої старі файли, нова чекає нових — версії не змішуються. Далі пів хвилини мережу чекаємо по 1 с */
let lame = 0;
const orCache = (req, p) => { let t = 0;
  const late = new Promise((ok) => { t = setTimeout(ok, Date.now() - lame < 30e3 ? 1000 : 6000); }).then(() => caches.match(req)).then((hit) => { if (hit) lame = Date.now(); return hit || p; });
  return Promise.race([p.then((r) => { clearTimeout(t); return r; }), late]); };
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  /* чужі адреси (GitHub API зі сховищем) не чіпаємо й не кешуємо */
  if (new URL(req.url).origin !== self.location.origin) return;
  /* свої файли — завжди свіжі з мережі (з перевіркою, без 10-хв кешу) */
  const net = fetch(req.url, { cache: "no-cache", credentials: "same-origin" });
  e.respondWith(orCache(req, net
      .then((r) => { if (r.ok) { const cp = r.clone(); caches.open(CACHE).then((c) => c.put(req, cp)); } return r; })
      .catch(() => caches.match(req)
        .then((hit) => hit || caches.match(req, { ignoreSearch: true }))
        .then((hit) => hit || caches.match("./index.html")))
  ));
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
