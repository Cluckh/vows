/* ============================================================================
   ORDO — двигун. Вміст (протоколи, Кодекс, цитати) зашифрований у vault.json;
   boot.js розшифровує його і запускає ORDO_START(). Усі звернення до елементів
   захищені: якщо чогось нема — пропускаємо, додаток не падає.
   ========================================================================== */
window.ORDO_START = function () {
  "use strict";
  if (window.__ordoStarted) return; window.__ordoStarted = true;
  const D = window.ORDO_DATA; if (window.ORDO_CREW && window.ORDO_CREW.faces) window.ORDO_CREW.faces();
  const $ = (id) => document.getElementById(id);
  const on = (id, ev, fn) => { const el = $(id); if (el) el.addEventListener(ev, fn); };
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const wait = (ms) => new Promise((r) => setTimeout(r, reduce ? Math.min(ms, 250) : ms));

  /* ---- сховище ---- */
  const LS = {
    get(k, f) { try { const v = localStorage.getItem(k); return v == null ? f : JSON.parse(v); } catch (e) { return f; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
    del(k) { try { localStorage.removeItem(k); } catch (e) {} }
  };

  /* ---- версія збірки: з ?v= у тезі скрипта ---- */
  const VER = (() => { try { const m = ((document.currentScript && document.currentScript.src) || "").match(/[?&]v=(\d+)/); return m ? m[1] : ""; } catch (e) { return ""; } })();
  /* нова версія для того, хто вже користувався додатком → покажемо знак оновлення */
  let verNews = false;
  if (VER) { const seen = LS.get("ordo.ver", null); if (seen !== VER) { verNews = !!(seen || LS.get("ordo.since", null)); LS.set("ordo.ver", VER); } }

  /* ---- дати ---- */
  const MONTHS = ["січня","лютого","березня","квітня","травня","червня","липня","серпня","вересня","жовтня","листопада","грудня"];
  const MONTHS_NOM = ["січень","лютий","березень","квітень","травень","червень","липень","серпень","вересень","жовтень","листопад","грудень"];
  const MONTHS_LOC = ["січні","лютому","березні","квітні","травні","червні","липні","серпні","вересні","жовтні","листопаді","грудні"];
  const WEEK = ["неділя","понеділок","вівторок","середа","четвер","пʼятниця","субота"];
  const pad = (n) => String(n).padStart(2, "0");
  const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const parseLocal = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d || 1); };
  const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const todayKey = () => keyOf(new Date());
  const monthKey = (d) => { d = d || new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; };
  const R = window.ORDO_RULES;                               // правила — rules.js (спільні з конектором Claude)
  const dayDiff = (a, b) => Math.round((startOfDay(a) - startOfDay(b)) / 86400000);
  const streakOf = (s) => Math.max(0, dayDiff(new Date(), parseLocal(s)));
  const daysIn = (mk) => { const [y, m] = mk.split("-").map(Number); return new Date(y, m, 0).getDate(); };
  const monthName = (mk) => MONTHS_NOM[Number(mk.split("-")[1]) - 1];
  const isLastDayOfMonth = () => { const d = new Date(); return d.getDate() === daysIn(monthKey(d)); };
  function pluralUk(n, f) { const a = Math.abs(n) % 100, b = a % 10; if (a > 10 && a < 20) return f[2]; if (b > 1 && b < 5) return f[1]; if (b === 1) return f[0]; return f[2]; }
  const daysWord = (n) => pluralUk(n, ["день", "дні", "днів"]);
  const fmtShort = (d) => `${d.getDate()} ${MONTHS[d.getMonth()]}`;
  const fmtKey = (k) => fmtShort(parseLocal(k));

  /* ================================================================ ВІДГУК ==
     Усе звучання синтезується на льоту — жодного аудіофайлу.
     Мікшер: мʼякий компресор + «склепіння» (згенерована луна собору).
     Інструменти: мʼякий тон (кнопки), дзвін (церковні обертони), арфа,
     пломба, валторна, хор (два розстроєні голоси через форманти «а»).
     Музика: генеративний собор — бурдон D, повільні хорові акорди в
     натуральному мінорі, рідкісні далекі дзвони; уночі нижче й повільніше.
     iPhone: звук після першого дотику, беззвучний режим поважається, чужу
     музику не перебиває; згорнутий додаток мовчить.
     Вібро: Android — API, iPhone (iOS 18+) — системний тактильний клік.    */
  const FX = (() => {
    let ac = null, enabled = LS.get("ordo.sound", true), music = LS.get("ordo.music", true), night = false;
    let master = null, verb = null, noise = null;
    try { if (navigator.audioSession) navigator.audioSession.type = "ambient"; } catch (e) {}

    function ctx() {
      if (!ac) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; try { ac = new C(); } catch (e) { return null; } }
      if (!master) build(ac);
      return ac;
    }
    function build(c) {
      const comp = c.createDynamicsCompressor();
      comp.threshold.value = -16; comp.knee.value = 12; comp.ratio.value = 3; comp.attack.value = .008; comp.release.value = .35;
      master = c.createGain(); master.gain.value = 1; master.connect(comp); comp.connect(c.destination);
      verb = c.createConvolver(); verb.buffer = hall(c, 3.6);
      const wet = c.createGain(); wet.gain.value = .8; verb.connect(wet); wet.connect(master);
      noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
      const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    /* імпульс зали: шум, що згасає, з мʼякою атакою; стерео — два різні шуми */
    function hall(c, sec) {
      const n = Math.floor(c.sampleRate * sec), b = c.createBuffer(2, n, c.sampleRate), att = c.sampleRate * .015;
      for (let ch = 0; ch < 2; ch++) {
        const d = b.getChannelData(ch);
        for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3) * (i < att ? i / att : 1) * .5;
      }
      return b;
    }
    const now = () => ac.currentTime;
    /* вихідна шина звуку: сухий сигнал у майстер + посил у луну; сама відʼєднується */
    function bus(vol, wet, life) {
      const g = ac.createGain(); g.gain.value = vol; g.connect(master);
      let s = null; if (wet) { s = ac.createGain(); s.gain.value = wet; g.connect(s); s.connect(verb); }
      setTimeout(() => { try { g.disconnect(); s && s.disconnect(); } catch (e) {} }, (life + 5) * 1000);
      return g;
    }
    function env(p, t, a, peak, end) { p.setValueAtTime(0.0001, t); p.exponentialRampToValueAtTime(peak, t + a); p.exponentialRampToValueAtTime(0.0001, t + end); }
    function osc(type, f, t, end, out, gain, a) {
      const o = ac.createOscillator(), g = ac.createGain();
      o.type = type; o.frequency.value = f; env(g.gain, t, a || .004, gain, end);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + end + .05); return o;
    }
    /* шум через смугу; to — ковзання частоти */
    function hiss(t, dur, vol, f, q, out, to) {
      const s = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = noise; bp.type = "bandpass"; bp.Q.value = q;
      bp.frequency.setValueAtTime(f, t); if (to) bp.frequency.exponentialRampToValueAtTime(to, t + dur);
      env(g.gain, t, Math.min(.012, dur / 3), vol, dur);
      s.connect(bp); bp.connect(g); g.connect(out); s.start(t, Math.random() * 1.5); s.stop(t + dur + .05);
    }

    /* ---- інструменти ---- */
    function bell(f, w, dur, vol, wet) {
      const t = now() + (w || 0), o = bus(vol, wet == null ? .45 : wet, (w || 0) + dur);
      [[.5, .3], [1, 1], [1.19, .3], [1.5, .16], [2, .16], [2.52, .06], [3.01, .03]].forEach(([r, g], i) =>
        osc("sine", f * r * (1 + (Math.random() - .5) * .003), t, dur / (1 + i * .42), o, g, .01));
    }
    function harp(f, w, vol, dur) {
      dur = dur || 2.2; const t = now() + (w || 0), o = bus(vol, .55, (w || 0) + dur), lp = ac.createBiquadFilter();
      lp.type = "lowpass"; lp.frequency.value = 2200; lp.Q.value = .3; lp.connect(o);
      osc("sine", f, t, dur, lp, 1, .009); osc("triangle", f, t, dur * .6, lp, .25, .009); osc("sine", f * 2, t, dur * .4, lp, .15, .009);
    }
    /* мʼякий тон для кнопок: синус з плавною атакою, тиха октава, приглушено */
    function soft(f, w, dur, vol, wet) {
      const t = now() + (w || 0), o = bus(vol, wet == null ? .5 : wet, (w || 0) + dur), lp = ac.createBiquadFilter();
      lp.type = "lowpass"; lp.frequency.value = Math.min(3200, f * 2.5); lp.Q.value = .3; lp.connect(o);
      osc("sine", f, t, dur, lp, 1, .014); osc("sine", f * 2, t, dur * .35, lp, .12, .014); osc("sine", f / 2, t, dur * .5, lp, .14, .03);
    }
    /* шелест сувою: шум у середніх частотах з плавним наростанням і згасанням,
       кілька тихих «волокон» паперу; без різких країв і без високого шипіння */
    function swell(t, dur, vol, f, q, out, to) {
      const s = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain();
      s.buffer = noise; bp.type = "bandpass"; bp.Q.value = q;
      bp.frequency.setValueAtTime(f, t); if (to) bp.frequency.linearRampToValueAtTime(to, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * .4); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(bp); bp.connect(g); g.connect(out); s.start(t, Math.random() * 1.5); s.stop(t + dur + .05);
    }
    function scroll(w, vol, len, up) {
      const t = now() + (w || 0), o = bus(vol, .3, (w || 0) + len + 1), lp = ac.createBiquadFilter();
      lp.type = "lowpass"; lp.frequency.value = 1900; lp.Q.value = .3; lp.connect(o);
      swell(t, len, 1, up ? 700 : 1300, .7, lp, up ? 1300 : 700);
      for (let i = 0; i < 3; i++) swell(t + Math.random() * len * .6, .1 + Math.random() * .08, .3, 1100 + Math.random() * 600, 1.4, lp);
    }
    function thud(w, vol) {
      const t = now() + (w || 0), o = bus(vol, .3, (w || 0) + 1), x = ac.createOscillator(), g = ac.createGain();
      x.type = "sine"; x.frequency.setValueAtTime(150, t); x.frequency.exponentialRampToValueAtTime(46, t + .32);
      env(g.gain, t, .004, 1, .5); x.connect(g); g.connect(o); x.start(t); x.stop(t + .55);
      hiss(t, .07, .6, 700, .7, o);
    }
    function horn(f, w, dur, vol) {
      const t = now() + (w || 0), o = bus(vol, .6, (w || 0) + dur), lp = ac.createBiquadFilter(), g = ac.createGain();
      lp.type = "lowpass"; lp.Q.value = 1.2; lp.frequency.setValueAtTime(500, t); lp.frequency.linearRampToValueAtTime(2000, t + .18); lp.frequency.exponentialRampToValueAtTime(900, t + dur);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1, t + .12); g.gain.setValueAtTime(1, t + dur * .55); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      [-4, 4].forEach((d) => { const x = ac.createOscillator(); x.type = "sawtooth"; x.frequency.value = f; x.detune.value = d; x.connect(lp); x.start(t); x.stop(t + dur + .05); });
      lp.connect(g); g.connect(o);
    }
    /* хоровий голос: два розстроєні пили → форманти «а» (730 / 1090 Гц) + тіло */
    function voice(f, t, dur, vol, out, att, rel) {
      const lp = ac.createBiquadFilter(), f1 = ac.createBiquadFilter(), f2 = ac.createBiquadFilter(), body = ac.createGain(), g = ac.createGain();
      lp.type = "lowpass"; lp.frequency.value = 2400; lp.Q.value = .4;
      f1.type = "bandpass"; f1.frequency.value = 730; f1.Q.value = 5;
      f2.type = "bandpass"; f2.frequency.value = 1090; f2.Q.value = 7;
      body.gain.value = .22;
      const hold = Math.max(att, dur - rel);
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + att); g.gain.setValueAtTime(vol, t + hold); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      const vib = ac.createOscillator(), vd = ac.createGain(); vib.frequency.value = 4.6 + Math.random() * .8; vd.gain.value = 5;
      vib.connect(vd); vib.start(t); vib.stop(t + dur + .1);
      [-8, 8].forEach((c) => { const x = ac.createOscillator(); x.type = "sawtooth"; x.frequency.value = f; x.detune.value = c + (Math.random() - .5) * 6; vd.connect(x.detune); x.connect(lp); x.start(t); x.stop(t + dur + .1); });
      lp.connect(f1); lp.connect(f2); lp.connect(body); f1.connect(g); f2.connect(g); body.connect(g); g.connect(out);
    }
    function choir(notes, w, dur, vol) {
      const t = now() + (w || 0), o = bus(1, .9, (w || 0) + dur);
      notes.forEach((f) => voice(f, t, dur, vol, o, .5, dur * .7));
    }

    const N = (m) => 440 * Math.pow(2, (m - 69) / 12);
    const S = {
      /* 30.11.2026 «Стала»: тихі м'які тони замість дзвонів, валторн і хору; звичайні кліки — без звуку (вібрація) */
      open:   () => scroll(0, .032, .42, true),    // сувій розгортається
      fold:   () => scroll(0, .026, .28, false),   // і згортається
      over:   () => { soft(N(57), 0, 1.6, .02); soft(N(55), .12, 1.8, .016); },
      reset:  () => { thud(0, .04); soft(N(45), .05, 2.5, .03); },
      date:   () => { soft(N(62), 0, 3, .03); soft(N(69), .18, 3, .02); soft(N(74), .36, 3, .015); },
      quote:  () => [69, 74, 76, 81].forEach((m, i) => harp(N(m), i * .18, .025, 2.5)),
      sign:   () => { harp(N(76), 0, .025, 2); soft(N(81), .2, 2, .012); },
      yes:    () => { harp(N(74), 0, .018); harp(N(79), .12, .015); soft(N(86), .24, 1.4, .008); },
      no:     () => soft(N(55), 0, 1.2, .02),
      ms:     () => [62, 66, 69, 74, 78].forEach((m, i) => soft(N(m), i * .16, 2.6, .022)),
      medal:  () => { [60, 64, 67, 72].forEach((m, i) => harp(N(m), i * .14, .03, 3)); soft(N(48), 0, 3.5, .025); soft(N(84), .7, 3, .01); },
      year:   () => { [55, 59, 62, 67, 71, 74].forEach((m, i) => harp(N(m), i * .16, .03, 3.5)); soft(N(43), 0, 5, .035); },
    };
    function play(name, g) {
      if (!enabled || !S[name]) return;
      if (g) unlock();
      if (!ac || !master || (ac.state !== "running" && !g)) return;
      try { S[name](); } catch (e) {}
    }

    /* ---- музика «Сталої» (30.11.2026, v3): справжні треки CC0 з OpenGameArt (music/CREDITS.txt) замість синтезу ----
       граються по черзі в перемішаному порядку з плавним входом і виходом; уночі — лише найспокійніші й тихіше. */
    const MUSIC_VOL = .32;
    const TRACKS = ["steller-dreams", "first-light-particles", "exploration-theme", "magnificent-cosmos", "observing-the-star", "spacelife-14"];
    const CALM = ["steller-dreams", "first-light-particles", "observing-the-star"];
    let M = null;
    function nextTrack() {
      const list = night ? CALM : TRACKS; if (!M.queue.length) M.queue = list.slice().sort(() => Math.random() - .5).filter((x) => x !== M.cur);
      M.cur = M.queue.shift() || list[0]; return "music/" + M.cur + ".mp3";
    }
    function musicStart(force) {
      if (M || (!force && (!enabled || !music || !ac || !master || ac.state !== "running" || document.hidden))) return;
      const c = ac, t = now(), el = new Audio(); el.preload = "auto"; el.crossOrigin = "anonymous";
      const out = c.createGain(); out.gain.setValueAtTime(0.0001, t); out.gain.exponentialRampToValueAtTime(night ? MUSIC_VOL * .6 : MUSIC_VOL, t + 3);
      let src = null; try { src = c.createMediaElementSource(el); src.connect(out); out.connect(master); } catch (e) {}
      M = { el, out, src, queue: [], cur: null };
      const play = () => { if (!M || M.el !== el) return; el.src = nextTrack(); el.play().catch(() => {}); };
      el.addEventListener("ended", () => setTimeout(play, 1500));
      el.addEventListener("error", () => setTimeout(play, 3000));
      if (!force) play();
    }
    function musicStop() {
      if (!M) return;
      const m = M; M = null;
      try { const t = now(); m.out.gain.cancelScheduledValues(t); m.out.gain.setValueAtTime(Math.max(.0001, m.out.gain.value), t); m.out.gain.exponentialRampToValueAtTime(0.0001, t + 1.5); } catch (e) {}
      setTimeout(() => { try { m.el.pause(); m.el.removeAttribute("src"); m.el.load(); m.out.disconnect(); } catch (e) {} }, 1600);
    }
    function setNight(v) { const ch = night !== v; night = v; if (M && ch) { try { M.out.gain.setTargetAtTime(v ? MUSIC_VOL * .6 : MUSIC_VOL, now(), 3); } catch (e) {} M.queue = []; } }

    function unlock() {
      if (!enabled) return;
      const c = ctx(); if (!c) return;
      if (c.state !== "running") c.resume().then(musicStart).catch(() => {}); else musicStart();
    }
    /* повернулись із 3D-корабля кнопкою «назад»: музику могли ввімкнути чи вимкнути там (31.12.2026) */
    window.addEventListener("pageshow", (e) => { if (!e.persisted) return; enabled = LS.get("ordo.sound", true); music = LS.get("ordo.music", true); if (!enabled || !music) musicStop(); renderSound(); });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) musicStop();
      else if (ac && ac.state === "running") musicStart();
    });

    /* ---- тактильний відгук ----
       Android — Vibration API. iPhone вібрує лише від справжнього дотику до
       системного перемикача, тож там відгук дають невидимі перемикачі поверх
       кнопок (див. «Тактильні накладки» нижче), а buzz() нічого не робить. */
    function buzz(kind) {
      if (typeof navigator.vibrate !== "function") return;
      try { navigator.vibrate({ light: 8, medium: 16, heavy: [22, 90, 22] }[kind] || 8); } catch (e) {}
    }
    return {
      unlock, play, buzz, setNight,
      get enabled() { return enabled; }, get music() { return music; },
      set(v) { enabled = v; LS.set("ordo.sound", v); if (v) unlock(); else musicStop(); },
      setMusic(v) { music = v; LS.set("ordo.music", v); if (v) unlock(); else musicStop(); },
      _test: { build: (c) => { ac = c; M = null; build(c); }, S, music: () => { musicStart(true); return M; } },
      musicNow: () => (M ? { cur: M.cur, t: Math.round(M.el.currentTime), paused: M.el.paused } : null)
    };
  })();
  ["pointerdown", "touchend", "keydown"].forEach((ev) => document.addEventListener(ev, FX.unlock, { passive: true }));

  /* ======================================================= ТАКТИЛЬНІ НАКЛАДКИ ==
     iPhone дає системний «тап» лише коли палець справді натискає перемикач
     <input switch>. Тож кожна кнопка отримує повністю прозорий перемикач
     поверх себе: палець влучає в нього (вібрація), а клік спливає до кнопки
     й спрацьовує як завжди. Вкладені кнопки — вищий шар. Нові елементи
     (шторки, цілі, календар) підхоплюються спостерігачем.                   */
  (function hapticOverlays() {
    const touch = "ontouchstart" in window || navigator.maxTouchPoints > 0;
    if (!touch || typeof navigator.vibrate === "function") return;
    const SEL = 'button:not(#crestBtn), [role="button"], .tab, .oath, [data-open], [data-part], [data-mark], .ym[data-mk]';     // щит — без накладки: його затискають
    /* Перемикач на iPhone забирає собі весь дотик: свайп, що почався на ньому, не стає
       прокруткою, а зараховується як натискання. Тож у всьому, що гортається
       (списки протоколів, цілей, Журнал, шторки, введення цілей), накладок немає —
       вібрація лишається на нерухомих кнопках: вкладки, кнопки під табло, вікна
       підтвердження, ревю «Виконав / Не виконав». */
    const SCROLLS = "#oaths, #goalsBody, #statsBody, #dayBody, .sheet, #riteEntry, .kc, .hall__acts--list";     // 1.12: список варіантів у діалозі — прокручується (накладки не перехоплюють дотик)
    /* 17.12.2026: кнопка форми (submit) — без накладки: клік по перемикачу перемикає перемикач, а форму не відправляє
       (на iPhone «звірити» банкрол і «зберегти» готівку в Трюмі просто не реагували) */
    const skip = (el) => /^(INPUT|TEXTAREA|SELECT|LABEL)$/.test(el.tagName) || el.classList.contains("hx-ovl") || !!el.closest(SCROLLS) || (el.tagName === "BUTTON" && el.form && el.type === "submit");
    function dress(el) {
      if (skip(el) || el.querySelector(":scope > .hx-ovl")) return;
      if (getComputedStyle(el).position === "static") el.style.position = "relative";
      let depth = 0; for (let a = el.parentElement; a; a = a.parentElement) if (a.matches(SEL)) depth++;
      const o = document.createElement("input");
      o.type = "checkbox"; o.setAttribute("switch", ""); o.className = "hx-ovl"; o.tabIndex = -1; o.setAttribute("aria-hidden", "true");
      o.style.zIndex = String(20 + depth);
      el.appendChild(o);
    }
    let queued = false;
    const scan = () => { queued = false; document.querySelectorAll(SEL).forEach(dress); };
    new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(scan); } })
      .observe(document.body, { childList: true, subtree: true });
    /* свайп ≠ тап: перемикач у Safari можна «тягнути», тож свайп по ньому міг
       зараховуватись як натискання. Якщо палець зсунувся (>8 px) або тап зупиняв
       інерційну прокрутку — клік скасовуємо, нічого не відкривається. */
    let sx = 0, sy = 0, moved = false, stopped = false, far = false, lastScroll = 0;
    const opt = { passive: true, capture: true };
    document.addEventListener("scroll", () => { lastScroll = performance.now(); }, opt);
    document.addEventListener("touchstart", (e) => {
      const t = e.touches[0]; sx = t.clientX; sy = t.clientY;
      stopped = performance.now() - lastScroll < 140;   // палець зупиняє прокрутку, а не тисне
      moved = far = false;
    }, opt);
    document.addEventListener("touchmove", (e) => {
      const t = e.touches[0], d = Math.max(Math.abs(t.clientX - sx), Math.abs(t.clientY - sy));
      if (d > 8) moved = true; if (d > 24) far = true;
    }, opt);
    document.addEventListener("click", (e) => {
      if (!e.target.classList || !e.target.classList.contains("hx-ovl")) return;
      e.target.blur();   // перемикач не має тримати фокус (інакше «набір тексту» відкладає оновлення)
      /* нижні вкладки нерухомі: прокрутка сторінки під ними не скасовує тап, а дрібне зсування пальця — теж */
      const cancel = e.target.closest(".tabs") ? far : moved || stopped;
      if (cancel) { e.preventDefault(); e.stopImmediatePropagation(); }
    }, true);
    scan();
  })();

  /* ============================================================ СТАН ======= */
  if (!LS.get("ordo.since", null)) LS.set("ordo.since", todayKey());
  const SINCE = LS.get("ordo.since", todayKey());

  function loadStarts() {
    const stored = LS.get("ordo.starts", {}), out = Object.assign({}, stored);
    D.VOWS.forEach((v) => { if (!stored[v.id]) out[v.id] = v.start; });
    LS.set("ordo.starts", out);
    return out;
  }
  let STARTS = loadStarts();
  const setStart = (id, s) => { STARTS[id] = s; LS.set("ordo.starts", STARTS); };

  /* журнал подій: mark (вікно), breach (зрив), edit (зміна дати) */
  let LOG = LS.get("ordo.log", []);
  if (!Array.isArray(LOG)) LOG = [];
  /* видалені з журналу записи — «надгробки» (ordo.logdel): інакше злиття з іншим пристроєм повертає їх назад */
  const lid = (e) => [e.k, e.v, e.d, e.ts, e.gid || ""].join("|");
  let LOGIDS = new Set(LOG.map(lid));
  const saveLog = () => {
    const now = new Set(LOG.map(lid)), gone = [...LOGIDS].filter((i) => !now.has(i));
    if (gone.length) LS.set("ordo.logdel", LS.get("ordo.logdel", []).concat(gone).slice(-1500));
    if (LOG.length > 3000) LOG = LOG.slice(-3000);
    LOGIDS = new Set(LOG.map(lid)); LS.set("ordo.log", LOG);
  };
  const logPush = (e) => { e.ts = Date.now(); LOG.push(e); saveLog(); };
  /* «ЧОМУ?» (з 23.11.2026, власник: «щоб в історії було видно, чому я відмовився») — перед видаленням чи відмовою (ціль, справа, квест, гра, книжка)
     коротке віконце з коментарем; запис { k: "gone", what, t, why } лягає в журнал (синхронізується) і видно в Журналі → «Записи».
     ORDO_WHY({ what, t, title, ok }) → true (зроблено, записано) | false (скасовано) */
  const GONE_N = { goal: "Ціль", task: "Справа", quest: "Місія", game: "Гра", book: "Книжка", watch: "Перегляд", pledge: "Присяга" };
  function askWhy(o) {
    return new Promise((res) => {
      let m = document.getElementById("whyModal");
      if (!m) { m = document.createElement("div"); m.className = "confirm"; m.id = "whyModal"; m.setAttribute("role", "dialog"); m.setAttribute("aria-modal", "true"); document.body.appendChild(m); }
      m.innerHTML = `<div class="confirm__card"><div class="confirm__title">${esc(o.title || "Видалити")} «<b>${esc(o.t || "")}</b>»?</div>
        <p class="confirm__text why-t">Чому? Кілька слів — ляже в Журнал, щоб потім було видно, від чого й навіщо ти відмовився.</p>
        <textarea class="dy-in why-in" id="whyIn" rows="3" maxlength="400" placeholder="наприклад: ціль втратила сенс після…"></textarea>
        <button class="btn btn--reset" id="whyYes" type="button">${esc(o.ok || "Видалити")}</button>
        <button class="btn btn--ghost" id="whyNo" type="button">Скасувати</button></div>`;
      const done = (v) => { m.classList.remove("open"); setTimeout(() => { m.innerHTML = ""; }, 300); res(v); };
      m.querySelector("#whyYes").onclick = () => done((m.querySelector("#whyIn").value || "").trim());
      m.querySelector("#whyNo").onclick = () => done(null);
      m.onclick = (e) => { if (e.target === m) done(null); };
      requestAnimationFrame(() => m.classList.add("open"));
    });
  }
  window.ORDO_WHY = async (o) => {
    const why = await askWhy(o); if (why === null) return false;
    logPush({ k: "gone", what: o.what, t: o.t || "", why: why || null, d: todayKey() });
    return true;
  };

  /* ===================================================== ПРИСЯГИ ==========
     (з 24.11.2026, власник: «як записки собі з підписом»; «як міні-протоколи: якщо зламались — уже не відновлюються»)
     Присяга — коротке рішення з підписом і пломбою. Додається в будь-якій вкладці (пломба в шапці), живе в ній
     одним тонким рядком (можна сховати). Зламана — назавжди: пломба розбита (арт scene:sealx), повернути не можна.
     Прив'язана до протоколу (vow) — ламається сама, якщо після дати присяги цей протокол зірвався.
     Дані — ordo.pledge.list (синхронізується), події «дав / зламав» — у Журнал. */
  const PL_TAB = { board: "Протоколи", day: "Доба", armory: "Спортвідсік", stats: "Журнал", goals: "Курс", treasury: "Трюм" };
  const plGet = () => { const P = LS.get("ordo.pledge", null) || {}; P.list = P.list || {}; return P; };
  const plSave = (P) => LS.set("ordo.pledge", P);
  const plDays = (a, b) => Math.max(0, Math.round((parseLocal(b) - parseLocal(a)) / 864e5) + 1);
  const plWord = (n) => pluralUk(n, ["день", "дні", "днів"]);
  function plSettle(P) {                        // протокол зірвалась після дати присяги — присяга зламана (і так лишається)
    let ch = false;
    Object.values(P.list).forEach((x) => { if (!x || x.broken || !x.vow) return;
      /* зрив того ж дня, але ще до присяги, її не ламає (24.12.2026) */
      const b = LOG.filter((e) => e.k === "breach" && e.v === x.vow && (e.d > (x.from || x.d) || (e.d === (x.from || x.d) && (e.ts || 0) >= (x.at || 0)))).map((e) => e.d).sort()[0];
      if (b) { x.broken = b; x.auto = 1; x.mt = Date.now(); ch = true; logPush({ k: "pledge", t: x.t, d: b, st: "broken" }); } });
    if (ch) plSave(P);
  }
  const plSeal = (broken, cls) => { const G = window.ORDO_GOLD, im = G && G.scene && G.scene(broken ? "fpx" : "fp");
    return im ? `<img class="pl-seal ${cls || ""}" src="${im}" alt="">` : `<svg class="pl-seal pl-seal--svg${broken ? " is-broken" : ""} ${cls || ""}"><use href="#i-wax"/></svg>`; };
  const plStat = (x) => x.broken ? `зламано ${fmtKey(x.broken)} · тримав ${plDays(x.from || x.d, x.broken) - 1} ${plWord(plDays(x.from || x.d, x.broken) - 1)}` : `${plDays(x.from || x.d, todayKey())} ${plWord(plDays(x.from || x.d, todayKey()))}`;
  function renderPledges() {
    const P = plGet(); plSettle(P);
    const L = Object.values(P.list).filter((x) => x && x.t).sort((a, b) => (a.broken ? 1 : 0) - (b.broken ? 1 : 0) || (a.d < b.d ? 1 : -1));
    document.querySelectorAll(".pl-strip").forEach((box) => { const t = box.dataset.pltab, vis = L.filter((x) => x.tab === t && !x.hide);
      box.innerHTML = vis.map((x) => `<button type="button" class="pl-line${x.broken ? " is-broken" : ""}" data-plopen="${t}">${plSeal(!!x.broken)}<span class="pl-line__t">${esc(x.t)}</span><em>${x.broken ? "зламано" : esc(plStat(x))}</em></button>`).join(""); });
    document.querySelectorAll("[data-pln]").forEach((i) => { const n = L.filter((x) => x.tab === i.dataset.pln && !x.broken).length; i.textContent = n ? String(n) : ""; });
  }
  function openPledges(tab) {
    let m = $("plModal");
    if (!m) { m = document.createElement("div"); m.className = "confirm"; m.id = "plModal"; m.setAttribute("role", "dialog"); m.setAttribute("aria-modal", "true"); document.body.appendChild(m); }
    const draw = () => {
      const P = plGet(), L = Object.values(P.list).filter((x) => x && x.t && x.tab === tab).sort((a, b) => (a.broken ? 1 : 0) - (b.broken ? 1 : 0) || (a.d < b.d ? 1 : -1));
      const sig = P.sig || "";
      m.innerHTML = `<div class="confirm__card pl-card"><div class="pl-h"><svg><use href="#i-wax"/></svg><b>Присяги</b><span>${esc(PL_TAB[tab] || "")}</span></div>
        ${L.length ? `<ul class="pl-list">${L.map((x) => `<li class="${x.broken ? "is-broken" : ""}">${plSeal(!!x.broken, "pl-seal--big")}<div><p class="pl-t">${esc(x.t)}</p>${x.why ? `<p class="pl-why">${esc(x.why)}</p>` : ""}
          <p class="pl-sig">${esc(x.sig || "")}<span>${fmtKey(x.d)}${x.vow && vowById(x.vow) ? ` · ${esc(vowById(x.vow).name)}` : ""}</span></p><p class="pl-st">${esc(plStat(x))}</p>
          <div class="pl-acts"><button type="button" data-plhide="${x.id}">${x.hide ? "показувати у вкладці" : "сховати з вкладки"}</button>${x.broken ? "" : `<button type="button" class="is-bad" data-plbreak="${x.id}">зламав</button><button type="button" data-pldel="${x.id}">видалити</button>`}</div></div></li>`).join("")}</ul>`
          : `<p class="pl-empty">Записка собі, підтверджена відбитком пальця. Тримається, поки не зламаєш — а зламану вже не відновиш.</p>`}
        <div class="pl-new"><textarea class="dy-in" id="plT" rows="2" maxlength="200" placeholder="присяга — коротко, твоїми словами"></textarea>
          <div class="pl-row"><input class="dy-in" id="plS" maxlength="40" placeholder="підпис" value="${esc(sig)}">
          <select class="dy-in" id="plV"><option value="">без протоколу</option>${D.VOWS.map((v) => `<option value="${v.id}">ламається з протоколом: ${esc(v.name)}</option>`).join("")}</select></div>
          <button type="button" class="btn btn--gold" data-pladd="1">Прикласти палець</button></div>
        <button type="button" class="btn btn--ghost" data-plclose="1">Закрити</button></div>`;
    };
    m.onclick = (e) => {
      if (e.target === m || e.target.closest("[data-plclose]")) { m.classList.remove("open"); return; }
      const P = plGet(), h = e.target.closest("[data-plhide]"), b = e.target.closest("[data-plbreak]");
      if (h) { const x = P.list[h.dataset.plhide]; if (x) { x.hide = !x.hide; x.mt = Date.now(); plSave(P); draw(); renderPledges(); FX.buzz("light"); } return; }
      const dl = e.target.closest("[data-pldel]");
      if (dl) { const x = P.list[dl.dataset.pldel]; if (!x || x.broken) return;          // зламану не видалиш — лише цілу (помилка, дубль)
        m.classList.remove("open");
        window.ORDO_WHY({ what: "pledge", t: x.t, title: "Видалити присягу", ok: "Видалити присягу" }).then((ok) => {
          if (ok) { const Q = plGet(); delete Q.list[x.id]; plSave(Q); renderPledges(); FX.buzz("medium"); }
          draw(); requestAnimationFrame(() => m.classList.add("open")); });
        return; }
      if (b) { const x = P.list[b.dataset.plbreak]; if (!x || x.broken) return;
        if (!confirm(`Зламати присягу «${x.t}»? Назад її не повернеш — відбиток лишиться перекресленим.`)) return;
        x.broken = todayKey(); x.mt = Date.now(); plSave(P); logPush({ k: "pledge", t: x.t, d: x.broken, st: "broken" }); FX.play("no", true); FX.buzz("heavy"); draw(); renderPledges(); return; }
      if (e.target.closest("[data-pladd]")) {
        const t = ($("plT").value || "").trim(), sg = ($("plS").value || "").trim(), v = $("plV").value || null; if (!t) { $("plT").focus(); return; }
        const id = "p" + Date.now().toString(36); P.list[id] = { id, t, sig: sg, d: todayKey(), from: todayKey(), tab, vow: v, at: Date.now(), mt: Date.now() }; if (sg) P.sig = sg;
        plSave(P); logPush({ k: "pledge", t, d: todayKey(), st: "made" }); FX.play("date", true); FX.buzz("medium"); draw(); renderPledges();
      }
    };
    draw(); requestAnimationFrame(() => m.classList.add("open"));
  }
  document.addEventListener("click", (e) => { const o = e.target.closest("[data-plopen]"); if (o && !o.closest("#plModal")) { e.stopPropagation(); openPledges(o.dataset.plopen); } }, true);
  window.addEventListener("ordo-art", () => renderPledges());
  window.ORDO_PLEDGE = { render: renderPledges, open: openPledges };

  /* одноразові виправлення журналу (приходять у зашифрованому вмісті, D.PATCHES):
     застосовуються один раз; час запису детермінований, тож на різних пристроях
     це той самий запис і синхронізація його не подвоїть */
  (function applyPatches() {
    const done = LS.get("ordo.patches", []); let changed = false;
    /* «надгробки»: записи до p.before прибираються щоразу — щоб синк з іншого пристрою чи старої копії їх не повернув */
    (D.PATCHES || []).forEach((p) => {
      if (!p.before || !done.includes(p.id)) return;
      const cut = Date.parse(p.before);
      (p.drop || []).forEach((q) => { const m = LOG.length; LOG = LOG.filter((x) => !(x.v === q.v && x.d === q.d && (!q.k || x.k === q.k) && (x.ts || 0) < cut && !(p.log || []).some((e) => e.k === x.k && e.v === x.v && e.d === x.d && e.why === x.why))); if (LOG.length !== m) changed = true; });
      (p.log || []).forEach((e) => { if (!LOG.some((x) => x.k === e.k && x.v === e.v && x.d === e.d)) { LOG.push(Object.assign({ ts: new Date(e.d + "T12:00:00").getTime() }, e)); changed = true; } });
    });
    (D.PATCHES || []).forEach((p) => {
      if (done.includes(p.id)) return;
      /* drop: прибрати записи (протокол + дата, за потреби — вид) */
      (p.drop || []).forEach((q) => {
        const n = LOG.length; LOG = LOG.filter((x) => !(x.v === q.v && x.d === q.d && (!q.k || x.k === q.k))); if (LOG.length !== n) changed = true;
      });
      /* starts: перенести старт протоколу */
      if (p.starts) { Object.keys(p.starts).forEach((id) => { STARTS[id] = p.starts[id]; }); LS.set("ordo.starts", STARTS); }
      /* exiles: люди до списку Заглушених (Мовчання), якщо ще нема */
      if (p.exiles) { const E = LS.get("ordo.exiles", { list: {} }); E.list = E.list || {}; p.exiles.forEach((x) => { if (!E.list[x.id]) E.list[x.id] = Object.assign({ st: "on", mt: Date.now() }, x); }); LS.set("ordo.exiles", E); }
      /* spent: вікна місяця вичерпано */
      if (p.spent) { const sp = LS.get("ordo.spent", {}); p.spent.forEach((x) => { sp[`${x.v}|${x.m}`] = true; }); LS.set("ordo.spent", sp); }
      (p.log || []).forEach((e) => {
        if (LOG.some((x) => x.k === e.k && x.v === e.v && x.d === e.d)) return;
        LOG.push(Object.assign({ ts: new Date(e.d + "T12:00:00").getTime() }, e)); changed = true;
      });
      done.push(p.id);
    });
    if (changed) { LOG.sort((a, b) => (a.ts || 0) - (b.ts || 0)); saveLog(); }
    if ((D.PATCHES || []).length) LS.set("ordo.patches", done);
  })();
  let BEST = LS.get("ordo.best", {});
  const vowById = (id) => D.VOWS.find((v) => v.id === id);

  /* стрік: дні від старту мінус заморожені вікнами дні (до сьогодні) */
  const streak = (v) => R.streak(LOG, v, STARTS[v.id], todayKey());
  function bestOf(v) {
    const fromLog = LOG.reduce((m, e) => (e.k === "breach" && e.v === v.id && e.prev > m ? e.prev : m), 0);
    const b = Math.max(streak(v), fromLog, BEST[v.id] || 0, v.best || 0);     // v.best — рекорд іще до корабля
    if (BEST[v.id] !== b) { BEST[v.id] = b; LS.set("ordo.best", BEST); }
    return b;
  }
  const monthEvents = (v, mk, k) => LOG.filter((e) => e.v === v.id && e.k === k && e.d.slice(0, 7) === mk);
  /* скільки вікна знімає запис: відмітка — ціле або частка f; k: "part" (жовта зона їжі, з 22.12.2026) — частка, день при цьому чистий */
  const { r2, winOf, MEAL_FROM, mealCost } = R, winN = (x) => String(r2(x)).replace(".", ",");
  /* вікна місяця: відмітки; якщо місяць позначено «вичерпано» — усі використані */
  const windowsUsed = (v, mk) => R.windowsUsed(LOG, LS.get("ordo.spent", {}), v, mk || monthKey());
  /* скільки вікон у місяці: базові + запасний ілюмінатор, якщо його додано сюди (rules.js limitOf) */
  const limitOf = (v, mk) => R.limitOf(LOG, v, mk || monthKey());
  const plusIn = (mk) => R.plusIn(LOG, mk || monthKey());
  function addWindow(id) { const v = vowById(id); if (!v || !v.window || plusIn()) return false; logPush({ k: "plus", v: v.id, d: todayKey() }); renderBoard(); return true; }
  const oversIn = (v, mk) => monthEvents(v, mk || monthKey(), "breach").filter((e) => e.why !== "manual").length;
  /* вірні дні протоколу за останні 30 (з початку обліку): зрив обнуляє стрік, але не їх */
  function faith30(v) {
    const t = todayKey(), br = new Set(LOG.filter((e) => e.k === "breach" && e.v === v.id).map((e) => e.d));
    let n = 0, all = 0, fell = false;
    for (let i = 0; i < 30; i++) { const d = new Date(); d.setDate(d.getDate() - i); const k = keyOf(d); if (k < SINCE) break; all++; if (br.has(k)) fell = true; else n++; }
    return { n, all, fell };
  }
  const todayMark = (v) => LOG.find((e) => e.k === "mark" && e.v === v.id && e.d === todayKey());

  function breach(v, why, n, d) {
    const t = d || todayKey(), prev = t < todayKey() ? streakAt(v, t) : streak(v);       // 22.12.2026: зрив заднім числом — стрік того дня, а не сьогоднішній
    if (prev > (BEST[v.id] || 0)) { BEST[v.id] = prev; LS.set("ordo.best", BEST); }
    /* сьогоднішня відмітка вікна більше не заморожує — день став днем зриву */
    const spent = R.spentOn(LOG, v, t);
    LOG = LOG.filter((e) => !((e.k === "mark" || e.k === "part") && e.v === v.id && e.d === t));
    if (spent) logPush({ k: "part", v: v.id, d: t, f: spent });
    logPush({ k: "breach", v: v.id, d: t, why, n, prev });
    if (!STARTS[v.id] || t >= STARTS[v.id]) setStart(v.id, t);              // зрив заднім числом не відкочує старт, що вже пізніший
  }

  /* ОЦІНКА ЇЖІ (22.12.2026, Андрій: «слайдер замість трьох відміток… запобігти постійним жовтим трапезам, які ні на що не впливають»):
     число 0–100 у доповіді (з 31.12.2026 — пʼять відміток, rules.js FOODS) → частка вікна Раціону. 80–100 — нічого; 80→30 — від 0 до 0,5 вікна (бал = одна сота); 30→0 — від 0,5 до 1.
     Жовта зона — запис k: "part" (день чистий, стрік росте), червона — k: "mark" з часткою f (день заморожено, як і раніше).
     Списується з MEAL_FROM (вікна грудня вже вичерпано); дні до того оцінка в журналі не чіпає */
  /* що станеться з вікнами, якщо віддати доповідь дня d з оцінкою n (для підказки й самого запису) */
  function mealPlan(d, n) {
    const v = vowById("temperance"); if (!v || !v.window) return null;
    const mk = d.slice(0, 7), L = limitOf(v, mk), ex = LOG.find((e) => e.v === v.id && e.d === d && (e.k === "mark" || e.k === "breach" || e.k === "part"));
    const own = ex && ex.src === "meal" && ex.k !== "breach" ? ex : null, used = own ? r2(windowsUsed(v, mk) - winOf(own)) : windowsUsed(v, mk), f = mealCost(n);
    const st = d < MEAL_FROM ? "early" : ex && !own ? ex.k : !f ? "free" : R.overWin(LOG, v, mk, used, f) ? "over" : "take";
    return { st, f, limit: L, plus: L - v.window.limit, used, left: Math.max(0, r2(L - used)), after: Math.max(0, r2(L - used - (st === "take" ? f : 0))), mk, own, from: MEAL_FROM };
  }
  /* доповідь віддано: списати частку; передумав — свій запис того дня перераховується, чужі (відмітка з Протоколів, зрив) лишаються */
  function mealVow(d, n) {
    const v = vowById("temperance"), P = mealPlan(d, n); if (!P || P.st === "early" || P.st === "mark" || P.st === "breach") return P && P.st;
    const red = P.f >= 0.5 && n < 30, k = red ? "mark" : "part";
    if (P.own && P.st === "take" && P.own.k === k && winOf(P.own) === P.f) return "same";
    if (!P.own && P.st === "free") return null;
    if (P.own) { LOG = LOG.filter((e) => e !== P.own); saveLog(); }
    if (P.st === "free") { renderBoard(); return "unmark"; }
    const bad = P.st === "over";
    if (bad) breach(v, "limit", undefined, d); else logPush(Object.assign({ k, v: v.id, d, f: P.f, src: "meal" }, red ? { w: r2(P.used + P.f) } : {}));
    renderBoard(); FX.play(bad ? "over" : "mark", true); FX.buzz(bad ? "heavy" : "medium");
    if (bad && window.ORDO_HALL) setTimeout(() => window.ORDO_HALL.fall(v.id), 1500);
    return bad ? "breach" : k;
  }

  /* ---- віхи ---- */
  const nextMilestone = (s) => D.MILESTONES.find((m) => m > s) || null;

  /* ---- цитати без повторів ---- */
  function nextQuote() {
    let q = LS.get("ordo.qQueue", []);
    const last = LS.get("ordo.qLast", -1);
    if (!Array.isArray(q) || q.length === 0 || q.some((i) => !(i >= 0 && i < D.QUOTES.length))) {
      q = [...Array(D.QUOTES.length).keys()];
      for (let i = q.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [q[i], q[j]] = [q[j], q[i]]; }
      if (q.length > 1 && q[0] === last) [q[0], q[1]] = [q[1], q[0]];
    }
    const idx = q.shift();
    LS.set("ordo.qQueue", q); LS.set("ordo.qLast", idx);
    return D.QUOTES[idx];
  }
  function hashDay(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }

  /* ---- рідкісні знаки дня ---- */
  function daySigns() {
    const signs = [], marks = [100, 50, 30, 10, 3, 1];
    /* 30.11.2026: брифінг «Сталої» — щоранку етап подорожі: доба етапу й сюжетні місії */
    { const STY = window.ORDO_STORY, p = STY && STY.period ? STY.period() : null;
      if (p) { const dd = (a, b) => Math.round((Date.parse(b + "T12:00:00") - Date.parse(a + "T12:00:00")) / 864e5), t0 = todayKey(), from = p.id === "p0" ? "2026-12-01" : p.from;
        const g = STY.gateOf ? STY.gateOf(p) : null, pre = t0 < from;
        signs.push({ kicker: `Етап · ${p.t}`, num: pre ? dd(t0, from) : dd(from, t0) + 1, unit: pre ? "до початку підготовки" : `${p.id === "p0" ? "доба підготовки" : "доба етапу"} з ${dd(from, p.to) + 1}`,
          vow: g ? (g.pending ? p.sub : t0 < g.from ? `сюжетні місії — з ${+g.from.slice(8)} ${MONTHS[+g.from.slice(5, 7) - 1]}` : `сюжетні місії: ${g.done} з ${g.need}`) : p.sub, text: p.sub }); } }
    D.VOWS.forEach((v) => {
      const s = streak(v), nm = nextMilestone(s);
      if (nm && nm >= 180 && marks.includes(nm - s)) {
        signs.push({ kicker: "Віха близько", num: nm - s, unit: daysWord(nm - s), vow: v.name,
          text: nm === 365 ? "Повний оберт навколо Сонця вже видно на радарі. Тримай курс." : `До віхи ${nm}. Тримай курс.` });
      }
    });
    const total = D.VOWS.reduce((a, v) => a + streak(v), 0);
    if (total >= 50 && total % 50 < D.VOWS.length) {
      signs.push({ kicker: "Наліт екіпажу", num: total, unit: daysWord(total) + " на курсі", vow: "усі протоколи разом", text: "Багато заклепок — один корпус." });
    }
    return signs;
  }

  /* ================================================================ ТАБЛО === */
  function winPill(v) {
    const L = limitOf(v), used = Math.min(L, windowsUsed(v)), over = oversIn(v);
    return winDots(L, L - used, 0, L - v.window.limit) + '<span class="wd wd--over"></span>'.repeat(over);
  }
  /* кружечки: повні, один почато (--f — скільки лишилось), порожні; take — частка, що зараз зніметься (підказка в доповіді); plus — скільки останніх додано ілюмінатором */
  function winDots(L, left, take, plus) {
    const keep = r2(left - (take || 0)); let h = "";
    for (let i = 0; i < L; i++) { const a = Math.max(0, Math.min(1, r2(keep - i))), b = Math.max(0, Math.min(1, r2(left - i)));
      const x = plus && i >= L - plus ? " wd--plus" : "";
      h += b <= 0 ? `<span class="wd${x}"></span>` : a >= 1 ? `<span class="wd wd--on${x}"></span>` : `<span class="wd wd--part${x}" style="--f:${a};--g:${b}"></span>`; }
    return h;
  }
  /* 4.12.2026: ставлення екіпажу — значок на портреті (ORDO_CREW у hall.js), холодні блякнуть */
  const relB = (id) => (window.ORDO_CREW && window.ORDO_CREW.badge ? window.ORDO_CREW.badge(id) : "");
  const lostOf = (id) => !!(window.ORDO_CREW && window.ORDO_CREW.lost && window.ORDO_CREW.lost(id));      // 31.12.2026: пішов з історії (hall.js lostAt)
  const leadOf = (id) => (lostOf(id) ? window.ORDO_CREW.alive(id) : id);      // хто веде протокол зараз
  const relCls = (id) => { const r = window.ORDO_CREW && window.ORDO_CREW.rel ? window.ORDO_CREW.rel(id) : null; return r && (r.cls === "cold" || r.cls === "cool" || r.cls === "lost") ? ` is-${r.cls}` : ""; };
  window.addEventListener("ordo-crew", () => { clearTimeout(window.__crewT); window.__crewT = setTimeout(() => { try { renderBoard(); } catch (e) {} }, 300); });
  /* 7.12.2026: Командор має обличчя — портрет у ядрі атома (орбіти позаду й попереду), електрони кружляють; ставлення — значок, як в офіцерів.
     Без арту — давнє ядро-сяйво (портрет просто не вставляється) */
  function crestFace(cb) {
    const K = (D.KEEPERS || {}).supreme, f = $("crestFace"), med = cb.querySelector(".crest__med"); if (!f || !med) return;
    const src = K && K.art; med.classList.toggle("has-face", !!src);
    if (src && f.dataset.src !== src) { f.dataset.src = src; f.innerHTML = `<img src="${src}" alt="" draggable="false">`; }
    let rb = cb.querySelector(".rel"); const rh = relB("supreme");
    if (rb) rb.remove(); if (rh) cb.insertAdjacentHTML("beforeend", rh);
    if (reduce || cb.dataset.el) return; cb.dataset.el = "1";
    const back = cb.querySelector(".crest__orb--back"), el = $("crestEl"); if (!back || !el) return;
    const E = [[0, 7.5, 0], [60, 11, -3.1], [-60, 9.2, -6.4]];             // кут орбіти, оберт (с), зсув фази — три електрони не зустрічаються
    const dot = ([a, d, o]) => `<circle class="crest__e" r="2.3"><animateMotion dur="${d}s" begin="${o}s" repeatCount="indefinite"><mpath href="#cmOrb"/></animateMotion></circle>`;
    back.insertAdjacentHTML("beforeend", E.map((e) => `<g transform="rotate(${e[0]} 50 50)">${dot(e)}</g>`).join(""));
    el.innerHTML = E.map((e) => `<g transform="rotate(${e[0]} 50 50)"><g clip-path="url(#cmFront)">${dot(e)}</g></g>`).join("");
  }
  function renderBoard() {
    renderPledges();
    const ct = $("crestTitle"); if (ct) ct.textContent = D.APP_CONFIG.title;
    const cs = $("crestSub"); if (cs) cs.textContent = D.APP_CONFIG.subtitle;
    const fd = $("footDate"); if (fd) fd.innerHTML = fmtShort(new Date()) + (VER ? `<span class="board__ver">v${VER}</span>` : "");
    const ul = $("oaths"); if (!ul) return;
    ul.innerHTML = "";
    /* «є що сказати»: Командор і офіцери світяться кольором рідкості свого слова; тизер — рідкісна історія чи порада, торкнись */
    const DY = window.ORDO_DAY, nf = (id) => (DY && DY.newsFor ? DY.newsFor(id) : null);
    const cb = $("crestBtn"); if (cb) { const n = nf("supreme"); cb.className = "crest__btn" + (n ? ` has-news rar-${n.rar}` : "") + (DY && DY.lohOn && DY.lohOn() ? " is-loh" : "") + relCls("supreme"); crestFace(cb); }
    let tz = $("teaser"); if (!tz) { tz = document.createElement("div"); tz.id = "teaser"; ul.parentNode.insertBefore(tz, ul); }
    tz.innerHTML = (DY && DY.teaserHTML ? DY.teaserHTML("board") : "") + (DY && DY.holdHTML ? DY.holdHTML(todayKey(), "board") : ""); if (DY && DY.boardSig) ul.dataset.news = DY.boardSig(); if (DY && DY.teaserDots) DY.teaserDots();
    D.VOWS.forEach((v) => {
      const s = streak(v), nm = nextMilestone(s);
      const prog = nm ? Math.min(100, (s / nm) * 100) : 100;
      const frozen = !!(v.window && todayMark(v));
      /* 30.11.2026: лаконічно — віха як чіп «◎ 500 · 106 д»; без «ціль» і «вірних» */
      const ms = nm ? `<span class="oath__ms" title="наступна віха"><i></i>${nm}<em>${nm - s} д</em></span>` : `<span class="oath__ms is-all"><i></i>усі віхи</span>`;
      let sub;
      const nw = v.window && !frozen ? nextWin(v) : null;
      if (v.window) sub = `<span class="win" data-mark="${v.id}" role="button" aria-label="Відмітити вікно">${winPill(v)}</span>${frozen ? `<span class="oath__frost">сьогодні заморожено${v.window.gap ? ` · наступне з ${fmtKey((() => { const d = new Date(); d.setDate(d.getDate() + v.window.gap); return keyOf(d); })())}` : ""}</span>` : nw ? `<span class="oath__frost">вікно — з ${fmtKey(nw)}</span>` : ms}`;
      else sub = ms;
      const li = document.createElement("li");
      const btn = document.createElement("div");
      btn.className = "oath" + (frozen ? " oath--frozen" : ""); btn.setAttribute("role", "button"); btn.tabIndex = 0; btn.dataset.id = v.id;
      btn.innerHTML =
        `<span class="oath__icon"><svg><use href="#i-${v.icon}"></use></svg></span>` +
        `<span class="oath__body"><span class="oath__name">${v.name}</span><span class="oath__sub">${sub}</span></span>` +
        `<span class="oath__count"><span class="oath__num" data-n="${s}">${s}</span><span class="oath__unit">${daysWord(s)}</span></span>` +
        (D.KEEPERS && D.KEEPERS[v.id] ? (() => { const lid = leadOf(v.id), K = lid === v.id ? D.KEEPERS[v.id] : window.ORDO_CREW.face(v.id); return `<span class="oath__kp${nf(v.id) ? ` has-news rar-${nf(v.id).rar}` : ""}${relCls(lid)}" data-kp="${v.id}" role="button" aria-label="Покликати офіцера: ${K.name}">${K.art ? `<img src="${K.art}" alt="">` : `<svg><use href="#i-helm"></use></svg>`}${relB(lid)}</span>`; })() : "") +
        `<span class="oath__ring" style="width:${prog}%"></span>`;
      btn.addEventListener("click", (e) => {
        const pill = e.target.closest && e.target.closest("[data-mark]");
        if (pill) { e.stopPropagation(); openMark(v.id); return; }
        if (e.target.closest && e.target.closest("[data-kp]")) { e.stopPropagation(); FX.buzz("light"); window.ORDO_HALL.callKeeper(v.id); return; }
        openSheet(v.id);
      });
      btn.addEventListener("keydown", (e) => { if (e.key === "Enter") openSheet(v.id); });
      li.appendChild(btn); ul.appendChild(li);
    });
  }
  function flashRow(id, cls) {
    const row = document.querySelector(`.oath[data-id="${id}"]`);
    if (row) { row.classList.remove(cls); void row.offsetWidth; row.classList.add(cls); }
  }
  function countUp() {
    if (reduce) return;
    const els = document.querySelectorAll(".oath__num"), t0 = performance.now(), dur = 1400;
    const ease = (x) => 1 - Math.pow(1 - x, 3);
    /* ширина — одразу як у кінцевого числа: інакше «0 → 358» щокадру міняє ширину й трясе весь рядок */
    els.forEach((el) => {
      el.style.display = "inline-block"; el.style.textAlign = "right"; el.style.whiteSpace = "nowrap";
      const fin = el.textContent, n = fin.length; let w = el.getBoundingClientRect().width;            // цифри різної ширини: беремо найширше число такої довжини
      ["0", "8", "4"].forEach((d) => { el.textContent = d.repeat(n); w = Math.max(w, el.getBoundingClientRect().width); });
      el.style.width = `${Math.ceil(w)}px`; el.textContent = "0";
    });
    (function frame(now) {
      const k = Math.min(1, (now - t0) / dur);
      els.forEach((el) => { el.textContent = Math.round(ease(k) * (+el.dataset.n || 0)); });
      if (k < 1) requestAnimationFrame(frame);
    })(t0);
  }

  /* ---- кодекс: плавне розгортання ---- */
  const setFold = (id, open) => { const f = $(id); if (f) f.classList.toggle("open", open); };
  const isOpen = (id) => { const f = $(id); return !!(f && f.classList.contains("open")); };

  /* ================================================================ ШТОРКА == */
  let sheetVow = null;
  function fillSheet() {
    const v = vowById(sheetVow); if (!v) return;
    const s = streak(v), nm = nextMilestone(s);
    const T = $("shTitle"); if (T) T.textContent = v.name;
    const St = $("shStat"); if (St) St.textContent = `${s} ${daysWord(s)} стійко` + (v.window && todayMark(v) ? " · сьогодні заморожено" : "");
    const Ic = $("shIcon"); if (Ic) Ic.innerHTML = `<use href="#i-${v.icon}"></use>`;
    const Nx = $("shNext"); if (Nx) Nx.textContent = nm ? `${nm} (через ${nm - s} ${daysWord(nm - s)})` : "усі взято";
    const B = $("shBest"); if (B) B.textContent = `${bestOf(v)} ${daysWord(bestOf(v))}`;
    const wr = $("shWinRow"), w = $("shWin"), mb = $("shMark");
    if (wr) wr.hidden = !v.window;
    if (mb) mb.hidden = !v.window;
    const pb = $("shPlus"); if (pb) pb.hidden = !(v.window && winReady());
    if (v.window && w) { const u = windowsUsed(v), o = oversIn(v); w.textContent = `${winN(u)} з ${limitOf(v)}` + (limitOf(v) > v.window.limit ? " · одне запасне" : "") + (o ? ` · зривів ${o}` : ""); }
    const di = $("shDate"); if (di) { di.value = STARTS[v.id]; di.max = todayKey(); }
    renderExiles(v);
  }

  /* ======================================================= ЗАГЛУШЕНІ (Мовчання) ===
     Людина в списку — нуль контакту з обох боків до кінця строку (від 180 днів); минув — виходить сама.
     Зрив з людиною (відповів) чи прибрати її до строку — зрив Мовчання; відлік інших людей триває.
     ordo.exiles: { list: { id: { id, n, from, days, st: on|broke|out|done|free, end, mt } } } */
  const EXILE_VOW = "silence", EXILE_MIN = 180;
  const exGet = () => { const E = LS.get("ordo.exiles", { list: {} }); E.list = E.list || {}; return E; };
  const exSave = (E) => LS.set("ordo.exiles", E);
  const dDiff = (a, b) => Math.round((Date.parse(b + "T12:00:00") - Date.parse(a + "T12:00:00")) / 864e5);
  const exLeft = (e) => e.days - dDiff(e.from, todayKey());
  function exTick() {                                           // строк минув — людина виходить сама
    const E = exGet(); let ch = false;
    Object.values(E.list).forEach((e) => { if (e.st === "on" && exLeft(e) <= 0) { e.st = "done"; e.end = todayKey(); e.mt = Date.now(); ch = true; } });
    if (ch) exSave(E);
    return E;
  }
  let exArm = null;                                             // перший тап по «Зрив» / «Прибрати» — підтвердження, другий — дія
  function renderExiles(v) {
    const box = $("shExile"); if (!box) return;
    if (!v || v.id !== EXILE_VOW) { box.hidden = true; box.innerHTML = ""; return; }
    const E = exTick(), all = Object.values(E.list);
    const on = all.filter((e) => e.st === "on").sort((a, b) => exLeft(a) - exLeft(b));
    const broke = all.filter((e) => e.st === "broke" && e.end && dDiff(e.end, todayKey()) <= 14);
    const row = (e) => { const L = exLeft(e), pct = Math.max(0, Math.min(100, (1 - L / e.days) * 100));
      return `<li class="exile__it"><div class="exile__top"><b>${esc(e.n)}</b><span class="exile__left">ще ${L} ${daysWord(L)}</span></div>
        <div class="exile__bar"><i style="width:${pct.toFixed(1)}%"></i></div>
        <div class="exile__acts"><button type="button" class="exile__btn exile__btn--br${exArm === "br:" + e.id ? " is-armed" : ""}" data-exbr="${e.id}">${exArm === "br:" + e.id ? "Так, був контакт — зрив" : "Зрив"}</button>
        <button type="button" class="exile__btn${exArm === "out:" + e.id ? " is-armed" : ""}" data-exout="${e.id}">${exArm === "out:" + e.id ? "Прибрати до строку — це зрив" : "Прибрати"}</button></div></li>`; };
    box.hidden = false;
    box.innerHTML = `<div class="exile__h">Заглушені <em>${on.length}</em></div>
      ${on.length ? `<ul class="exile__ls">${on.map(row).join("")}</ul>` : `<p class="exile__empty">Список порожній.</p>`}
      ${broke.map((e) => `<div class="exile__again"><span>«${esc(e.n)}»: зрив ${fmtShort(new Date(e.end + "T12:00:00"))}. Що далі?</span>
        <div class="exile__acts"><button type="button" class="exile__btn exile__btn--gold" data-exagain="${e.id}">Вигнати знову на ${EXILE_MIN} днів</button><button type="button" class="exile__btn" data-exfree="${e.id}">Відпустити</button></div></div>`).join("")}
      <div class="exile__add"><input type="text" id="exName" maxlength="40" placeholder="Імʼя" autocomplete="off"><select id="exDays"><option value="180">180 днів</option><option value="270">270 днів</option><option value="365">рік</option></select><button type="button" class="exile__btn exile__btn--gold" data-exadd>Вигнати</button></div>`;
  }
  function exBreach(e, why) {
    const v = vowById(EXILE_VOW); if (!v) return;
    breach(v, why); renderBoard();
    FX.play("reset", true); FX.buzz("heavy"); flashRow(v.id, "oath--fall");
  }
  document.addEventListener("click", (ev) => {
    const box = $("shExile"); if (!box || box.hidden || !box.contains(ev.target)) return;
    const b = ev.target.closest("button"); if (!b) return;
    const E = exGet(), id = b.dataset.exbr || b.dataset.exout || b.dataset.exagain || b.dataset.exfree, e = id && E.list[id], t = todayKey();
    if (b.dataset.exbr || b.dataset.exout) {
      const k = (b.dataset.exbr ? "br:" : "out:") + id;
      if (exArm !== k) { exArm = k; FX.buzz("medium"); renderExiles(vowById(EXILE_VOW)); return; }
      exArm = null; if (!e) return;
      e.st = b.dataset.exbr ? "broke" : "out"; e.end = t; e.mt = Date.now(); exSave(E);
      exBreach(e, b.dataset.exbr ? "exile-contact" : "exile-out"); fillSheet(); return;
    }
    if (b.dataset.exagain && e) { e.st = "free"; e.mt = Date.now(); const nid = e.id.split("~")[0] + "~" + t; E.list[nid] = { id: nid, n: e.n, from: t, days: EXILE_MIN, st: "on", mt: Date.now() }; exSave(E); FX.buzz("light"); renderExiles(vowById(EXILE_VOW)); return; }
    if (b.dataset.exfree && e) { e.st = "free"; e.mt = Date.now(); exSave(E); FX.buzz("light"); renderExiles(vowById(EXILE_VOW)); return; }
    if (b.hasAttribute("data-exadd")) {
      const nm = ($("exName") && $("exName").value || "").trim(), days = Math.max(EXILE_MIN, +($("exDays") && $("exDays").value) || EXILE_MIN);
      if (!nm) { $("exName") && $("exName").focus(); return; }
      const nid = nm.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").slice(0, 24) + "~" + t + "~" + Date.now().toString(36).slice(-3);
      E.list[nid] = { id: nid, n: nm, from: t, days, st: "on", mt: Date.now() }; exSave(E); FX.play("mark", true); FX.buzz("medium"); renderExiles(vowById(EXILE_VOW));
    }
  });
  function openSheet(id) {
    { const kb = $("shKeeper"), K0 = D.KEEPERS && D.KEEPERS[id], K = K0 && lostOf(id) ? Object.assign({}, window.ORDO_CREW.face(id), { art: window.ORDO_CREW.face(id).art, title: "веде протокол" }) : K0; if (kb) { kb.hidden = !K; if (K) kb.innerHTML = `${K.art ? `<img class="sh-kp" src="${K.art}" alt="">` : ""}<span><em>${K.title || "офіцер протоколу"}</em><b>${K.name}</b></span>`; } }
    sheetVow = id; fillSheet();
    const has = !!(D.CODEX && D.CODEX[id]);
    const cx = $("shCodex"); if (cx) { cx.textContent = has ? D.CODEX[id] : ""; cx.scrollTop = 0; }
    setFold("shFold", false);
    const ch = $("shCodexChev"); if (ch) ch.textContent = "розгорнути";
    const cb = $("shCodexBtn"); if (cb) cb.hidden = !has;
    FX.play("open", true); FX.buzz("light");
    $("scrim") && $("scrim").classList.add("open");
    $("sheet") && $("sheet").classList.add("open");
  }
  const closeSheet = () => { $("scrim") && $("scrim").classList.remove("open"); $("sheet") && $("sheet").classList.remove("open"); };
  on("shClose", "click", closeSheet);
  on("scrim", "click", () => { closeSheet(); closeMark(); closeGoalSheet(); });
  on("shDate", "change", (e) => {
    if (!e.target.value) return;
    const v = vowById(sheetVow);
    logPush({ k: "edit", v: v.id, d: todayKey(), from: STARTS[v.id], to: e.target.value });
    setStart(v.id, e.target.value); fillSheet(); renderBoard();
  });
  on("shCodexBtn", "click", () => {
    const open = !isOpen("shFold"); setFold("shFold", open);
    const ch = $("shCodexChev"); if (ch) ch.textContent = open ? "згорнути" : "розгорнути";
    FX.play("fold", true); FX.buzz("light");
  });
  on("shMark", "click", () => { const id = sheetVow; closeSheet(); setTimeout(() => openMark(id), 320); });
  on("shPlus", "click", () => { closeSheet(); setTimeout(() => window.ORDO_GOLD.openWin(), 320); });

  /* ---- ручний зрив ---- */
  const closeConfirm = () => { $("confirm") && $("confirm").classList.remove("open"); };
  on("shReset", "click", () => { const n = $("cfName"); if (n) n.textContent = vowById(sheetVow).name; FX.buzz("medium"); $("confirm") && $("confirm").classList.add("open"); });
  on("cfNo", "click", closeConfirm);
  on("cfYes", "click", () => {
    const v = vowById(sheetVow);
    breach(v, "manual");
    closeConfirm(); closeSheet(); renderBoard();
    FX.play("reset", true); FX.buzz("heavy"); flashRow(v.id, "oath--fall");
    if (window.ORDO_HALL) setTimeout(() => window.ORDO_HALL.fall(v.id), 1500);
  });
  /* офіцер протоколу — з шторки */
  on("shKeeper", "click", () => { const id = sheetVow; closeSheet(); if (window.ORDO_HALL) setTimeout(() => window.ORDO_HALL.callKeeper(id), 320); });
  /* щит на табло — поклик Командора офіцера */
  /* тап — Командор; затиснути на 10 с — Тривожний протокол: щит наливається світлом, серце (світло й глухий удар) повільнішає, на 10-й — спалах.
     Відпустив раніше — нічого не вмикається. На iPhone вебзастосунок не може вібрувати під час затиску — тому серце видно й чути */
  (function shieldHold() {
    const b = $("crestBtn"), hint = document.querySelector(".crest__hint"); if (!b) return;
    const HOLD = 2500, TAP = 450, HINT = hint ? hint.textContent : "";
    let t0 = 0, raf = 0, beatT = 0, ac = null;
    const thump = (v) => { if (!FX.enabled) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); const n = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
      o.type = "sine"; o.frequency.setValueAtTime(62, n); o.frequency.exponentialRampToValueAtTime(40, n + 0.22); g.gain.setValueAtTime(0.0001, n); g.gain.exponentialRampToValueAtTime(0.55 * v, n + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, n + 0.28);
      o.connect(g).connect(ac.destination); o.start(n); o.stop(n + 0.3); } catch (e) {} };
    const prog = () => Math.min(1, (performance.now() - t0) / HOLD);
    function beat() {
      const p = prog(); thump(0.55 + 0.45 * p); FX.buzz("medium"); setTimeout(() => { thump(0.3); FX.buzz("light"); }, 170);
      b.classList.remove("is-beat"); void b.offsetWidth; b.classList.add("is-beat");
      beatT = setTimeout(beat, 430 + 760 * p);                    // серце заспокоюється: удари рідшають
    }
    function frame() {
      const p = prog(); b.style.setProperty("--p", p.toFixed(3));
      if (hint && p > 0.15) hint.textContent = "Тривожний протокол…";
      if (p >= 1) { finish(); return; } raf = requestAnimationFrame(frame);
    }
    function stop() { cancelAnimationFrame(raf); clearTimeout(beatT); b.classList.remove("is-charging", "is-beat"); b.style.removeProperty("--p"); if (hint) hint.textContent = HINT; }
    function finish() {
      stop(); t0 = 0;
      thump(0.8); FX.buzz("medium");
      if (window.ORDO_DAY && window.ORDO_DAY.lohConfirm) window.ORDO_DAY.lohConfirm();     // вмикає повзунок у вікні — випадково не спрацює
    }
    b.addEventListener("pointerdown", (e) => { if (e.button > 0 || t0) return; t0 = performance.now(); b.classList.add("is-charging"); raf = requestAnimationFrame(frame); beatT = setTimeout(beat, 650); });
    b.addEventListener("pointerup", () => { if (!t0) return; const dt = performance.now() - t0; stop(); t0 = 0; if (dt < TAP && window.ORDO_HALL) window.ORDO_HALL.commander(); });     // 30.11.2026: тап — розмова з Командором; «мені важко» — всередині меню
    ["pointercancel", "pointerleave"].forEach((ev) => b.addEventListener(ev, () => { if (t0) { stop(); t0 = 0; } }));
    b.addEventListener("contextmenu", (e) => e.preventDefault());
    b.addEventListener("click", (e) => { if (e.detail === 0 && window.ORDO_HALL) window.ORDO_HALL.panic(); });   // клавіатура
  })();
  document.addEventListener("click", (e) => { const m = e.target.closest && e.target.closest("[data-medals]"); if (m) showTab(m.dataset.medals || "medals"); });
  document.addEventListener("click", (e) => { if (e.target.closest && e.target.closest("[data-hold]")) { FX.buzz("light"); showTab("day"); } });
  document.addEventListener("click", (e) => { const t = e.target.closest && e.target.closest("[data-tz]"); if (!t || !window.ORDO_DAY || !window.ORDO_DAY.playTeaser) return; FX.buzz("light"); window.ORDO_DAY.playTeaser(t.dataset.tz); });

  /* ======================================================= ВІДМІТКА ВІКНА === */
  let markVow = null, markN = 1;
  /* window.gap — не частіше ніж раз на стільки днів (Чистота: раз на тиждень); скільки днів від попередньої відмітки */
  const sinceMark = (v) => R.sinceMark(LOG, v, todayKey());
  /* 1.12.2026: вікно з паузою (Фільтр — раз на 7 днів): з якого дня наступне не буде зривом */
  const nextWin = (v) => { const W = v.window; if (!W || !W.gap) return null; const last = LOG.filter((e) => e.k === "mark" && e.v === v.id).map((e) => e.d).sort().pop(); if (!last) return null;
    const d = parseLocal(last); d.setDate(d.getDate() + W.gap); const k = keyOf(d); return k > todayKey() ? k : null; };
  /* ціле вікно на сьогодні поглинає частку, яку вже зняла доповідь */
  const todayPart = (v) => R.logOn(LOG, v, "part", todayKey());
  const usedToday = (v) => R.usedToday(LOG, LS.get("ordo.spent", {}), v, todayKey());
  const markPlan = (v, n) => R.markPlan(LOG, LS.get("ordo.spent", {}), v, todayKey(), n);
  /* запасний ілюмінатор лежить у Трюмі й цього місяця ще не додавав вікна (gold.js) */
  const winReady = () => !!(window.ORDO_GOLD && window.ORDO_GOLD.winReady && window.ORDO_GOLD.winReady());
  function renderMark() {
    const v = vowById(markVow); if (!v) return;
    const W = v.window, lim = limitOf(v), used = usedToday(v), ex = todayMark(v), plan = markPlan(v, markN);
    const t = $("mkText"), yes = $("mkYes");
    let txt;
    if (plan === "breach-count") txt = `Понад ${W.perDay} за день — це зрив. Стрік почнеться з нуля.`;
    else if (plan === "update") txt = `Сьогодні вже відмічено: <b>${ex.n}</b>. Онови кількість за день — вікно не витрачається вдруге.`;
    else if (plan === "breach-gap") { const k = sinceMark(v); txt = `Попередня відмітка — ${k} ${daysWord(k)} тому. Не частіше разу на ${W.gap === 7 ? "тиждень" : W.gap + " днів"}: ця відмітка — зрив, стрік з нуля.`; }
    else if (plan === "same") txt = `Сьогодні вікно вже використано — день заморожено. Вдруге воно не витрачається.`;
    else if (plan === "breach-limit" && used < lim) txt = `Цілого вікна вже нема: лишилось <b>${winN(lim - used)}</b>. Ця відмітка — зрив, стрік з нуля.${v.id === "temperance" ? " Якщо день був не зовсім поганий — постав оцінку в доповіді, вона зніме лише частку." : ""}`;
    else if (plan === "breach-limit") txt = `Вікна у ${MONTHS_LOC[new Date().getMonth()]} вичерпано (${lim} з ${lim}). Ця відмітка — зрив, стрік з нуля.`;
    else if (W.multi && ex) txt = `Сьогодні вже є вікно. Використати ще одне? Лишиться <b>${winN(lim - used - 1)} з ${lim}</b>. День уже заморожено, стрік не згорає.`;
    else { const nx = (() => { if (!W.gap) return ""; const d = new Date(); d.setDate(d.getDate() + W.gap); return ` Наступне — не раніше <b>${fmtShort(d)}</b>: частіше ніж раз на ${W.gap === 7 ? "тиждень" : W.gap + " днів"} — уже зрив.`; })();
      txt = `Використати вікно? Лишиться <b>${winN(lim - used - 1)} з ${lim}</b>. День заморожується — стрік не згорає.${nx}`; }
    if (t) t.innerHTML = txt;
    const bad = plan.startsWith("breach");
    if (yes) { yes.textContent = bad ? "Відмітити — зрив" : plan === "update" ? "Оновити" : plan === "same" ? "Зрозуміло" : "Відмітити"; yes.className = bad ? "btn btn--reset" : "btn btn--gold"; }
    const pl = $("mkPlus"); if (pl) pl.hidden = !(plan === "breach-limit" && winReady());
    const row = $("mkCountRow");
    if (row) row.querySelectorAll("button").forEach((b) => b.classList.toggle("is-on", +b.dataset.n === markN));
  }
  function openMark(id) {
    const v = vowById(id); if (!v || !v.window) return;
    markVow = id;
    const ex = todayMark(v);
    markN = ex && ex.n ? ex.n : 1;
    const ic = $("mkIcon"); if (ic) ic.innerHTML = `<use href="#i-${v.icon}"></use>`;
    const tt = $("mkTitle"); if (tt) tt.textContent = v.name;
    const cc = $("mkCount"), row = $("mkCountRow");
    if (cc) cc.hidden = !v.window.perDay;
    if (row && v.window.perDay) {
      let h = "";
      for (let i = 1; i <= v.window.perDay; i++) h += `<button type="button" data-n="${i}">${i}</button>`;
      h += `<button type="button" class="mk-over" data-n="${v.window.perDay + 1}">${v.window.perDay + 1}+</button>`;
      row.innerHTML = h;
    }
    renderMark();
    FX.play("open", true); FX.buzz("light");
    $("scrim") && $("scrim").classList.add("open");
    $("markModal") && $("markModal").classList.add("open");
  }
  const closeMark = () => { $("markModal") && $("markModal").classList.remove("open"); if (!($("sheet") && $("sheet").classList.contains("open"))) $("scrim") && $("scrim").classList.remove("open"); };
  on("mkCountRow", "click", (e) => { const b = e.target.closest("button"); if (!b) return; markN = +b.dataset.n; FX.buzz("light"); renderMark(); });
  on("mkNo", "click", closeMark);
  on("mkPlus", "click", () => { if (!markVow || !winReady() || !window.ORDO_GOLD.useWin(markVow)) return; FX.play("mark", true); FX.buzz("medium"); renderMark(); });
  on("markModal", "click", (e) => { if (e.target && e.target.id === "markModal") closeMark(); });
  on("mkYes", "click", () => {
    const v = vowById(markVow); if (!v) return;
    const plan = markPlan(v, markN), t = todayKey();
    if (plan === "same") { closeMark(); return; }
    if (plan === "update") { const ex = todayMark(v); ex.n = markN; ex.ts = Date.now(); saveLog(); }
    else if (plan === "mark") { const p = todayPart(v); if (p) LOG = LOG.filter((e) => e !== p); logPush({ k: "mark", v: v.id, d: t, n: v.window.perDay ? markN : undefined, w: r2(windowsUsed(v) + 1) }); }
    else breach(v, plan === "breach-count" ? "count" : plan === "breach-gap" ? "gap" : "limit", v.window.perDay ? markN : undefined);
    closeMark(); renderBoard();
    const bad = plan.startsWith("breach");
    FX.play(bad ? "over" : "mark", true); FX.buzz(bad ? "heavy" : "medium");
    flashRow(v.id, bad ? "oath--fall" : "oath--frost");
    if (bad && window.ORDO_HALL) setTimeout(() => window.ORDO_HALL.fall(v.id), 1500);
    if (!reduce) {
      const row = document.querySelector(`.oath[data-id="${v.id}"] .win`);
      if (row) { const kids = row.children, el = bad ? kids[kids.length - 1] : kids[Math.max(0, Math.floor(limitOf(v) - windowsUsed(v) + 0.001))]; if (el) el.classList.add(bad ? "wd--new" : "wd--spent"); }
    }
  });

  /* ---- протокол ---- */
  const closeProto = () => { $("protoModal") && $("protoModal").classList.remove("open"); };
  /* 31.12.2026: прогулянка «Сталою» в 3D — вантажиться лише тут, на вхід (walk.js) */
  const deck = () => { FX.buzz("light"); const b = $("walkBtn"); if (b) b.disabled = true; let quit = false; const G = window.ORDO_GATE; if (document.body.classList.contains("in-walk") || (G && G.busy)) { if (b) b.disabled = false; return; } if (G) { G.shut({ title: "Палуба", line: "Прокидаються системи", cancel: () => { quit = true; if (b) b.disabled = false; G.open("Іншим разом"); } }); G.set(.05); } import("./walk.js?v=13").then((m) => (quit ? null : m.open())).catch((e) => { console.error(e); if (G) G.open("Не вийшло"); const t = document.createElement("div"); t.className = "vtoast"; t.setAttribute("role", "status"); t.innerHTML = `<svg><use href="#i-ship"/></svg><span>Палуба не відкрилась. Спробуй ще раз.</span>`; document.body.appendChild(t); requestAnimationFrame(() => t.classList.add("show")); setTimeout(() => t.remove(), 4200); }).finally(() => { if (b) b.disabled = false; }); };
  on("walkBtn", "click", deck); if (/[?&#]deck\b/.test(location.search + location.hash)) setTimeout(deck, 1200);      // з ship.html — одразу на палубу
  on("shipBtn", "click", () => { if (window.ORDO_STORY) window.ORDO_STORY.mark(); if (window.ORDO_DAY && window.ORDO_DAY.skyMark) window.ORDO_DAY.skyMark(); const G = window.ORDO_GATE; if (!G) { location.href = "ship.html"; return; } if (G.busy) return; G.leave("ship"); G.shut({ title: "«Стала»", line: "Виводжу на екран" }).then(() => { location.href = "ship.html"; }); });      // «Стала» у 3D (23.12.2026)
  on("protoBtn", "click", () => {
    const t = $("protoText"); if (t) { t.textContent = (D.CODEX && D.CODEX.protocol) || ""; t.scrollTop = 0; }
    FX.play("fold", true); FX.buzz("light");
    $("protoModal") && $("protoModal").classList.add("open");
  });
  on("protoClose", "click", closeProto);
  on("protoModal", "click", (e) => { if (e.target && e.target.id === "protoModal") closeProto(); });

  /* ---- звук і вібро ---- */
  function renderSound() {
    const ic = $("sndIc"); if (ic) ic.innerHTML = `<use href="#i-${FX.enabled ? "bell" : "bell-off"}"></use>`;
    const b = $("sndBtn"); if (b) { b.classList.toggle("icobtn--off", !FX.enabled); b.setAttribute("aria-pressed", String(FX.enabled)); }
    const m = $("musBtn"), mOn = FX.enabled && FX.music;
    if (m) { m.classList.toggle("icobtn--off", !mOn); m.classList.toggle("is-playing", mOn); m.setAttribute("aria-pressed", String(mOn)); m.disabled = !FX.enabled; }
  }
  on("musBtn", "click", () => { FX.setMusic(!FX.music); renderSound(); FX.buzz("light"); if (FX.music) FX.play("toggle", true); });
  on("sndBtn", "click", () => { FX.set(!FX.enabled); renderSound(); if (FX.enabled) { FX.play("toggle", true); FX.buzz("light"); } });

  /* клавіатура на iPhone: поле в аркуші — над клавіатурою (місце знизу + прокрутка до поля) */
  document.addEventListener("focusin", (e) => {
    const t = e.target; if (!t || !/^(INPUT|TEXTAREA)$/.test(t.tagName) || !t.closest(".sheet, .dsheet")) return;
    document.body.classList.add("kb-open");
    setTimeout(() => { try { t.scrollIntoView({ block: "center", behavior: "smooth" }); } catch (x) { t.scrollIntoView(); } }, 320);
  });
  document.addEventListener("focusout", () => setTimeout(() => { const a = document.activeElement; if (!a || !/^(INPUT|TEXTAREA)$/.test(a.tagName)) document.body.classList.remove("kb-open"); }, 150));

  /* ================================================================ ВКЛАДКИ = */
  let TAB = "board", statsAt = 0;
  function showTab(name) {
    /* тап (чи подвійний тап) по іконці вкладки, на якій уже є, — плавно нагору до самого початку (День довгий: закрив унизу — відкрив унизу) */
    if (name === TAB) {
      if (window.scrollY > 0) { const rm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches; window.scrollTo({ top: 0, behavior: rm ? "auto" : "smooth" }); FX.buzz("light"); }
      return;
    }
    const back = TAB === "medals" && name === "stats" ? statsAt : 0; if (name === "medals") statsAt = window.scrollY;      // з Медалей — туди ж у Журналі, звідки прийшов
    TAB = name;
    document.querySelectorAll(".tab").forEach((t) => t.classList.toggle("is-on", t.dataset.tab === (name === "medals" ? "stats" : name)));
    document.querySelectorAll(".view").forEach((v) => v.classList.toggle("is-on", v.dataset.view === name));
    renderPledges();
    if (name === "stats") renderStats();
    if (name === "treasury") renderTreasury();
    if (name === "goals") renderGoals();
    if (name === "day" && window.ORDO_DAY) window.ORDO_DAY.shown();
    if (name === "armory" && window.ORDO_ARM) window.ORDO_ARM.renderArmory();
    if (name === "medals" && window.ORDO_DAY) window.ORDO_DAY.renderMedals();
    if (window.ORDO_PANEL) window.ORDO_PANEL.draw();          // показники вгорі — одразу, без стрибка верстки
    window.scrollTo(0, back);
    FX.play("tab", true); FX.buzz("light");
  }
  on("tabs", "click", (e) => { const t = e.target.closest(".tab"); if (t) showTab(t.dataset.tab); });

  /* ================================================================ ЖУРНАЛ = */
  let statsOffset = 0;   // 0 — поточний місяць, -1 — попередній…
  function statsMonth() { const d = new Date(); return monthKey(new Date(d.getFullYear(), d.getMonth() + statsOffset, 1)); }
  function dayState(v, dk) {
    const t = todayKey();
    if (dk > t) return "f";
    if (dk < SINCE) return "x";
    if (LOG.some((e) => e.k === "breach" && e.v === v.id && e.d === dk)) return "b";
    if (LOG.some((e) => e.k === "mark" && e.v === v.id && e.d === dk)) return "w";
    return "c";
  }
  let statsMode = LS.get("ordo.statsMode", "month");   // month | year
  let statsYearOff = 0;
  const MON3 = ["січ","лют","бер","кві","тра","чер","лип","сер","вер","жов","лис","гру"];
  const brWord = (n) => pluralUk(n, ["зрив", "зриви", "зривів"]);

  function renderLog() {
    const ev = LOG.slice().reverse().slice(0, 30);
    let h = `<div class="st-h">Записи</div>`;
    if (!ev.length) return h + `<p class="st-empty">Поки що чисто. Кожна відмітка, зрив і виконана ціль зʼявляться тут.</p>`;
    return h + `<ul class="st-log">` + ev.map((e) => {
      let nm = "", what = "", cls = "";
      if (e.k === "call") { nm = "Командор офіцер"; const st = (D.PANIC && D.PANIC.states.find((x) => x.id === e.st)) || null;
        what = e.st === "held" ? "хвиля минула — встояв" : `покликав${st ? " · " + st.t.toLowerCase() : ""}`; cls = "c"; }
      else if (e.k === "goal") { nm = e.kind === "y" ? "Ціль року" : "Ціль місяця"; what = esc(e.t.length > 34 ? e.t.slice(0, 33) + "…" : e.t); cls = "g"; }
      else if (e.k === "pledge") { nm = e.st === "broken" ? "Присягу зламано" : "Присяга"; what = esc(e.t || ""); cls = e.st === "broken" ? "b" : "g"; }
      else if (e.k === "gone") { nm = `${GONE_N[e.what] || "Запис"} · ${e.what === "quest" || e.what === "game" || e.what === "book" || e.what === "watch" ? "відпущено" : "видалено"}`; what = `${esc(e.t || "")}${e.why ? `<i class="lg-why">«${esc(e.why)}»</i>` : ""}`; cls = "x"; }
      else {
        const v = vowById(e.v); nm = v ? v.name : e.v;
        if (e.k === "part" || (e.k === "mark" && e.f != null)) { what = `${e.v === "temperance" ? "їжа: " : ""}−${winN(e.f)} ${e.f === 1 ? "вікно" : "вікна"}`; cls = "w"; }
        else if (e.k === "mark") { what = `вікно ${e.w && e.w % 1 ? "" : e.w || ""}${e.n ? ` · ${e.n}` : ""}`; cls = "w"; }
        else if (e.k === "breach") { what = ({ manual: "зрив", limit: "зрив: понад ліміт", count: `зрив: ${e.n || ""} за день`, brm: "зрив: порушено BRM", deposit: "зрив: депозит не за правилом", gap: "зрив: частіше, ніж можна", "exile-contact": "зрив: контакт із Заглушеним" }[e.why] || "зрив") + (e.prev ? ` · було ${e.prev}` : ""); cls = "b"; }
        else if (e.k === "plus") { what = "+1 вікно · запасний ілюмінатор"; cls = "g"; }
        else if (e.k === "edit") { what = `старт → ${fmtKey(e.to)}`; cls = "e"; }
      }
      return `<li class="ev-${cls}"><span class="lg-d">${fmtKey(e.d)}</span><span class="lg-v">${esc(nm)}</span><span class="lg-w">${what}</span></li>`;
    }).join("") + `</ul>`;
  }

  /* медальйон офіцера з реплікою (Каллі, Інтендант) */
  const cardId = (who) => who === D.SENESCHAL ? "seneschal" : who === D.CHRONICLER ? "chronicler" : Object.keys(D.KEEPERS || {}).find((k) => D.KEEPERS[k] === who) || "";
  const medallion = (who, fig, text, cls) => window.ORDO_HALL && who ? `<div class="md${cls ? " " + cls : ""}"><div class="md__fig${who.art ? relCls(cardId(who)) : ""}"${who.art ? ` data-card="${cardId(who)}"` : ""}>${who.art ? relB(cardId(who)) : ""}${who.art ? `<img class="md__img" src="${esc(who.art)}" alt="">` : window.ORDO_HALL.figure(typeof fig === "string" ? { head: fig } : fig)}</div>
    <div class="md__txt"><div class="md__who">${esc(who.name)} · ${esc(who.title)}</div><p class="md__say">${window.ORDO_MARK ? window.ORDO_MARK(esc(text)) : esc(text)}</p></div></div>` : "";
  const fill = (tpl, o) => tpl.replace(/\{(\w+)\}/g, (_, k) => o[k] != null ? o[k] : "");
  function chronicler() {
    const C = D.CHRONICLER; if (!C) return "";
    const mk = monthKey(), falls = LOG.filter((e) => e.k === "breach" && e.d.slice(0, 7) === mk).length;
    const held = LOG.filter((e) => e.k === "call" && e.st === "held" && e.d.slice(0, 7) === mk).length;
    const best = D.VOWS.slice().sort((a, b) => streak(b) - streak(a))[0];
    let t = falls ? fill(C.falls, { n: falls }) : C.clean;
    t += " " + (held ? fill(C.calls, { n: `${held} ${pluralUk(held, ["раз", "рази", "разів"])}` }) : fill(C.best, { vow: best.name, days: `${streak(best)} ${daysWord(streak(best))}` }));
    return medallion(C, "hood", t);
  }
  /* Рада екіпажу: хто з офіцерів говорить про ціль — офіцер протоколу, інтендант (місяць) чи Командор (рік) */
  const pickR = (a0) => { const a = window.ORDO_CREW && window.ORDO_CREW.clean ? window.ORDO_CREW.clean(a0) : a0; return a && a.length ? a[Math.floor(Math.random() * a.length)] : ""; };      // clean — без реплік, де згадано того, кого вже нема
  let senSay = null;                                   // свіжа похвала інтенданта після виконаної цілі
  function cheer(it) { const C = D.COUNCIL; if (C && C.cheer) senSay = { t: fill(pickR(C.cheer), { goal: it.t }), at: Date.now() }; }
  function witness(kind, it) {
    if (it && tyOf(it) === "vows") {
      const vs = vowsOf(it).filter((v) => D.KEEPERS && D.KEEPERS[v.id] && !lostOf(v.id));
      if (vs.length && vs.length < D.VOWS.length) { const v = pickR(vs); return { who: D.KEEPERS[v.id], fig: { icon: v.icon, look: D.KEEPERS[v.id].look }, keeper: true }; }
    }
    if (kind === "y" && D.KEEPERS && D.KEEPERS.supreme && !lostOf("supreme")) return { who: D.KEEPERS.supreme, fig: { supreme: true, look: D.KEEPERS.supreme.look } };
    if (lostOf("seneschal")) return { who: window.ORDO_CREW.face("seneschal"), fig: { head: "hood" } };
    return { who: D.SENESCHAL, fig: { head: "plume", look: D.SENESCHAL && D.SENESCHAL.look } };
  }
  function voice(id, w, text) {
    const el = $(id); if (!el || !w || !w.who || !text) return;
    el.hidden = false; el.innerHTML = medallion(w.who, w.fig, text, "md--voice");
  }
  function recapText(kind, key) {
    const C = D.COUNCIL; if (!C || !C.recap) return "";
    let pk;
    if (kind === "y") pk = String(+key - 1);
    else { const [y, m] = key.split("-").map(Number); pk = m === 1 ? `${y - 1}-12` : `${y}-${pad(m - 1)}`; }
    const P = peek(kind, pk);
    if (!P || !P.res || !P.items.length) return C.recap.none;
    const pct = pctOf(P), aw = awardOf(kind, pk, P);
    return fill(C.recap[aw.tier] || C.recap.none, { medal: aw.name, pct: `${pct}%` });
  }
  function seneschal() {
    const S = D.SENESCHAL; if (!S) return "";
    const W = witness("m", null);      // інтендант або той, хто веде облік замість нього
    if (senSay && Date.now() - senSay.at < 10 * 60000) return medallion(W.who, W.fig, senSay.t, "md--voice");
    const M = monthKey(), P = G.m[M], left = daysIn(M) - new Date().getDate() + 1;            // ревю — зранку 1-го
    let t;
    if (P && P.res) { const n = new Date(); n.setDate(1); n.setMonth(n.getMonth() + 1); const PN = G.m[monthKey(n)];   // місяць уже підсумовано — інтендант дивиться в наступний
      return medallion(W.who, W.fig, PN && PN.items.length ? `${monthName(monthKey(n))[0].toUpperCase() + monthName(monthKey(n)).slice(1)}: ${PN.items.length} ${pluralUk(PN.items.length, ["ціль", "цілі", "цілей"])} у книзі. Облік почнеться першого.` : `${monthName(monthKey(n))[0].toUpperCase() + monthName(monthKey(n)).slice(1)} ще порожній. Поклич Командора — і я відкрию нову сторінку обліку.`); }
    if (!P || !P.items.length) t = S.none;
    else if (P.items.every((it) => complete(it))) t = S.all;
    else if (left === 0 || earlyOK("m", M)) t = S.review;
    else t = fill(S.progress, { done: P.items.filter((it) => complete(it)).length, total: P.items.length, days: `${left} ${daysWord(left)}` });
    return medallion(W.who, W.fig, t);
  }

  /* Трюм: кредити корабля, реліквії, крамниця — і книга банку */
  /* Бібліотека корабля — вхід з Журналу: прочитане й пройдене */
  const libLink = () => { const R = window.ORDO_ARM; if (!R || !R.counts) return ""; const c = R.counts();
    return `<button type="button" class="lb-open" data-lib><svg><use href="#i-books"/></svg><span><b>Бібліотека</b><em>книжок ${c.books} · ігор ${c.games} · переглянуто ${c.watched || 0}</em></span><i>›</i></button>`; };
  const tzHTML = (place) => (window.ORDO_DAY && window.ORDO_DAY.teaserHTML ? window.ORDO_DAY.teaserHTML(place) : "");
  /* 17.12.2026: Трюм перемальовується від банку, Binance, кроків, синку — під пальцями це ховало поле разом із клавіатурою й набраним числом.
     Поки в Трюмі фокус у полі вводу — перемальовування чекає, доки поле не відпустять */
  let trWait = false;
  function renderTreasury() {
    const box = $("treasuryBody"); if (!box) return;
    const fa = document.activeElement;
    if (fa && fa !== box && box.contains(fa) && /^(INPUT|TEXTAREA|SELECT)$/.test(fa.tagName) && !/^(radio|checkbox)$/.test(fa.type)) {
      if (!trWait) { trWait = true; fa.addEventListener("blur", () => setTimeout(() => { trWait = false; renderTreasury(); }, 250), { once: true }); }
      return;
    }
    box.innerHTML = tzHTML("treasury") + (window.ORDO_GOLD ? window.ORDO_GOLD.html() : "") + (window.ORDO_TREASURY ? window.ORDO_TREASURY.statsHTML() : "") + mechHTML();
  }
  /* 3.12.2026: довідник механік корабля — внизу Трюму, згорнутий (тап по заголовку) */
  function mechHTML() {
    const M = [
      ["Кредити", "1 кредит = 1 ₴ — на білій картці чи готівкою. Заробляєш за справи дня, ідеальні доби, доповіді, зал, кроки, ранній підйом, цілі, місії, віхи протоколів і слова екіпажу. «Вивести кредити» — на забаганки, карткою чи готівкою; або витратити в крамниці інтенданта."],
      ["Біла картка й «Паливо»", "Забаганки (фастфуд, солодке, ігри, гаджети, розваги) — лише з білої або за готівку, виведену з кредитів. Поповнюють її тільки кредити й кешаути покеру. Забаганка з чорної — зрив, якщо того ж дня не переклав рівну суму з білої на чорну. Родина, рахунки, продукти, кава, книги, зал — не зрив."],
      ["Ідеальна доба", "Щонайменше 3 справи, усі виконані (перенесені й скасовані не рахуються), без зайвого переносу. +20 кредитів; ідеальний тиждень — ще +80."],
      ["Імпульс", "Ідеальні доби поспіль без зривів підсилюють кредити дня: +1 % за кожну, до +80 %. Неідеальна доба забирає 10 %, зрив — обнуляє."],
      ["Квантовий стрибок", "Флуктуація на користь корабля: 5 % шансу, що кредити за місію чи ідеальну добу подвояться. Талісмани додають шанс."],
      ["Переноси", "Перенести на раніше або зсунути справу, чий день ще не настав, — вільно завжди. Відкласти сьогоднішню на потім — п'ять разів на тиждень без наслідків; далі доба, з якої відклав, не буде ідеальною. Галочка «причина не від мене» — відкладання не рахується."],
      ["Тривожний протокол", "Червона кнопка на «Добі»: навантаження справ удвічі менше, нагороди дня — половина, доки не виконаєш місію відновлення. Повна доба одразу після — Перезапуск, кредити ×1,5."],
      ["Вікна (Фільтр, Раціон)", "4 на місяць: доба заморожена — стрік не росте й не згорає. П'яте — зрив. Фільтр — коли завгодно, хоч усі чотири за добу: кожна відмітка знімає одне вікно. Раціон з 1 січня 2027 рахує відмітка їжі в доповіді: «по голоду» й «дрібниця» — нічого; «зайве» — 0,3 вікна, «переїв» — 0,5, доба лишається чистою; «повний перебір» — ціле вікно, доба заморожена."],
      ["Запасний ілюмінатор", "Ще одне вікно Раціону або Фільтра, сам обираєш куди. Крамниця інтенданта — 500 кредитів; зрідка випадає за місію (рідкісна 1 %, легендарна 6 %, міфічна 15 %). Додати можна один на місяць на обидва протоколи; невикористане вікно згорає з кінцем місяця. Уже записаний зрив не скасовує."],
      ["Місії", "Пропонують офіцери (уранці, за подіями) і Каллі вночі. Рідкісні, легендарні, міфічні, сингулярні. Виконана — кредити, інколи жетон, контейнер чи обладнання."],
      ["Маневр", "Ризикова місія із заставою кредитів: виконав — застава вертається подвоєною; ні — згорає."],
      ["Обладнання", "5 слотів: шолом, скафандр, гаджет, модуль корабля, талісман. Вдягнене дає бонуси сам: більше кредитів, шанс квантового стрибка тощо. Разові дії — перекинути місію, взяти на рідкість вищу, додати добу — працюють прямо з Колекції, вдягати не треба: кнопки на самій місії. Активну місію можна замінити до середини її строку, стара лишається, доки не візьмеш нову."],
      ["Обладнання під акцент", "Покер, кроки, спортвідсік, читання. Набір доби — те, що на тобі опівдні; кредити приходять наступного дня. Два предмети одного акценту разом — ×1,5. Випадає з місій і контейнерів, як і решта обладнання."],
      ["Вітрина тижня", "У крамниці щотижня 1–3 предмети обладнання, з понеділка нові; легендарні й міфічні трапляються рідше. Ціна за рідкістю: 60, 120, 220, 700. Жетони, «Наказ Командора» й «Запасний ілюмінатор» продаються завжди."],
      ["Контейнери й жетони", "Контейнер — до 2 на тиждень (рівень, тиждень, дар офіцера, місія): кредити, жетони, обладнання. Жетони: перекидання місії, відстрочка (+1 доба), друге дихання (провалена місія — ще спроба)."],
      ["Рідкість", "Звичайна · рідкісна · легендарна · міфічна · сингулярна (до 5 на рік, лише про цілий рік; одна сингулярна ціль року)."],
      ["Сюжетні місії", "Кожен етап має свої п'ять місій: їх складає Каллі за тим, як іде політ, а рахуються вони від першої доби етапу до останньої (у «Курсі»). Виконав потрібну кількість — «Стала» летить далі; ні — етап затягується ще на місяць, з місячною нормою. Серії рахуються найдовші за етап: обірвалась — починай нову, спроб скільки завгодно."]
    ];
    return `<section class="st-sec mx"><div class="st-h">Як усе працює</div><dl class="mx-l">${M.map(([t, d]) => `<dt>${t}</dt><dd>${d}${t === "Квантовий стрибок" ? ` <button type="button" class="mx-demo" data-leapdemo>Показати ›</button>` : ""}</dd>`).join("")}</dl></section>`;
  }
  function renderStats() {
    const box = $("statsBody"); if (!box) return;
    const sub = $("stSub"); if (sub) sub.textContent = `записи з ${fmtKey(SINCE)}`;
    const seg = `<div class="st-seg" role="tablist">
      <button type="button" data-mode="month" class="${statsMode === "month" ? "is-on" : ""}">Місяць</button>
      <button type="button" data-mode="year" class="${statsMode === "year" ? "is-on" : ""}">Рік</button></div>`;
    box.innerHTML = tzHTML("chronicle") + chronicler() + libLink() + (window.ORDO_DAY ? window.ORDO_DAY.gloryHTML() : "") + (window.ORDO_TRAINER ? window.ORDO_TRAINER.html() : "") + seg + (statsMode === "year" ? yearHTML() : monthHTML()) + renderLog() + (window.ORDO_DAY && window.ORDO_DAY.orderArchiveHTML ? window.ORDO_DAY.orderArchiveHTML() : "");
    on("stPrev", "click", () => { if (statsMode === "year") statsYearOff--; else statsOffset--; renderStats(); FX.buzz("light"); });
    on("stNext", "click", () => {
      if (statsMode === "year") { if (statsYearOff < 0) statsYearOff++; } else if (statsOffset < 0) statsOffset++;
      renderStats(); FX.buzz("light");
    });
  }

  function monthHTML() {
    const mk = statsMonth(), N = daysIn(mk), isCur = statsOffset === 0, loc = MONTHS_LOC[+mk.slice(5) - 1];
    const honor = D.VOWS.reduce((a, v) => a + streak(v), 0);
    const wins = D.VOWS.filter((v) => v.window).reduce((a, v) => a + windowsUsed(v, mk), 0);
    const brs = LOG.filter((e) => e.k === "breach" && e.d.slice(0, 7) === mk).length;
    let h = `<div class="st-sum">
      <div><b>${honor}</b><span>діб на курсі зараз</span></div>
      <div><b>${winN(wins)}</b><span>вікон у ${loc}</span></div>
      <div class="${brs ? "is-bad" : ""}"><b>${brs}</b><span>${brWord(brs)} у ${loc}</span></div>
    </div>
    <div class="st-month">
      <button class="st-nav" id="stPrev" type="button" aria-label="Попередній місяць">‹</button>
      <div class="st-month__name">${monthName(mk)} ${mk.slice(0, 4)}</div>
      <button class="st-nav" id="stNext" type="button" aria-label="Наступний місяць" ${isCur ? "disabled" : ""}>›</button>
    </div>`;
    D.VOWS.forEach((v) => {
      const s = streak(v), b = bestOf(v);
      const mBr = LOG.filter((e) => e.k === "breach" && e.v === v.id && e.d.slice(0, 7) === mk).length;
      let cells = "", faithN = 0;
      for (let i = 1; i <= N; i++) { const st = dayState(v, `${mk}-${pad(i)}`); if (st === "c" || st === "w") faithN++; cells += `<i class="c-${st}${isCur && i === new Date().getDate() ? " c-now" : ""}"></i>`; }
      const winTxt = v.window ? `вікна ${winN(windowsUsed(v, mk))}/${limitOf(v, mk)} · ` : "";
      h += `<div class="st-vow">
        <div class="st-vow__head"><svg><use href="#i-${v.icon}"/></svg><span class="st-vow__name">${v.name}</span>
          <span class="st-vow__nums"><b>${s}</b> <em>рекорд ${b}</em></span></div>
        <div class="st-cal" style="grid-template-columns:repeat(${N},1fr)">${cells}</div>
        <div class="st-vow__meta">${winTxt}${faithN} ${pluralUk(faithN, ["доба на курсі", "доби на курсі", "діб на курсі"])} · ${mBr} ${brWord(mBr)} у ${loc}</div>
      </div>`;
    });
    return h + `<div class="st-legend"><span><i class="c-c"></i>чистий</span><span><i class="c-w"></i>вікно</span><span><i class="c-b"></i>зрив</span><span><i class="c-x"></i>без запису</span></div>` +
      goalsMonthHTML(mk, N, isCur);
  }

  /* ---- цілі в Журналі: дні з дією, прогрес, медаль ---- */
  const GL_ICON = { once: "i-medal", count: "i-plus", measure: "i-scroll", stages: "i-banner", vows: "i-shield" };
  function goalDays(it) {                       // { "РРРР-ММ-ДД": "a" — була дія | "d" — виконано }
    const m = {};
    (it.hist || []).forEach((h) => { m[h.d] = "a"; });
    (it.parts || []).forEach((p) => { if (p.done) m[p.done] = "a"; });
    if (it.done) m[it.done] = "d";
    return m;
  }
  function goalStatus(it, P) {
    const t = tyOf(it);
    if (P.res) return P.res[it.id] ? `<b class="gs-ok">виконано</b>` : `<b class="gs-no">не виконано</b>`;
    if (complete(it)) return `<b class="gs-ok">виконано</b>${it.done ? ` <em>${fmtKey(it.done)}</em>` : ""}`;
    if (t === "count") return `<b>${fmtN(it.cur || 0)}</b> <em>/ ${fmtN(it.target)}</em>`;
    if (t === "measure") { const lv = lastVal(it); return lv ? `<b class="${msState(it) === "ok" ? "gs-ok" : "gs-off"}">${fmtN(lv.v)}</b> <em>${OPS[it.op]} ${fmtN(it.target)}</em>` : `<em>значень нема</em>`; }
    if (t === "stages") { const ps = it.parts || []; return `<b>${ps.filter(partDone).length}</b> <em>/ ${ps.length}</em>`; }
    if (t === "vows") return `<b>${vowGoalN(it)}</b> <em>/ ${fmtN(it.target)}</em>`;
    return `<em>ще ні</em>`;
  }
  function goalsMonthHTML(mk, N, isCur) {
    const P = G.m[mk], head = (x) => `<div class="st-h st-h--goals"><span>Цілі місяця</span>${x || ""}</div>`;
    if (!P || !P.items.length) return head() + `<p class="st-empty">Цілей на ${monthName(mk)} не ставилось.</p>`;
    const done = P.items.filter((it) => P.res ? P.res[it.id] : complete(it)).length, today = todayKey();
    let h = head(`<em>${done} з ${P.items.length}</em>`);
    if (P.res) { const a = awardOf("m", mk, P); h += `<div class="gl-award tier-${a.tier} st-award"><svg><use href="#medal"/></svg><div><b>${a.name}</b><span>${pctOf(P)}% цілей місяця</span></div></div>`; }
    h += P.items.map((it) => {
      const days = goalDays(it), t = tyOf(it); let cells = "";
      for (let i = 1; i <= N; i++) {
        const dk = `${mk}-${pad(i)}`, st = days[dk];
        cells += `<i class="${st === "d" ? "g-d" : st === "a" ? "g-a" : dk > today ? "c-f" : "g-0"}${isCur && i === new Date().getDate() ? " c-now" : ""}"></i>`;
      }
      const act = Object.keys(days).filter((d) => d.slice(0, 7) === mk).length;
      return `<div class="st-vow st-goal"><div class="st-vow__head"><svg><use href="#${GL_ICON[t] || "i-medal"}"/></svg><span class="st-vow__name">${esc(it.t)}</span><span class="st-vow__nums">${goalStatus(it, P)}</span></div>
        <div class="st-cal" style="grid-template-columns:repeat(${N},1fr)">${cells}</div>
        <div class="st-vow__meta">${GT[t].name} · ${act ? `${act} ${pluralUk(act, ["день", "дні", "днів"])} з дією` : "ще без дій"}${t !== "measure" && !P.res ? ` · ${Math.round(progressOf(it) * 100)}%` : ""}</div></div>`;
    }).join("");
    return h + `<div class="st-legend"><span><i class="g-a"></i>була дія</span><span><i class="g-d"></i>виконано</span></div>`;
  }
  function goalsYearHTML(Y, curMk) {
    let cells = "";
    for (let m = 1; m <= 12; m++) {
      const mk = `${Y}-${pad(m)}`, P = G.m[mk];
      if (mk > curMk || !P || !P.items.length) { cells += `<i class="ym ym-f"></i>`; continue; }
      const done = P.items.filter((it) => P.res ? P.res[it.id] : complete(it)).length;
      const tier = P.res ? awardOf("m", mk, P).tier : "";
      cells += `<i class="ym ${tier ? `ym-t tier-${tier}` : "ym-p"}${mk === curMk ? " ym-now" : ""}" data-mk="${mk}">${done}/${P.items.length}</i>`;
    }
    let h = `<div class="st-h st-h--goals"><span>Цілі</span></div>
      <div class="st-vow st-vow--y"><div class="st-vow__head"><svg><use href="#i-medal"/></svg><span class="st-vow__name">Цілі місяця</span></div>
      <div class="st-year">${cells}</div><div class="st-vow__meta">число — виконано з поставлених; колір — медаль місяця після ревю</div></div>`;
    const YP = G.y[String(Y)];
    if (YP && YP.items.length) h += YP.items.map((it) => `<div class="st-vow st-goal"><div class="st-vow__head"><svg><use href="#${GL_ICON[tyOf(it)] || "i-medal"}"/></svg>
      <span class="st-vow__name">${esc(it.t)}</span><span class="st-vow__nums">${goalStatus(it, YP)}</span></div>
      <div class="gl-bar"><i style="width:${Math.round(progressOf(it) * 100)}%"></i></div><div class="st-vow__meta">ціль ${Y} року · ${GT[tyOf(it)].name}</div></div>`).join("");
    return h;
  }

  function yearHTML() {
    const now = new Date(), Y = now.getFullYear() + statsYearOff, curMk = monthKey(now), isCurY = statsYearOff === 0;
    const yBr = LOG.filter((e) => e.k === "breach" && e.d.slice(0, 4) === String(Y));
    const yGoals = LOG.filter((e) => e.k === "goal" && e.d.slice(0, 4) === String(Y)).length;
    let clean = 0;
    const rows = D.VOWS.map((v) => {
      let cells = "", vClean = 0, vBr = 0;
      for (let m = 1; m <= 12; m++) {
        const mk = `${Y}-${pad(m)}`, N = daysIn(mk);
        if (mk > curMk) { cells += `<i class="ym ym-f"></i>`; continue; }
        if (`${mk}-${pad(N)}` < SINCE) { cells += `<i class="ym ym-x" data-mk="${mk}"></i>`; continue; }
        let c = 0, w = 0, b = 0;
        for (let d = 1; d <= N; d++) { const s = dayState(v, `${mk}-${pad(d)}`); if (s === "c") c++; else if (s === "w") w++; else if (s === "b") b++; }
        vClean += c; vBr += b;
        const cls = b ? "ym-b" : w ? "ym-w" : "ym-c";
        cells += `<i class="ym ${cls}${mk === curMk ? " ym-now" : ""}" data-mk="${mk}">${b ? b : w ? w : ""}</i>`;
      }
      clean += vClean;
      return `<div class="st-vow st-vow--y">
        <div class="st-vow__head"><svg><use href="#i-${v.icon}"/></svg><span class="st-vow__name">${v.name}</span>
          <span class="st-vow__nums"><em>рекорд</em> <b>${bestOf(v)}</b></span></div>
        <div class="st-year">${cells}</div>
        <div class="st-vow__meta">${vClean} ${pluralUk(vClean, ["чистий день", "чисті дні", "чистих днів"])} · ${vBr} ${brWord(vBr)} за рік</div>
      </div>`;
    }).join("");
    const bestAll = Math.max(0, ...D.VOWS.map((v) => bestOf(v)));
    return `<div class="st-sum">
      <div><b>${clean}</b><span>чистих днів протоколів</span></div>
      <div class="${yBr.length ? "is-bad" : ""}"><b>${yBr.length}</b><span>${brWord(yBr.length)} за рік</span></div>
      <div><b>${yGoals}</b><span>цілей достроково</span></div>
    </div>
    <div class="st-month">
      <button class="st-nav" id="stPrev" type="button" aria-label="Попередній рік">‹</button>
      <div class="st-month__name">${Y} рік</div>
      <button class="st-nav" id="stNext" type="button" aria-label="Наступний рік" ${isCurY ? "disabled" : ""}>›</button>
    </div>
    <div class="st-yhead">${MON3.map((m) => `<span>${m}</span>`).join("")}</div>
    ${rows}
    <div class="st-legend"><span><i class="c-c"></i>місяць без зривів</span><span><i class="c-w"></i>були вікна</span><span><i class="c-b"></i>були зриви</span></div>
    <p class="st-note">Число в клітинці — скільки зривів (або вікон) було того місяця. Тап по місяцю відкриває його детально. Найдовший стрік серед протоколів — ${bestAll} ${daysWord(bestAll)}.</p>` +
    goalsYearHTML(Y, curMk);
  }

  on("statsBody", "click", (e) => {
    const sg = e.target.closest("[data-mode]");
    if (sg) { statsMode = sg.dataset.mode; LS.set("ordo.statsMode", statsMode); renderStats(); FX.play("tab", true); FX.buzz("light"); return; }
    const cell = e.target.closest(".ym[data-mk]");
    if (cell) {
      const [y, m] = cell.dataset.mk.split("-").map(Number), now = new Date();
      statsOffset = (y - now.getFullYear()) * 12 + (m - 1 - now.getMonth());
      statsMode = "month"; LS.set("ordo.statsMode", statsMode); renderStats(); FX.buzz("light"); window.scrollTo(0, 0);
    }
  });

  /* ================================================================== ЦІЛІ == */
  let G = LS.get("ordo.goals", null);
  if (!G || typeof G !== "object") G = { y: {}, m: {} };
  G.y = G.y || {}; G.m = G.m || {};
  /* кожна змінена ціль отримує mt — при злитті з іншим пристроєм перемагає новіша правка, а не «своя» */
  const gSig = (it) => JSON.stringify(Object.assign({}, it, { mt: 0 })), GSIG = {};
  const eachG = (f) => ["y", "m"].forEach((kind) => Object.values(G[kind] || {}).forEach((P) => ((P && P.items) || []).forEach(f)));
  eachG((it) => { GSIG[it.id] = gSig(it); });
  const saveG = () => { const now = Date.now(); eachG((it) => { const j = gSig(it); if (GSIG[it.id] !== j) { it.mt = now; GSIG[it.id] = j; } }); LS.set("ordo.goals", G); };
  const per = (kind, key) => { const box = G[kind]; if (!box[key]) box[key] = { items: [], res: null, skip: false }; return box[key]; };
  const peek = (kind, key) => G[kind][key] || null;
  const uid = () => Math.random().toString(36).slice(2, 9);
  const pctOf = (P) => { const n = P.items.length; if (!n || !P.res) return 0; return Math.round(100 * P.items.filter((i) => P.res[i.id]).length / n); };
  const tierFor = (list, pct) => list.find((x) => pct >= x.min) || list[list.length - 1];
  /* 30.11.2026: нагороду періоду може визначити Claude після розмови з власником (вміст AWARDS["m:2026-11"] = { name, text }) —
     тоді медаль не з відсотка, а з вердикту; відсоток лишається чесним поруч. REVIEW_EARLY["m:…"|"y:…"] — ревю до кінця періоду. */
  const awardOf = (kind, key, P) => { const list = kind === "y" ? D.TITLES : D.MEDALS, o = (D.AWARDS || {})[kind + ":" + key];
    const a = o && list.find((x) => x.name === o.name); return a ? Object.assign({}, a, { text: o.text || a.text, by: true }) : tierFor(list, pctOf(P)); };
  const earlyOK = (kind, key) => !!(D.REVIEW_EARLY || {})[kind + ":" + key];
  const periodLabel = (kind, key) => kind === "y" ? `${key} рік` : `${monthName(key)} ${key.slice(0, 4)}`;

  /* до 04:30 ранок ще не настав; entryGo — за останню годину власник сам попросив Командора прокласти цілі */
  const MORN = 270, lateNight = () => { const n = new Date(); return n.getHours() * 60 + n.getMinutes() < MORN; };
  const entryGo = () => Date.now() - (LS.get("ordo.k.entryGo", 0) || 0) < 3600e3;
  function pendingTasks() {
    const now = new Date(), Y = String(now.getFullYear()), M = monthKey(now), tasks = [];
    Object.keys(G.m).sort().forEach((k) => {
      const P = G.m[k];
      if (P.items.length && !P.res && (k < M || (k === M && earlyOK("m", k)))) tasks.push({ t: "review", kind: "m", key: k });
    });
    Object.keys(G.y).sort().forEach((k) => {
      const P = G.y[k];
      if (P.items.length && !P.res && (k < Y || (k === Y && earlyOK("y", k)))) tasks.push({ t: "review", kind: "y", key: k });
    });
    const py = peek("y", Y), go = entryGo();
    /* 24.12.2026: «Ще ні» Командору — тиша до наступного ранку (раніше питав при кожному вході); «Пізніше» не глушить власного прохання (go) */
    const asked = LS.get("ordo.k.entryAsk", 0) || 0, hush = !go && asked && keyOf(new Date(asked - MORN * 6e4)) === keyOf(new Date(Date.now() - MORN * 6e4));
    if ((!py || (!py.items.length && (!py.skip || go))) && !hush && now.getMonth() < 11) tasks.push({ t: "entry", kind: "y", key: Y });
    /* 30.11.2026: цілі наступного місяця — раніше строку (вміст ENTRY_EARLY), після «Готовий» Командору */
    Object.keys(D.ENTRY_EARLY || {}).forEach((ek) => { const [kd, k] = ek.split(":"); if ((kd !== "m" && kd !== "y") || k <= (kd === "m" ? M : Y)) return; const P = peek(kd, k);
      if ((!P || !P.items.length) && go) tasks.push({ t: "entry", kind: kd, key: k }); });          // 31.12.2026: цілі 2027 — після сцени старту (y:2027)     // власник сам попросив Командора — навіть якщо колись натиснув «Пізніше»
    const pm = peek("m", M);
    const manualM = !!(D.ENTRY_EARLY || {})["m:" + M];     // цілі цього місяця — лише коли власник покличе Командора («Визначити цілі»)
    if ((!pm || (!pm.items.length && (!pm.skip || (manualM && go)))) && now.getDate() <= 20 && (!manualM || go) && !tasks.some((x) => x.t === "entry" && x.key === M)) tasks.push({ t: "entry", kind: "m", key: M });
    return tasks;
  }
  /* 24.12.2026: ревю й нові цілі відкриваються зранку, як і обіцяно («зранку 1-го»), а не о 00:30, коли віддаєш доповідь за останній день.
     Уночі — лише те, про що щойно просив Командора (після сцени старту чи з його меню) */
  /* сцену старту ще не показано — спершу вона: наприкінці Командор сам відкриває цілі (раніше зранку 1.01 цілі року питали до старту) */
  const dueTasks = () => { const DY = window.ORDO_DAY, lift = !entryGo() && DY && DY.liftDue && DY.liftDue(), T = pendingTasks().filter((t) => !(lift && t.t === "entry")); return !lateNight() ? T : entryGo() ? T.filter((t) => t.t === "entry" && (D.ENTRY_EARLY || {})[t.kind + ":" + t.key]) : []; };
  function updateGoalsDot() { const d = $("goalsDot"); if (d) d.hidden = !pendingTasks().some((t) => t.t === "review"); }

  /* ---------------------------------------------------------- типи цілей --
     once — звичайна; count — лічильник (вписуєш «зараз N», закривається сама);
     measure — мірило (оцінюється на кінець періоду, достроково не закривається);
     stages — етапи (частини-галочки або частини-лічильники); vows — найменший
     стрік серед протоколів ≥ N (закривається сама й назавжди).                */
  const GT = {
    once:    { name: "Разова",    hint: "Одна відмітка, коли зроблено." },
    count:   { name: "Лічильник", hint: "Накопичення до числа: «+» додає одиницю, у поле — скільки є зараз. Закриється сама." },
    measure: { name: "Мірило",    hint: "Оцінюється на кінець періоду: середнє, вага. Проміжні значення ціль не закривають." },
    stages:  { name: "Етапи",     hint: "Кілька частин; частина може мати своє число. Закрита, коли закриті всі." },
    vows:    { name: "Протоколи",  hint: "Стрік вибраних протоколів (якщо кілька — найменший серед них). Закриється сама, щойно дійде до числа." }
  };
  const OPS = { ">=": "≥", "<=": "≤", "<": "<", ">": ">" };
  const OPW = { ">=": "не менше", "<=": "не більше", "<": "менше", ">": "більше" };
  const tyOf = (it) => it.type || "once";
  const fmtN = (v) => (v == null || isNaN(v)) ? "—" : Number(v).toLocaleString("uk-UA", { maximumFractionDigits: 2 });
  const numIn = (s) => { if (s == null) return null; const v = parseFloat(String(s).replace(/\s/g, "").replace(",", ".")); return isNaN(v) ? null : v; };
  const cmpOk = (v, op, t) => op === ">=" ? v >= t : op === "<=" ? v <= t : op === "<" ? v < t : v > t;
  /* ціль «Протоколи»: it.vows — вибрані id; немає поля — рахуються всі */
  const vowsOf = (it) => { const ids = it && Array.isArray(it.vows) ? it.vows : null; const vs = ids ? D.VOWS.filter((v) => ids.includes(v.id)) : D.VOWS; return vs.length ? vs : D.VOWS; };
  const minVow = (it) => Math.min(...vowsOf(it).map((v) => streak(v)));
  /* стрік на початок дня k (як streak() того дня): поточна серія, якщо почалась не пізніше k; інакше — серія, яку обірвав перший зрив після k */
  const streakAt = (v, k) => R.streakAt(LOG, v, STARTS[v.id], k);
  /* ціль «Протоколи» рахує лише дні серії в межах свого періоду (18.12.2026): ціль 2027 не закривається наперед давнім стріком,
     а місяць, що минув, оцінюється на свій останній день, а не живим стріком у січні. Без key (старі виклики) — як було. */
  const gKey = (it) => { for (const kind of ["m", "y"]) for (const k of Object.keys(G[kind] || {})) if ((G[kind][k].items || []).includes(it)) return k; return null; };
  function vowGoalN(it, key) {
    key = key || gKey(it);
    if (!key) return minVow(it);
    const [a, b] = periodOf(key), t = todayKey();
    if (t < a) return 0;
    const at = t > b ? keyOf(new Date(parseLocal(b).getTime() + 36 * 3600000)) : t;     // наступний після кінця день: серія «до кінця періоду»
    return Math.min(dayDiff(parseLocal(at), parseLocal(a)), ...vowsOf(it).map((v) => streakAt(v, at)));
  }
  const vowChips = (sel, attr) => `<div class="cmp__vows">${D.VOWS.map((v) => `<button type="button" ${attr}="${v.id}" class="${!sel || sel.includes(v.id) ? "is-on" : ""}"><svg><use href="#i-${v.icon}"/></svg>${v.name}</button>`).join("")}</div>`;
  /* перемкнути протокол у виборі: null — усі; false — не можна зняти останню */
  function toggleVow(sel, id) {
    const all = D.VOWS.map((v) => v.id);
    let s = sel ? sel.filter((x) => all.includes(x)) : all.slice();
    s = s.includes(id) ? s.filter((x) => x !== id) : s.concat(id);
    if (!s.length) return false;
    return s.length === all.length ? null : all.filter((x) => s.includes(x));
  }
  const lastVal = (it) => it.hist && it.hist.length ? it.hist[it.hist.length - 1] : null;
  const partDone = (p) => p.target ? (p.cur || 0) >= p.target : !!p.done;

  function parseNum(s) {
    const m = s.match(/(\d+(?:[.,]\d+)?)\s*(тис\S*|[кk](?![a-zа-яіїєґʼ'’]))?/i);
    if (!m) return null;
    let v = parseFloat(m[1].replace(",", ".")); if (m[2]) v *= 1000; return v;
  }
  function guess(t) {
    const s = t.toLowerCase();
    if (/обітниц|протокол/.test(s)) { const n = parseNum(s); if (n) return { type: "vows", target: n }; }
    if (t.includes("+")) {
      const parts = t.split("+").map((x) => x.trim()).filter(Boolean);
      if (parts.length > 1) return { type: "stages", parts: parts.map((p) => ({ t: p, target: /^\d/.test(p) ? parseNum(p.toLowerCase()) : null })) };
    }
    if (/серед|ваг/.test(s)) {
      const n = parseNum(s);
      if (n) {
        let op = /не менш|мінімум|≥/.test(s) ? ">=" : /менш|нижч|</.test(s) ? "<" : /більш|вищ|>/.test(s) ? ">" : /ваг/.test(s) ? "<" : ">=";
        return { type: "measure", target: n, op };
      }
    }
    const n = parseNum(s);
    return n ? { type: "count", target: n } : { type: "once" };
  }
  /* 1.12.2026: «0 зривів у грудні» — це лічильник «дні всіх протоколів» на всі дні періоду (вікна — не зрив), а не стрік ≥ N (вікно заморожує день).
     24.12.2026: спільне для аркуша цілі й обряду 1-го числа (там ставала «разовою» і сама не рахувалась) */
  function zeroGuess(t, kind, key) {
    if (!/(^|[^0-9])(0|нуль|без|жодного)\s*зрив/i.test(t || "")) return null;
    const all = kind === "y" ? (+key % 4 ? 365 : 366) : daysIn(key), n = t.match(/(\d{1,3})\s*(?:дн|ден|діб|доб)/i);     // «25 днів без зривів» — рівно 25
    return { type: "count", target: n && +n[1] > 0 ? Math.min(all, +n[1]) : all, src: "allvows" };
  }
  function complete(it, key) {
    if (it.lost) return false;                                   // провалена достроково — лишається невиконаною до ревю
    const t = tyOf(it);
    if (t === "once") return !!it.done;
    if (t === "count") return it.target > 0 && (it.cur || 0) >= it.target;
    if (t === "stages") return !!(it.parts && it.parts.length && it.parts.every(partDone));
    if (t === "vows") return !!it.done || (it.target > 0 && vowGoalN(it, key) >= it.target);
    return false;
  }
  function progressOf(it, key) {
    const t = tyOf(it);
    if (t === "count") return it.target ? Math.min(1, (it.cur || 0) / it.target) : 0;
    if (t === "stages") { const ps = it.parts || []; return ps.length ? ps.reduce((a, p) => a + (p.target ? Math.min(1, (p.cur || 0) / p.target) : p.done ? 1 : 0), 0) / ps.length : 0; }
    if (t === "vows") return it.done ? 1 : it.target ? Math.min(1, vowGoalN(it, key) / it.target) : 0;
    return it.done ? 1 : 0;
  }
  /* автозакриття лічильників, етапів і протоколів (та відкат, якщо значення зменшили) */
  function settle(it, kind, key) {
    if (it.lost) return false;
    const t = tyOf(it);
    if (t === "once" && !it.done && window.ORDO_ARM && window.ORDO_ARM.gameDoneFor) {          // «Пройти Elden Ring…» — гру позначено пройденою в бібліотеці
      const g = window.ORDO_ARM.gameDoneFor(it.t); if (g && /пройти|пройду|подолати|закрити|добити/i.test(it.t || "")) { it.done = String(g.d).length === 10 ? g.d : todayKey(); it.auto = 1; logPush({ k: "goal", gid: it.id, kind, key, t: it.t, d: it.done }); return true; }
    }
    if (t === "once" || t === "measure") return false;
    const c = complete(it, key);
    if (c && !it.done) { it.done = t === "vows" && key && periodOf(key)[1] < todayKey() ? periodOf(key)[1] : todayKey(); logPush({ k: "goal", gid: it.id, kind, key, t: it.t, d: it.done }); return true; }
    if (!c && it.done && t !== "vows") { it.done = null; LOG = LOG.filter((x) => !(x.k === "goal" && x.gid === it.id)); saveLog(); }
    return false;
  }
  /* звідки місячна чи річна ціль бере число: вручну, з привʼязаних денних цілей, зі «Здоровʼя» (кроки, медитації, вага) чи з HM3.
     Старі цілі без поля src — за назвою */
  const SRCG = { count: { "": "вручну", link: "денні цілі", steps: "кроки", poker: "роздачі", mind: "медитації", faith: "доби на курсі", allvows: "дні всіх протоколів", journal: "доповіді", pages: "сторінки", gym: "зали", cardio: "кардіо", books: "дочитані книжки", games: "пройдені ігри", films: "переглянуті фільми", series: "серіали", shows: "вистави" },
                 measure: { "": "вручну", steps: "кроки (середнє)", poker: "роздачі (середнє)", weight: "вага", worth: "чистий капітал", jar: "скарбничка" } };
  const { goalSrc } = R;
  const periodOf = (key) => key.length === 4 ? [`${key}-01-01`, `${key}-12-31`] : [`${key}-01`, `${key}-${pad(daysIn(key))}`];
  /* число з джерела: лічильник — сума за період, мірило — середнє на день або вага */
  function goalValue(it, key) {
    const DY = window.ORDO_DAY, t = tyOf(it), src = goalSrc(it); if (!DY || !src) return null;
    const [a, b] = periodOf(key);
    if (src === "link") return t === "count" ? (it.linkBase || 0) + DY.linkCount(it.link || [], a, b) : null;
    if (src === "faith") return t === "count" && DY.faithCount ? DY.faithCount(a, b) : null;
    /* allvows (з 21.11.2026): дні без жодного зриву в усіх протоколах, від it.from (відмітки вікон — не зрив). Окреме джерело, бо старі версії застосунку не знають from */
    if (src === "allvows") return t === "count" && DY.faithCount ? DY.faithCount(it.from && it.from > a ? it.from : a, b) : null;
    if (src === "journal") return t === "count" && DY.journalCount ? DY.journalCount(a, b) : null;
    if (src === "pages") return t === "count" && DY.periodPages ? DY.periodPages(a, b) : null;
    if (["gym", "cardio", "books", "games", "films", "series", "shows"].includes(src)) { const R = window.ORDO_ARM; return t === "count" && R && R.count ? R.count(src, a, b) : null; }
    if (src === "weight") return t === "measure" ? DY.weightOn(b < todayKey() ? b : todayKey(), it.wmode || "avg7") : null;
    /* 31.12.2026, Андрій: «привʼяжи нетворс до значення загальної суми моїх грошей» — та сама сума, що «чистий капітал» угорі Трюму (€). Минулий період — останній знімок у ньому */
    if (src === "worth") { const T = window.ORDO_TREASURY; return t === "measure" && T && T.worthAt ? T.worthAt(b) : null; }
    if (src === "jar") { const T = window.ORDO_TREASURY, acc = T && T.accs && T.accs().find((x) => x.label === it.jar); return t === "measure" && acc ? Math.round(acc.bal) / 100 : null; }
    const f = { steps: DY.periodSteps, poker: DY.periodHands, mind: DY.periodMind }[src], ps = f && f(key);
    return ps ? (t === "count" ? ps.steps : ps.avg) : null;
  }
  function stepsFill(it, key) {
    const t = tyOf(it); if (t !== "count" && t !== "measure") return;
    const v = goalValue(it, key); if (v == null) return;
    const lv = lastVal(it), link = goalSrc(it) === "link" || goalSrc(it) === "mind";          // медитації — точно за джерелом (правило з 1.11 може й зменшити)
    if (t === "count") { if (link ? it.cur === v : (it.cur || 0) >= v) return; it.cur = v; } else if (lv && lv.v === v) return;
    it.hist = it.hist || []; const td = todayKey();
    if (lv && lv.d === td) lv.v = v; else it.hist.push({ d: td, v });
  }
  /* етапи з книжок: «300 сторінок» — сторінки з полиці (те, що було набрано до привʼязки, лишається базою);
     «Дочитати 2 томи Темні віки» — закривається, коли дочитано стільки книжок цієї серії */
  /* етапи з даними: числова частина бере джерело з назви, як ціль-лічильник («300 сторінок» — полиця, «100к кроків», «20к роздач»,
     «10 медитацій», «20 доповідей», «25 днів вірності»); сторінки до привʼязки — база. «Дочитати 2 томи Темні віки» — з полиці книжок */
  const PSRC = { pages: "сторінки з полиці", steps: "кроки", poker: "роздачі", mind: "медитації", journal: "доповіді", faith: "доби на курсі", gym: "зали", cardio: "кардіо" };
  const partSrc = (p) => !p.target ? "" : p.src != null ? p.src : /сторін/i.test(p.t || "") ? "pages" : /крок/i.test(p.t || "") ? "steps" : /роздач/i.test(p.t || "") ? "poker"
    : /медит|calm/i.test(p.t || "") ? "mind" : /сповід|доповід/i.test(p.t || "") ? "journal" : /вірн/i.test(p.t || "") ? "faith" : /кардіо/i.test(p.t || "") ? "cardio" : /(^|[^а-яіїєґ])зал|тренуван/i.test(p.t || "") ? "gym" : "";
  const pagesPart = (p) => partSrc(p) === "pages", bookPart = (p) => !p.target && /дочит|прочит/i.test(p.t || "");
  function partsFill(it, key) {
    const DY = window.ORDO_DAY; if (tyOf(it) !== "stages" || !DY || !DY.periodPages) return;
    const [a, b] = periodOf(key);
    (it.parts || []).forEach((p) => {
      const src = partSrc(p);
      if (src === "pages") {
        if (!p.pfrom) { p.pfrom = todayKey() > a ? todayKey() : a; p.pbase = p.cur || 0; }
        const v = (p.pbase || 0) + DY.periodPages(p.pfrom > a ? p.pfrom : a, b);
        if (v !== (p.cur || 0)) { p.cur = v; p.done = partDone(p) ? (p.done || todayKey()) : null; }
      } else if (src) {
        const v = goalValue({ t: p.t, type: "count", src }, key);
        if (v != null && (src === "mind" ? v !== (p.cur || 0) : v > (p.cur || 0))) { p.cur = v; p.done = partDone(p) ? (p.done || todayKey()) : null; }
      } else if (bookPart(p) && DY.booksFor) { const r = DY.booksFor(p.t); if (r && r.ok && !p.done) { p.done = todayKey(); p.auto = 1; } }
      else if (!p.done && /пройти|пройду|подолати|закрити|добити/i.test(p.t || "") && window.ORDO_ARM && window.ORDO_ARM.gameDoneFor) {     // етап «пройти Elden Ring» — гра пройдена в бібліотеці
        const g = window.ORDO_ARM.gameDoneFor(p.t); if (g) { p.done = g.d && g.d.length === 10 ? g.d : todayKey(); p.auto = 1; } }
    });
  }
  /* ручна поправка привʼязаної цілі зсуває базу, а не губиться при наступному перерахунку */
  function rebase(it, key) { const DY = window.ORDO_DAY, [a, b] = periodOf(key); if (DY && goalSrc(it) === "link") it.linkBase = Math.max(0, (it.cur || 0) - DY.linkCount(it.link || [], a, b)); }
  /* привʼязка: те, що вже було набрано до неї, стає базою — щоб прогрес не пропав */
  function relink(it, key, ids) {
    const DY = window.ORDO_DAY, [a, b] = periodOf(key);
    const cur = it.cur || 0, had = DY && it.link && it.link.length ? DY.linkCount(it.link, a, b) + (it.linkBase || 0) : cur;
    it.link = ids; it.linkBase = Math.max(0, had - (DY ? DY.linkCount(ids, a, b) : 0));
  }
  /* одноразові привʼязки цілей (D.PATCHES з полем goals, у зашифрованому вмісті): ціль за частиною назви → джерело,
     денні цілі за частиною назви. Не чіпає цілей, яким джерело вже вибрано вручну */
  let goalPatched = false;
  function goalPatches() {
    if (goalPatched || !window.ORDO_DAY) return;
    const done = LS.get("ordo.gpatches", []), tasks = window.ORDO_DAY.linkables(); let ch = false;
    if (!tasks.length) return;                    // денні цілі ще не завантажені — спробуємо при наступному перерахунку
    goalPatched = true;
    (D.PATCHES || []).filter((p) => p.goals && !done.includes(p.id)).forEach((p) => {
      ["m", "y"].forEach((kind) => Object.keys(G[kind]).forEach((key) => {
        const P = G[kind][key]; if (P.res) return;
        P.items.forEach((it) => {
          const g = p.goals.find((x) => (it.t || "").toLowerCase().includes(x.m.toLowerCase())); if (!g || it.src != null) return;
          if (g.src === "link") relink(it, key, tasks.filter((x) => (g.tasks || []).some((n) => x.t.toLowerCase().includes(n.toLowerCase()))).map((x) => x.id));
          it.src = g.src; if (g.wmode) it.wmode = g.wmode; if (g.jar) it.jar = g.jar; ch = true;
        });
      }));
      done.push(p.id);
    });
    LS.set("ordo.gpatches", done); if (ch) saveG();
  }
  function settleAll() {
    goalPatches();
    let fresh = 0;
    ["y", "m"].forEach((kind) => Object.keys(G[kind]).forEach((key) => {
      const P = G[kind][key]; if (P.res) return;
      P.items.forEach((it) => { stepsFill(it, key); partsFill(it, key); if (settle(it, kind, key)) fresh++; });
    }));
    saveG(); return fresh;
  }
  function blankFor(type, text, prev) {
    const g = guess(text || "");
    const it = { type };
    if (type === "count") { it.target = (prev && prev.target) || (g.type === "count" || g.type === "measure" ? g.target : null) || null; it.cur = prev && prev.cur || 0; it.hist = prev && prev.hist || []; }
    if (type === "measure") { it.target = (prev && prev.target) || (g.target || null); it.op = (prev && prev.op) || g.op || ">="; it.hist = prev && prev.hist || []; }
    if (type === "stages") { it.parts = (prev && prev.parts) || (g.type === "stages" ? g.parts.map((p) => ({ id: uid(), t: p.t, target: p.target || null, cur: 0 })) : [{ id: uid(), t: text || "", target: null }]); }
    if (type === "vows") { it.target = (prev && prev.target) || (g.type === "vows" ? g.target : 10); if (prev && prev.vows) it.vows = prev.vows; }
    return it;
  }

  /* ---------------------------------------------------- конструктор цілі --- */
  function composer(root, kind, key) {
    const guess1 = (t) => zeroGuess(t, kind, key) || guess(t || "");
    let type = "once", touched = false, op = ">=", vsel = null;
    root.innerHTML = `
      <textarea class="cmp__t" rows="2" maxlength="140" enterkeyhint="next" placeholder="Одна ціль — коротко і вимірно"></textarea>
      <div class="cmp__types">${Object.keys(GT).map((k) => `<button type="button" data-ty="${k}">${GT[k].name}</button>`).join("")}</div>
      <p class="cmp__hint"></p>
      <div class="cmp__fields"></div>`;
    const ta = root.querySelector(".cmp__t"), fl = root.querySelector(".cmp__fields"), hint = root.querySelector(".cmp__hint");
    let parts = [];
    function drawFields(fill) {
      root.querySelectorAll("[data-ty]").forEach((b) => b.classList.toggle("is-on", b.dataset.ty === type));
      hint.textContent = GT[type].hint;
      const g = guess1(ta.value);
      if (type === "count") fl.innerHTML = `<label class="cmp__f">Ціль<input type="text" inputmode="decimal" data-f="target" placeholder="напр. 40000"></label>`;
      else if (type === "vows") fl.innerHTML = `${vowChips(vsel, "data-cv")}<label class="cmp__f">Стрік ≥<input type="text" inputmode="numeric" data-f="target" placeholder="напр. 20"></label>`;
      else if (type === "measure") fl.innerHTML = `<div class="cmp__ops">${Object.keys(OPS).map((o) => `<button type="button" data-op="${o}" class="${o === op ? "is-on" : ""}">${OPS[o]} ${OPW[o]}</button>`).join("")}</div>
        <label class="cmp__f">Ціль<input type="text" inputmode="decimal" data-f="target" placeholder="напр. 7000"></label>`;
      else if (type === "stages") {
        if (fill || !parts.length) parts = g.type === "stages" ? g.parts.map((p) => ({ t: p.t, target: p.target })) : [{ t: "", target: null }, { t: "", target: null }];
        fl.innerHTML = `<div class="cmp__parts">${parts.map((p, i) => `<div class="cmp__part"><input type="text" data-pt="${i}" placeholder="Частина ${i + 1}" value="${esc(p.t || "")}">
          <input type="text" inputmode="decimal" data-pn="${i}" placeholder="число?" value="${p.target || ""}"><button type="button" data-rm="${i}" aria-label="Прибрати"><svg><use href="#i-x"/></svg></button></div>`).join("")}</div>
          <button type="button" class="cmp__more" data-addpart>+ частина</button>`;
      } else fl.innerHTML = "";
      const tf = fl.querySelector('[data-f="target"]');
      if (tf && fill && g.target) tf.value = g.target;
    }
    function syncParts() {
      fl.querySelectorAll("[data-pt]").forEach((el) => { parts[+el.dataset.pt].t = el.value; });
      fl.querySelectorAll("[data-pn]").forEach((el) => { parts[+el.dataset.pn].target = numIn(el.value); });
    }
    ta.addEventListener("input", () => { if (touched) return; const g = guess1(ta.value); type = g.type; if (g.op) op = g.op; drawFields(true); });
    root.addEventListener("click", (e) => {
      const b = e.target.closest("[data-ty]");
      if (b) { type = b.dataset.ty; touched = true; const g = guess1(ta.value); if (g.op) op = g.op; drawFields(true); FX.buzz("light"); return; }
      const cv = e.target.closest("[data-cv]");
      if (cv) {
        const r = toggleVow(vsel, cv.dataset.cv); if (r === false) { FX.buzz("medium"); return; }
        vsel = r; fl.querySelectorAll("[data-cv]").forEach((x) => x.classList.toggle("is-on", !vsel || vsel.includes(x.dataset.cv))); FX.buzz("light"); return;
      }
      const o = e.target.closest("[data-op]");
      if (o) { op = o.dataset.op; root.querySelectorAll("[data-op]").forEach((x) => x.classList.toggle("is-on", x === o)); FX.buzz("light"); return; }
      if (e.target.closest("[data-addpart]")) { syncParts(); parts.push({ t: "", target: null }); drawFields(false); const last = fl.querySelector(`[data-pt="${parts.length - 1}"]`); if (last) last.focus(); return; }
      const rm = e.target.closest("[data-rm]");
      if (rm) { syncParts(); parts.splice(+rm.dataset.rm, 1); drawFields(false); }
    });
    drawFields(false);
    return {
      focus() { ta.focus(); },
      reset() { ta.value = ""; type = "once"; touched = false; op = ">="; vsel = null; parts = []; drawFields(false); },
      read() {
        const t = (ta.value || "").trim();
        if (!t) { ta.focus(); return null; }
        const it = { id: uid(), t, type };
        const tf = fl.querySelector('[data-f="target"]'), tv = tf ? numIn(tf.value) : null;
        if (type === "count" || type === "measure" || type === "vows") {
          if (!(tv > 0)) { if (tf) { tf.focus(); tf.classList.add("is-bad"); } return null; }
          it.target = tv;
        }
        if (type === "count") { const zg = zeroGuess(t, kind, key); if (zg) it.src = zg.src; it.cur = 0; it.hist = []; }
        if (type === "measure") { it.op = op; it.hist = []; }
        if (type === "vows" && vsel) it.vows = vsel.slice();
        if (type === "stages") {
          syncParts();
          const ps = parts.filter((p) => (p.t || "").trim());
          if (!ps.length) return null;
          it.parts = ps.map((p) => ({ id: uid(), t: p.t.trim(), target: p.target > 0 ? p.target : null, cur: 0 }));
        }
        return it;
      }
    };
  }

  /* ------------------------------------------------------- вкладка «Цілі» -- */
  /* мірило: "ok" — останнє значення в нормі, "off" — поки ні, null — значень ще немає */
  const msState = (it) => { const lv = lastVal(it); return lv ? (cmpOk(lv.v, it.op, it.target) ? "ok" : "off") : null; };
  function sparkSVG(hist, target, state) {
    if (!hist || hist.length < 2) return "";
    const vs = hist.map((h) => h.v), lo = Math.min(...vs, target), hi = Math.max(...vs, target), W = 120, H = 28, pd = 3;
    const y = (v) => hi === lo ? H / 2 : H - pd - ((v - lo) / (hi - lo)) * (H - pd * 2);
    const x = (i) => pd + (i / (vs.length - 1)) * (W - pd * 2);
    return `<svg class="gl-spark${state ? ` gl-spark--${state}` : ""}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><line x1="0" x2="${W}" y1="${y(target)}" y2="${y(target)}" class="gl-spark__t"/>
      <polyline points="${vs.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ")}"/><circle cx="${x(vs.length - 1)}" cy="${y(vs[vs.length - 1])}" r="2.4"/></svg>`;
  }
  function detailHTML(it, kind, key, locked) {
    const t = tyOf(it), bar = (p) => `<div class="gl-bar"><i style="width:${Math.round(p * 100)}%"></i></div>`;
    if (t === "count") return `${bar(progressOf(it))}<span class="gl-num">${fmtN(it.cur || 0)} <em>/ ${fmtN(it.target)}</em>${it.done ? ` · виконано ${fmtKey(it.done)}` : ""}</span>`;
    if (t === "vows") {
      const m = vowGoalN(it, key), vs = vowsOf(it);
      const who = vs.length === D.VOWS.length ? "найменший стрік" : vs.length === 1 ? esc(vs[0].name)
        : `<span class="gl-vis">${vs.map((v) => `<svg><use href="#i-${v.icon}"/></svg>`).join("")}</span>найменший`;
      return `${bar(progressOf(it))}<span class="gl-num">${it.done ? `досягнуто ${fmtKey(it.done)}` : `${who} ${m} <em>/ ${fmtN(it.target)}</em>`}</span>`;
    }
    if (t === "measure") {
      const lv = lastVal(it);
      if (!lv) return `<span class="gl-num">ціль ${OPS[it.op]} ${fmtN(it.target)} · значень ще немає</span>`;
      const st = msState(it), pill = st === "ok" ? "у нормі" : "поки ні";
      if (goalSrc(it) === "worth" && it.op[0] === ">" && it.target > 0) return `${bar(Math.max(0, Math.min(1, lv.v / it.target)))}<span class="gl-num">${fmtN(lv.v)} € <em>/ ${fmtN(it.target)} €</em>${st === "ok" ? ` <span class="gl-status is-ok">${pill}</span>` : ` · ще ${fmtN(Math.max(1, Math.ceil(it.target - lv.v)))} €`}</span>${sparkSVG(it.hist, it.target, st)}`;
      return `<span class="gl-num gl-num--${st}">зараз <b class="gl-cur">${fmtN(lv.v)}</b> <em>· ціль ${OPS[it.op]} ${fmtN(it.target)}</em> <span class="gl-status is-${st}">${pill}</span></span>${sparkSVG(it.hist, it.target, st)}`;
    }
    if (t === "stages") {
      return `<ul class="gl-parts">${(it.parts || []).map((p) => {
        const dn = partDone(p);
        const bk = bookPart(p) && window.ORDO_DAY && window.ORDO_DAY.booksFor ? window.ORDO_DAY.booksFor(p.t) : null;
        const right = p.target ? `<span class="gl-part__n">${fmtN(p.cur || 0)}/${fmtN(p.target)}</span>` : bk ? `<span class="gl-part__n">${bk.done}/${bk.need}${bk.now && !dn ? ` · с. ${fmtN(bk.now.page)}${bk.now.pages ? `/${fmtN(bk.now.pages)}` : ""}` : ""}</span>` : "";
        const attr = !locked && !p.target ? `data-part="${kind}|${key}|${it.id}|${p.id}" role="button"` : "";
        return `<li class="gl-part ${dn ? "is-done" : ""}" ${attr}><span class="gl-part__m"></span><span class="gl-part__t">${esc(p.t)}</span>${right}</li>`;
      }).join("")}</ul>`;
    }
    return it.done ? `<span class="gl-when">виконано ${fmtKey(it.done)}</span>` : "";
  }

  function renderGoals() {
    const box = $("goalsBody"); if (!box) return;
    settleAll();
    const now = new Date(), Y = String(now.getFullYear()), M = monthKey(now);
    const sub = $("glSub"); if (sub) sub.textContent = "підсумок — зранку 1-го";
    const pend = pendingTasks();
    /* 30.11.2026: блоки «Курсу» згортаються тапом по заголовку; вибір пам'ятає цей пристрій. Без вибору — згорнуті підсумовані періоди й довідка */
    const FOLD = LS.get("ordo.k.glFold", {}) || {};
    const shut = (id, def) => (id in FOLD ? FOLD[id] : def) ? " is-shut" : "";
    const section = (kind, key) => {
      const P = peek(kind, key), reviewed = !!(P && P.res), items = P ? P.items : [];
      const due = pend.find((t) => t.t === "review" && t.kind === kind && t.key === key);
      const pct = reviewed ? pctOf(P) : 0;
      const award = reviewed ? awardOf(kind, key, P) : null;
      const when = earlyOK(kind, key) ? "ревю відкрито" : kind === "y" ? "ревю 1 січня" : `ревю 1 ${MONTHS[+key.slice(5) % 12]}`;
      const doneN = items.filter((it) => reviewed ? P.res[it.id] : complete(it)).length;
      let h = `<section class="gl-sec${shut(kind + ":" + key, reviewed)}" data-fold="${kind}:${key}">
        <div class="gl-sec__head gl-fold-h"><span class="gl-sec__kind">${kind === "y" ? "Цілі року" : "Цілі місяця"}</span><span class="gl-sec__name">${periodLabel(kind, key)}</span>
        <span class="gl-sec__meta">${reviewed ? `${pct}%` : items.length ? `${doneN}/${items.length} · ${when}` : ""}</span></div>`;
      if (award) h += `<div class="gl-award tier-${award.tier}"><svg><use href="#medal"/></svg><div><b>${award.name}</b><span>${award.text}</span></div></div>`;
      if (items.length) {
        const order = items.slice().sort((a, b) => (a.lost ? 1 : 0) - (b.lost ? 1 : 0));       // провалені достроково — у кінці
        h += `<ul class="gl-list">` + order.map((it) => {
          const t = tyOf(it);
          if (!reviewed && it.lost) return `<li class="gl-it gl-it--no gl-it--lost gl-ty-${t} rar-${it.rar || "rare"}" data-open="${kind}|${key}|${it.id}"><span class="gl-mark gl-mark--btn gl-mark--${t}"></span>
            <div class="gl-body"><span class="gl-t">${esc(it.t)}</span><span class="gl-when">провалено ${fmtKey(it.lost)} · на ревю — «ні»</span></div>
            <span class="gl-ty">${GT[t].name}</span></li>`;
          const st = reviewed ? (P.res[it.id] ? "yes" : "no") : complete(it) ? "early" : "open";
          const mark = !reviewed && t === "once"
            ? `<button class="gl-mark gl-mark--btn" type="button" data-done="${kind}|${key}|${it.id}" aria-label="${it.done ? "Зняти позначку" : "Виконано достроково"}"></button>`
            : `<span class="gl-mark gl-mark--btn gl-mark--${t}"></span>`;
          const ms = t === "measure" && !reviewed ? msState(it) : null;
          return `<li class="gl-it gl-it--${st} gl-ty-${t} rar-${it.rar || "rare"}${ms ? ` gl-ms-${ms}` : ""}" data-open="${kind}|${key}|${it.id}">${mark}
            <div class="gl-body"><span class="gl-t">${esc(it.t)}</span>${it.note ? `<span class="gl-cm">${esc(it.note)}</span>` : ""}${detailHTML(it, kind, key, reviewed)}</div>
            <span class="gl-ty">${GT[t].name}</span></li>`;
        }).join("") + `</ul>`;
      } else if (!reviewed) h += `<p class="gl-empty">${kind === "y" ? "Цілі року ще не задано." : "Цілі місяця ще не задано."}</p>`;
      if (!reviewed && !items.length && D.COUNCIL && window.ORDO_HALL && (key > (kind === "y" ? Y : M) || (D.ENTRY_EARLY || {})[kind + ":" + key]))
        h += `<button class="btn btn--gold gl-review" type="button" data-cmd="${kind}|${key}">Визначити з Командором</button>`;
      if (!reviewed) {
        h += `<button class="gl-new" type="button" data-new="${kind}|${key}"><svg><use href="#i-plus"/></svg>Нова ціль</button>`;
        if (due) h += `<button class="btn btn--gold gl-review" type="button" data-review="${kind}|${key}">Провести ревю</button>`;
      }
      return h + `</section>`;
    };
    /* наступний місяць — уже наприкінці поточного, якщо Командор кличе раніше (ENTRY_EARLY) або цілі вже є; коли поточний підсумовано — він нагорі */
    const nd = new Date(now.getFullYear(), now.getMonth() + 1, 1), N = monthKey(nd), pn = peek("m", N), pmC = peek("m", M);
    const showN = !!((D.ENTRY_EARLY || {})["m:" + N] || (pn && pn.items.length));
    let h = seneschal() + (showN && pmC && pmC.res ? section("m", N) + section("m", M) : section("m", M) + (showN ? section("m", N) : "")) + section("y", Y);
    /* 24.12.2026: цілі року, прокладені наперед (31 грудня після старту), видно й можна правити одразу, а не лише з 1 січня */
    const NY = String(+Y + 1), pyN = peek("y", NY); if (pyN && pyN.items.length) h += section("y", NY);
    pend.filter((t) => t.t === "review" && !(t.kind === "m" && t.key === M) && !(t.kind === "y" && t.key === Y)).forEach((t) => { h += section(t.kind, t.key); });

    const earned = Object.keys(G.m).sort().filter((k) => G.m[k].res && G.m[k].items.length);
    const titles = Object.keys(G.y).sort().filter((k) => G.y[k].res && G.y[k].items.length);
    h += `<section class="gl-sec${shut("hall", false)}" data-fold="hall"><div class="gl-sec__head gl-fold-h"><span class="gl-sec__kind">Зал нагород</span><span class="gl-sec__name"></span></div>`;
    if (!earned.length && !titles.length) h += `<p class="gl-empty">Перша нагорода зʼявиться після першого ревю.</p>`;
    else {
      h += `<div class="gl-hall">` + earned.map((k) => { const p = pctOf(G.m[k]); const a = awardOf("m", k, G.m[k]);
        return `<div class="gl-hall__it tier-${a.tier}"><svg><use href="#medal"/></svg><b>${monthName(k)}</b><span>${p}%</span></div>`; }).join("") +
        titles.map((k) => { const p = pctOf(G.y[k]); const a = awardOf("y", k, G.y[k]);
        return `<div class="gl-hall__it gl-hall__it--year tier-${a.tier}"><svg><use href="#medal"/></svg><b>${k}</b><span>${a.name}</span></div>`; }).join("") + `</div>`;
    }
    h += `</section>`;
    const tbl = (list) => list.map((x) => `<li class="tier-${x.tier}"><svg><use href="#medal"/></svg><span class="gl-ref__n">${x.name}</span><span class="gl-ref__p">${x.min === 100 ? "100%" : `від ${x.min}%`}</span></li>`).join("");
    h += `<section class="gl-sec${shut("ref", true)}" data-fold="ref"><div class="gl-sec__head gl-fold-h"><span class="gl-sec__kind">Медалі й звання</span><span class="gl-sec__name"></span></div><div class="gl-sec__head gl-sec__head--sub"><span class="gl-sec__kind">Медалі місяця</span></div><ul class="gl-ref">${tbl(D.MEDALS)}</ul>
      <div class="gl-sec__head gl-sec__head--sub"><span class="gl-sec__kind">Звання року</span></div><ul class="gl-ref">${tbl(D.TITLES)}</ul>
      <p class="gl-note">Нагороду визначає відсоток виконаних цілей. Тап по цілі — прогрес, значення й тип. Цілі можна правити до ревю; після — вони запечатуються.</p></section>`;
    let sty = window.ORDO_STORY ? window.ORDO_STORY.cardHTML() : "";
    if (sty) { const p = window.ORDO_STORY.period(), g = p && window.ORDO_STORY.gateOf ? window.ORDO_STORY.gateOf(p) : null;
      sty = sty.replace('<div class="sty-card" data-sty="1">', `<div class="sty-card${shut("sty", false)}" data-sty="1" data-fold="sty"><div class="gl-sec__head gl-fold-h"><span class="gl-sec__kind">Маршрут</span><span class="gl-sec__name">${esc((p && p.t) || "")}</span><span class="gl-sec__meta">${g && !g.over && !g.pending ? (todayKey() < g.from ? `місії з ${+g.from.slice(8)} ${MONTHS[+g.from.slice(5, 7) - 1]}` : `місії ${g.done}/${g.need}`) : ""}</span></div>`); }
    box.innerHTML = tzHTML("goals") + sty + (window.ORDO_STORY && window.ORDO_STORY.earthHTML ? window.ORDO_STORY.earthHTML() : "") + h;
  }

  on("goalsBody", "click", (e) => {
    const fh = e.target.closest(".gl-fold-h"), fb = fh && fh.closest("[data-fold]");
    if (fb) { const F = LS.get("ordo.k.glFold", {}) || {}, sh = !fb.classList.contains("is-shut"); F[fb.dataset.fold] = sh; LS.set("ordo.k.glFold", F); fb.classList.toggle("is-shut", sh); FX.buzz("light"); return; }
    const cm = e.target.closest("[data-cmd]");
    if (cm) { LS.set("ordo.k.entryGo", Date.now()); LS.del("ordo.k.entryAsk"); const t = pendingTasks().filter((x) => x.t === "entry" && `${x.kind}|${x.key}` === cm.dataset.cmd); if (t.length) runQueue(t); return; }
    const dn = e.target.closest("[data-done]");
    if (dn) {
      const [kind, key, id] = dn.dataset.done.split("|"), P = peek(kind, key), it = P && P.items.find((i) => i.id === id);
      if (!it || P.res) return;
      if (it.done) { it.done = null; LOG = LOG.filter((x) => !(x.k === "goal" && x.gid === id)); saveLog(); FX.buzz("light"); }
      else { it.done = todayKey(); logPush({ k: "goal", gid: id, kind, key, t: it.t, d: it.done }); FX.play("yes", true); FX.buzz("medium"); cheer(it); }
      saveG(); renderGoals(); popGoal(id);
      return;
    }
    const pt = e.target.closest("[data-part]");
    if (pt) { const [kind, key, id, pid] = pt.dataset.part.split("|"); togglePart(kind, key, id, pid); return; }
    const nw = e.target.closest("[data-new]");
    if (nw) { const [kind, key] = nw.dataset.new.split("|"); openGoalSheet(kind, key, null); return; }
    const rv = e.target.closest("[data-review]");
    if (rv) { const [kind, key] = rv.dataset.review.split("|"); runQueue([{ t: "review", kind, key }]); return; }
    const op = e.target.closest("[data-open]");
    if (op) { const [kind, key, id] = op.dataset.open.split("|"); openGoalSheet(kind, key, id); }
  });
  function popGoal(id) {
    if (reduce) return;
    const li = document.querySelector(`.gl-it[data-open$="|${id}"]`);
    if (li && li.classList.contains("gl-it--early")) li.classList.add("gl-it--pop");
  }
  function togglePart(kind, key, id, pid) {
    const P = peek(kind, key), it = P && P.items.find((i) => i.id === id); if (!it || P.res) return;
    const p = (it.parts || []).find((x) => x.id === pid); if (!p || p.target) return;
    p.done = p.done ? null : todayKey();
    const closed = settle(it, kind, key); saveG();
    if (closed) { FX.play("yes", true); cheer(it); } FX.buzz(p.done ? "medium" : "light");
    renderGoals(); if (closed) popGoal(id);
    if (gsOpen) renderGoalSheet();
  }

  /* --------------------------------------------------------- шторка цілі -- */
  let gs = null, gsOpen = false, gsComposer = null;
  function openGoalSheet(kind, key, id) {
    gs = { kind, key, id, draft: id ? null : { id: uid(), t: "", type: "once", rar: "rare" } }; gsOpen = true;     // 30.11: нова ціль — чернетка в повному редакторі
    renderGoalSheet();
    FX.play("open", true); FX.buzz("light");
    $("scrim") && $("scrim").classList.add("open");
    $("gSheet") && $("gSheet").classList.add("open");
  }
  let gsOnClose = null;
  function closeGoalSheet() {
    const wasOpen = gsOpen; gsOpen = false; gsComposer = null;
    if (wasOpen && gsOnClose) try { gsOnClose(); } catch (e) {}
    $("gSheet") && $("gSheet").classList.remove("open");
    if (!document.querySelector(".sheet.open, .confirm.open")) $("scrim") && $("scrim").classList.remove("open");
  }
  /* кругла кнопка «+1» для числових цілей */
  const plusBtn = (key, big) => `<button type="button" class="gs-plus${big ? " gs-plus--big" : ""}" data-step="1" data-sk="${key}" aria-label="Додати один">+</button>`;

  function renderGoalSheet() {
    const body = $("gsBody"); if (!body || !gs) return;
    const P = per(gs.kind, gs.key), lbl = periodLabel(gs.kind, gs.key);
    const draft = !!gs.draft, it = gs.draft || P.items.find((i) => i.id === gs.id); if (!it) { closeGoalSheet(); return; }
    const t = tyOf(it), locked = !!P.res && !draft;
    /* збереження фокусу/курсора поля назви чернетки між перерендерами */
    const fa = document.activeElement, keepF = fa && fa.id === "gsNewT" ? [fa.selectionStart, fa.selectionEnd] : null;
    let h = draft ? `<div class="gs-kicker">Нова ціль · ${lbl}</div><textarea class="cmp__t gs-newt" id="gsNewT" rows="2" maxlength="140" placeholder="Одна ціль — коротко і вимірно">${esc(it.t)}</textarea>`
      : `<div class="gs-kicker">${locked ? "Запечатано · " : gs.fresh ? "Ціль додано · " : ""}${lbl}</div>
      ${!locked && gs.ren ? `<div class="gs-ren"><textarea id="gsRen" rows="2" maxlength="140">${esc(it.t)}</textarea><div class="gs-ren__b"><button class="btn btn--gold" type="button" data-gs="renok">Зберегти</button><button class="btn btn--ghost" type="button" data-gs="rencancel">Скасувати</button></div></div>`
        : `<div class="gs-title rar-${it.rar || "rare"}">${esc(it.t)}${locked ? "" : `<button type="button" class="gs-pen" data-gs="ren" aria-label="Перейменувати ціль"><svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16v4Z M14 6l4 4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg></button>`}</div>`}${gs.fresh && !locked ? `<p class="cmp__hint gs-fresh">Налаштуй рідкість, джерело даних і привʼязку — або просто закрий: усе це можна змінити й пізніше.</p>` : ""}`;
    /* 30.11.2026: коментар до цілі — що саме, як рахується, навіщо */
    h += locked ? (it.note ? `<p class="gs-note-ro">${esc(it.note)}</p>` : "") : `<textarea class="gs-note" id="gsNote" rows="2" maxlength="400" placeholder="Коментар: що саме, як рахую, навіщо">${esc(it.note || "")}</textarea>`;
    if (!locked) h += `<div class="cmp__types gs-types">${Object.keys(GT).map((k) => `<button type="button" data-gty="${k}" class="${k === t ? "is-on" : ""}">${GT[k].name}</button>`).join("")}</div>`;
    if (!locked) { const E = window.ORDO_ECON, RN = Object.assign({ common: "звичайна", rare: "рідкісна", legend: "легендарна", myth: "міфічна" }, gs.kind === "y" && !P.items.some((x) => x.rar === "sing" && x.id !== it.id) ? { sing: "сингулярна" } : {}), ek = gs.kind === "y" ? "year" : "month";   // сингулярна — лише річна й одна на рік (30.11.2026)
      if (E) { const DY = window.ORDO_DAY, law = (r) => DY && DY.goalLaw ? DY.goalLaw(gs.kind, gs.key, (draft ? P.items.concat([it]) : P.items).map((x) => (x.id === it.id ? Object.assign({}, x, { rar: r }) : x)), Object.assign({}, it, { rar: r })) : 1;
        const m = law(it.rar || "rare"), [xp, gold] = E[ek][it.rar || "rare"].map((v) => Math.round(v * m)), old = it.done && it.done < "2026-10-26";
        h += `<div class="gs-h">Рідкість</div><div class="cmp__ops gs-src gs-rar">${Object.keys(RN).map((r) => `<button type="button" data-grar="${r}" class="rar-${r}${(it.rar || "rare") === r ? " is-on" : ""}">${RN[r]} · ${Math.round(E[ek][r][0] * law(r))} досв · ${Math.round(E[ek][r][1] * law(r))} кр</button>`).join("")}</div>${m < 1 ? `<p class="cmp__hint">Закон рідкості: ${it.done ? `ця ${it.rar === "myth" ? "міфічна" : "легендарна"} виконана не першою в ${gs.kind === "y" ? "році" : "місяці"} — ${Math.round(m * 100)}%` : `цього ${gs.kind === "y" ? "року" : "місяця"} вже виконано ${it.rar === "myth" ? "міфічну" : "легендарну"} ціль — наступна платить ${Math.round(m * 100)}%`}, але не менше за ${it.rar === "myth" ? "легендарну" : "рідкісну"}.</p>` : ""}
          <p class="cmp__hint">${old ? "Виконано до 26 жовтня, коли корабель ще не платив досвідом і кредитами, — нагороди за неї нема." : it.done ? `Зараховано: ${xp} досвіду й ${gold} ${pluralUk(gold, ["кредит", "кредити", "кредитів"])}.` : `Коли виконаєш: ${xp} досвіду й ${gold} ${pluralUk(gold, ["кредит", "кредити", "кредитів"])}.`}</p>`; } }
    const withPlus = !locked && t === "count";
    h += `<p class="cmp__hint">${GT[t].hint}</p><div class="gs-detail${withPlus ? " gs-detail--plus" : ""}" data-stepbox="cur"><div>${detailHTML(it, gs.kind, gs.key, true)}</div>${withPlus ? plusBtn("cur", true) : ""}</div>`;
    if (!locked && (t === "count" || t === "measure")) {
      const src = goalSrc(it), DY = window.ORDO_DAY;
      h += `<div class="gs-h">Дані</div><div class="cmp__ops gs-src">${Object.entries(SRCG[t]).map(([v, n]) => `<button type="button" data-gsrc="${v}" class="${src === v ? "is-on" : ""}">${n}</button>`).join("")}</div>`;
      if (src === "link") h += `<p class="cmp__hint">Рахується сама з денних цілей: «Зробити» — дні виконання, «Число» — сума. Що було набрано до привʼязки, лишається.</p>
        <div class="cmp__ops gs-src">${(DY ? DY.linkables() : []).map((x) => `<button type="button" data-glink="${x.id}" class="${(it.link || []).includes(x.id) ? "is-on" : ""}">${esc(x.t)}</button>`).join("") || `<span class="cmp__hint">повторюваних денних цілей ще немає</span>`}</div>`;
      if (src === "jar") { const T = window.ORDO_TREASURY, accs = T && T.accs ? T.accs() : [];
        h += `<div class="cmp__ops gs-src">${accs.map((x) => `<button type="button" data-gjar="${esc(x.label)}" class="${it.jar === x.label ? "is-on" : ""}">${esc(x.label)} · ${T.money(x.bal, x.cur)}</button>`).join("") || `<span class="cmp__hint">чекаю виписку банку</span>`}</div>`; }
      if (src === "weight") h += `<div class="cmp__ops gs-src">${[["avg7", "середня за 7 днів"], ["last", "останнє зважування"]].map(([v, n]) => `<button type="button" data-gwm="${v}" class="${(it.wmode || "avg7") === v ? "is-on" : ""}">${n}</button>`).join("")}</div>`;
      if (src && src !== "link") h += `<p class="cmp__hint">${src === "worth" ? "Уся сума грошей у євро — той самий «чистий капітал», що вгорі Трюму: картки, банки, облігації, Binance, покерний банкрол і готівка. Підставляється сама; готівку й Приват онови в Трюмі." : src === "jar" ? "Баланс рахунку чи банки з виписки підставляється сам (4 рази на день)." : src === "faith" ? "Дні без жодного зриву за період — рахуються самі, коли день минув." : src === "allvows" ? `Дні без жодного зриву в усіх протоколах${it.from ? " з " + fmtKey(it.from) : ""} — рахуються самі, коли день минув. Відмітки вікон — не зрив.` : src === "journal" ? "Дні, коли віддано доповідь, — рахуються самі." : src === "weight" ? "Вага зі «Здоровʼя» підставляється щодня; середня згладжує коливання води." : src === "poker" ? "Роздачі з HM3 підставляються самі." : src === "mind" ? "Медитації: з листопада — дні, коли у фокусі «Усвідомленість» сумарно набралось 10+ хв; до того — сесії, як було." : src === "pages" ? "Сторінки, прочитані за цей період, — сума приростів зі справи читання (сторінка, до якої дійшов). Не номер сторінки в книжці." : src === "gym" || src === "cardio" ? "Тренування зі Спортвідсіку рахуються самі." : src === "books" ? "Дочитані за період книжки з полиці рахуються самі." : src === "games" ? "Пройдені за період ігри з бібліотеки рахуються самі." : "Дані зі «Здоровʼя» підставляються самі."}</p>`;
      /* 30.11.2026: сторінки — показати, де ти зараз у книжці і на якій сторінці ціль закриється */
      if (src === "pages" && t === "count" && DY && DY.bookNow) { const bn = DY.bookNow();
        if (bn) h += `<p class="cmp__hint gs-book">Зараз: «${esc(bn.t)}», с. ${fmtN(bn.page)}${bn.pages ? ` з ${fmtN(bn.pages)}` : ""}.${it.target > 0 ? ` Ціль закриється, коли дійдеш до с. ${fmtN(bn.page + Math.max(0, it.target - (it.cur || 0)))}.` : ""}</p>`; }
    }
    if (!locked) {
      if (t === "once" && !draft) h += `<button class="btn ${it.done ? "btn--ghost" : "btn--gold"}" type="button" data-gs="once">${it.done ? "Зняти позначку" : "Виконано"}</button>`;
      if (t === "count") h += `<div class="gs-row"><input type="text" inputmode="decimal" id="gsVal" placeholder="скільки є зараз"><button class="btn btn--gold" type="button" data-gs="setcur">Записати</button></div>
        <label class="gs-f">Ціль<input type="text" inputmode="decimal" id="gsTarget" value="${it.target || ""}"></label>`;
      if (t === "measure") h += `<div class="gs-row"><input type="text" inputmode="decimal" id="gsVal" placeholder="нове значення"><button class="btn btn--gold" type="button" data-gs="addval">Записати</button></div>
        <div class="cmp__ops">${Object.keys(OPS).map((o) => `<button type="button" data-gop="${o}" class="${o === it.op ? "is-on" : ""}">${OPS[o]} ${OPW[o]}</button>`).join("")}</div>
        <label class="gs-f">Ціль<input type="text" inputmode="decimal" id="gsTarget" value="${it.target || ""}"></label>`;
      if (t === "vows") h += `${vowChips(it.vows || null, "data-gvow")}<label class="gs-f">Стрік ≥<input type="text" inputmode="numeric" id="gsTarget" value="${it.target || ""}"></label>`;
      if (t === "stages") {
        h += `<ul class="gs-parts">${(it.parts || []).map((p) => `<li class="${partDone(p) ? "is-done" : ""}${p.target ? " is-num" : ""}" data-stepbox="${p.id}">
          ${p.target ? `<span class="gs-part__t">${esc(p.t)}${partSrc(p) ? `<small class="gs-part__src">сам: ${PSRC[partSrc(p)]}</small>` : ""}</span><input type="text" inputmode="decimal" data-pcur="${p.id}" value="${p.cur || ""}" placeholder="0"><span class="gs-part__of">/ ${fmtN(p.target)}</span>${plusBtn(p.id)}`
                     : `<button type="button" class="gs-part__chk" data-ptog="${p.id}"></button><span class="gs-part__t">${esc(p.t)}${bookPart(p) ? (() => { const r = window.ORDO_DAY && window.ORDO_DAY.booksFor ? window.ORDO_DAY.booksFor(p.t) : null; return `<small class="gs-part__src">${r ? `сам: з полиці · дочитано ${r.done} з ${r.need}${r.now ? ` · зараз с. ${fmtN(r.now.page)}${r.now.pages ? `/${fmtN(r.now.pages)}` : ""}` : ""}` : "сам: додай книжку на полицю в справі читання"}</small>`; })() : ""}</span>`}
          <button type="button" class="gs-x" data-prm="${p.id}" aria-label="Прибрати частину"><svg><use href="#i-x"/></svg></button></li>`).join("")}</ul>
          <div class="gs-row gs-row--part"><input type="text" id="gsPartT" placeholder="нова частина"><input type="text" inputmode="decimal" id="gsPartN" placeholder="число?"><button class="btn btn--line" type="button" data-gs="addpart">+</button></div>`;
      }
    }
    const hist = (it.hist || []).slice().reverse().slice(0, 8);
    if (draft) { h += `<button class="btn btn--gold gs-create" type="button" data-gs="create">Додати ціль</button><button class="btn btn--ghost" type="button" data-gs="close">Скасувати</button>`;
      body.innerHTML = h; const ta = $("gsNewT"); if (ta) { if (keepF) { ta.focus(); try { ta.setSelectionRange(keepF[0], keepF[1]); } catch (e) {} } else if (!it.t) setTimeout(() => ta.focus(), 350); } return; }
    if (hist.length) h += `<div class="gs-h">Записи</div><ul class="gs-hist">${hist.map((x) => `<li><span>${fmtKey(x.d)}</span><b>${fmtN(x.v)}</b></li>`).join("")}</ul>`;
    if (!locked && it.lost) h = `<div class="gs-kicker">${lbl}</div><div class="gs-title rar-${it.rar || "rare"}">${esc(it.t)}</div>
      <p class="cmp__hint">Провалено достроково ${fmtKey(it.lost)}. Ціль лишається в списку й на ревю рахується як невиконана — відсоток місяця чесний.</p>
      <button class="btn btn--line" type="button" data-gs="unlose">Повернути ціль</button>`;
    else if (!locked && !complete(it) && !it.done) h += `<button class="btn btn--line gs-lose" type="button" data-gs="lose">Провалити достроково</button>
      <p class="cmp__hint">Ціль зникне з активних, але лишиться в підсумку як невиконана — на відміну від «Видалити», яке прибирає її і з відсотка.</p>`;
    if (!locked) h += `<button class="btn btn--reset gs-del" type="button" data-gs="delete">Видалити ціль</button>`;
    h += `<button class="btn btn--ghost" type="button" data-gs="close">Закрити</button>`;
    body.innerHTML = h;
  }
  /* «Протоколи» закриваються назавжди, але зміна умов (вибір, число) — це вже інша ціль: перевіряємо наново */
  function unDone(it) { if (!it.done) return; it.done = null; LOG = LOG.filter((x) => !(x.k === "goal" && x.gid === it.id)); saveLog(); }
  /* змінити число лічильника (key = "cur") або числової частини етапу (key = id частини) */
  function stepApply(it, key, fn) {
    const td = todayKey();
    if (key === "cur") {
      it.cur = Math.max(0, fn(it.cur || 0)); it.hist = it.hist || []; if (gs) rebase(it, gs.key);
      const last = it.hist[it.hist.length - 1]; if (last && last.d === td) last.v = it.cur; else it.hist.push({ d: td, v: it.cur });
    } else {
      const p = (it.parts || []).find((x) => x.id === key); if (!p) return;
      p.cur = Math.max(0, fn(p.cur || 0)); p.done = partDone(p) ? (p.done || td) : null;
    }
    gsAfter(it);
    const box = document.querySelector(`#gSheet [data-stepbox="${key}"]`); if (box && !reduce) box.classList.add("pop");
  }
  function gsAfter(it, msg) {
    if (gs && gs.draft === it) { FX.buzz("light"); renderGoalSheet(); return; }      // чернетка нової цілі — лише перемалювати
    const closed = settle(it, gs.kind, gs.key); saveG(); if (closed) cheer(it);
    FX.play(closed ? "yes" : "add", true); FX.buzz(closed ? "heavy" : "medium");
    renderGoalSheet(); renderGoals(); if (closed) popGoal(it.id);
  }
  on("gSheet", "click", async (e) => {
    if (!gs) return;
    const P = per(gs.kind, gs.key), it = gs.draft || (gs.id ? P.items.find((i) => i.id === gs.id) : null);
    const a = e.target.closest("[data-gs]"), act = a && a.dataset.gs;
    if (act === "close") { closeGoalSheet(); return; }
    if (act === "create" && gs.draft) {
      const n = gs.draft; n.t = (($("gsNewT") || {}).value || n.t || "").replace(/\s+/g, " ").trim();
      if (!n.t) { const ta = $("gsNewT"); ta && ta.focus(); FX.buzz("light"); return; }
      const tt = tyOf(n), tg = $("gsTarget"), tv = tg ? numIn(tg.value) : null; if (tv > 0) n.target = tv;
      if ((tt === "count" || tt === "measure" || tt === "vows") && !(n.target > 0)) { if (tg) { tg.focus(); tg.classList.add("is-bad"); } FX.buzz("light"); return; }
      if (tt === "stages" && !(n.parts || []).some((x) => (x.t || "").trim())) { const pt = $("gsPartT"); pt && pt.focus(); FX.buzz("light"); return; }
      if (tt === "stages") n.parts = n.parts.filter((x) => (x.t || "").trim());
      gs.draft = null; gs.id = n.id;
      P.items.push(n); settle(n, gs.kind, gs.key); saveG(); FX.play("add", true); FX.buzz("medium");
      closeGoalSheet(); renderGoals(); updateGoalsDot(); popGoal(n.id); return;
    }
    if (!it || (P.res && !gs.draft)) return;
    /* 30.11.2026: перейменувати ціль (і записи в журналі, щоб історія читалась тією ж назвою) */
    if (act === "ren") { gs.ren = true; renderGoalSheet(); setTimeout(() => { const t = $("gsRen"); if (t) { t.focus(); t.setSelectionRange(t.value.length, t.value.length); } }, 60); return; }
    if (act === "rencancel") { gs.ren = false; renderGoalSheet(); return; }
    if (act === "renok") { const v = (($("gsRen") || {}).value || "").replace(/\s+/g, " ").trim(); if (!v) { FX.buzz("light"); return; }
      gs.ren = false; if (v !== it.t) { it.t = v; LOG.forEach((x) => { if (x.k === "goal" && x.gid === it.id) x.t = v; }); saveLog(); saveG(); FX.play("add", true); FX.buzz("medium"); }
      renderGoalSheet(); renderGoals(); return; }
    const stp = e.target.closest("[data-step]");
    if (stp) { const d = +stp.dataset.step; stepApply(it, stp.dataset.sk, (c) => c + d); return; }
    const gty = e.target.closest("[data-gty]");
    if (gty && gty.dataset.gty !== tyOf(it)) {
      const nt = gty.dataset.gty, keep = { id: it.id, t: it.t }; if (gs.draft === it) { gs.touched = true; keep.rar = it.rar; }
      if (it.done && nt === "once") keep.done = it.done;
      Object.keys(it).forEach((k) => delete it[k]); Object.assign(it, keep, blankFor(nt, keep.t, null));
      LOG = LOG.filter((x) => !(x.k === "goal" && x.gid === it.id && !it.done)); saveLog();
      gsAfter(it); return;
    }
    const grr = e.target.closest("[data-grar]");
    if (grr) { it.rar = grr.dataset.grar; gsAfter(it); if (window.ORDO_DAY && window.ORDO_DAY.xpSync) window.ORDO_DAY.xpSync(); return; }      // досвід і кредити — за новою рідкістю
    const gsrc = e.target.closest("[data-gsrc]");
    if (gsrc) { it.src = gsrc.dataset.gsrc; if (it.src === "link" && !it.link) relink(it, gs.key, []); stepsFill(it, gs.key); gsAfter(it); return; }
    const gl = e.target.closest("[data-glink]");
    if (gl) { const s = new Set(it.link || []), id = gl.dataset.glink; s.has(id) ? s.delete(id) : s.add(id); relink(it, gs.key, [...s]); stepsFill(it, gs.key); gsAfter(it); return; }
    const gjar = e.target.closest("[data-gjar]");
    if (gjar) { it.jar = gjar.dataset.gjar; stepsFill(it, gs.key); gsAfter(it); return; }
    const gwm = e.target.closest("[data-gwm]");
    if (gwm) { it.wmode = gwm.dataset.gwm; stepsFill(it, gs.key); gsAfter(it); return; }
    const gop = e.target.closest("[data-gop]");
    if (gop) { it.op = gop.dataset.gop; saveG(); renderGoalSheet(); renderGoals(); FX.buzz("light"); return; }
    const gv = e.target.closest("[data-gvow]");
    if (gv) {
      const r = toggleVow(it.vows || null, gv.dataset.gvow); if (r === false) { FX.buzz("medium"); return; }
      if (r) it.vows = r; else delete it.vows;
      unDone(it); gsAfter(it); return;
    }
    const ptog = e.target.closest("[data-ptog]");
    if (ptog) { if (gs.draft === it) return; togglePart(gs.kind, gs.key, it.id, ptog.dataset.ptog); return; }
    const prm = e.target.closest("[data-prm]");
    if (prm) { it.parts = it.parts.filter((p) => p.id !== prm.dataset.prm); gsAfter(it); return; }
    if (act === "once") {
      if (it.done) { it.done = null; LOG = LOG.filter((x) => !(x.k === "goal" && x.gid === it.id)); saveLog(); saveG(); FX.buzz("light"); renderGoalSheet(); renderGoals(); }
      else { it.done = todayKey(); logPush({ k: "goal", gid: it.id, kind: gs.kind, key: gs.key, t: it.t, d: it.done }); saveG(); FX.play("yes", true); FX.buzz("medium"); renderGoalSheet(); renderGoals(); popGoal(it.id); }
      return;
    }
    if (act === "setcur" || act === "addval") {
      const v = numIn($("gsVal") && $("gsVal").value); if (v == null) { $("gsVal") && $("gsVal").focus(); return; }
      it.hist = it.hist || []; const td = todayKey();
      const same = it.hist.length && it.hist[it.hist.length - 1].d === td;
      if (same) it.hist[it.hist.length - 1].v = v; else it.hist.push({ d: td, v });
      if (act === "setcur") { it.cur = v; rebase(it, gs.key); }
      gsAfter(it); return;
    }
    if (act === "addpart") {
      const tt = ($("gsPartT").value || "").trim(); if (!tt) { $("gsPartT").focus(); return; }
      const n = numIn($("gsPartN").value);
      it.parts = it.parts || []; it.parts.push({ id: uid(), t: tt, target: n > 0 ? n : null, cur: 0 });
      gsAfter(it); return;
    }
    if (act === "lose") {
      if (!(await window.ORDO_WHY({ what: "goal", t: it.t, title: "Провалити достроково", ok: "Провалити — на ревю «не виконано»" }))) return;
      it.lost = todayKey(); saveG(); FX.play("no", true); FX.buzz("medium");
      closeGoalSheet(); renderGoals(); updateGoalsDot(); return;
    }
    if (act === "unlose") { delete it.lost; settle(it, gs.kind, gs.key); saveG(); FX.buzz("light"); renderGoalSheet(); renderGoals(); updateGoalsDot(); return; }
    if (act === "delete") {
      if (!(await window.ORDO_WHY({ what: "goal", t: it.t, title: "Видалити ціль", ok: "Видалити ціль" }))) return;
      P.items = P.items.filter((i) => i.id !== it.id); G.gone = G.gone || {}; G.gone[it.id] = Date.now();     // надгробок: синк не поверне
      LOG = LOG.filter((x) => !(x.k === "goal" && x.gid === it.id)); saveLog(); saveG();
      FX.buzz("medium"); closeGoalSheet(); renderGoals(); updateGoalsDot();
    }
  });
  on("gSheet", "change", (e) => {
    if (!gs || (!gs.id && !gs.draft)) return;
    const P = per(gs.kind, gs.key), it = gs.draft || P.items.find((i) => i.id === gs.id); if (!it || (P.res && !gs.draft)) return;
    if (e.target.id === "gsNote") { const v = e.target.value.trim(); if (v) it.note = v; else delete it.note; if (!gs.draft) { saveG(); renderGoals(); } return; }
    if (e.target.id === "gsTarget") { const v = numIn(e.target.value); if (v > 0) { it.target = v; if (tyOf(it) === "vows") unDone(it); gsAfter(it); } return; }
    const pc = e.target.closest("[data-pcur]");
    if (pc) { const p = it.parts.find((x) => x.id === pc.dataset.pcur); const v = numIn(pc.value); if (p) { p.cur = v || 0; if (pagesPart(p) && p.pfrom && window.ORDO_DAY) { const [a, b] = periodOf(gs.key); p.pbase = Math.max(0, p.cur - window.ORDO_DAY.periodPages(p.pfrom > a ? p.pfrom : a, b)); } p.done = partDone(p) ? (p.done || todayKey()) : null; gsAfter(it); } }
  });
  /* чернетка нової цілі: назва пишеться — тип і число вгадуються (поки тип не вибрано вручну), джерело даних підказується за назвою */
  let gsGuessT = 0;
  on("gSheet", "input", (e) => {
    if (gs && gs.draft && e.target.id === "gsNote") { const v = e.target.value.trim(); if (v) gs.draft.note = v; else delete gs.draft.note; return; }
    if (!gs || !gs.draft || e.target.id !== "gsNewT") return;
    const d = gs.draft; d.t = e.target.value;
    clearTimeout(gsGuessT); gsGuessT = setTimeout(() => {
      if (!gs || gs.draft !== d) return;
      if (!gs.touched) { const g = guess(d.t || ""), keep = { id: d.id, t: d.t, rar: d.rar };
        /* «дочитати до 400 сторінки» — це не 400 сторінок, а скільки лишилось від поточної сторінки книжки */
        const pm = (d.t || "").match(/до\s*(?:с(?:тор)?\.?\s*)?(\d{2,5})(?:\s*-?\s*(?:ї|ої|й|ой))?\s*(?:сторін|стор\.|с\.)/i), bn = pm && window.ORDO_DAY && window.ORDO_DAY.bookNow ? window.ORDO_DAY.bookNow() : null;
        if (pm && bn && +pm[1] > bn.page) { g.type = "count"; g.target = +pm[1] - bn.page; keep.src = "pages"; }
        const zg = zeroGuess(d.t, gs.kind, gs.key); if (zg) { Object.assign(g, zg); keep.src = zg.src; }
        if (g.type !== tyOf(d) || ((g.type === "count" || g.type === "measure" || g.type === "vows") && g.target && g.target !== d.target)) { Object.keys(d).forEach((k) => delete d[k]); Object.assign(d, keep, blankFor(g.type, keep.t, null)); if (g.target && g.type === "count") d.target = g.target; } }
      renderGoalSheet();
    }, 450);
  });
  on("gSheet", "keydown", (e) => {
    if (e.key !== "Enter" || !gs) return;
    if (e.target.id === "gsVal") { e.preventDefault(); const b = document.querySelector('#gSheet [data-gs="setcur"], #gSheet [data-gs="addval"]'); if (b) b.click(); }
    if (e.target.id === "gsPartT" || e.target.id === "gsPartN") { e.preventDefault(); const b = document.querySelector('#gSheet [data-gs="addpart"]'); if (b) b.click(); }
    if (e.target.dataset && e.target.dataset.pcur != null) { e.preventDefault(); e.target.blur(); }
  });

  /* ------------------------------------------- обряд: введення / ревю ------ */
  const RITE = ["riteEntry", "riteReview", "riteResult"];
  async function riteShow(id) {
    const r = $("rite"); if (!r) return;
    const cur = RITE.map($).find((el) => el && el.classList.contains("show"));
    if (cur && cur.id !== id) { cur.classList.remove("show"); await wait(900); }
    RITE.forEach((s) => { const el = $(s); if (el && s !== id) el.classList.remove("show"); });
    const el = $(id); if (el) { void el.offsetWidth; el.classList.add("show"); }
  }
  const RARN = { common: "звичайна", rare: "рідкісна", legend: "легендарна", myth: "міфічна", sing: "сингулярна" };
  function entryTask(kind, key) {
    return new Promise(async (resolve) => {
      const P = per(kind, key), C = D.COUNCIL;
      LS.del("ordo.k.entryGo");                         // прохання до Командора виконано — «Пізніше» не відкриватиме вікно знову при кожному вході
      /* Рада екіпажу відкриває інтендант (місяць) або Командор (рік) */
      const SP = C && C.special && C.special[kind + ":" + key], H = window.ORDO_HALL;
      if (SP && H) {                                    // особлива Рада: легендарна розмова з Командором, цілі — лише після «Готовий»
        H.stage(SP.who || "supreme", { rar: SP.rar || "legend" }); let ready = false;
        await H.runDialog(SP, (t) => { if (t === SP.ready) ready = true; }); if (H.isOpen()) H.close();
        if (!ready) { LS.set("ordo.k.entryAsk", Date.now()); resolve(); return; }
      } else if (C && H) await H.council(kind, { period: periodLabel(kind, key), recap: recapText(kind, key) });
      const ev = $("enVoice"); if (ev) { ev.hidden = true; ev.innerHTML = ""; }
      if (C) voice("enVoice", witness(kind, null), pickR(C.ready));
      const ti = $("enTitle"); if (ti) ti.textContent = kind === "y" ? `Цілі на ${key} рік` : `Цілі на ${monthName(key)}`;
      const le = $("enLead"); if (le) le.textContent = kind === "y"
        ? (key === "2026" ? "До кінця 2026. По одній; тип підкажу з тексту. Зранку 1 січня ти чесно відмітиш кожну, і рік отримає звання."
                          : "На весь рік. Тап по доданій — рідкість (і сингулярна), дані, привʼязка. По одній; тип підкажу з тексту. Зранку 1 січня ти чесно відмітиш кожну, і рік отримає звання.")
        : `Весь ${monthName(key)}. По одній; тип підкажу з тексту. Тап по доданій — рідкість, дані, привʼязка. Зранку 1-го — ревю й медаль.`;
      const list = $("enList"), done = $("enDone"), cmpBox = $("enComposer");
      const cmp = composer(cmpBox, kind, key);
      const draw = (anim) => {
        if (list) list.innerHTML = P.items.map((it, i) => `<li class="en-it rar-${it.rar || "rare"}${anim && i === P.items.length - 1 ? " is-new" : ""}" data-eid="${it.id}" role="button"><div><span>${esc(it.t)}</span><em>${RARN[it.rar || "rare"]} · ${GT[tyOf(it)].name}${tyOf(it) === "count" || tyOf(it) === "vows" ? ` · ${fmtN(it.target)}` : tyOf(it) === "measure" ? ` · ${OPS[it.op]} ${fmtN(it.target)}` : tyOf(it) === "stages" ? ` · ${it.parts.length} ${pluralUk(it.parts.length, ["частина", "частини", "частин"])}` : ""}</em></div></li>`).join("");
        if (done) done.hidden = !P.items.length;
      };
      draw(false);
      const add = () => {
        const it = cmp.read(); if (!it) { FX.buzz("light"); return; }
        P.items.push(it); settle(it, kind, key); saveG(); cmp.reset(); draw(true);
        FX.play("add", true); FX.buzz("medium"); cmp.focus();
        if (C) { const w = witness(kind, it), many = P.items.length >= 6 && C.many;
          voice("enVoice", many ? witness(kind, null) : w, fill(many ? pickR(C.many) : w.keeper ? pickR(C.keeperAdd) : pickR((C.add || {})[tyOf(it)] || C.add.once), { goal: it.t, n: `${P.items.length} ${pluralUk(P.items.length, ["ціль", "цілі", "цілей"])}` })); }
      };
      let closing = false;
      const finish = async (skip, line) => {
        if (closing) return; closing = true;
        if (skip && !P.items.length) P.skip = true; else if (P.items.length) P.skip = false; saveG(); cleanup();
        if (C && line) { voice("enVoice", witness(kind, null), line); await wait(1700); }
        resolve();
      };
      const onAdd = () => add();
      const onDone = () => { FX.play("yes", true); FX.buzz("medium"); finish(false, C && fill(pickR(C.done), { n: `${P.items.length} ${pluralUk(P.items.length, ["ціль", "цілі", "цілей"])}` })); };
      const onLater = () => { FX.buzz("light"); finish(true, C && pickR(C.later)); };
      const onPick = (e) => { const li = e.target.closest("[data-eid]"); if (!li) return; gsOnClose = () => draw(false); openGoalSheet(kind, key, li.dataset.eid); };
      list && list.addEventListener("click", onPick);
      const cleanup = () => { list && list.removeEventListener("click", onPick); gsOnClose = null; if (gsOpen) closeGoalSheet(); $("enAdd").removeEventListener("click", onAdd); done.removeEventListener("click", onDone); $("enLater").removeEventListener("click", onLater); const a = document.activeElement; if (a && a.blur) a.blur(); };
      $("enAdd").addEventListener("click", onAdd); done.addEventListener("click", onDone); $("enLater").addEventListener("click", onLater);
      riteShow("riteEntry");
    });
  }
  function reviewTask(kind, key) {
    return new Promise(async (resolve) => {
      const P = per(kind, key), res = {}, fin = [];
      settleAll();
      const k = $("rvKicker"); if (k) k.textContent = kind === "y" ? `Ревю року · ${key}` : `Ревю · ${monthName(key)}`;
      const card = $("rvCard"), txt = $("rvText"), stamp = $("rvStamp"), cnt = $("rvCount"), yes = $("rvYes"), no = $("rvNo"), ex = $("rvExtra");
      const lastDay = kind === "y" ? `${key}-12-31` : `${key}-${pad(daysIn(key))}`;
      const C = D.COUNCIL, rv = $("rvVoice"); if (rv) { rv.hidden = true; rv.innerHTML = ""; }
      if (C) voice("rvVoice", witness(kind, null), fill(pickR(C.reviewOpen), { period: periodLabel(kind, key) }));
      const testify = (it, how) => { if (!C) return; const w = witness(kind, it);
        const pool = w.keeper ? (how === "no" ? C.keeperNo : C.keeperYes) : how === "early" ? C.early : how === "yes" ? C.yes : C.no;
        voice("rvVoice", w, fill(pickR(pool), { goal: it.t })); };
      await riteShow("riteReview");
      for (let i = 0; i < P.items.length; i++) {
        const it = P.items[i], t = tyOf(it);
        if (cnt) cnt.textContent = `${i + 1} з ${P.items.length}`;
        if (txt) txt.textContent = it.t;
        if (ex) ex.innerHTML = "";
        [yes, no].forEach((b) => { if (b) b.classList.remove("is-suggest"); });
        if (stamp) { stamp.className = "rv__stamp"; stamp.textContent = ""; }
        if (card) { card.classList.remove("out"); void card.offsetWidth; card.classList.add("in"); }
        if (it.lost) {
          [yes, no].forEach((b) => { if (b) b.disabled = true; });
          res[it.id] = false;
          await wait(700);
          if (stamp) { stamp.textContent = `Провалено · ${fmtKey(it.lost)}`; stamp.className = "rv__stamp is-no"; }
          testify(it, "no"); FX.play("no", true); FX.buzz("light");
          await wait(1800);
          if (card) { card.classList.remove("in"); card.classList.add("out"); }
          await wait(800);
          continue;
        }
        if (complete(it) && it.done) {
          [yes, no].forEach((b) => { if (b) b.disabled = true; });
          if (ex && t !== "once") ex.innerHTML = detailHTML(it, kind, key, true);
          res[it.id] = true;
          await wait(900);
          if (stamp) { stamp.textContent = it.done < lastDay ? `Достроково · ${fmtKey(it.done)}` : "Виконано"; stamp.className = "rv__stamp is-yes is-early"; }
          testify(it, it.done < lastDay ? "early" : "yes");
          FX.play("yes", true); FX.buzz("light");
          await wait(2400);
          if (card) { card.classList.remove("in"); card.classList.add("out"); }
          await wait(800);
          continue;
        }
        let mInput = null;
        if (ex) {
          if (t === "measure") {
            const lv = lastVal(it);
            ex.innerHTML = `<div class="rv__m">ціль: ${OPW[it.op]} ${fmtN(it.target)}${lv ? ` · останнє ${fmtN(lv.v)} (${fmtKey(lv.d)})` : ""}</div>
              <label class="rv__f">Підсумкове значення<input type="text" inputmode="decimal" id="rvVal" value="${lv ? lv.v : ""}" placeholder="—"></label>`;
            mInput = $("rvVal");
            const suggest = () => { const v = numIn(mInput.value); const ok = v != null && cmpOk(v, it.op, it.target);
              yes.classList.toggle("is-suggest", v != null && ok); no.classList.toggle("is-suggest", v != null && !ok); };
            mInput.addEventListener("input", suggest); suggest();
          } else if (t !== "once") ex.innerHTML = detailHTML(it, kind, key, true);
        }
        [yes, no].forEach((b) => { if (b) b.disabled = false; });
        const ok = await new Promise((r) => {
          const y = () => { cl(); r(true); }, n = () => { cl(); r(false); };
          const cl = () => { yes.removeEventListener("click", y); no.removeEventListener("click", n); };
          yes.addEventListener("click", y); no.addEventListener("click", n);
        });
        if (mInput) { const v = numIn(mInput.value); const lv = lastVal(it); if (v != null && (!lv || lv.v !== v)) { it.hist = it.hist || []; it.hist.push({ d: todayKey(), v }); } }
        [yes, no].forEach((b) => { if (b) { b.disabled = true; b.classList.remove("is-suggest"); } });
        res[it.id] = ok;
        if (ok) fin.push(it);
        if (stamp) { stamp.textContent = ok ? "Виконано" : "Ні"; stamp.className = "rv__stamp " + (ok ? "is-yes" : "is-no"); }
        testify(it, ok ? "yes" : "no");
        FX.play(ok ? "yes" : "no", true); FX.buzz(ok ? "medium" : "light");
        await wait(1600);
        if (card) { card.classList.remove("in"); card.classList.add("out"); }
        await wait(800);
      }
      /* 24.12.2026: «Виконав» записується разом із підсумком: доки ревю триває, свіжі кроки чи роздачі перераховують цілі (settle) і стирали позначку — разом із нагородою */
      fin.forEach((it) => { if (!it.done) { it.done = todayKey(); logPush({ k: "goal", gid: it.id, kind, key, t: it.t, d: it.done }); } });
      P.res = res; P.at = todayKey(); saveG();
      await resultScene(kind, key);
      resolve();
    });
  }
  function resultScene(kind, key) {
    return new Promise(async (resolve) => {
      const P = peek(kind, key), pct = pctOf(P), aw = awardOf(kind, key, P), good = aw.by ? !["iron", "ash"].includes(aw.tier) : pct >= 50;
      const k = $("rsKicker"); if (k) k.textContent = kind === "y" ? `${key} рік · звання` : `${monthName(key)} · підсумок`;
      const fill = $("rsFill"), num = $("rsPct"), med = $("rsMedal"), nm = $("rsName"), tx = $("rsText"), okb = $("rsOk");
      const R = $("riteResult");
      if (R) R.classList.remove("s2", "s3", "s4");
      if (fill) { fill.style.transition = "none"; fill.style.strokeDashoffset = "1"; }
      if (num) num.textContent = "0%";
      if (med) med.className = `rs__medal tier-${aw.tier}`;
      if (nm) nm.textContent = aw.name;
      if (tx) tx.textContent = aw.text;
      if (okb) okb.disabled = true;
      await riteShow("riteResult");
      await wait(900);
      /* кільце наповнюється і число набігає */
      if (fill) { void fill.getBoundingClientRect(); fill.style.transition = "stroke-dashoffset 2.8s cubic-bezier(.22,.61,.36,1)"; fill.style.strokeDashoffset = String(1 - pct / 100); }
      const t0 = performance.now(), dur = reduce ? 10 : 2800;
      await new Promise((r) => { (function f(now) { const x = Math.min(1, (now - t0) / dur); if (num) num.textContent = Math.round((1 - Math.pow(1 - x, 3)) * pct) + "%"; if (x < 1) requestAnimationFrame(f); else r(); })(t0); });
      await wait(500);
      if (R) R.classList.add("s2");            /* медаль */
      FX.play(good ? "medal" : "sign", true); FX.buzz("heavy");
      if (good) sparks("rsSparks", 22);
      await wait(1600);
      if (R) R.classList.add("s3");            /* назва і текст */
      await wait(1800);
      if (R) R.classList.add("s4");            /* кнопка */
      if (okb) okb.disabled = false;
      const done = async () => { okb.removeEventListener("click", done); FX.buzz("light");
        /* вердикт Ради екіпажу: інтендант (місяць) або Командор (рік), розмова з варіантами */
        if (D.COUNCIL && window.ORDO_HALL) await window.ORDO_HALL.verdict(kind, aw.tier, { pct: `${pct}%`, medal: aw.name, period: periodLabel(kind, key) });
        resolve(); };
      okb.addEventListener("click", done);
    });
  }
  let queueBusy = false;
  /* 24.12.2026: ревю й цілі, що чекають (1 січня — ревю грудня й року), стають у чергу одразу після ритуалу — сцени екіпажу бачать queueBusy і чекають.
     Уже відкриту розмову не перебиваємо: доти ревю стартувало під нею, і виконані цілі відмічались самі, поки пілот їх не бачив */
  function queueSoon(ms) {
    if (queueBusy || !dueTasks().length) return;
    queueBusy = true;
    const go = () => { const intro = $("intro");
      if ((intro && !intro.hasAttribute("hidden")) || (window.ORDO_HALL && window.ORDO_HALL.isOpen()) || overlayOpen() || document.querySelector(".sheet.open, .confirm.open, .sty-intro, .ach-ban")) { setTimeout(go, 600); return; }
      queueBusy = false; runQueue(dueTasks()); };
    setTimeout(go, reduce ? 50 : ms);
  }
  async function runQueue(tasks) {
    if (queueBusy || !tasks.length) return;
    queueBusy = true;
    closeGoalSheet();
    const r = $("rite"); if (r) { r.removeAttribute("hidden"); void r.offsetWidth; r.classList.add("open"); }
    for (const t of tasks) {
      if (t.t === "entry") await entryTask(t.kind, t.key);
      else await reviewTask(t.kind, t.key);
    }
    RITE.forEach((s) => { const el = $(s); if (el) el.classList.remove("show"); });
    if (r) { r.classList.remove("open"); await wait(900); r.setAttribute("hidden", ""); }
    queueBusy = false;
    renderBoard(); updateGoalsDot();
    if (TAB === "goals") renderGoals();
  }

  /* ---- іскри ---- */
  function sparks(id, n) {
    const box = $(id); if (!box || reduce) return;
    box.innerHTML = "";
    for (let i = 0; i < n; i++) {
      const s = document.createElement("i"); s.className = "spark";
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.4, r = 70 + Math.random() * 70;
      s.style.setProperty("--x", `${Math.cos(a) * r}px`); s.style.setProperty("--y", `${Math.sin(a) * r}px`);
      s.style.animationDelay = `${Math.random() * 0.35}s`;
      box.appendChild(s);
    }
  }

  /* ---- запечатана капсула річниці: не відкривати до строку ---- */
  const SEALED = D.SEALED || "";
  const unseal = () => { try { return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(SEALED), (c) => c.charCodeAt(0)))); } catch (e) { return null; } };
  const PRIMARY = (D.APP_CONFIG && D.APP_CONFIG.primaryVow) || "";
  const yearVow = () => D.VOWS.find((v) => v.id === PRIMARY && streak(v) === 365) || D.VOWS.find((v) => streak(v) === 365) || null;

  /* ---- зоряна карта за брифінгом: генерується кодом — лімб із поділками, орбіти, сузірʼя (до 23.12.2026 — вітраж-розетка Ордену) ---- */
  (function starChart() {
    const intro = $("intro"); if (!intro) return;
    const r1 = (n) => Math.round(n * 10) / 10, at = (deg, r) => { const a = deg * Math.PI / 180; return `${r1(Math.cos(a) * r)} ${r1(Math.sin(a) * r)}`; };
    const P = (d, k) => `<path pathLength="1" d="${d}"${k ? ` class="${k}"` : ""}/>`, C = (x, y, r, k) => `<circle pathLength="1" cx="${x}" cy="${y}" r="${r}"${k ? ` class="${k}"` : ""}/>`;
    let ticks = "", marks = "";
    for (let i = 0; i < 120; i++) { if (i % 10) ticks += `M${at(i * 3, 94)} L${at(i * 3, i % 5 ? 96 : 97.5)} `; else marks += `M${at(i * 3, 90)} L${at(i * 3, 98)} `; }
    const orbit = (rx, ry, deg) => `<ellipse pathLength="1" rx="${rx}" ry="${ry}" transform="rotate(${deg})"/>`;
    /* сузірʼя: ланцюжки зірок [кут, радіус] */
    const CON = [[[200, 70], [212, 58], [226, 62], [238, 50], [252, 60]], [[20, 78], [32, 66], [44, 72], [40, 54]], [[95, 60], [108, 74], [122, 66], [134, 78], [146, 64]], [[300, 76], [312, 62], [330, 70]]];
    const con = CON.map((c) => P("M" + c.map(([a, r]) => at(a, r)).join(" L"), "r-in") + c.map(([a, r], i) => { const [x, y] = at(a, r).split(" "); return `<circle class="r-star" cx="${x}" cy="${y}" r="${i % 3 ? .55 : .9}"/>`; }).join("")).join("");
    const svg = `<svg class="starchart" viewBox="-100 -100 200 200" aria-hidden="true">${C(0, 0, 98)}${C(0, 0, 94, "r-thin")}${C(0, 0, 84, "r-thin")}${P(ticks.trim(), "r-thin")}${P(marks.trim())}` +
      `${orbit(80, 30, -24)}${orbit(66, 25, 38)}${orbit(48, 18, 98)}${C(0, 0, 14, "r-thin")}${con}</svg>`;
    intro.insertAdjacentHTML("afterbegin", `<div class="chart-wrap" aria-hidden="true">${svg}</div><div class="starfield" aria-hidden="true"></div>`);
  })();

  /* ================================================================ РИТУАЛ == */
  let timers = [], introDone = false, sealWait = null, guardUntil = 0, afterRitual = false;
  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };
  const STAGES = ["stDate", "stQuote", "stKeeper", "stMs", "stSign", "stSeal", "stYear"];
  function reveal() {
    introDone = true; sealWait = null; clearTimers();
    const intro = $("intro"); if (intro) { intro.setAttribute("hidden", ""); intro.classList.remove("sealed"); }
    const b = $("board"); if (b) { b.classList.remove("reveal"); void b.offsetWidth; b.classList.add("reveal"); }
    document.body.classList.remove("in-rite");
    countUp();
    setTimeout(verToast, reduce ? 50 : 1400);
    if (afterRitual) { afterRitual = false; queueSoon(1800); }
  }
  function runIntro() {
    introDone = false; sealWait = null; clearTimers(); afterRitual = true;
    const intro = $("intro"); if (!intro) { reveal(); return; }
    if (TAB !== "board") showTab("board");
    document.body.classList.add("in-rite");
    intro.removeAttribute("hidden");
    STAGES.forEach((id) => { const el = $(id); if (el) el.classList.remove("show", "gone", "cracked"); });
    intro.classList.remove("drawing", "drawn", "sealed");
    const yv = yearVow(), S = yv ? unseal() : null;
    if (yv && S) {
      const st = $("stSeal");
      const tx = $("sealText"); if (tx) tx.textContent = S.seal.text;
      const hi = $("sealHint"); if (hi) hi.textContent = S.seal.hint;
      intro.classList.add("sealed");
      timers.push(setTimeout(() => { if (st) st.classList.add("show"); }, 200));
      sealWait = () => {
        sealWait = null; guardUntil = performance.now() + 1800;
        FX.play("year", true); FX.buzz("heavy");
        if (st) st.classList.add("cracked");
        timers.push(setTimeout(() => { if (st) st.classList.add("gone"); intro.classList.remove("sealed"); }, 700));
        const part = S[yv.id] || S.generic;
        const k = $("yrKicker"); if (k) k.textContent = part.kicker;
        const n = $("yrNum"); if (n) n.textContent = "365";
        const u = $("yrUnit"); if (u) u.textContent = yv.id === PRIMARY ? part.unit : `${part.unit} · ${yv.name}`;
        const box = $("yrLines");
        if (box) box.innerHTML = part.lines.map((l, i) => `<p class="${i === part.lines.length - 1 ? "yr-sign" : ""}">${l}</p>`).join("");
        let t = 1000;
        timers.push(setTimeout(() => { const y = $("stYear"); if (y) y.classList.add("show"); sparks("yrSparks", 26); }, t));
        const lines = box ? box.children : [];
        for (let i = 0; i < lines.length; i++) { t += i === 0 ? 1800 : 2600; const el = lines[i]; timers.push(setTimeout(() => el.classList.add("on"), t)); }
        t += 4200;
        timers.push(setTimeout(() => { const y = $("stYear"); if (y) y.classList.add("gone"); }, t));
        playMain(t + 900, yv);
      };
      return;
    }
    playMain(0, null);
  }
  /* хто говорить зранку: ~30% — зоря з цитатою; решта — офіцери протоколів
     (ближчі до віхи чи щойно після зриву — частіше); рідко — легендарна поява Командора з діалогом */
  function morningVoice(legendary) {
    const H = window.ORDO_HALL;
    if (legendary || !H || !D.KEEPERS) return { mode: "quote" };
    const r = Math.random();
    if (r < 0.30) return { mode: "quote" };
    if (r < 0.36 && D.SUPREME_MORNING && !lostOf("supreme")) return { mode: "supreme" };
    const since2 = keyOf(new Date(Date.now() - 2 * 86400000));
    const pool = D.VOWS.filter((v) => D.KEEPERS[v.id] && !lostOf(v.id)).map((v) => {
      const s = streak(v), nm = nextMilestone(s); let w = 1;
      if (nm && nm - s <= 7) w *= 4;
      if (LOG.some((e) => e.k === "breach" && e.v === v.id && e.d >= since2)) w *= 3;
      return { v, w };
    });
    let x = Math.random() * pool.reduce((a, q) => a + q.w, 0);
    for (const q of pool) { x -= q.w; if (x <= 0) return { mode: "keeper", v: q.v }; }
    return { mode: "quote" };
  }
  /* 16.12.2026 (Каллі, ядро; побажання з доповіді 15.12): зранку офіцер не просто «каже фразу», а дає пораду чи коментар —
     пул K.brief із вмісту (рядок — порада; { t, if } — коментар до стану: сон, тривожна ніч, учорашній раціон, недавній збій; умова як у моментів).
     Збіглий коментар — частіше за загальну пораду. Пулу нема — давні репліки K.lines */
  function briefLine(id, K) {
    const H = window.ORDO_HALL, DY = window.ORDO_DAY, B = (K.brief || []).filter(Boolean);
    if (!B.length) return H.fresh("keeper." + id, K.lines, 6).v;
    const ok = (x) => { try { return !!(DY && DY.cond && DY.cond(x.if)); } catch (e) { return false; } };
    const hit = B.filter((x) => typeof x === "object" && x.if && ok(x)).map((x) => x.t), gen = B.filter((x) => typeof x === "string");
    const L = hit.length && (Math.random() < 0.65 || !gen.length) ? hit : gen.length ? gen : K.lines;
    return H.fresh("keeper." + id, L, 4).v;
  }
  function playMain(t0, skipYear) {
    const intro = $("intro"); if (!intro) return;
    const d = new Date();
    const dw = $("dWeekday"); if (dw) dw.textContent = WEEK[d.getDay()];
    const dm = $("dMain"); if (dm) dm.textContent = `${d.getDate()} ${MONTHS[d.getMonth()]}`;
    const dy = $("dYear"); if (dy) dy.textContent = d.getFullYear();
    const dn = $("dNote");
    if (dn) {
      const P = peek("m", monthKey(d));
      /* ревю — зранку 1-го, коли місяць прожито повністю (його останній день теж у підсумку) */
      const pd = new Date(d.getFullYear(), d.getMonth() - 1, 1), PP = peek("m", monthKey(pd));
      const txt = d.getDate() === 1 ? (PP && PP.items.length && !PP.res ? "ревю місяця й нові цілі" : "новий місяць — нові цілі") : isLastDayOfMonth() && P && P.items.length && !P.res ? "останній день місяця · ревю — завтра зранку" : "";
      dn.hidden = !txt; dn.textContent = txt;
    }
    const LQ = D.LEGENDARY_QUOTES || [], h = hashDay(todayKey());
    const legendary = LQ.length > 0 && (h % 100) < 8;
    const voice = morningVoice(legendary);
    const ql = $("qLegend"); if (ql) ql.hidden = !legendary;
    const sq0 = $("stQuote"); if (sq0) sq0.classList.toggle("legendary", legendary);
    if (voice.mode === "quote") { const qt = $("qText"); if (qt) qt.textContent = legendary ? LQ[h % LQ.length] : nextQuote(); }
    if (voice.mode === "keeper") {
      const K = D.KEEPERS[voice.v.id];
      const f = $("kpFig"); if (f) { f.innerHTML = K.art ? `<img src="${esc(K.art)}" alt="">` : window.ORDO_HALL.figure({ icon: voice.v.icon, look: K.look }); f.classList.toggle("kp-fig--art", !!K.art); f.classList.remove("drawn"); if (K.art) f.dataset.card = voice.v.id; else delete f.dataset.card; }
      const kn = $("kpName"); if (kn) kn.textContent = K.name;
      const kt = $("kpTitle"); if (kt) kt.textContent = K.title;
      /* інколи замість репліки — що саме дає стрік на цьому дні */
      const gn = K.gains && Math.random() < 0.35 ? window.ORDO_HALL.gainAt(K, streak(voice.v)).now : null;
      const kl = $("kpLine"); if (kl) kl.textContent = gn ? `День ${streak(voice.v)}. ${gn.t}` : briefLine(voice.v.id, K);
    }
    const first = voice.mode === "keeper" ? "stKeeper" : voice.mode === "quote" ? "stQuote" : null;

    const ms = [];
    D.VOWS.forEach((v) => {
      const s = streak(v);
      if (skipYear && v.id === skipYear.id) return;
      if (D.MILESTONES.includes(s)) ms.push({ name: v.name, num: s, msg: D.MILESTONE_MSGS[s] || "" });
    });
    const signs = daySigns();
    const P = reduce ? { date: 900, quote: 1000, milestone: 1000 } : D.APP_CONFIG.introPaceMs;
    let t = t0;
    timers.push(setTimeout(() => {
      const sd = $("stDate"); if (sd) sd.classList.add("show");
      FX.play("date");
      requestAnimationFrame(() => { intro.classList.add("drawing"); requestAnimationFrame(() => intro.classList.add("drawn")); });
    }, t + 200));
    t += P.date + 600;
    timers.push(setTimeout(() => { const sd = $("stDate"); if (sd) sd.classList.add("gone"); }, t - 500));

    /* решта ритуалу (віхи, знаки, табло) — від моменту t */
    const rest = (t, prevId) => {
      ms.forEach((m, i) => {
        timers.push(setTimeout(() => {
          if (i === 0 && prevId) { const sq = $(prevId); if (sq) sq.classList.add("gone"); }
          const st = $("stMs"); if (!st) return;
          st.classList.remove("show"); void st.offsetWidth;
          const mn = $("msNum"); if (mn) mn.textContent = m.num;
          const mv = $("msVow"); if (mv) mv.textContent = m.name;
          const mt = $("msText"); if (mt) mt.textContent = m.msg;
          setTimeout(() => { st.classList.add("show"); sparks("msSparks", 16); FX.play("ms"); }, i === 0 ? 600 : 0);
        }, t));
        t += P.milestone + 900;
      });
      signs.forEach((g, i) => {
        timers.push(setTimeout(() => {
          if (i === 0) { const prev = $(ms.length ? "stMs" : prevId); if (prev) prev.classList.add("gone"); }
          const st = $("stSign"); if (!st) return;
          st.classList.remove("show"); void st.offsetWidth;
          const k = $("signKicker"); if (k) k.textContent = g.kicker;
          const n = $("signNum"); if (n) n.textContent = g.num;
          const u = $("signUnit"); if (u) u.textContent = g.unit;
          const v = $("signVow"); if (v) v.textContent = g.vow;
          const x = $("signText"); if (x) x.textContent = g.text;
          setTimeout(() => { st.classList.add("show"); FX.play("sign"); }, i === 0 ? 600 : 0);
        }, t));
        t += P.milestone + 900;
      });
      timers.push(setTimeout(reveal, t));
    };

    if (voice.mode === "supreme") {
      /* легендарна поява: ритуал чекає, поки триває розмова */
      timers.push(setTimeout(async () => {
        await window.ORDO_HALL.morningSupreme();
        if (!introDone) rest(400, null);
      }, t + 400));
      return;
    }
    timers.push(setTimeout(() => {
      const sq = $(first); if (sq) sq.classList.add("show");
      if (first === "stKeeper") { const f = $("kpFig"); if (f) requestAnimationFrame(() => f.classList.add("drawn")); FX.play("sign"); }
      else FX.play("quote");
    }, t + 400));
    t += P.quote + 900 + (legendary ? 1200 : 0) + (first === "stKeeper" ? 3400 : 0);
    rest(t, first);
  }
  const onSkip = () => {
    if (sealWait) { sealWait(); return; }
    if (performance.now() < guardUntil) return;
    if (!introDone) reveal();
  };
  on("intro", "pointerdown", onSkip);
  on("intro", "keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onSkip(); } });
  on("replay", "click", () => { FX.unlock(); FX.buzz("light"); $("board") && $("board").classList.remove("reveal"); runIntro(); });
  /* ============================================================ ЖЕСТИ ====== */
  const OVER = ".scrim.open, .confirm.open, .hall.open, .kc, .rite.open";
  const overlayOpen = () => !!document.querySelector(OVER);
  /* поки відкрита шторка, вікно чи зала — фон стоїть. iOS не зважає на overflow:hidden,
     тож гасимо сам дотик: гортатись може лише те, що всередині відкритого вікна. */
  {
    let queued = false;
    const sync = () => { queued = false; document.documentElement.classList.toggle("is-locked", overlayOpen()); };
    new MutationObserver(() => { if (!queued) { queued = true; requestAnimationFrame(sync); } })
      .observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["class"] });
    const scroller = (el) => {
      for (let a = el; a && a !== document.body; a = a.parentElement) {
        if (a.scrollHeight > a.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(a).overflowY)) return a;
      }
      return null;
    };
    document.addEventListener("touchmove", (e) => {
      if (!document.documentElement.classList.contains("is-locked") || e.touches.length > 1) return;
      const sc = e.target.closest && scroller(e.target);
      if (!sc || !sc.closest(OVER + ", .sheet, .confirm")) e.preventDefault();
    }, { passive: false });
  }

  /* перетягування з відпусканням: тягнеться за пальцем, далеко чи швидко — закрити, інакше назад */
  function dragDismiss(el, o) {
    let t = null;
    el.addEventListener("touchstart", (e) => {
      if (e.touches.length > 1 || (o.can && !o.can(e))) { t = null; return; }
      const p = e.touches[0], sc = o.scroller ? o.scroller(e) : null;
      t = { x: p.clientX, y: p.clientY, t: performance.now(), top: !sc || sc.scrollTop <= 0, mode: null, d: 0, v: 0 };
    }, { passive: true });
    el.addEventListener("touchmove", (e) => {
      if (!t || e.touches.length > 1) return;
      const p = e.touches[0], dx = p.clientX - t.x, dy = p.clientY - t.y;
      if (!t.mode) {
        if (dy > 8 && t.top && dy > Math.abs(dx) * 1.2) { t.mode = "drag"; t.y = p.clientY; t.t = performance.now(); o.target().style.transition = "none"; }
        else if (Math.abs(dx) > 8 || Math.abs(dy) > 8) { t = null; return; }
        else return;
      }
      e.preventDefault();
      const now = performance.now(), d = Math.max(0, p.clientY - t.y);
      t.v = (d - t.d) / Math.max(1, now - t.t); t.t = now; t.d = d;
      o.target().style.transform = `translate3d(0,${d}px,0)` + (o.extra || "");
      if (o.follow) o.follow(d);
    }, { passive: false });
    const end = () => {
      if (!t || t.mode !== "drag") { t = null; return; }
      const tg = o.target(), d0 = t.d, go = t.d > (o.dist || 110) || (t.v > 0.55 && t.d > 30);
      t = null;
      tg.style.transition = ""; tg.style.transform = "";
      if (o.follow) o.follow(null);
      if (go && o.out) { tg.style.transition = "transform .25s ease"; tg.style.transform = o.out(d0); setTimeout(() => { tg.style.transition = ""; tg.style.transform = ""; }, 320); }
      if (go) { FX.buzz("light"); o.close(); }
    };
    el.addEventListener("touchend", end);
    el.addEventListener("touchcancel", end);
  }
  const scrimFollow = (d) => { const sc = $("scrim"); if (sc) { sc.style.transition = d == null ? "" : "none"; sc.style.opacity = d == null ? "" : String(Math.max(0.15, 1 - d / 420)); } };
  [["sheet", closeSheet], ["gSheet", closeGoalSheet]].forEach(([id, close]) => {
    const el = $(id); if (!el) return;
    dragDismiss(el, { target: () => el, close, follow: scrimFollow,
      scroller: (e) => { let a = e.target; for (; a && a !== el; a = a.parentElement) if (a.scrollHeight > a.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(a).overflowY)) return a; return el; },
      can: (e) => !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) });
  });
  [["confirm", closeConfirm], ["markModal", closeMark], ["protoModal", closeProto],
   ["vaultModal", () => { const m = $("vaultModal"); if (m) m.dispatchEvent(new MouseEvent("click", { bubbles: true })); }]].forEach(([id, close]) => {
    const el = $(id); if (!el) return;
    const card = () => el.querySelector(".confirm__card") || el.firstElementChild || el;
    dragDismiss(el, { target: card, close, dist: 90, out: (d) => `translate3d(0,${d + 140}px,0)`,
      follow: (d) => { el.style.transition = d == null ? "" : "none"; el.style.opacity = d == null ? "" : String(Math.max(0.3, 1 - d / 360)); },
      scroller: (e) => { let a = e.target; for (; a && a !== el; a = a.parentElement) if (a.scrollHeight > a.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(a).overflowY)) return a; return null; },
      can: (e) => el.classList.contains("open") && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) });
  });

  /* вкладки свайпом: справа наліво — наступна, зліва направо — попередня */
  {
    const ORDER = ["board", "day", "armory", "stats", "goals", "treasury"], frame = document.querySelector(".frame");
    let t = null;
    const viewEl = () => document.querySelector(".view.is-on");
    const blocked = (el) => !!el.closest('input, textarea, select, [data-noswipe], .hall, .kc, .rite, .sheet, .confirm') ||
      (() => { for (let a = el; a && a !== frame; a = a.parentElement) if (a.scrollWidth > a.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(a).overflowX)) return true; return false; })();
    if (frame) {
      frame.addEventListener("touchstart", (e) => {
        if (e.touches.length > 1 || overlayOpen() || blocked(e.target)) { t = null; return; }
        const p = e.touches[0]; t = { x: p.clientX, y: p.clientY, mode: null, dx: 0, at: performance.now() };
      }, { passive: true });
      frame.addEventListener("touchmove", (e) => {
        if (!t) return;
        const p = e.touches[0], dx = p.clientX - t.x, dy = p.clientY - t.y;
        if (!t.mode) {
          if (Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.6) t.mode = "x";
          else if (Math.abs(dy) > 10) { t = null; return; }
          else return;
        }
        e.preventDefault();
        const i = ORDER.indexOf(TAB), edge = (dx > 0 && i === 0) || (dx < 0 && i === ORDER.length - 1);
        t.dx = dx;
        const v = viewEl(); if (v) { v.style.transition = "none"; v.style.transform = `translate3d(${dx * (edge ? 0.15 : 0.4)}px,0,0)`; v.style.opacity = String(1 - Math.min(Math.abs(dx) / 900, 0.3)); }
      }, { passive: false });
      const end = () => {
        if (!t || t.mode !== "x") { t = null; return; }
        const dx = t.dx, fast = Math.abs(dx) / Math.max(1, performance.now() - t.at) > 0.5; t = null;
        const v = viewEl(), i = ORDER.indexOf(TAB), j = i + (dx < 0 ? 1 : -1);
        const go = (Math.abs(dx) > 70 || (fast && Math.abs(dx) > 35)) && j >= 0 && j < ORDER.length;
        if (v) { v.style.transition = go ? "" : "transform .3s var(--ease), opacity .3s ease"; v.style.transform = ""; v.style.opacity = ""; if (go) v.style.transition = ""; }
        if (go) {
          document.body.dataset.slide = dx < 0 ? "next" : "prev";
          showTab(ORDER[j]);
          setTimeout(() => { delete document.body.dataset.slide; }, 600);
        }
      };
      frame.addEventListener("touchend", end);
      frame.addEventListener("touchcancel", end);
    }
  }
  /* медальйон чи офіцер ритуалу → картка офіцера (перехоплюємо раніше за тап-«далі») */
  document.addEventListener("click", (e) => {
    const c = e.target.closest && e.target.closest("[data-card]");
    if (c && c.dataset.card && window.ORDO_HALL && window.ORDO_HALL.card(c.dataset.card)) { e.stopPropagation(); e.preventDefault(); }
  }, true);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { closeConfirm(); closeSheet(); closeMark(); closeProto(); closeGoalSheet(); } });

  /* ---- старт + щоденна синхронізація ---- */
  let shownDay = null, introWaiting = false;
  /* 23.11: ранковий ритуал — один на всі пристрої. Спершу дочекатися бази (вхід + свіже), тоді: позначка «сьогодні вже був» прийшла — не граємо;
     ні — атомарне «моє» в базі (claim): виграв цей пристрій — граємо, інший уже показав — ні. Без бази — як раніше */
  async function introGate(today) {
    if (introWaiting) return; introWaiting = true;
    let mine = true;
    try {
      const C = window.ORDO_CLOUD, V = window.ORDO_VAULT;
      if (C && C.whenReady && (await C.whenReady(8000))) {
        if (V && V.fresh && !(await V.fresh())) { introWaiting = false; return; }        // прийшло нове — сторінка перезапуститься й вирішить ще раз
        mine = LS.get("ordo.lastIntro", "") !== today && (await C.claim("intro:" + today));
      }
    } catch (e) {}
    introWaiting = false;
    LS.set("ordo.lastIntro", today);
    if (mine) { runIntro(); return; }
    $("intro") && $("intro").setAttribute("hidden", ""); $("board") && $("board").classList.add("reveal");
    queueSoon(1200);
  }
  function sync() {
    const today = todayKey(), dayChanged = shownDay !== today;
    if (dayChanged) { STARTS = loadStarts(); settleAll(); renderBoard(); updateGoalsDot(); if (TAB === "stats") renderStats(); if (TAB === "goals") renderGoals(); }
    if (LS.get("ordo.lastIntro", "") !== today && !lateNight()) introGate(today);     // до 04:30 вступ почекає (уночі приходить нічна варта)
    else if (introWaiting) { /* ще питаємо базу, чи ритуал уже був на іншому пристрої */ }
    else {
      if (dayChanged) { $("intro") && $("intro").setAttribute("hidden", ""); $("board") && $("board").classList.add("reveal"); }
      /* ритуал сьогодні вже був — але цілі чи ревю, що чекають, відкриваються при будь-якому вході */
      const intro = $("intro"), idle = !intro || intro.hasAttribute("hidden");
      if (idle) queueSoon(1200);
    }
    shownDay = today;
    briefHint();
    setTimeout(verToast, reduce ? 50 : 900);
    nightTick();
  }

  /* 9.12.2026 (власник: «таке враження, що сьогодні брифінг не запустився»): він грав о 04:57 — прокинувся, глянув, заснув знову.
     Якщо ранковий брифінг був до 06:00, а повернувся на корабель через 2+ год — кнопка «брифінг» тихо світиться (підказка: можна переглянути).
     Час — перше відкриття дня (ordo.day.wake, однаковий на всіх пристроях); переглянув — гасне до завтра */
  function briefHint() {
    const b = $("replay"); if (!b) return;
    const t = todayKey(), w = ((LS.get("ordo.day", {}) || {}).wake || {})[t], nw = new Date(), m = nw.getHours() * 60 + nw.getMinutes();
    const wm = typeof w === "string" && /^\d\d:\d\d$/.test(w) ? +w.slice(0, 2) * 60 + +w.slice(3) : null;
    const lit = LS.get("ordo.lastIntro", "") === t && wm != null && wm < 360 && m - wm >= 120 && m < 13 * 60 && LS.get("ordo.k.briefSeen", "") !== t;
    b.classList.toggle("is-call", lit); b.title = lit ? `Ранковий брифінг був о ${w}. Переглянути?` : "";
  }
  on("replay", "click", (e) => { if (!e.isTrusted) return; LS.set("ordo.k.briefSeen", todayKey()); briefHint(); });      // вступ епохи (story.js) клікає сам — не рахується

  /* ---- знак оновлення: коротка пломба вгорі, коли приїхала нова версія ---- */
  function verToast() {
    if (!verNews) return;
    const intro = $("intro"); if (intro && !intro.hasAttribute("hidden")) return;   // покажемо після ритуалу
    verNews = false;
    const el = document.createElement("div"); el.className = "vtoast"; el.setAttribute("role", "status");
    el.innerHTML = `<svg><use href="#sigil"/></svg><span>Звід оновлено · v${VER}</span>`;
    document.body.appendChild(el);
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add("show")));
    setTimeout(() => { el.classList.remove("show"); setTimeout(() => el.remove(), 1000); }, 3400);
  }

  /* ---- світляний пил над гербом; після 21:00 — повільні жарини свічки ---- */
  function nightTick() { const h = new Date().getHours(), n = h >= 21 || h < 5; document.body.classList.toggle("is-night", n); FX.setNight(n); }
  (function motes() {
    const crest = document.querySelector(".crest"); if (!crest || reduce) return;
    const box = document.createElement("div"); box.className = "motes"; box.setAttribute("aria-hidden", "true");
    for (let i = 0; i < 16; i++) {
      const m = document.createElement("i"), d = 9 + Math.random() * 8;
      m.className = "mote";
      m.style.cssText = `--x:${(8 + Math.random() * 84).toFixed(1)}%;--s:${(2 + Math.random() * 3).toFixed(1)}px;--d:${d.toFixed(1)}s;` +
        `--dl:${(-Math.random() * d).toFixed(1)}s;--dx:${(Math.random() * 36 - 18).toFixed(0)}px;--o:${(.35 + Math.random() * .5).toFixed(2)}`;
      box.appendChild(m);
    }
    crest.prepend(box);
    setInterval(nightTick, 60000);
  })();
  /* ---- 30.11.2026: згортання блоків на всіх вкладках (тап по заголовку; вибір пам'ятає пристрій, ordo.k.fold) ----
     sec — заголовок-перший-нащадок ховає всю секцію, а підзаголовки (sub) — свій відрізок до наступного;
     run — кожен заголовок ховає сусідів до наступного заголовка чи «стопу». Перерендер вкладки — правила накладаються знову. */
  (function folds() {
    const RULES = [
      { tab: "armory", box: "#armoryBody > section", mode: "sec", sub: ":scope > .st-h--sub" },
      { tab: "treasury", box: "#treasuryBody > section", mode: "sec", sub: ":scope > .st-h--sub" },
      { tab: "treasury", box: "#treasuryBody .tr-jar", mode: "sec" },
      { tab: "goals", box: "#goalsBody .sty-arcs", mode: "sec" },
      { tab: "stats", box: "#statsBody > .tn", mode: "sec" },
      { tab: "stats", box: "#statsBody > .dy-glory", mode: "run", head: ":scope > .st-h" },
      { tab: "stats", box: "#statsBody", mode: "run", head: ":scope > .st-h, :scope > .st-month", stop: "section, .md, .lb-open, .st-seg" },
      { tab: "day", box: "#dayBody section.dy-sec:not(.dy-qsec)", mode: "sec" }      // квести згортаються своєю кнопкою (ordo.k.qOpen)
    ];
    const ST = () => LS.get("ordo.k.fold", {}) || {};
    /* 23.12.2026: компактні вкладки — другорядне згорнуте, поки власник сам не відкрив (його вибір у ordo.k.fold завжди сильніший).
       1 — всюди, "m" — лише на телефоні. TMP — відкрито тапом по показнику вгорі: до перезапуску, у вибір не пишеться */
    const DEF = { "treasury:mx": 1, "armory:ar-table": 1, "armory:ar-info": 1, "goals:sty-arcs": 1, "armory:ar-sp": "m", "armory:ar-month": "m",
      "stats:хроніка місій": 1, "stats:цілі місяця": 1, "stats:цілі місяця з": 1, "stats:записи": 1,
      "treasury:нещодавно": "m", "treasury:виведено й витрачено": 1, "treasury:колекція": "m", "treasury:найбільші витрати": 1, "treasury:збережено протоколами": 1, "treasury:сторожа": 1,
      "treasury:tr-bn": 1, "treasury:tr-roll": 1, "treasury:tr-free": 1, "treasury:tr-box": 1 };
    const wide = window.matchMedia ? matchMedia("(min-width:1100px)") : { matches: false }, TMP = new Set();
    const defShut = (id) => { const d = DEF[id.replace(/#\d+$/, "")]; return d === 1 || (d === "m" && !wide.matches); };
    const isShut = (S, id) => TMP.has(id) ? false : id in S ? !!S[id] : defShut(id);
    /* підсумок згорнутого блока — праворуч у його заголовку, щоб не розгортати заради одного числа */
    const txt = (el) => (el ? el.textContent.replace(/\s+/g, " ").trim() : ""), q1 = (all, s) => { for (const x of all) { const m = x.matches(s) ? x : x.querySelector(s); if (m) return m; } return null; };
    const cnt = (all, s) => all.reduce((a, x) => a + (x.matches(s) ? 1 : 0) + x.querySelectorAll(s).length, 0);
    const GIST = {
      "goals:sty-arcs": (a) => { const t = a.filter((x) => !x.classList.contains("is-done")).length; return t ? `${a.length}, триває ${t}` : String(a.length); },
      "armory:ar-sp": (a) => `${cnt(a, "li")} ${pluralUk(cnt(a, "li"), ["день", "дні", "днів"])}`, "armory:ar-month": (a) => `зали ${txt(q1(a, ".ar-bars b"))}`,
      "armory:ar-table": (a) => `${cnt(a, "li")} ${pluralUk(cnt(a, "li"), ["вправа", "вправи", "вправ"])}`,
      "stats:tn": (a) => txt(q1(a, ".st-sum b")) && `сьогодні ${txt(q1(a, ".st-sum b"))}`,
      "stats:хроніка місій": (a) => `${txt(q1(a, ".dy-qlog li span")).split(" · ")[0]}`, "stats:записи": (a) => txt(q1(a, ".lg-d")),
      "treasury:колекція": (a) => { const n = cnt(a, ".rl-cell.is-ready"); return n ? `готових до дії ${n}` : ""; },
      "treasury:нещодавно": (a) => txt(q1(a, "li b")), "treasury:виведено й витрачено": (a) => txt(q1(a, "li b")), "treasury:найбільші витрати": (a) => txt(q1(a, "li b")),
      "treasury:збережено протоколами": (a) => txt(q1(a, ".tr-save__all b")), "treasury:сторожа": (a) => txt(q1(a, "li span")).split(" · ")[0] };
    const norm = (t) => (t || "").toLowerCase().replace(/[^a-zа-яіїєґ']+/g, " ").trim().split(" ").slice(0, 3).join(" ");
    const isHead = (el, r) => el.matches(r.head);
    function runOf(h, r) {                                     // сусіди після заголовка до наступного заголовка / стопу
      const bare = (x) => x && x.replace(/:scope\s*>\s*/g, "");          // matches() не знає :scope контейнера
      const out = []; for (let n = h.nextElementSibling; n; n = n.nextElementSibling) { if ((r.head && n.matches(bare(r.head))) || (r.sub && n.matches(bare(r.sub))) || (r.stop && n.matches(r.stop))) break; out.push(n); }
      return out;
    }
    /* 7.12.2026: кожен блок — свій ключ. Раніше квести й «Справи дня» мали спільний «day:dy-sec» (перший клас секції),
       і згортання квестів ховало справи. Тепер загальні класи (st-sec, dy-sec) не беруться, а збіг ключів за один прохід дістає «#2», «#3» */
    function apply() {
      const S = ST(), used = new Set();
      const uniq = (id) => { let u = id; for (let i = 2; used.has(u); i++) u = id + "#" + i; used.add(u); return u; };
      RULES.forEach((r) => document.querySelectorAll(r.box).forEach((box) => {
        const heads = [];
        if (r.mode === "sec") { const h = box.firstElementChild; if (h) heads.push({ h, id: uniq(r.tab + ":" + ([...box.classList].find((c) => !/^(st-sec|dy-sec|is-|tr-jar$)/.test(c)) || norm(h.textContent))), all: [...box.children].slice(1) });
          if (r.sub) box.querySelectorAll(r.sub).forEach((h) => { if (h !== box.firstElementChild) heads.push({ h, id: uniq(r.tab + ":" + norm(h.textContent)), all: runOf(h, r) }); }); }
        else box.querySelectorAll(r.head).forEach((h) => heads.push({ h, id: uniq(r.tab + ":" + (h.classList.contains("st-month") ? "протоколи періоду" : norm(h.textContent))), all: runOf(h, r) }));
        heads.forEach(({ h, id, all }) => { if (!all.length) return; const sh = isShut(S, id), gs = sh && GIST[id] ? GIST[id](all) : ""; if (gs) h.dataset.gist = gs; else delete h.dataset.gist; h.classList.add("fold-h"); h.classList.toggle("is-shut", sh); h.dataset.foldId = id; h._fold = all; });
        /* сховане — об'єднання всіх згорнутих (секція й підвідрізки) */
        const hid = new Set(); heads.forEach(({ h }) => { if (h.classList.contains("is-shut") && h._fold) h._fold.forEach((x) => hid.add(x)); });
        heads.forEach(({ h }) => (h._fold || []).forEach((x) => { if (!hid.has(x)) x.classList.remove("fold-hid"); })); hid.forEach((x) => x.classList.add("fold-hid"));
      }));
    }
    document.addEventListener("click", (e) => {
      const h = e.target.closest(".fold-h"); if (!h || !h.dataset.foldId) return;
      if (e.target.closest("button, a, input, select, [role=button]") && !e.target.closest("button.fold-h")) return;
      const S = ST(); TMP.delete(h.dataset.foldId); S[h.dataset.foldId] = !h.classList.contains("is-shut"); LS.set("ordo.k.fold", S); FX.buzz("light"); apply();
    });
    window.ORDO_FOLD = { open: (id) => { TMP.add(id); apply(); return document.querySelector(`[data-fold-id="${id}"]`); } };
    if (wide.addEventListener) wide.addEventListener("change", apply);
    let q = 0; const mo = new MutationObserver(() => { if (!q) q = requestAnimationFrame(() => { q = 0; apply(); }); });
    ["armoryBody", "treasuryBody", "statsBody", "dayBody", "goalsBody"].forEach((id) => { const el = $(id); if (el) mo.observe(el, { childList: true, subtree: true }); });
    apply();
  })();
  renderSound();
  sync();
  /* 22.11: застосунок, що «спав» (збережений веб-застосунок на компі, вкладка з учора), прокидається — спершу свіже з бази, потім ритуал і сцени.
     Інакше вранці на компі вдруге грав ритуал і вісті, які вже бачив на телефоні, а за мить сторінка перезапускалась зі свіжим станом */
  let resuming = false;
  async function resume() {
    if (resuming) return; resuming = true;
    try { const V = window.ORDO_VAULT; if (V && V.fresh && !(await V.fresh())) return; } catch (e) {}      // прийшло нове — сторінка перезапуститься сама, нічого не показуємо
    finally { resuming = false; }
    sync();
  }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") resume(); });
  window.addEventListener("pageshow", (e) => { if (e.persisted) resume(); });
  /* вікно на компі лежало під іншими, і браузер вважав його видимим — новий день помічаємо, коли повертаєшся у вікно */
  /* 24.12.2026: вікно було видиме через північ (день уже перемальовано) чи відкрите вночі — зранку, повернувшись у нього, теж починаємо з брифінгу */
  window.addEventListener("focus", () => { if (shownDay !== todayKey() || (LS.get("ordo.lastIntro", "") !== todayKey() && !lateNight() && !introWaiting && !overlayOpen())) resume(); });
  /* 18.12: застосунок на екрані через північ (31.12 → 1.01) — новий день підхоплюємо щохвилини, а не лише при поверненні у вікно.
     Не посеред відкритої розмови чи аркуша — тоді за хвилину */
  setInterval(() => { if (document.hidden || shownDay === todayKey() || (window.ORDO_HALL && window.ORDO_HALL.isOpen && window.ORDO_HALL.isOpen()) || document.querySelector(".sheet.open, .confirm.open, .rite.open")) return;
    STARTS = loadStarts(); settleAll(); renderBoard(); updateGoalsDot(); if (TAB === "stats") renderStats(); if (TAB === "goals") renderGoals();
    try { if (window.ORDO_DAY && window.ORDO_DAY.render) window.ORDO_DAY.render(); } catch (e) {}
    shownDay = todayKey(); nightTick(); }, 60000);          // лише перемальовуємо; ритуал і ревю — як завжди, коли повернешся в застосунок
  /* ---- оновлення: нова версія на сервері → тихе перезавантаження, коли ніщо не відкрито ---- */
  if ("serviceWorker" in navigator) {
    const sw = navigator.serviceWorker;
    let hadCtl = !!sw.controller, reloadPending = false, reloading = false;
    /* 24.12.2026: недописаний текст (доповідь, коментар, присяга) чи відкрита сцена — оновлення чекає до наступного згортання */
    const busyNow = () => (window.ORDO_GATE && window.ORDO_GATE.busy) || document.body.classList.contains("in-walk") || (window.ORDO_HALL && window.ORDO_HALL.isOpen && window.ORDO_HALL.isOpen()) || [...document.querySelectorAll(".open textarea, .open input:not([type=range]):not([type=checkbox])")].some((x) => x.value.trim() && x.value !== x.defaultValue);
    const reloadNow = () => { if (reloading || busyNow()) { reloadPending = true; return; } reloading = true; location.reload(); };
    sw.addEventListener("controllerchange", () => {
      if (!hadCtl) { hadCtl = true; return; }   // перша установка — сторінка вже свіжа
      if (document.visibilityState === "hidden") reloadNow(); else reloadPending = true;       // нова версія — коли згорнеш, не на очах
    });
    document.addEventListener("visibilitychange", () => {
      if (reloadPending && document.visibilityState === "hidden") { reloadNow(); return; }
      if (document.visibilityState === "visible") sw.getRegistration().then((r) => r && r.update()).catch(() => {});
    });
    window.addEventListener("load", () => sw.register("sw.js", { updateViaCache: "none" }).catch(() => {}));
  }

  /* ---- для Зали офіцерів (hall.js) ---- */
  /* вість від офіцера: ./?call=<id>&t=<слово> — після ритуалу та обрядів відкрити сцену */
  /* слід для діагностики вістей: останні кроки (лягає в push/<пристрій>.json) */
  const trace = (e) => { const t = LS.get("ordo.k.trace", []); t.push(`${new Date().toISOString().slice(5, 19)} ${e}`); LS.set("ordo.k.trace", t.slice(-14)); };
  function openCall(url, done, skip) {
    let q; try { q = new URL(url, location.href).searchParams; } catch (e) { trace("bad-url"); return; }
    const id = q.get("call"); if (!id || !window.ORDO_HALL) { trace("no-id/hall"); return; }
    trace("open " + id);
    const t = q.get("t") || q.get("id") || "", mode = q.get("m") || "";
    let waits = 0;
    const go = () => { const intro = $("intro");
      const VV = window.ORDO_VAULT;
      const why = intro && !intro.hasAttribute("hidden") ? "intro" : queueBusy ? "queue" : window.ORDO_HALL.isOpen() ? "hall" : VV && VV.hold && VV.hold() && waits < 40 ? "sync" : "";
      if (why) { if (waits++ % 20 === 0) trace("wait " + why); setTimeout(go, 700); return; }
      if (skip && skip()) { trace("seen late"); return; }                 // поки чекали, з іншого пристрою дійшло: цей виклик там уже показано
      if (done) done();
      trace("summon " + id);
      Promise.resolve(window.ORDO_HALL.summon(id, t, mode)).catch((e) => trace("err " + (e && e.message || e)));
      if (window.ORDO_VAULT && window.ORDO_VAULT.pushDiag) window.ORDO_VAULT.pushDiag(); };
    setTimeout(go, reduce ? 50 : 1500);
  }
  /* виклик зі сповіщення приходить або адресою (iOS відкрив додаток з неї), або через кеш «ordo-call»
     від service worker. Його одразу переносимо в localStorage («ordo.k.pending») і стираємо лише тоді,
     коли сцена справді відкрилась — тож ні перезавантаження після оновлення, ні закриття його не губить */
  let callAt = 0;
  const PEND = "ordo.k.pending", FRESH = 6 * 3600e3;
  function runPending() {
    const p = LS.get(PEND, null); if (!p) return false;
    if (Date.now() - p.at > FRESH) { LS.del(PEND); trace("pend old"); return false; }
    const last = LS.get("ordo.k.call", null);                    // той самий виклик уже показано іншим шляхом
    if (last && last.url === p.url && Date.now() - last.shown < FRESH) { LS.del(PEND); trace("pend dup"); return false; }
    /* той самий виклик уже показано на іншому пристрої (синхронізований «ordo.calls»). Виклик з адреси — власник сам тапнув сповіщення — показуємо завжди */
    const V = window.ORDO_VAULT;
    if (p.via !== "url" && V && V.callShown && V.callShown(p.url)) { LS.del(PEND); trace("pend seen"); return false; }
    if (callAt === p.at) return true; callAt = p.at;
    trace("pend " + (p.via || "?"));
    const done1 = () => { LS.del(PEND); LS.set("ordo.k.call", { at: p.at, via: p.via || "", shown: Date.now(), url: p.url });
      if (V && V.callKey) { const c = LS.get("ordo.calls", {}) || {}; c[V.callKey(p.url)] = Date.now(); Object.keys(c).forEach((k) => { if (Date.now() - c[k] > 2 * 864e5) delete c[k]; }); LS.set("ordo.calls", c); } };
    const skip1 = () => { if (p.via !== "url" && V && V.callShown && V.callShown(p.url)) { LS.del(PEND); return true; } return false; };
    const CL = window.ORDO_CLOUD;                                  // сцену з вісті вже відкрили на іншому пристрої — тут не повторюємо (тап по сповіщенню — показуємо завжди)
    if (p.via !== "url" && CL && CL.active && CL.active()) { CL.claim("call:" + (V && V.callKey ? V.callKey(p.url) : p.url)).then((ok) => { if (ok) openCall(p.url, done1, skip1); else { LS.del(PEND); trace("claim lost"); } }); return true; }
    openCall(p.url, done1, skip1);
    return true;
  }
  async function pendingCall() {
    if (runPending()) return;
    if (!window.caches) return;
    try {
      const c = await caches.open("ordo-call"), r = await c.match("./__call"); if (!r) { trace("pc none"); return; }
      const j = await r.json(); await c.delete("./__call");
      if (Date.now() - j.at > FRESH) { trace("pc old"); return; }
      LS.set(PEND, { url: j.url, at: j.at, via: j.via || "cache" }); runPending();
    } catch (e) { trace("pc err " + (e && e.message || e)); }
  }
  if (location.search.includes("call=")) {
    trace("url");
    LS.set(PEND, { url: location.href, at: Date.now(), via: "url" });
    try { history.replaceState(null, "", location.pathname); } catch (e) {}
    if (window.caches) caches.open("ordo-call").then((c) => c.delete("./__call")).catch(() => {});   // той самий виклик — уже взятий адресою
  }
  pendingCall();
  document.addEventListener("visibilitychange", () => { if (!document.hidden) pendingCall(); });
  if (navigator.serviceWorker) navigator.serviceWorker.addEventListener("message", (e) => {
    if (!e.data) return;
    if (e.data.type === "ordo-call") pendingCall();
    if (e.data.type === "ordo-open" && e.data.url) openCall(e.data.url);            // старий service worker
  });
  /* 30.11.2026: живі цифри протоколу — для «мій протокол» в офіцера */
  const protoStats = (id) => { const v = vowById(id); if (!v) return null; const s = streak(v), nm = nextMilestone(s), f = faith30(v);
    return { streak: s, best: bestOf(v), next: nm, left: nm ? nm - s : 0, clean30: f.n, all30: f.all, fell30: f.fell, breaks: oversIn(v), win: v.window ? { used: windowsUsed(v), limit: limitOf(v) } : null }; };
  /* 23.12.2026: зведення для ряду показників і меню вкладок (panel.js) — лише читання */
  const glance = () => { const t = todayKey(), M = monthKey(new Date()), Y = t.slice(0, 4);
    const st = (kind, key) => { const P = peek(kind, key), I = P ? P.items : []; return { all: I.length, done: I.filter((it) => P.res ? P.res[it.id] : complete(it)).length }; };
    const BR = LOG.filter((e) => e.k === "breach"), held = D.VOWS.filter((v) => !BR.some((e) => e.v === v.id && e.d === t)).length;
    return { m: st("m", M), y: st("y", Y), Y, breaches: BR.filter((e) => e.d.slice(0, 7) === M).length, mon: MONTHS_LOC[+M.slice(5) - 1], vows: D.VOWS.length, held, honor: D.VOWS.reduce((a, v) => a + streak(v), 0) }; };
  window.ORDO_API = { glance, pendingCall, D, FX, streak, nextMilestone, todayKey, daysWord, protoStats, logPush: (e) => { logPush(e); if (TAB === "stats") renderStats(); },
    dayState, tab: () => TAB, renderTreasury, showTab, renderStats, dragDismiss, scrimFollow, queueBusy: () => queueBusy,
    openVow: (id) => { if (vowById(id)) openSheet(id); },
    /* 11.12.2026: жорсткі порушення BRM — зрив без питання (treasury.js frScenes); того дня вже є зрив — нічого не додає */
    breachAuto: (id, why, d) => { const v = vowById(id); if (!v || LOG.some((e) => e.k === "breach" && e.v === id && e.d === d)) return false; breach(v, why, undefined, d); renderBoard(); return true; }, openMark: (id) => openMark(id), mealVow, mealPlan, winDots, winN,
    winInfo: (v) => (v && v.window ? { used: windowsUsed(v), limit: limitOf(v) } : null), addWindow, plusIn, renderBoard,
    goalsSync: () => { settleAll(); updateGoalsDot(); if (TAB === "goals") renderGoals(); } };
  if (window.ORDO_TREASURY) { window.ORDO_TREASURY.load(); document.addEventListener("visibilitychange", () => { if (!document.hidden) window.ORDO_TREASURY.load(); }); }
  if (window.ORDO_DAY) window.ORDO_DAY.init();
};
