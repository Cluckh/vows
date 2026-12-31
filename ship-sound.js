/* ============================================================================
   ЗВУК 3D-КОРАБЛЯ (31.12.2026, Андрій: «тут певно треба теж музичку»).
   Перемикачі ті самі, що в застосунку: ordo.sound і ordo.music (лишаються на пристрої). iPhone: беззвучний режим поважається, чужу музику не перебиває,
   звук — після першого дотику; сховали сторінку — тиша.
     старт  — music/launch.mp3: уривок «The Magnificent Cosmos» (CC0) з 64,5-ї секунди; оркестр вступає на 4,2 с — рівно коли корабель відривається від столу.
              Гул двигунів — шум крізь фільтр: стихає з висотою, бо в порожнечі його нікому нести.
     політ  — треки застосунку, уночі лише спокійні й тихіше.
   ========================================================================== */
const VOL = 0.32, TRACKS = ["exploration-theme", "first-light-particles", "steller-dreams", "observing-the-star", "spacelife-14", "magnificent-cosmos"], CALM = ["steller-dreams", "first-light-particles", "observing-the-star"];
export function makeSound(LS) {
  let ac = null, out = null, eng = null, M = null, one = null, clip = null, queue = [], gone = false, busy = false;
  const on = () => LS("ordo.sound", true) !== false && LS("ordo.music", true) !== false, night = () => { const h = new Date().getHours(); return h >= 21 || h < 5; }, vol = () => (night() ? VOL * 0.6 : VOL);
  try { if (navigator.audioSession) navigator.audioSession.type = "ambient"; } catch (e) {}
  function ctx() {
    if (ac) return ac; const A = window.AudioContext || window.webkitAudioContext; if (!A) return null; try { ac = new A(); } catch (e) { return null; }
    const c = ac.createDynamicsCompressor(); c.threshold.value = -14; c.ratio.value = 3; c.release.value = 0.3; out = ac.createGain(); out.connect(c); c.connect(ac.destination);
    return ac;
  }
  /* уривок старту розпаковуємо лише коли він потрібен: у памʼяті це 17 МБ */
  function prep() {
    if (!clip && on() && ctx()) clip = fetch("music/launch.mp3").then((r) => r.arrayBuffer()).then((b) => new Promise((ok, no) => ac.decodeAudioData(b, ok, no))).catch(() => null);
    return clip;
  }
  const ramp = (g, v, s) => { const t = ac.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(Math.max(0.0001, g.gain.value), t); g.gain.exponentialRampToValueAtTime(Math.max(0.0001, v), t + s); };
  /* музика польоту */
  function play() {
    if (M || one || busy || !on() || document.hidden || !ac || ac.state !== "running") return; const el = new Audio(), g = ac.createGain(); g.gain.value = 0.0001; el.preload = "auto"; try { ac.createMediaElementSource(el).connect(g); } catch (e) { return; } g.connect(out); M = { el, g };
    const next = () => { if (!M || M.el !== el) return; const list = night() ? CALM : TRACKS; if (!queue.length) queue = list.slice().sort(() => Math.random() - 0.5).filter((x) => x !== M.cur); M.cur = queue.shift() || list[0]; el.src = "music/" + M.cur + ".mp3"; el.play().catch(() => {}); };
    el.addEventListener("ended", () => setTimeout(next, 1500)); el.addEventListener("error", () => setTimeout(next, 5000)); next(); ramp(g, vol(), 3);
  }
  function drop(s = 1.2) { if (!M) return; const m = M; M = null; ramp(m.g, 0.0001, s); setTimeout(() => { m.el.pause(); m.el.removeAttribute("src"); m.el.load(); m.g.disconnect(); }, s * 1000 + 100); }
  function cut(s = 0.6) { if (!one) return; const o = one; one = null; ramp(o.g, 0.0001, s); setTimeout(() => { try { o.src.stop(); } catch (e) {} o.g.disconnect(); }, s * 1000 + 100); }
  async function wake() {                                                      // чи можна вже грати; false — пристрій чекає дотику
    if (!on() || document.hidden || !ctx()) return false; if (ac.state !== "running") { try { await Promise.race([ac.resume(), new Promise((ok) => setTimeout(ok, 250))]); } catch (e) {} }
    if (ac.state !== "running") return false; play(); return true;
  }
  /* дотик до «старт ще раз» не вмикає спершу музику польоту: її одразу замінив би старт */
  ["pointerdown", "touchend", "keydown"].forEach((ev) => document.addEventListener(ev, (e) => { if (e.target && e.target.closest && e.target.closest("#go,#again,#snd")) { if (on() && ctx()) { if (ac.state !== "running") ac.resume().catch(() => {}); if (!e.target.closest("#snd")) prep(); } return; } if (!M && !one) wake(); }, { passive: true }));
  document.addEventListener("visibilitychange", () => { if (document.hidden) { drop(0.3); cut(0.3); hum(0); } else if (ac) wake(); });
  addEventListener("pagehide", () => { drop(0.05); cut(0.05); hum(0); });
  function hum(k) {
    if (!eng && !(k > 0)) return; if (!ac) return; if (!eng) {
      const n = ac.sampleRate * 4, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); let y = 0; for (let i = 0; i < n; i++) { y = (y + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = y * 3.5; } for (let i = 0; i < 4000; i++) d[i] = d[i] * (i / 4000) + d[n - 4000 + i] * (1 - i / 4000);
      const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; s.loop = true; s.loopEnd = (n - 4000) / ac.sampleRate; f.type = "lowpass"; f.frequency.value = 90; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(out); s.start(); eng = { s, f, g }; }
    const t = ac.currentTime; eng.g.gain.setTargetAtTime(k * 0.5, t, 0.12); eng.f.frequency.setTargetAtTime(80 + k * 520, t, 0.2);
    if (!(k > 0)) { const e = eng; eng = null; setTimeout(() => { try { e.s.stop(); } catch (x) {} e.g.disconnect(); }, 900); }
  }
  return {
    get on() { return on(); }, wake, prep,
    toggle() { const v = !on(); try { if (v) localStorage.setItem("ordo.sound", "true"); localStorage.setItem("ordo.music", String(v)); } catch (e) {} if (v) wake(); else { drop(0.5); cut(0.5); hum(0); } },
    async launch() {                                                           // викликається рівно на початку відліку; поки уривок розпаковується, доганяємо відлік
      if (!on() || !ctx()) return; const t0 = performance.now(); gone = false; busy = true; drop(0.4); cut(0.2); const up = ac.state === "running" ? null : Promise.race([ac.resume().catch(() => {}), new Promise((ok) => setTimeout(ok, 1200))]);
      const b = await prep(); await up; const late = (performance.now() - t0) / 1000; busy = false; clip = null; if (!b || gone || !on() || document.hidden || ac.state !== "running") { play(); return; }
      const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.connect(g); g.connect(out); g.gain.value = night() ? 0.4 : 0.62; s.start(0, late); one = { src: s, g, at: ac.currentTime - late }; s.onended = () => { if (one && one.src === s) { one = null; play(); } };
    },
    tick(n) { if (!on() || !ac || ac.state !== "running") return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.type = "sine"; o.frequency.value = 392; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.09, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.5); },
    engine(k) { if (on() && ac && ac.state === "running") hum(Math.max(0.0001, k)); },
    space() { gone = true; if (!ac) return; hum(0); if (one) ramp(one.g, night() ? 0.26 : 0.42, 2.5); else if (!busy) play(); },           // вийшли в космос: гул стих, оркестр грає далі
    now: () => ({ state: ac && ac.state, launch: one && ac.currentTime - one.at, track: M && M.cur, t: M && M.el.currentTime })
  };
}
