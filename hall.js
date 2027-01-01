/* ============================================================================
   ORDO — Зала офіцерів: сцени-новели з Командором і офіцерами протоколів.
   Офіцери малюються кодом (золота гравюра, промальовується лініями).
   Тексти — у зашифрованому вмісті (D.KEEPERS, D.PANIC, D.SUPREME_MORNING).
   Двигун додатка дає доступ через window.ORDO_API (стріки, журнал, звук).
   ========================================================================== */
(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const API = () => window.ORDO_API || {};
  const D = () => window.ORDO_DATA || {};
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const wait = (ms) => new Promise((r) => setTimeout(r, reduce ? Math.min(ms, 200) : ms));
  const pick = (a) => a[Math.floor(Math.random() * a.length)];

  /* ---------- памʼять «не повторюватись»: останні показані репліки ---------- */
  function fresh(key, list, keepN) {
    if (!list || !list.length) return null;
    let seen = []; try { seen = JSON.parse(localStorage.getItem("ordo.hall." + key) || "[]"); } catch (e) {}
    /* 31.12.2026: когось з екіпажу вже нема — вічні репліки, де про нього говорять як про живого, мовчать (його власні історії — «запис») */
    const gone = /^(tale|lost)\./.test(key) ? null : goneRe(), all = list.map((_, i) => i), fit = gone ? all.filter((i) => !gone.test(JSON.stringify(list[i]))) : all, ok = fit.length ? fit : all;
    const free = ok.filter((i) => !seen.includes(i));
    const i = pick(free.length ? free : ok);
    seen.push(i); seen = seen.slice(-Math.min(keepN || 6, list.length - 1));
    try { localStorage.setItem("ordo.hall." + key, JSON.stringify(seen)); } catch (e) {}
    return { i, v: list[i] };
  }

  /* ============================================================ ГРАВЮРА ===
     figure({ kind: "bust" | "full", head: "helm" | "hood" | "plume", icon, supreme }) */
  const L = (d, k) => `<path class="tp-l${k ? " " + k : ""}" pathLength="1" d="${d}"/>`;
  const F = (d, k) => `<path class="tp-f${k ? " " + k : ""}" d="${d}"/>`;
  /* ---- шоломи: усі мають однакову висоту (низ = top + w·1.18), щоб сідати на шию ---- */
  const r1 = (n) => Math.round(n * 10) / 10;
  const dots = (pts, cls, r) => pts.map(([x, y]) => `<circle class="${cls || "tp-dot"}" cx="${r1(x)}" cy="${r1(y)}" r="${r || .9}"/>`).join("");
  const glow = (d) => L(d, "tp-slit") + `<path class="tp-eye" d="${d}"/>`;
  const eyes = (cx, y, dx) => `<circle class="tp-eyes" cx="${r1(cx - dx)}" cy="${r1(y)}" r="1.5"/><circle class="tp-eyes" cx="${r1(cx + dx)}" cy="${r1(y)}" r="1.5"/>`;
  const mail = (d) => `<path class="tp-mail" d="${d}"/>`;
  function helm(cx, top, w, look) {
    const kind = look.helm || "great";
    const x0 = r1(cx - w / 2), x1 = r1(cx + w / 2), h = w * 1.18, bot = r1(top + h), ey = r1(top + h * .4), k = w / 74;
    const low = `L${x1 + 2} ${bot - 14} C${x1 + 2} ${bot - 4} ${r1(cx + w * .2)} ${bot + 4} ${cx} ${bot + 5} C${r1(cx - w * .2)} ${bot + 4} ${x0 - 2} ${bot - 4} ${x0 - 2} ${bot - 14} Z`;
    const shell = (d) => F(d) + L(d);
    let s = "", apex = top;
    if (kind === "sugar") {                                   // «цукрова голова»: гострий верх, ребро, дихальні отвори
      apex = r1(top - 14 * k);
      s += shell(`M${x0} ${r1(top + 34 * k)} C${x0} ${r1(top + 14 * k)} ${r1(cx - 14 * k)} ${r1(top - 4 * k)} ${cx} ${apex} C${r1(cx + 14 * k)} ${r1(top - 4 * k)} ${x1} ${r1(top + 14 * k)} ${x1} ${r1(top + 34 * k)} ${low}`);
      s += L(`M${cx} ${apex + 2} V${ey - 3}`, "tp-thin");
      s += glow(`M${r1(x0 + 7 * k)} ${ey} H${r1(cx - 4 * k)} M${r1(cx + 4 * k)} ${ey} H${r1(x1 - 7 * k)}`);
      const p = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { p.push([x0 + (9 + j * 5) * k, ey + (11 + i * 6) * k]); p.push([x1 - (9 + j * 5) * k, ey + (11 + i * 6) * k]); }
      s += dots(p);
    } else if (kind === "kettle") {                           // капелюх-шолом з крисами, під ним кольчужний каптур
      const bt = r1(top + 30 * k);
      s += F(`M${x0 + 2} ${bt + 6} L${x0} ${bot - 12} C${x0} ${bot} ${r1(cx - 16 * k)} ${bot + 5} ${cx} ${bot + 5} C${r1(cx + 16 * k)} ${bot + 5} ${x1} ${bot} ${x1} ${bot - 12} L${x1 - 2} ${bt + 6} Z`);
      s += L(`M${x0 + 2} ${bt + 6} L${x0} ${bot - 12} C${x0} ${bot} ${r1(cx - 16 * k)} ${bot + 5} ${cx} ${bot + 5} C${r1(cx + 16 * k)} ${bot + 5} ${x1} ${bot} ${x1} ${bot - 12} L${x1 - 2} ${bt + 6}`, "tp-thin");
      for (let i = 0; i < 5; i++) s += mail(`M${r1(x0 + 3)} ${r1(bt + 14 + i * 9 * k)} H${r1(cx - 15 * k)} M${r1(cx + 15 * k)} ${r1(bt + 14 + i * 9 * k)} H${r1(x1 - 3)}`);
      const face = `M${cx} ${bt + 8} C${r1(cx + 19 * k)} ${bt + 8} ${r1(cx + 21 * k)} ${r1(bt + 34 * k)} ${cx} ${bot - 8} C${r1(cx - 21 * k)} ${r1(bt + 34 * k)} ${r1(cx - 19 * k)} ${bt + 8} ${cx} ${bt + 8} Z`;
      s += `<path class="tp-shade" d="${face}"/>` + L(face, "tp-thin") + eyes(cx, r1(bt + 20 * k), r1(7 * k));
      s += shell(`M${r1(x0 + 6)} ${bt} C${r1(x0 + 6)} ${r1(top + 2)} ${r1(x1 - 6)} ${r1(top + 2)} ${r1(x1 - 6)} ${bt} Z`);
      s += shell(`M${r1(x0 - 16 * k)} ${bt + 4} C${r1(x0 - 8 * k)} ${bt - 6} ${r1(x1 + 8 * k)} ${bt - 6} ${r1(x1 + 16 * k)} ${bt + 4} C${r1(x1 + 6 * k)} ${bt + 11} ${r1(x0 - 6 * k)} ${bt + 11} ${r1(x0 - 16 * k)} ${bt + 4} Z`);
      s += L(`M${cx} ${r1(top + 6)} V${bt - 3}`, "tp-thin");
      apex = r1(top + 4);
    } else if (kind === "bascinet") {                          // бацинет із гострим «писком» забрала
      apex = r1(top - 8 * k);
      s += shell(`M${x0 + 2} ${r1(top + 40 * k)} C${x0 + 2} ${r1(top + 14 * k)} ${r1(cx - 12 * k)} ${r1(top - 4 * k)} ${cx} ${apex} C${r1(cx + 12 * k)} ${r1(top - 4 * k)} ${x1 - 2} ${r1(top + 14 * k)} ${x1 - 2} ${r1(top + 40 * k)} ${low}`);
      const vt = r1(top + 31 * k);
      const visor = `M${r1(x0 + 4)} ${vt + 3} C${r1(cx - 10 * k)} ${vt - 2} ${r1(cx + 10 * k)} ${vt - 2} ${r1(x1 - 4)} ${vt + 3} L${r1(x1 - 8 * k)} ${r1(vt + 26 * k)} C${r1(x1 - 14 * k)} ${bot - 14} ${r1(cx + 8 * k)} ${bot - 2} ${cx} ${bot + 2} C${r1(cx - 8 * k)} ${bot - 2} ${r1(x0 + 14 * k)} ${bot - 14} ${r1(x0 + 8 * k)} ${r1(vt + 26 * k)} Z`;
      s += F(visor, "tp-pauldron") + L(visor) + L(`M${cx} ${vt} V${bot + 1}`, "tp-thin");
      s += glow(`M${r1(x0 + 12 * k)} ${r1(vt + 12 * k)} L${r1(cx - 6 * k)} ${r1(vt + 16 * k)} M${r1(cx + 6 * k)} ${r1(vt + 16 * k)} L${r1(x1 - 12 * k)} ${r1(vt + 12 * k)}`);
      const p = []; for (let i = 0; i < 4; i++) { p.push([cx - 6 * k, vt + (28 + i * 6) * k]); p.push([cx + 6 * k, vt + (28 + i * 6) * k]); }
      s += dots(p) + dots([[x0 + 4, vt + 4], [x1 - 4, vt + 4]], "tp-gem", 1.8);
      s += mail(`M${x0 - 1} ${bot - 8} C${r1(cx - 20 * k)} ${bot + 2} ${r1(cx + 20 * k)} ${bot + 2} ${x1 + 1} ${bot - 8}`);
    } else if (kind === "barbute") {                           // барбют з Y-прорізом
      apex = r1(top + 2);
      s += shell(`M${x0} ${r1(top + 30 * k)} C${x0} ${apex} ${x1} ${apex} ${x1} ${r1(top + 30 * k)} ${low}`);
      const yt = r1(top + 36 * k);
      const opening = `M${r1(cx - 17 * k)} ${yt} L${r1(cx + 17 * k)} ${yt} L${r1(cx + 6 * k)} ${r1(yt + 18 * k)} L${r1(cx + 6 * k)} ${bot - 2} L${r1(cx - 6 * k)} ${bot - 2} L${r1(cx - 6 * k)} ${r1(yt + 18 * k)} Z`;
      s += `<path class="tp-shade" d="${opening}"/>` + L(opening, "tp-thin") + eyes(cx, r1(yt + 7 * k), r1(8 * k));
      s += L(`M${cx} ${apex + 2} V${yt - 3}`, "tp-thin");
    } else if (kind === "pot") {                               // круглий горщик-шолом з наносником
      apex = r1(top + 2);
      s += shell(`M${x0} ${r1(top + 24 * k)} C${x0} ${apex} ${x1} ${apex} ${x1} ${r1(top + 24 * k)} ${low}`);
      const br = r1(top + 30 * k);
      s += `<path class="tp-shade" d="M${r1(x0 + 6)} ${br + 2} H${r1(x1 - 6)} V${r1(br + 20 * k)} H${r1(x0 + 6)} Z"/>` + eyes(cx, r1(br + 10 * k), r1(13 * k));
      s += L(`M${x0} ${br} H${x1}`, "tp-thin") + dots([0, 1, 2, 3, 4, 5, 6].map((i) => [x0 + 5 + i * (w - 10) / 6, br - 3]));
      s += L(`M${cx} ${br - 4} V${r1(br + 34 * k)}`, "tp-cross");
      for (let i = 0; i < 4; i++) s += mail(`M${r1(x0 + 4)} ${r1(br + (26 + i * 8) * k)} H${r1(cx - 8)} M${r1(cx + 8)} ${r1(br + (26 + i * 8) * k)} H${r1(x1 - 4)}`);
    } else {                                                   // великий шолом (great helm): плаский верх
      s += shell(`M${x0} ${top + 16} C${x0} ${top} ${x1} ${top} ${x1} ${top + 16} ${low}`);
      s += L(`M${cx} ${top + 3} V${top + 24}`, "tp-thin") + L(`M${x0 + 1} ${top + 24} H${x1 - 1}`, "tp-thin");
      if (look.closed) {                                       // мовчазний: одна вузька щілина, хрест на чолі, без отворів
        s += glow(`M${r1(x0 + 8)} ${ey} H${r1(x1 - 8)}`);
        s += L(`M${cx} ${top + 8} V${top + 20} M${cx - 5} ${top + 13} H${cx + 5}`, "tp-gilt");
        s += dots([1, 2, 3, 4, 5].map((i) => [x0 + i * w / 6, top + 28]));
      } else {
        s += glow(`M${x0 + 6} ${ey} H${x1 - 6} M${cx} ${ey} V${bot - 6}`);
        const p = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) p.push([x1 - 9 - j * 5, ey + 10 + i * 6]);
        s += dots(p);
      }
      if (look.scar) s += L(`M${r1(x0 + 7)} ${top + 30} l${r1(12 * k)} ${r1(16 * k)} m${r1(-5 * k)} ${r1(-3 * k)} l${r1(5 * k)} ${r1(-2 * k)}`, "tp-scar");
      if (look.bands) s += L(`M${x0 - 1} ${r1(bot - 22 * k)} C${r1(cx - 20)} ${r1(bot - 16 * k)} ${r1(cx + 20)} ${r1(bot - 16 * k)} ${x1 + 1} ${r1(bot - 22 * k)}`, "tp-gilt");
    }
    /* навершя */
    const c = look.crest;
    if (look.crown) {
      const t = top + 2;
      const d = `M${x0 - 1} ${t + 8} L${x0 + 4} ${t - 9} L${r1(cx - w * .2)} ${t + 2} L${cx} ${t - 14} L${r1(cx + w * .2)} ${t + 2} L${x1 - 4} ${t - 9} L${x1 + 1} ${t + 8} Z`;
      s += F(d, "tp-gold") + L(d) + `<circle class="tp-gem" cx="${cx}" cy="${t - 3}" r="2.4"/>`;
    }
    if (c === "plume") s += L(`M${cx} ${apex + 3} C${cx + 6} ${apex - 22} ${cx + 30} ${apex - 26} ${cx + 44} ${apex - 12} C${cx + 30} ${apex - 16} ${cx + 16} ${apex - 10} ${cx + 8} ${apex + 4}`, "tp-plume");
    if (c === "lily") s += L(`M${cx} ${apex} C${cx - 5} ${apex - 8} ${cx - 3} ${apex - 16} ${cx} ${apex - 20} C${cx + 3} ${apex - 16} ${cx + 5} ${apex - 8} ${cx} ${apex} M${cx - 2} ${apex - 4} C${cx - 10} ${apex - 4} ${cx - 14} ${apex - 10} ${cx - 10} ${apex - 15} M${cx + 2} ${apex - 4} C${cx + 10} ${apex - 4} ${cx + 14} ${apex - 10} ${cx + 10} ${apex - 15} M${cx - 6} ${apex - 3} H${cx + 6}`, "tp-crest");
    if (c === "fan") { const fr = 15 * k; let d = `M${r1(cx - fr)} ${apex + 1} A${r1(fr)} ${r1(fr)} 0 0 1 ${r1(cx + fr)} ${apex + 1} Z`; for (let i = 1; i < 6; i++) { const a = Math.PI * i / 6; d += ` M${cx} ${apex + 1} L${r1(cx - Math.cos(a) * fr)} ${r1(apex + 1 - Math.sin(a) * fr)}`; } s += F(`M${r1(cx - fr)} ${apex + 1} A${r1(fr)} ${r1(fr)} 0 0 1 ${r1(cx + fr)} ${apex + 1} Z`, "tp-gold") + L(d, "tp-crest"); }
    if (c === "cross") s += L(`M${cx} ${apex - 16} V${apex + 1} M${cx - 6} ${apex - 10} H${cx + 6}`, "tp-crest");
    if (c === "horns") s += L(`M${r1(x0 + 6)} ${r1(top + 12)} C${r1(x0 - 8)} ${r1(top + 4)} ${r1(x0 - 10)} ${r1(top - 12)} ${r1(x0 - 2)} ${r1(top - 20)} M${r1(x1 - 6)} ${r1(top + 12)} C${r1(x1 + 8)} ${r1(top + 4)} ${r1(x1 + 10)} ${r1(top - 12)} ${r1(x1 + 2)} ${r1(top - 20)}`, "tp-crest");
    return s;
  }
  function hood(cx, top, w) {
    const x0 = cx - w / 2 - 6, x1 = cx + w / 2 + 6, bot = top + w * 1.25;
    let s = F(`M${cx} ${top - 6} C${x1 + 8} ${top + 4} ${x1 + 6} ${bot - 6} ${x1 + 12} ${bot + 8} L${x0 - 12} ${bot + 8} C${x0 - 6} ${bot - 6} ${x0 - 8} ${top + 4} ${cx} ${top - 6} Z`);
    s += L(`M${cx} ${top - 6} C${x1 + 8} ${top + 4} ${x1 + 6} ${bot - 6} ${x1 + 12} ${bot + 8} M${cx} ${top - 6} C${x0 - 8} ${top + 4} ${x0 - 6} ${bot - 6} ${x0 - 12} ${bot + 8}`);
    s += `<path class="tp-shade" d="M${cx} ${top + 12} C${cx + w * .42} ${top + 18} ${cx + w * .4} ${bot - 10} ${cx} ${bot - 2} C${cx - w * .4} ${bot - 10} ${cx - w * .42} ${top + 18} ${cx} ${top + 12} Z"/>`;
    s += L(`M${cx} ${top + 12} C${cx + w * .42} ${top + 18} ${cx + w * .4} ${bot - 10} ${cx} ${bot - 2} C${cx - w * .4} ${bot - 10} ${cx - w * .42} ${top + 18} ${cx} ${top + 12} Z`, "tp-thin");
    s += `<circle class="tp-eyes" cx="${cx - 7}" cy="${top + w * .62}" r="1.3"/><circle class="tp-eyes" cx="${cx + 7}" cy="${top + w * .62}" r="1.3"/>`;
    return s;
  }
  /* хрест на табарді: latin | patee | maltese | jerusalem | lorraine */
  function crossOf(kind, X, Y, R) {
    const arm = (d) => [0, 90, 180, 270].map((a) => `<g transform="rotate(${a} ${X} ${Y})">${F(d, "tp-crossf")}${L(d, "tp-thin")}</g>`).join("");
    if (kind === "patee") return arm(`M${X - 4} ${Y - 6} L${r1(X - R * .38)} ${Y - R} L${r1(X + R * .38)} ${Y - R} L${X + 4} ${Y - 6} Z`);
    if (kind === "maltese") return arm(`M${X - 3} ${Y - 5} L${r1(X - R * .42)} ${Y - R} L${X} ${r1(Y - R * .8)} L${r1(X + R * .42)} ${Y - R} L${X + 3} ${Y - 5} Z`);
    if (kind === "jerusalem") { const q = R * .62, m = (x, y) => `M${r1(x)} ${r1(y - 5)} V${r1(y + 5)} M${r1(x - 5)} ${r1(y)} H${r1(x + 5)}`;
      return L(`M${X} ${Y - R} V${Y + R} M${X - R} ${Y} H${X + R} M${X - 7} ${Y - R} H${X + 7} M${X - 7} ${Y + R} H${X + 7} M${X - R} ${Y - 7} V${Y + 7} M${X + R} ${Y - 7} V${Y + 7}`, "tp-cross") + L(m(X - q, Y - q) + m(X + q, Y - q) + m(X - q, Y + q) + m(X + q, Y + q), "tp-gilt"); }
    if (kind === "lorraine") return L(`M${X} ${Y - R} V${r1(Y + R * 1.3)} M${r1(X - R * .45)} ${r1(Y - R * .55)} H${r1(X + R * .45)} M${r1(X - R * .75)} ${r1(Y - R * .05)} H${r1(X + R * .75)}`, "tp-cross");
    return L(`M${X} ${Y - R} V${r1(Y + R * 1.6)} M${r1(X - R * .75)} ${r1(Y - R * .2)} H${r1(X + R * .75)}`, "tp-cross");
  }
  function chest(cx, y, icon, supreme, look) {
    let s = "";
    if (supreme) return crossOf("latin", cx, y + 6, 26) + L(`M${cx - 30} ${y - 26} C${cx - 18} ${y - 8} ${cx - 14} ${y + 20} ${cx - 16} ${y + 50} M${cx + 30} ${y - 26} C${cx + 18} ${y - 8} ${cx + 14} ${y + 20} ${cx + 16} ${y + 50}`, "tp-thin");
    if (look.cross) s += crossOf(look.cross, cx, y + 6, 30);
    if (!icon) return s || crossOf("latin", cx, y + 2, 16);
    return s + `<circle class="tp-medal" cx="${cx}" cy="${y + 6}" r="17"/>` + `<circle class="tp-l tp-thin" pathLength="1" cx="${cx}" cy="${y + 6}" r="17"/>` +
      `<svg class="tp-ic" x="${cx - 11}" y="${y - 5}" width="22" height="22" viewBox="0 0 24 24"><use href="#i-${icon}"/></svg>`;
  }
  const CAPES = { gold: "rgba(205,163,73,.07)", ember: "rgba(196,88,58,.14)", steel: "rgba(120,150,190,.12)", bone: "rgba(232,224,206,.09)", wine: "rgba(140,40,64,.17)", night: "rgba(70,80,140,.14)", moss: "rgba(110,140,90,.12)" };
  /* figure({ kind: "bust" | "full", head: "helm" | "hood" | "plume", icon, supreme, look }) —
     look: { helm: great|sugar|kettle|bascinet|barbute|pot, crest: plume|lily|fan|cross|horns, closed, scar, bands,
             cross: latin|patee|maltese|jerusalem|lorraine, cape: gold|ember|steel|bone|wine|night|moss, pauldron: lames|rivets } */
  function figure(o) {
    o = o || {};
    const look = Object.assign({}, o.look || {});
    if (o.head === "plume" && !look.crest) look.crest = "plume";
    if (o.supreme) look.crown = true;
    const hooded = o.head === "hood" || look.helm === "hood";
    const style = look.cape && CAPES[look.cape] ? ` style="--tp-cape:${CAPES[look.cape]}"` : "";
    if (o.kind === "full") {
      /* на весь зріст: на варті, меч вістрям донизу, руки на руківʼї, щит за плечем */
      const cape = "M60 104 C44 180 36 270 30 352 L170 352 C164 270 156 180 140 104 Z";
      let s = F(cape, "tp-cape") + L("M60 104 C44 180 36 270 30 352 M140 104 C156 180 164 270 170 352", "tp-thin");
      const sh = "M148 96 L182 106 V156 C182 182 166 198 148 208 C130 198 114 182 114 156 V106 Z";
      s += F(sh, "tp-shield") + L(sh) + L("M148 114 V192 M128 144 H168", "tp-thin");
      const coat = "M64 104 C72 96 128 96 136 104 L140 170 L148 256 L52 256 L60 170 Z";
      s += F(coat) + L(coat);
      s += look.cross && look.cross !== "latin" ? crossOf(look.cross, 100, 134, 20) : L("M100 112 V160 M84 128 H116", "tp-cross");
      s += L("M60 168 C80 174 120 174 140 168", "tp-thin");                                   // пояс
      s += L("M100 196 V256 M76 210 L72 256 M124 210 L128 256", "tp-thin");                    // складки
      s += F("M70 256 L74 336 L64 346 H94 L96 256 Z M130 256 L126 336 L136 346 H106 L104 256 Z") + L("M70 256 L74 336 L64 346 H94 L96 256 M130 256 L126 336 L136 346 H106 L104 256");
      const pl = "M48 128 C46 108 60 98 80 98 L82 114 C68 114 58 120 56 132 Z", pr = "M152 128 C154 108 140 98 120 98 L118 114 C132 114 142 120 144 132 Z";
      s += F(pl, "tp-pauldron") + L(pl) + F(pr, "tp-pauldron") + L(pr);
      s += L("M52 130 C46 150 50 168 62 176 C72 182 82 182 90 180 M148 130 C154 150 150 168 138 176 C128 182 118 182 110 180");   // руки
      s += L("M100 186 V346", "tp-blade") + L("M80 190 H120", "tp-blade");
      s += F("M88 172 C88 168 112 168 112 172 V184 C112 188 88 188 88 184 Z", "tp-pauldron") + L("M88 172 C88 168 112 168 112 172 V184 C112 188 88 188 88 184 Z", "tp-thin");
      s += `<circle class="tp-gem" cx="100" cy="166" r="3.4"/>`;
      s += F("M84 88 C90 84 110 84 116 88 L118 100 C108 104 92 104 82 100 Z") + L("M84 88 C90 84 110 84 116 88 L118 100 C108 104 92 104 82 100 Z", "tp-thin");
      s += hooded ? hood(100, 24, 50) : helm(100, 16, 56, look);
      return `<svg class="tp tp--full" viewBox="0 0 200 360" preserveAspectRatio="xMidYMax meet" aria-hidden="true"${style}>${s}</svg>`;
    }
    /* погруддя */
    let s = F("M24 236 C30 168 58 132 100 126 C142 132 170 168 176 236 Z", "tp-cape") + L("M24 236 C30 168 58 132 100 126 C142 132 170 168 176 236", "tp-thin");
    s += F("M50 236 L56 160 C70 142 130 142 144 160 L150 236 Z") + L("M50 236 L56 160 C70 142 130 142 144 160 L150 236");
    s += F("M34 186 C34 160 54 140 82 138 L86 160 C66 162 52 172 46 190 Z", "tp-pauldron") + L("M34 186 C34 160 54 140 82 138 L86 160 C66 162 52 172 46 190 Z");
    s += F("M166 186 C166 160 146 140 118 138 L114 160 C134 162 148 172 154 190 Z", "tp-pauldron") + L("M166 186 C166 160 146 140 118 138 L114 160 C134 162 148 172 154 190 Z");
    s += L("M40 172 C52 160 68 154 84 152 M160 172 C148 160 132 154 116 152", "tp-thin");
    if (look.pauldron === "lames") s += L("M37 182 C46 168 62 162 80 160 M163 182 C154 168 138 162 120 160 M44 162 C56 152 68 148 82 146 M156 162 C144 152 132 148 118 146", "tp-thin");
    if (look.pauldron === "rivets") s += dots([[46, 168], [58, 158], [72, 152], [154, 168], [142, 158], [128, 152]], "tp-dot", 1.4);
    s += F("M82 132 C88 126 112 126 118 132 L120 146 C108 151 92 151 80 146 Z") + L("M82 132 C88 126 112 126 118 132 L120 146 C108 151 92 151 80 146 Z", "tp-thin");
    s += chest(100, 186, o.icon, o.supreme, look);
    if (o.supreme) s += `<circle class="tp-halo" cx="100" cy="86" r="72"/>`;
    s += hooded ? hood(100, 48, 64) : helm(100, 42, 74, look);
    return `<svg class="tp tp--bust" viewBox="0 0 200 236" preserveAspectRatio="xMidYMax meet" aria-hidden="true"${style}>${s}</svg>`;
  }

  /* ============================================================ СЦЕНА ===== */
  let hall = null, typing = null, onTap = null, curFig = "", curWho = "";
  function build() {
    if (hall) return hall;
    hall = document.createElement("div"); hall.className = "hall"; hall.id = "hall"; hall.setAttribute("role", "dialog"); hall.setAttribute("aria-modal", "true");
    hall.innerHTML = `<div class="hall__bg" aria-hidden="true"><i class="hb-day"></i><i class="hb-night"></i></div><div class="hall__rays" aria-hidden="true"></div>
      <div class="hall__fig" id="hallFig"></div>
      <div class="hall__plate" id="hallPlate"></div>
      <div class="hall__box" id="hallBox"><p class="hall__say" id="hallSay"></p><div class="hall__acts" id="hallActs"></div><div class="hall__tap" id="hallTap">торкнись, щоб продовжити</div></div>
      <button class="hall__peek" id="hallPeek" type="button" aria-label="Роздивитись картину"><svg><use href="#i-eye"/></svg></button>
      <button class="hall__x" id="hallX" type="button" aria-label="Закрити"><svg><use href="#i-x"/></svg></button>`;
    document.body.appendChild(hall);
    /* свайп униз — вийти із зали (як хрестик); варіанти, що гортаються, не чіпаємо */
    let g = null;
    hall.addEventListener("touchstart", (e) => {
      const acts = $("hallActs"), inActs = acts.contains(e.target) && acts.scrollHeight > acts.clientHeight + 1 && acts.scrollTop > 0;
      const sy = $("hallSay"), inSay = sy && sy.contains(e.target) && sy.scrollHeight > sy.clientHeight + 1 && sy.scrollTop > 0;     // 4.12: прокрутка довгого тексту вгору — не змах «закрити»
      g = e.touches.length > 1 || inActs || inSay ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY, mode: null, d: 0, v: 0, t: performance.now() };
    }, { passive: true });
    hall.addEventListener("touchmove", (e) => {
      if (!g) return;
      const p = e.touches[0], dx = p.clientX - g.x, dy = p.clientY - g.y;
      if (!g.mode) {
        if (dy > 10 && dy > Math.abs(dx) * 1.3) { g.mode = "drag"; g.y = p.clientY; hall.style.transition = "none"; }
        else if (Math.abs(dx) > 10 || Math.abs(dy) > 10) { g = null; return; }
        else return;
      }
      e.preventDefault();
      const now = performance.now(), d = Math.max(0, p.clientY - g.y);
      g.v = (d - g.d) / Math.max(1, now - g.t); g.t = now; g.d = d;
      hall.style.transform = `translate3d(0,${d * 0.6}px,0)`; hall.style.opacity = String(1 - Math.min(d / 600, 0.5));
    }, { passive: false });
    const gEnd = () => {
      if (!g || g.mode !== "drag") { g = null; return; }
      const go = g.d > 140 || (g.v > 0.6 && g.d > 40); g = null;
      hall.style.transition = "transform .3s var(--ease), opacity .3s ease"; hall.style.transform = go ? "translate3d(0,40%,0)" : ""; hall.style.opacity = go ? "0" : "";
      if (go) { const A = API(); if (A.FX) A.FX.buzz("light"); close(); }
      setTimeout(() => { hall.style.transition = ""; hall.style.transform = ""; hall.style.opacity = ""; }, go ? 650 : 320);
    };
    hall.addEventListener("touchend", gEnd); hall.addEventListener("touchcancel", gEnd);
    hall.addEventListener("click", (e) => {
      if (e.target.closest("#hallX")) { close(); return; }
      if (e.target.closest("#hallPeek")) { hall.classList.add("hall--peek"); return; }   // сцена: сховати слова, роздивитись картину
      if (hall.classList.contains("hall--peek")) { hall.classList.remove("hall--peek"); return; }
      if (e.target.closest("#hallFig, #hallPlate") && card(curWho)) return;   // портрет → картка офіцера
      if (e.target.closest(".hall__acts button")) return;
      if (typing) { typing(); return; }            // докрутити текст
      if (onTap) { const f = onTap; onTap = null; f(); }
    });
    return hall;
  }
  /* мальований портрет (шлях лежить у зашифрованому вмісті: art / artFull); нема — гравюра кодом */
  function artOf(who, full) {
    if (who.art) return who.art;
    const K = D().KEEPERS || {};
    const k = who.id === "supreme" ? K.supreme : who.id === "seneschal" ? D().SENESCHAL : K[who.id];
    return k ? (full ? k.artFull : k.art) || null : null;
  }
  let lastWho = null;
  function show(who) {
    build(); lastWho = who;
    const k = (D().KEEPERS || {})[who.id] || {};
    const art = artOf(who, who.kind === "full");
    const f = $("hallFig");
    const key = art || figure({ kind: who.kind || "bust", icon: who.icon, supreme: who.id === "supreme", head: who.head, look: who.look || k.look });
    if (curFig !== key) {
      curFig = key; f.classList.remove("drawn");
      if (art) {
        f.innerHTML = `<img class="hall__art${who.kind === "full" ? " hall__art--full" : who.id === "letter" ? " hall__art--item" : ""}" src="${esc(art)}" alt="">`;
        const im = f.firstChild, go = () => requestAnimationFrame(() => f.classList.add("drawn"));
        (im.decode ? im.decode() : Promise.resolve()).then(go, go);         // проявляється, коли вже завантажився
      } else { f.innerHTML = key; void f.offsetWidth; requestAnimationFrame(() => f.classList.add("drawn")); }
    }
    curWho = entry(who.id) ? who.id : "";
    $("hallPlate").innerHTML = `${who.scene && art && who.id !== "letter" ? `<img class="hall__ava" src="${esc(art)}" alt="">` : ""}<b>${esc(who.name || k.name || "")}${relBadge(who.id)}${curWho ? `<i class="hall__info" aria-hidden="true">i</i>` : ""}</b><span>${esc(lostAt(who.id) ? "запис із журналу" : who.title || k.title || "")}</span>${who.path ? `<span class="hall__path"><svg class="pth" aria-hidden="true"><use href="#i-path"/></svg>місія основного шляху</span>` : ""}${(who.bio || k.bio) ? `<em>${esc(who.bio || k.bio)}</em>` : ""}`;
    hall.classList.toggle("hall--supreme", who.id === "supreme"); hall.classList.toggle("hall--lost", !!lostAt(who.id));
    let sc = hall.querySelector(".hall__scene");                                 // легендарна чи міфічна сцена — картина на весь фон, діалог поверх
    if (!sc) { sc = document.createElement("div"); sc.className = "hall__scene"; sc.setAttribute("aria-hidden", "true"); hall.insertBefore(sc, hall.querySelector(".hall__rays")); }
    if (who.scene) { sc.style.backgroundImage = `url("${who.scene}")`; hall.classList.add("hall--scene"); } else { hall.classList.remove("hall--scene"); sc.style.backgroundImage = ""; } hall.classList.remove("hall--peek");
    if (who.glow) hall.dataset.glow = who.glow; else delete hall.dataset.glow;      // сяйво рідкості квесту
    window.dispatchEvent(new CustomEvent("ordo:hall", { detail: { id: who.id, scene: !!who.scene } }));      // 31.12.2026: прогулянка в 3D показує того, хто говорить
    if (!hall.classList.contains("open")) {
      hall.classList.add("open"); document.body.classList.add("in-hall");
      const A = API(); if (A.FX) { A.FX.play(who.id === "supreme" ? "date" : "sign", true); A.FX.buzz("medium"); }
    }
  }
  /* ---------- картка офіцера: великий портрет, девіз, знак, історія ---------- */
  function entry(id) {
    const K = D().KEEPERS || {};
    const e = id === "seneschal" ? D().SENESCHAL : id === "chronicler" ? D().CHRONICLER : K[id];
    return e && (e.art || e.about) ? e : null;
  }
  function card(id) {
    const e = entry(id); if (!e) return false;
    const A = API(), dw = A.daysWord || (() => "днів");
    const v = (D().VOWS || []).find((x) => x.id === id);
    let stat = "";
    const gone = lostAt(id);
    if (gone) stat = `Назавжди в екіпажі «Сталої» · ${gone.slice(8, 10)}.${gone.slice(5, 7)}.${gone.slice(0, 4)}`;
    else if (v && A.streak) { const n = A.streak(v); stat = `Твій курс під ${SHE.has(OFF2CREW[id]) ? "її" : "його"} контролем: <b>${n}</b> ${dw(n)}`; }
    else if (id === "supreme") { const K = D().KEEPERS || {}, n = new Set(Object.keys(K).filter((x) => x !== "supreme" && x !== "narrator" && !lostAt(x)).map((x) => K[x].name)).size + (D().CHRONICLER ? 1 : 0); if (n > 0) stat = `Під її командою — <b>${n}</b> членів екіпажу`; }
    const views = e.artFull ? `<div class="kc__views" role="tablist"><button type="button" class="on" data-v="${esc(e.art)}">Погруддя</button><button type="button" data-v="${esc(e.artFull)}">На весь зріст</button></div>` : "";
    const el = document.createElement("div"); el.className = "kc" + (gone ? " kc--lost" : ""); el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true");
    el.innerHTML = `<div class="kc__scroll">
        ${e.art ? `<figure class="kc__art"><img src="${esc(e.art)}" alt="${esc(e.name || "")}"></figure>` : ""}${views}
        <h2 class="kc__name">${esc(e.name || "")}</h2><p class="kc__title">${esc(e.title || "")}</p>${e.bio ? `<p class="kc__bio">${esc(e.bio)}</p>` : ""}
        ${e.motto ? `<blockquote class="kc__motto">«${esc(e.motto)}»</blockquote>` : ""}${stat ? `<p class="kc__stat">${stat}</p>` : ""}
        ${(() => { const w = e.who; if (!w || !CREW_N[w] || gone) return ""; const n = crewAp(w), lv = crewLevel(n); const last = crewHist(w).slice(-3).reverse();
          return `<p class="kc__rel kc__rel--${lv === "близький" || lv === "тепло" ? "up" : lv === "рівно" ? "eq" : "down"} kc__rel--${REL_CLS[lv]}">Ставлення до тебе: <b>${lv}</b></p>` +
            (last.length ? `<ul class="kc__relw">${last.map((x) => `<li class="${x.v > 0 ? "is-up" : "is-down"}"><i>${x.v > 0 ? "+" : "−"}${Math.abs(x.v)}</i>${esc(String(x.why || "").replace(/^місія: /, "місія «") + (/^місія: /.test(x.why || "") ? "»" : ""))}<em>${x.d.slice(8, 10)}.${x.d.slice(5, 7)}</em></li>`).join("")}</ul>` : ""); })()}
        ${e.sign ? `<h3 class="kc__h">Знак</h3><p class="kc__p">${esc(e.sign)}</p>` : ""}
        ${(() => { const L = lifeOf(e), h = lifeHeard(e), ab = [typeof e.about[0] === "string" ? e.about[0] : (e.about[0] || {}).t].filter(Boolean).concat(L.filter((c, i) => h.includes(i)).map((c) => c.bio)), more = L.length - L.filter((c, i) => h.includes(i)).length;     /* досьє: перший рядок + те, що сам розповів */
          return ab.length ? `<h3 class="kc__h">Досьє</h3>${ab.map((t) => `<p class="kc__p">${esc(t)}</p>`).join("")}${more ? `<p class="kc__p kc__more">ще ${more} ${more === 1 ? "сторінка" : more < 5 ? "сторінки" : "сторінок"} досьє — розпитай сам</p>` : ""}` : ""; })()}
        ${hasArch(id) ? `<button class="kc__arch btn btn--line" type="button">${SHE.has(OFF2CREW[id] || id) ? "Її" : "Його"} слова тобі · ${window.ORDO_DAY.archiveFor(id).length}</button>` : ""}
        <button class="kc__back btn btn--ghost" type="button">Повернутись</button>
      </div><button class="kc__x" type="button" aria-label="Закрити"><svg><use href="#i-x"/></svg></button>`;
    document.body.appendChild(el);
    const img = el.querySelector(".kc__art img");
    const sc = el.querySelector(".kc__scroll");
    const shut = () => { el.classList.remove("open"); setTimeout(() => el.remove(), 350); };
    /* свайп униз (коли картка догорнута до верху) або вбік — закрити */
    let t0 = null;
    el.addEventListener("touchstart", (ev) => { const t = ev.touches[0]; t0 = { x: t.clientX, y: t.clientY, top: sc.scrollTop <= 0, mode: null, d: 0 }; sc.style.transition = "none"; }, { passive: true });
    el.addEventListener("touchmove", (ev) => {
      if (!t0 || ev.touches.length > 1) return;
      const t = ev.touches[0], dx = t.clientX - t0.x, dy = t.clientY - t0.y;
      if (!t0.mode) {
        if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.3) t0.mode = "x";
        else if (dy > 12 && t0.top && dy > Math.abs(dx)) t0.mode = "y";
        else if (Math.abs(dy) > 12) t0.mode = "scroll";
      }
      if (t0.mode !== "x" && t0.mode !== "y") return;
      ev.preventDefault();
      t0.d = t0.mode === "x" ? dx : Math.max(0, dy);
      sc.style.transform = t0.mode === "x" ? `translateX(${t0.d}px)` : `translateY(${t0.d}px)`;
      el.style.opacity = String(1 - Math.min(Math.abs(t0.d) / 500, 0.45));
    }, { passive: false });
    el.addEventListener("touchend", () => {
      if (!t0) return; const m = t0.mode, d = t0.d; t0 = null;
      sc.style.transition = "transform .3s var(--ease)";
      if ((m === "x" || m === "y") && Math.abs(d) > 90) {
        const out = m === "x" ? `translateX(${d > 0 ? "" : "-"}110%)` : "translateY(60%)";
        sc.style.transform = out; el.style.transition = "opacity .3s ease"; el.style.opacity = "0"; setTimeout(() => el.remove(), 320);
        if (A.FX) A.FX.buzz("light");
      } else { sc.style.transform = ""; el.style.opacity = ""; }
    });
    el.addEventListener("click", (ev) => {
      ev.stopPropagation();
      const b = ev.target.closest(".kc__views button");
      if (b && img) { el.querySelectorAll(".kc__views button").forEach((x) => x.classList.toggle("on", x === b)); img.parentNode.classList.toggle("full", b !== el.querySelector(".kc__views button")); img.src = b.dataset.v; return; }
      if (ev.target.closest(".kc__arch")) { shut(); setTimeout(async () => {               // архів його слів — у залі
        if (closeResolve) { const r = closeResolve; closeResolve = null; onTap = null; r("closed"); }   // розмова, з якої відкрили портрет, — завершується: архів її замінює
        const v = (D().VOWS || []).find((x) => x.id === id);
        show(v ? { id, icon: v.icon } : id === "supreme" ? SUPREME : id === "seneschal" ? Object.assign({ id: "seneschal", head: "plume" }, D().SENESCHAL || {}) : Object.assign({ id: "chronicler", head: "hood" }, D().CHRONICLER || {}));
        const ok = await archiveMenu(id, "Дякую"); if (ok && isOpen()) close(); }, 360); return; }
      if (ev.target.closest(".kc__x, .kc__back")) shut();
    });
    requestAnimationFrame(() => el.classList.add("open"));
    if (A.FX) A.FX.buzz("light");
    return true;
  }

  let closeResolve = null;
  function close() {
    if (!hall) return;
    hall.classList.remove("open"); document.body.classList.remove("in-hall");
    onTap = null; if (typing) typing();
    $("hallActs").innerHTML = ""; $("hallSay").textContent = "";
    curFig = ""; window.dispatchEvent(new Event("ordo:hall-end"));
    if (closeResolve) { const r = closeResolve; closeResolve = null; r("closed"); }
  }
  const isOpen = () => !!(hall && hall.classList.contains("open"));

  /* слова рідкості — кольором: рідкісний (жовтий), легендарний (помаранчевий), міфічний (фіолетовий) у будь-якому відмінку.
     «звичайний» не фарбуємо — надто часте слово, а білий і так зливається з текстом. Приймає вже екранований HTML */
  const RW = { "рідкісн": "rare", "легендарн": "legend", "міфічн": "myth", "сингулярн": "sing" };
  /* 3.12.2026: *ремарка* — дія персонажа курсивом (STYLE.md: «ремарки дією»); слова рідкості — кольором */
  const mark = (html) => String(html).replace(/\*([^*\n]{1,300})\*/g, '<i class="act">$1</i>').replace(/(^|[^\p{L}])((рідкісн|легендарн|міфічн)\p{L}*)/giu, (m, pre, w, st) => `${pre}<span class="rw rw--${RW[st.toLowerCase()]}">${w}</span>`);
  window.ORDO_MARK = mark;
  /* друкарський текст; торкання — докрутити */
  function type(text) {
    if (typing) typing();                            // попередній друк — дописати й відпустити
    const el = $("hallSay"); el.textContent = ""; $("hallBox").classList.remove("has-tap");
    /* 4.12.2026: довгий текст (чат екіпажу, лист) — портрет менший, шрифт дрібніший, а що не вмістилось — прокручується в рамці */
    const long = String(text).length > 240 || (String(text).match(/\n/g) || []).length >= 4; if (hall) hall.classList.toggle("hall--long", long); el.scrollTop = 0;
    const follow = () => { if (el.scrollHeight > el.clientHeight + 1) el.scrollTop = el.scrollHeight; };
    return new Promise((res) => {
      const fin = () => { el.innerHTML = mark(esc(text)); follow(); };                     // дописано — кольори рідкості
      if (reduce) { fin(); res(); return; }
      let i = 0; const step = () => { i++; el.textContent = text.slice(0, i).replace(/\*/g, ""); follow(); if (i >= text.length) { clearInterval(t); typing = null; fin(); res(); } };
      const t = setInterval(step, 24);
      typing = () => { clearInterval(t); fin(); typing = null; res(); };
    });
  }
  /* 9.12.2026 (власник: «коли розмови на кілька осіб — краще показувати портрет і репліку, бо списком як в сценарії не сприймається»).
     Текст, де кілька рядків «Ім'я: репліка» від двох і більше членів екіпажу (чат «Стала-екіпаж», перепалка), граємо по репліці:
     портрет і табличка того, хто говорить, торкання — наступний. Рядки підряд від одного — одна репліка; невідоме ім'я (Нуль-Три) —
     лишається в репліці попереднього; рядки перед першою реплікою (назва чату) — курсивом над нею. Після чату — знову той, хто вів сцену. */
  function chatWho() {
    const m = {}; Object.entries(CREW_N).forEach(([w, n]) => { m[n.toLowerCase()] = w; });
    m["сольвейг"] = "sol"; m["командорка"] = "sol";
    Object.entries(D().GUESTS || {}).forEach(([id, g]) => { const n = String((g && g.name) || "").trim(); if (n) { m[n.toLowerCase()] = "g:" + id; m[n.split(/\s+/)[0].toLowerCase()] = m[n.split(/\s+/)[0].toLowerCase()] || "g:" + id; } });
    return m;
  }
  function chatBeats(text) {
    const lines = String(text || "").split("\n"); if (lines.length < 2) return null;
    const W = chatWho(), out = [], head = [];
    for (const ln of lines) {
      const m = /^\s*([\p{Lu}][\p{L}'’\-]*(?: [\p{L}'’\-]+)?)\s*:\s*(.+)$/u.exec(ln), w = m && W[m[1].toLowerCase()];
      if (w) { const last = out[out.length - 1]; if (last && last.w === w) last.t += "\n" + m[2]; else out.push({ w, t: m[2] }); }
      else if (out.length) out[out.length - 1].t += "\n" + ln;
      else if (ln.trim()) head.push(ln.trim());
    }
    if (out.length < 2 || new Set(out.map((x) => x.w)).size < 2) return null;
    if (head.length) out[0].t = head.map((h) => (/\*/.test(h) ? h : `*${h}*`)).join("\n") + "\n" + out[0].t;
    return out;
  }
  async function chatPlay(beats, last) {         // усі репліки, крім останньої; останню віддає назад — її скаже say чи ask
    const back = lastWho;
    for (let i = 0; i < beats.length - (last ? 1 : 0); i++) {
      if (!isOpen()) return { r: "closed", back };
      show(Object.assign(stageWho(beats[i].w), back && back.scene ? { scene: back.scene } : {}));
      const r = await say1(beats[i].t); if (r === "closed") return { r, back };
    }
    if (last && isOpen()) show(Object.assign(stageWho(beats[beats.length - 1].w), back && back.scene ? { scene: back.scene } : {}));
    return { r: "next", back };
  }
  const restore = (back) => { if (back && isOpen()) { $("hallSay").textContent = ""; show(back); } };   // репліку чату не лишаємо під чужим портретом
  async function say(text) {
    const B = chatBeats(text); if (!B) return say1(text);
    const p = await chatPlay(B, false); if (p.r !== "closed") restore(p.back); return p.r;
  }
  async function ask(text, options, cls) {
    const B = chatBeats(text); if (!B) return ask1(text, options, cls);
    const p = await chatPlay(B, true); if (p.r === "closed") return "closed";
    const i = await ask1(B[B.length - 1].t, options, cls); if (i !== "closed") restore(p.back); return i;
  }
  /* сказати й дочекатися торкання */
  function say1(text) {
    return new Promise(async (res) => {
      closeResolve = res; $("hallActs").innerHTML = "";
      await type(text);
      if (!isOpen()) return;
      $("hallBox").classList.add("has-tap");
      onTap = () => { $("hallBox").classList.remove("has-tap"); closeResolve = null; res("next"); };
    });
  }
  /* 1.01.2027 (Андрій: «я здається не бачив ніч старту»): сцена «Ніч старту» — дві фрази без назви — зайшла впритул за розмовою про місію
     й проклацалась разом із нею. Тепер сцена з назвою починається титром: зала темніє, назва, ~2 с. Дотик пропускає титр,
     але не раніше ніж за 0,7 с — клацання з попередньої розмови його не зʼїдає. "closed" — залу закрито */
  function chapter(title, kicker) {
    if (!isOpen() || !title) return Promise.resolve("next");
    if (typing) typing();
    $("hallActs").innerHTML = ""; $("hallSay").textContent = ""; $("hallBox").classList.remove("has-tap"); onTap = null;
    const el = document.createElement("div"); el.className = "hall__ch"; el.innerHTML = `<span>${esc(kicker || "Сцена")}</span><b>${esc(title)}</b>`; hall.appendChild(el);
    void el.offsetWidth; el.classList.add("on");
    return new Promise((res) => {
      const t0 = performance.now(); let done = false;
      const end = (r) => { if (done) return; done = true; clearTimeout(t); onTap = null; closeResolve = null; el.classList.remove("on"); setTimeout(() => el.remove(), 450); res(r); };
      const t = setTimeout(() => end("next"), 2200), tap = () => { if (performance.now() - t0 < 700) onTap = tap; else end("next"); };
      closeResolve = () => end("closed"); onTap = tap;
    });
  }
  /* запитати з варіантами */
  function ask1(text, options, cls) {
    return new Promise(async (res) => {
      closeResolve = res; $("hallActs").innerHTML = ""; onTap = null;
      await type(text);
      if (!isOpen()) return;
      const box = $("hallActs");
      box.className = "hall__acts" + (cls ? " " + cls : "") + (options.length >= 5 && !/--arch/.test(cls || "") ? " hall__acts--many" : "");
      box.innerHTML = options.map((o, i) => `<button type="button" data-i="${i}" style="--d:${i * 70}ms">${mark(esc(o))}</button>`).join("");
      const sy = $("hallSay"); if (sy.scrollHeight > sy.clientHeight + 1) sy.scrollTop = sy.scrollHeight;   // 17.12: варіанти забрали місце в тексту — кінець питання лишаємо на виду
      const t0 = performance.now();                 // захист від випадкового «подвійного» тапу
      box.onclick = (e) => { const b = e.target.closest("button[data-i]"); if (!b || performance.now() - t0 < 450) return; box.onclick = null; closeResolve = null;
        const A = API(); if (A.FX) A.FX.buzz("light"); box.innerHTML = ""; res(+b.dataset.i); };
    });
  }
  /* пройти діалог { n: [{ s, c? }] }; onPick(текст варіанта) — щоб День міг записати, що обрано */
  /* ===================================================== ЕКІПАЖ: СТОСУНКИ Й ПРАПОРЦІ =====
     3.12.2026 (власник: «BG3 чи RDR2 у моєму трекері»; без кубика; стосунки — «по-справжньому»).
     Варіант діалогу (c[]) може мати: ap { kofi: +1, hiro: -1 } — схвалення членів екіпажу; set / unset — сюжетні прапорці
     (рядок або масив); if — показати варіант лише за умови; n — продовження (підвузли) після відповіді r.
     Вузол (n[]) теж може мати if — пропускається, якщо умова хибна. Дані — ordo.crew (синхронізуються):
     log { <ключ>: { d, who, v, why } } — схвалення рахується сумою журналу (однаково на всіх пристроях), flags { назва: дата }. */
  const CREW_KEY = "ordo.crew";
  const CREW_N = { sol: "Командор", kofi: "Кофі", hiro: "Хіро", marta: "Марта", viss: "Вісс", mateus: "Матеус", kalli: "Каллі" };
  const crewGet = () => { try { const c = JSON.parse(localStorage.getItem(CREW_KEY) || "{}") || {}; c.log = c.log || {}; c.flags = c.flags || {}; return c; } catch (e) { return { log: {}, flags: {} }; } };
  const crewSave = (c) => { try { localStorage.setItem(CREW_KEY, JSON.stringify(c)); } catch (e) {} try { window.dispatchEvent(new Event("storage")); window.dispatchEvent(new Event("ordo-crew")); } catch (e) {} };
  const crewDay = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const crewHash = (t) => { let h = 2166136261; t = String(t || ""); for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
  /* бали ставлення: зриви, чисті тижні, межі — правила в rules.js crewSim (9.12 і 23.12.2026). Зриви не пишуться окремо, а рахуються
     з журналу (без видалених), тож виправлений чи видалений зрив забирає й штраф */
  const { VOW2CREW, crewLevel } = window.ORDO_RULES;
  let simMemo = { k: "", v: null };
  function sim() {
    const G = (k) => localStorage.getItem(k) || "", raw = [G("ordo.log"), G("ordo.logdel"), G(CREW_KEY), crewDay()].join("\u0001");
    if (simMemo.k === raw) return simMemo.v;
    let L = [], del = []; try { L = JSON.parse(G("ordo.log") || "[]") || []; del = JSON.parse(G("ordo.logdel") || "[]") || []; } catch (e) {}
    const gone = new Set(Array.isArray(del) ? del : []), live = (Array.isArray(L) ? L : []).filter((e) => e && !gone.has([e.k, e.v, e.d, e.ts, e.gid || ""].join("|")));
    const NAME = {}; ((D().VOWS) || []).forEach((v) => { NAME[v.id] = v.name; });
    const v = window.ORDO_RULES.crewSim(live, crewGet().log, crewDay(), (id) => NAME[id] || id, (w, d) => { const g = lostAt(w); return g && d >= g ? OFF2CREW[alive(w)] || w : w; });
    simMemo = { k: raw, v }; return v;
  }
  const breachMarks = () => sim().ev.filter((e) => e.br);
  const crewAp = (who) => sim().ap[who] || 0;
  /* усі зміни ставлення — розмови, місії, зриви — за датою (для картки офіцера й зведення писаря) */
  const crewHist = (who) => sim().ev.filter((e) => !who || e.who === who);
  function crewCond(o) {
    if (!o) return true; const C = crewGet(), has = (f) => !!C.flags[f];
    const arr = (x) => (Array.isArray(x) ? x : [x]);
    if (o.flag && !arr(o.flag).every(has)) return false;
    if (o.noflag && arr(o.noflag).some(has)) return false;
    if (o.ap_gt && !Object.entries(o.ap_gt).every(([w, v]) => crewAp(w) > v)) return false;
    if (o.ap_lt && !Object.entries(o.ap_lt).every(([w, v]) => crewAp(w) < v)) return false;
    return true;
  }
  /* тихий знак над діалогом: «Марта схвалює» — як у BG3 */
  function apSign(list) {
    const box = $("hallBox"); if (!box || !list.length) return;
    const el = document.createElement("div"); el.className = "hall__ap";
    el.innerHTML = list.map(([w, v]) => `<span class="${v > 0 ? "is-up" : "is-down"}">${CREW_N[w] || w} ${v > 0 ? (v > 1 ? "дуже схвалює" : "схвалює") : (v < -1 ? "цього не забуде" : "не схвалює")}</span>`).join("");
    box.appendChild(el); requestAnimationFrame(() => el.classList.add("show"));
    setTimeout(() => { el.classList.remove("show"); setTimeout(() => el.remove(), 600); }, 2600);
  }
  /* 7.12.2026 (власник: «занадто часто події змінюють відношення, майже в кожному діалозі — має бути не так часто»). У діалогах:
     1) якщо всі варіанти вузла дають тому самому однакове схвалення — це не вибір, а просто розмова: не рахуємо;
     2) дрібне «+1» — не частіше ніж раз на AP_QUIET дні на персонажа (якщо за ці дні з ним уже щось зарахувалось — мовчимо).
     Сильне (±2, ±3), будь-який мінус і виконані місії (day.js, без alts) рахуються завжди. */
  const AP_QUIET = 3;
  const dayNum = (s) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ""); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) / 864e5 : NaN; };
  const apRecent = (C, w, d) => Object.values(C.log).some((e) => e && e.who === w && dayNum(d) - dayNum(e.d) < AP_QUIET);
  function crewApply(c, alts) {
    if (!c || (!c.ap && !c.set && !c.unset)) return;
    const C = crewGet(), d = crewDay(), sign = [];
    if (c.ap) Object.entries(c.ap).forEach(([w, v]) => { v = Math.max(-3, Math.min(3, Math.round(+v || 0))); if (!v || !CREW_N[w] || lostAt(w)) return;
      const key = `${d}:${w}:${crewHash(c.t)}`; if (C.log[key]) return;
      if (alts && alts.length > 1 && alts.every((o) => Math.round(+((o.ap || {})[w]) || 0) === v)) return;
      if (alts && v === 1 && apRecent(C, w, d)) return;
      C.log[key] = { d, who: w, v, why: String(c.t || "").slice(0, 80) }; sign.push([w, v]); });
    const arr = (x) => (x == null ? [] : Array.isArray(x) ? x : [x]);
    arr(c.set).forEach((f) => { if (f && !C.flags[f]) C.flags[f] = d; });
    arr(c.unset).forEach((f) => { if (f) C.flags[f] = null; });
    crewSave(C); apSign(sign);
  }
  /* 4.12.2026 (власник: «індикатор на кожному персонажі, і щоб реагували згідно цього»): значок ставлення на портретах і табличці; холодні — блякнуть;
     перша репліка залежить від ставлення (MOOD у вмісті: { <ключ>: { close, warm, cool, cold, refuse } }); «холодно» — розділів життя не розповідає */
  const SHE = new Set(["sol", "marta", "kalli"]);          // 9.12.2026: картка офіцера казала «під його контролем» і Марті, і Командору
  const OFF2CREW = { supreme: "sol", sobriety: "kofi", temperance: "kofi", gambling: "hiro", nicotine: "marta", purity: "marta", dignity: "viss", silence: "viss", treasury: "mateus", seneschal: "mateus", chronicler: "kalli" };
  const REL_CLS = { "близький": "close", "тепло": "warm", "рівно": "even", "прохолодно": "cool", "холодно": "cold" };
  /* 31.12.2026 (Андрій: «не обмежуй в цьому сенсі історію»): хтось з екіпажу може піти з історії назавжди — прапорець lost_<ключ> (ставить сцена, STORY §12).
     Відтоді: портрет сірий, стосунки не рахуються, сам не озивається; його слова — лише «запис із журналу», а живі репліки замість нього каже Каллі (alive) */
  const LOSTABLE = new Set(["sol", "kofi", "hiro", "marta", "viss", "mateus", "kalli"]);
  const lostAt = (id) => { const w = OFF2CREW[id] || id; return LOSTABLE.has(w) ? crewGet().flags["lost_" + w] || null : null; };
  const STEM = { sol: "Командор|Сольвейг", kalli: "Каллі|КАЛЛІОП", kofi: "Кофі", hiro: "Хіро", marta: "Март[аиіуо]", viss: "Вісс", mateus: "Матеус" };
  const goneRe = () => { const L = [...LOSTABLE].filter(lostAt); return L.length ? new RegExp(L.map((w) => STEM[w]).join("|")) : null; };
  /* хто веде протокол замість нього: кого назвала історія (прапорець heir_<кого нема>_<хто веде>), інакше — перший живий за списком. Стрік, вікна й історія протоколу не міняються */
  const alive = (id) => { if (!lostAt(id)) return id; const w = OFF2CREW[id] || id, F = crewGet().flags, P0 = `heir_${w}_`;
    const h = Object.keys(F).filter((f) => F[f] && f.startsWith(P0) && CREW_HALL[f.slice(P0.length)] && !lostAt(f.slice(P0.length))).sort((a, b) => (F[a] < F[b] ? 1 : -1))[0];
    return h ? CREW_HALL[h.slice(P0.length)] : ["chronicler", "supreme", "nicotine", "gambling", "sobriety", "treasury", "dignity"].find((x) => !lostAt(x)) || "narrator"; };
  const faceOf = (id) => { const a = alive(id); return a === "chronicler" ? D().CHRONICLER : a === "seneschal" ? D().SENESCHAL : (D().KEEPERS || {})[a]; };
  const relOf = (id) => { const w = OFF2CREW[id] || (CREW_N[id] ? id : null); if (!w) return null; if (lostAt(w)) return { w, lv: "назавжди в екіпажі", cls: "lost" }; const lv = crewLevel(crewAp(w)); return { w, lv, cls: REL_CLS[lv] }; };
  const relBadge = (id) => { const r = relOf(id); return r && r.cls === "lost" ? `<i class="rel rel--lost" title="Назавжди в екіпажі" aria-label="Назавжди в екіпажі"></i>` : r ? `<i class="rel rel--${r.cls}" title="Ставлення до тебе: ${r.lv}" aria-label="Ставлення: ${r.lv}"></i>` : ""; };
  function moodLead(id) {
    const r = relOf(id), M = (D().MOOD || {})[r && r.w]; if (!r || !M) return null;
    const L = M[r.cls], p = { close: 0.5, warm: 0.35, cool: 0.7, cold: 1 }[r.cls] || 0; if (!L || !L.length || Math.random() >= p) return null;
    return fresh("mood." + r.w + "." + r.cls, L, Math.min(3, L.length - 1)).v;
  }
  /* «холодно»: розділ життя не розповідає — одна репліка відмови; true — відмовив */
  async function coldRefuse(id) { const r = relOf(id), M = (D().MOOD || {})[r && r.w]; if (!r || r.cls !== "cold" || !M || !M.refuse || !M.refuse.length) return false;
    await say(fresh("mood.refuse." + r.w, M.refuse, 2).v); return true; }
  window.ORDO_CREW = { clean: (a) => { const g = Array.isArray(a) && goneRe(); return g ? a.filter((x) => typeof x !== "string" || !g.test(x)) : a; }, rel: relOf, lost: lostAt, alive, face: faceOf, badge: relBadge, get: crewGet, ap: crewAp, hist: crewHist, breaches: breachMarks, level: (w) => crewLevel(crewAp(w)), cond: crewCond, apply: crewApply, names: CREW_N, flag: (f) => !!crewGet().flags[f] };

  async function runDialog(dlg, onPick, depth) {
    for (const node of dlg.n) {
      if (!isOpen()) return false;
      if (node.if && !crewCond(node.if)) continue;
      const cs = (node.c || []).filter((c) => !c.if || crewCond(c.if));
      if (cs.length) {
        const i = await ask(node.s, cs.map((c) => c.t)); if (i === "closed") return false;
        const ch = cs[i];
        if (onPick) try { onPick(ch.t); } catch (e) {}
        crewApply(ch, cs);
        if (ch.r) { const r = await say(ch.r); if (r === "closed") return false; }
        if (Array.isArray(ch.n) && ch.n.length && (depth || 0) < 4 && !(await runDialog({ n: ch.n }, onPick, (depth || 0) + 1))) return false;
      } else { const r = await say(node.s); if (r === "closed") return false; }
    }
    return true;
  }

  /* =========================================================== ПАНІКА ===== */
  const SUPREME = { id: "supreme" };
  async function panic() {
    const P = D().PANIC; if (!P) return;
    show(SUPREME);
    { const DY = window.ORDO_DAY, n = DY && DY.newsFor ? DY.newsFor("supreme") : null; if (n) { DY.heard("supreme"); if ((await say(n.t)) === "closed") return; if (n.n && n.n.length && !(await runDialog({ n: n.n }))) return; } }
    let st;
    for (;;) {                                       // «Твої слова для мене» — архів Командора одразу з першого меню
      const arch = hasArch("supreme");
      st = await ask(pick(P.intro), P.states.map((s) => s.t).concat(arch ? ["Твої слова для мене"] : []), "hall__acts--list");
      if (st === "closed") return;
      if (st < P.states.length) break;
      if (!(await archiveMenu("supreme"))) return; show(SUPREME);
    }
    const state = P.states[st];
    const A = API(); if (A.logPush) A.logPush({ k: "call", v: "supreme", d: A.todayKey(), st: state.id });
    const pool = P.dialogs.filter((d) => d.st === state.id);
    const dlg = fresh("panic." + state.id, pool, 3);
    if (dlg && !(await runDialog(dlg.v))) return;
    await toolsLoop(P);
  }
  async function toolsLoop(P) {
    for (;;) {
      if (!isOpen()) return;
      const T = P.tools;
      const tales = ((D().KEEPERS || {}).supreme || {}).tales || [];
      const arch = hasArch("supreme");
      const opts = [T.wait, T.breath, T.stake].concat(tales.length ? [T.tale || "Розкажи історію"] : []).concat(arch ? ["Твої слова для мене"] : []).concat([T.done]);
      const i = await ask(P.ask, opts, "hall__acts--tools");
      if (i === "closed") return;
      if (arch && i === opts.length - 2) { if (!(await archiveMenu("supreme"))) return; show(SUPREME); continue; }
      if (i === 0) { if ((await watch(P)) === "closed") return; }
      else if (i === 1) { if ((await breathe(P)) === "closed") return; }
      else if (i === 2) { if ((await stake(P)) === "closed") return; }
      else if (i === 3 && tales.length) { show(SUPREME); if (!(await runDialog(fresh("tale.supreme", tales, 4).v))) return; }
      else { show(SUPREME); await say(fresh("bye", P.bye, 2).v); close(); return; }
    }
  }

  /* варта: 20 хвилин, офіцер на весь зріст */
  const WATCH_MS = 20 * 60 * 1000;
  function watch(P) {
    show(Object.assign({}, SUPREME, { kind: "full" }));
    hall.classList.add("hall--watch");
    const box = $("hallActs");
    return new Promise((res) => {
      closeResolve = (v) => { stop(); res(v); };
      const t0 = Date.now(); let lineIdx = -1, timer = null;
      $("hallBox").classList.remove("has-tap");
      box.className = "hall__acts hall__acts--watch";
      box.innerHTML = `<div class="hw"><svg class="hw__ring" viewBox="0 0 120 120"><circle class="hw__bg" cx="60" cy="60" r="54"/><circle class="hw__fg" id="hwFg" cx="60" cy="60" r="54" pathLength="1"/></svg><b id="hwT">20:00</b></div>
        <button type="button" data-end>Хвиля минула</button>`;
      const tick = () => {
        const left = Math.max(0, WATCH_MS - (Date.now() - t0)), m = Math.floor(left / 60000), s = Math.floor(left / 1000) % 60;
        const tt = $("hwT"); if (tt) tt.textContent = `${m}:${String(s).padStart(2, "0")}`;
        const fg = $("hwFg"); if (fg) fg.style.strokeDashoffset = String(left / WATCH_MS);
        const li = Math.min(P.watch.length - 1, Math.floor((Date.now() - t0) / (WATCH_MS / P.watch.length)));
        if (li !== lineIdx) { lineIdx = li; type(P.watch[li]); }
        if (left <= 0) finish();
      };
      const stop = () => { clearInterval(timer); hall.classList.remove("hall--watch"); box.onclick = null; };
      const finish = async () => {
        stop(); closeResolve = null; box.innerHTML = "";
        const A = API(); if (A.FX) A.FX.play("ms", true); if (A.logPush) A.logPush({ k: "call", v: "supreme", d: A.todayKey(), st: "held" });
        show(SUPREME); const r = await say(P.watchDone); res(r);
      };
      box.onclick = (e) => { if (e.target.closest("[data-end]")) finish(); };
      timer = setInterval(tick, 1000); tick();
    });
  }
  /* дихання: 5 кіл 4–4–6 */
  function breathe(P) {
    show(SUPREME);
    const B = P.breath;
    return new Promise(async (res) => {
      let stopped = false; closeResolve = (v) => { stopped = true; res(v); };
      $("hallActs").innerHTML = ""; await type(B.intro);
      const box = $("hallActs"); box.className = "hall__acts hall__acts--breath";
      box.innerHTML = `<div class="hb"><svg class="hb__shield" id="hbS"><use href="#sigil"/></svg><b id="hbW"></b><span id="hbN"></span></div>`;
      const S = $("hbS"), W = $("hbW"), N = $("hbN");
      for (let c = 0; c < 5 && !stopped; c++) {
        N.textContent = `${c + 1} / 5`;
        S.className.baseVal = "hb__shield in"; W.textContent = B.in; await wait(4000); if (stopped) return;
        S.className.baseVal = "hb__shield hold"; W.textContent = B.hold; await wait(4000); if (stopped) return;
        S.className.baseVal = "hb__shield out"; W.textContent = B.out; await wait(6000);
      }
      if (stopped) return;
      closeResolve = null; box.innerHTML = ""; res(await say(B.done));
    });
  }
  /* що на кону */
  async function stake(P) {
    show(SUPREME);
    const A = API(), vows = (D().VOWS || []).map((v) => {
      const s = A.streak(v), nm = A.nextMilestone(s);
      return `<li><span class="hs__n">${esc(v.name)}</span><b>${s}</b><em>${nm ? `до ${nm} — ${nm - s}` : "усі віхи"}</em></li>`;
    }).join("");
    $("hallActs").innerHTML = "";
    await type(P.stake);
    if (!isOpen()) return "closed";
    const box = $("hallActs"); box.className = "hall__acts hall__acts--stake";
    box.innerHTML = `<ul class="hs">${vows}</ul>`;
    $("hallBox").classList.add("has-tap");
    return new Promise((res) => { closeResolve = res; onTap = () => { closeResolve = null; res("next"); }; });
  }

  /* ========================================================= ОФІЦЕРИ ===== */
  /* офіцер: слово → меню (що дає стрік · історія · розмова · ще слово) */
  const MENU_Q = ["Щось іще, пілоте?", "Я поруч. Що далі?", "Слухаю тебе.", "Питай — маємо час."];
  async function callKeeper(vowId) {
    const v = (D().VOWS || []).find((x) => x.id === vowId), k = (D().KEEPERS || {})[vowId]; if (!v || !k) return; if (lostAt(vowId)) return lostKeeper(vowId, v, k);
    show({ id: vowId, icon: v.icon });
    let lead = null;
    /* «є що сказати»: спершу вся розмова від писаря (репліка й продовження з вибором), а вже потім звичне меню */
    const DY = window.ORDO_DAY, nw = DY && DY.newsFor ? DY.newsFor(vowId) : null;
    if (nw) { DY.heard(vowId); if ((await say(nw.t)) === "closed") return; if (nw.n && nw.n.length && !(await runDialog({ n: nw.n }))) return; }
    else if (k.talks && k.talks.length && Math.random() < 0.3) {          // інколи офіцер сам заводить розмову
      const t = fresh("talk." + vowId, k.talks, 3); if (!(await runDialog(t.v))) return;
    } else lead = moodLead(vowId) || fresh("keeper." + vowId, k.lines, 6).v;
    const MN = Object.assign({ proto: "Як мій протокол?", life: "Розкажи про себе", gain: "Що мені дає цей стрік?", tale: "Розкажи історію", talk: "Поговорімо", arch: "Що ти мені казав", line: "Ще слово", bye: "Дякую" }, k.menu || {});
    for (;;) {
      const opts = [];
      if (k.proto) opts.push(["proto", MN.proto]);
      if (vowId === "gambling" && pokerStats()) opts.push(["poker", "Розбери мою гру"]);
      if (lifeNext(k)) opts.push(["life", MN.life]);
      /* 1.12.2026 (власник: «забагато пунктів»): «Поговорімо» — одна кнопка на розмову, історію чи «що дає стрік», по черзі навмання; «Ще слово» — прибрано */
      if ((k.talks && k.talks.length) || (k.tales && k.tales.length) || (k.gains && k.gains.length)) opts.push(["chat", MN.talk]);
      if (hasArch(vowId)) opts.push(["arch", MN.arch]);
      opts.push(["bye", MN.bye]);
      const i = await ask(lead || pick(MENU_Q), opts.map((o) => o[1]), "hall__acts--list"); lead = null;
      if (i === "closed") return;
      const what = opts[i][0];
      if (what === "bye") { close(); return; }
      if (what === "line") { lead = fresh("keeper." + vowId, k.lines, 6).v; continue; }
      let ok = true, chat = what;
      if (what === "chat") { const pool = [].concat(k.talks && k.talks.length ? ["talk", "talk"] : [], k.tales && k.tales.length ? ["tale", "tale"] : [], k.gains && k.gains.length ? ["gain"] : []); chat = pool[Math.floor(Math.random() * pool.length)] || "talk"; }
      if (chat === "gain") ok = await tellGain(v, k);
      if (what === "proto") ok = await protoTalk(v, k);
      if (what === "poker") ok = await pokerTalk();
      if (what === "life") { if (!(await coldRefuse(vowId))) { ok = await lifeTalk(k); if (ok) show({ id: vowId, icon: v.icon }); } }
      if (chat === "tale") ok = await runDialog(fresh("tale." + vowId, k.tales, 3).v);
      if (chat === "talk") ok = await runDialog(fresh("talk." + vowId, k.talks, 3).v);
      if (what === "arch") ok = await archiveMenu(vowId);
      if (!ok) return;
      if ((chat === "tale" || chat === "talk") && Math.random() < 0.08) await keeperChest(vowId, k);   // зрідка після історії — контейнер від офіцера (не частіше разу на день)
    }
  }
  /* офіцера вже нема: на виклик озивається Каллі — цифри протоколу, його історії як записи, старі розмови */
  async function lostKeeper(vowId, v, k, said) {
    const me = alive(vowId), K0 = me !== "chronicler", L = D().LOST || {}, LL = K0 ? L.lead2 : L.lead, X = { title: `веде протокол «${v.name}»` }, st = API().protoStats ? API().protoStats(v.id) : null, dw = (n) => (API().daysWord ? API().daysWord(n) : "днів");
    let lead = said ? null : fresh("lost.lead" + (K0 ? "2" : ""), LL && LL.length ? LL : ["Протокол тепер веду я."], 2).v; stage(me, X);
    { const DY = window.ORDO_DAY, nw = DY && DY.newsFor ? DY.newsFor(vowId) : null; if (nw) { DY.heard(vowId); if ((await say(nw.t)) === "closed") return; if (nw.n && nw.n.length && !(await runDialog({ n: nw.n }))) return; lead = null; } }
    for (;;) {
      const o = (st ? [["proto", "Як мій протокол?"]] : []).concat(k.tales && k.tales.length ? [["tale", "Увімкни запис"]] : [], hasArch(vowId) ? [["arch", "Наші розмови"]] : [], [["bye", K0 ? "Дякую" : "Дякую, Каллі"]]);
      const i = await ask(lead || "Щось іще?", o.map((x) => x[1]), "hall__acts--list"); lead = null; if (i === "closed") return;
      const w = o[i][0]; if (w === "bye") { close(); return; }
      if (w === "proto") { if ((await say(`«${v.name}»: ${st.streak} ${dw(st.streak)}, рекорд ${st.best}.${st.next ? ` До віхи ${st.next} — ${st.left} ${dw(st.left)}.` : ""}`)) === "closed") return; continue; }
      if (w === "tale") { show({ id: vowId, icon: v.icon }); if (!(await runDialog(fresh("tale." + vowId, k.tales, 3).v))) return; }
      if (w === "arch" && !(await archiveMenu(vowId))) return;
      stage(me, X);
    }
  }
  /* 9.12.2026 (Каллі, ядро; побажання з доповіді 8.12): «Розбери мою гру» — Хіро розбирає сесії HM3 за 30 діб (Зум):
     час доби, довжина сесії, перша й наступні, сесія після мінуса, стоп-лос, стиль у плюсові й мінусові дні. Лише показ — нічого не пише */
  function pokerStats() {
    const DY = window.ORDO_DAY, P = DY && DY.pokerDays ? DY.pokerDays() : {}, A = API(), t0 = A.todayKey ? A.todayKey() : new Date().toISOString().slice(0, 10);
    const from = new Date(Date.parse(t0 + "T12:00:00Z") - 30 * 864e5).toISOString().slice(0, 10);
    const days = Object.keys(P).filter((d) => d >= from && P[d] && P[d].hands).sort().map((d) => Object.assign({ d }, P[d])), S = [];
    days.forEach((x) => (x.sess || []).filter((s) => s && s.h).sort((a, b) => (String(a.s) < String(b.s) ? -1 : 1))
      .forEach((s, i, L) => S.push({ h: s.h, m: s.m || 0, bb: +s.bb || 0, hr: parseInt(String(s.s || "0"), 10) || 0, i, prev: i ? +L[i - 1].bb || 0 : null })));
    if (S.length < 3) return null;
    const g = (L) => { const h = L.reduce((a, s) => a + s.h, 0), bb = L.reduce((a, s) => a + s.bb, 0); return { n: L.length, h, r: h ? (bb / h) * 100 : null }; };
    const w = (L, f) => { const h = L.reduce((a, x) => a + (x[f] != null ? x.hands : 0), 0); return h ? L.reduce((a, x) => a + (x[f] != null ? x[f] * x.hands : 0), 0) / h : null; };
    const st = (L) => ({ vpip: w(L, "vpip"), pfr: w(L, "pfr"), wtsd: w(L, "wtsd"), wsd: w(L, "wsd") });
    const all = g(S), mins = S.reduce((a, s) => a + s.m, 0);
    return { days: days.length, all, hph: mins ? Math.round((all.h / mins) * 60) : null, ci: all.h ? 196 / Math.sqrt(all.h / 100) : null,
      tod: [["ранок", g(S.filter((s) => s.hr < 12))], ["день", g(S.filter((s) => s.hr >= 12 && s.hr < 18))], ["вечір", g(S.filter((s) => s.hr >= 18))]],
      short: g(S.filter((s) => s.m < 20)), long: g(S.filter((s) => s.m >= 20)), first: g(S.filter((s) => !s.i)), later: g(S.filter((s) => s.i)),
      afterLoss: g(S.filter((s) => s.prev != null && s.prev <= -100)), deep: S.filter((s) => s.bb <= -300).length,
      up: st(days.filter((x) => (x.bb || 0) >= 0)), down: st(days.filter((x) => (x.bb || 0) < 0)), stat: st(days) };
  }
  async function pokerTalk() {
    const P = pokerStats(); if (!P) return true;
    const r = (x) => (x == null ? "—" : (x > 0 ? "+" : x < 0 ? "−" : "") + Math.abs(x).toFixed(1)), n = (x) => Math.round(x).toLocaleString("uk-UA"), b = (G) => (G.h ? `${r(G.r)} (${n(G.h)} р.)` : "—");
    const p1 = (x) => (x == null ? "—" : x.toFixed(1)), lines = [], pl = (k, a) => { const m = k % 10, h = k % 100; return a[m === 1 && h !== 11 ? 0 : m >= 2 && m <= 4 && (h < 12 || h > 14) ? 1 : 2]; };
    lines.push(`*Хіро відкриває зошит і поправляє окуляри.* ${P.days} ${API().daysWord ? API().daysWord(P.days) : "днів"} за столом, ${P.all.n} ${pl(P.all.n, ["сесія", "сесії", "сесій"])}, ${n(P.all.h)} ${pl(P.all.h, ["роздача", "роздачі", "роздач"])}: ${r(P.all.r)} bb/100.${P.hph ? ` Темп — ${n(P.hph)} ${pl(P.hph, ["роздача", "роздачі", "роздач"])} на годину, це Зум.` : ""} Похибка на такій вибірці — ±${Math.round(P.ci)} bb/100. Тож усе далі — гіпотези, не вирок.`);
    lines.push(`Час доби: ${P.tod.map(([t, G]) => `${t} ${b(G)}`).join(" · ")}.`);
    lines.push(`Сесії до 20 хв — ${b(P.short)}, довші — ${b(P.long)}. Перша сесія дня — ${b(P.first)}, наступні — ${b(P.later)}.`);
    lines.push(P.afterLoss.n ? `Сесія одразу після мінуса від 100 bb: ${P.afterLoss.n} ${pl(P.afterLoss.n, ["раз", "рази", "разів"])}, ${b(P.afterLoss)}.${P.deep ? ` Глибше −300 bb — ${P.deep} ${pl(P.deep, ["сесія", "сесії", "сесій"])}.` : " Жодна не пішла глибше −300 bb."}`
      : `Після мінусових сесій ти поки не сідав одразу знову — даних нема, і це добрі новини.${P.deep ? ` Глибше −300 bb — ${P.deep}.` : ""}`);
    const gap = (S) => (S.vpip != null && S.pfr != null ? S.vpip - S.pfr : null), gu = gap(P.up), gd = gap(P.down);
    lines.push(`VPIP/PFR — ${p1(P.stat.vpip)}/${p1(P.stat.pfr)}, WTSD ${p1(P.stat.wtsd)} %, W$SD ${p1(P.stat.wsd)} %. У плюсові дні розрив VPIP−PFR ${p1(gu)}, у мінусові — ${p1(gd)}.${gu != null && gd != null && gd - gu >= 2 ? " У мінусові дні ти частіше заходиш колом. Пасивність дорожча за агресію." : ""}`);
    const B = [["ранок", P.tod[0][1]], ["день", P.tod[1][1]], ["вечір", P.tod[2][1]], ["короткі сесії", P.short], ["довгі сесії", P.long], ["перша сесія дня", P.first], ["наступні сесії", P.later], ["сесія після мінуса", P.afterLoss]]
      .filter(([, G]) => G.h >= 800).sort((x, y) => x[1].r - y[1].r);
    if (B.length >= 2) { const lo = B[0], hi = B[B.length - 1], ci = 196 * Math.sqrt(100 / lo[1].h + 100 / hi[1].h), d = hi[1].r - lo[1].r;
      lines.push(`Найсильніше місце — ${hi[0]} (${r(hi[1].r)}), найслабше — ${lo[0]} (${r(lo[1].r)}). ${d > ci ? "Різниця більша за похибку — це вже схоже на закономірність. Варто перевірити ще тиждень." : "Різниця поки в межах дисперсії. Я записую, але висновків не роблю — і тобі не раджу."}`); }
    for (const t of lines) if ((await say(t)) === "closed") return false;
    return true;
  }
  /* 30.11.2026: «мій протокол» — офіцер про свій протокол і живий коментар до прогресу; «розкажи про себе» — розділи життя (відкривають досьє) */
  const fillT = (t, o) => String(t || "").replace(/\{(\w+)\}/g, (_, x) => (o[x] != null ? o[x] : ""));
  async function protoTalk(v, k) {
    const P = k.proto, st = API().protoStats ? API().protoStats(v.id) : null; if (!P || !st) return true;
    const dw = (n) => (API().daysWord ? API().daysWord(n) : "днів"), o = Object.assign({}, st, { dw: dw(st.streak), name: v.name });
    if ((await say(fillT(P.about, o))) === "closed") return false;
    const facts = `${st.next ? `До віхи ${st.next} — ${st.left} ${dw(st.left)}. ` : ""}Зараз ${st.streak} ${dw(st.streak)}, рекорд ${st.best}.${st.breaks ? ` Зривів цього місяця: ${st.breaks}.` : ""}${st.win ? ` Вікна місяця: ${String(st.win.used).replace(".", ",")} з ${st.win.limit}.` : ""}`;     // 1.12: вперед, без «за 30 діб» (власник: «час — вперед»)
    if ((await say(facts)) === "closed") return false;
    const mood = st.streak === 0 || (st.fell30 && st.streak < 7) ? "fall" : st.next && st.left <= Math.max(3, Math.round(st.next * 0.1)) ? "near" : st.streak >= 30 ? "strong" : "steady";
    const L = P[mood] || P.steady || []; const t = Array.isArray(L) ? L[Math.floor(Math.random() * L.length)] : L;
    return t ? (await say(fillT(t, o))) !== "closed" : true;
  }
  const lifeKey = (k) => "ordo.hall.life." + (k.who || "x");
  const lifeHeard = (k) => { try { return JSON.parse(localStorage.getItem(lifeKey(k)) || "[]"); } catch (e) { return []; } };
  const lifeOf = (k) => ((D().LIFE || {})[k.who] || []);
  const lifeNext = (k) => { const h = lifeHeard(k); return lifeOf(k).find((c, i) => !h.includes(i)) ? true : false; };
  async function lifeTalk(k) {
    const L = lifeOf(k), h = lifeHeard(k), i = L.findIndex((c, j) => !h.includes(j)); if (i < 0) return true;
    if (!(await runDialog(L[i]))) return false;
    h.push(i); try { localStorage.setItem(lifeKey(k), JSON.stringify(h)); } catch (e) {}
    try { window.dispatchEvent(new Event("storage")); } catch (e) {}
    return (await say(`Досьє оновлено: ${L[i].bio}`)) !== "closed";
  }
  window.ORDO_HALL_LIFE = { heard: lifeHeard, of: lifeOf };
  async function keeperChest(vowId, k) {
    const GD = window.ORDO_GOLD, A = API(), day = A.todayKey ? A.todayKey() : new Date().toISOString().slice(0, 10);
    if (!GD || !GD.freeChest || GD.chestUsed("talk:" + day) || (GD.chestOk && !GD.chestOk())) return;
    await say(`Постривай, пілоте. Тут для тебе дещо лишилось — тримай контейнер. Відкриєш, коли договоримо.`);
    if (GD.freeChest("talk:" + day, `${(k && k.name) || "Офіцер"} лишив тобі контейнер`, "Контейнер від офіцера")) close();
  }
  /* «Що ти мені казав»: архів слів і сцен офіцера — переглянути знову */
  async function archiveMenu(id, back) {
    const DY = window.ORDO_DAY, L = DY && DY.archiveFor ? DY.archiveFor(id).slice(0, 10) : []; if (!L.length) return true;
    for (;;) {
      const i = await ask("Що з мого хочеш почути знову?", L.map((e) => `${e.d.slice(8, 10)}.${e.d.slice(5, 7)} · ${e.title}`).concat([back || "Назад"]), "hall__acts--list hall__acts--arch");
      if (i === "closed") return false; if (i >= L.length) return true;
      await DY.replayArchive(L[i].key); if (!isOpen()) return false;
      { const v = (D().VOWS || []).find((x) => x.id === id); show(v ? { id, icon: v.icon } : id === "supreme" ? SUPREME : id === "seneschal" ? Object.assign({ id: "seneschal", head: "plume" }, D().SENESCHAL || {}) : Object.assign({ id: "chronicler", head: "hood" }, D().CHRONICLER || {})); }
    }
  }
  const hasArch = (id) => !!(window.ORDO_DAY && window.ORDO_DAY.archiveFor && window.ORDO_DAY.archiveFor(id).length);
  /* що дає стрік: де ти вже є і що попереду */
  function gainAt(k, s) {
    const g = (k.gains || []).slice().sort((a, b) => a.d - b.d);
    let now = null, next = null; g.forEach((x) => { if (x.d <= s) now = x; else if (!next) next = x; });
    return { now, next };
  }
  async function tellGain(v, k) {
    const A = API(), s = A.streak ? A.streak(v) : 0, dw = A.daysWord || ((n) => "днів");
    const { now, next } = gainAt(k, s);
    if (now) { if ((await say(`Ти на ${s}-му дні. ${now.t}`)) === "closed") return false; }
    else if ((await say(`Ти на старті — день ${s}. Найважче якраз зараз, і саме тому кожен день важить удвічі.`)) === "closed") return false;
    if (next) { const n = next.d - s; if ((await say(`Ще ${n} ${dw(n)} — і ${next.d}-й день: ${next.t.charAt(0).toLowerCase() + next.t.slice(1)}`)) === "closed") return false; }
    else if ((await say("Далі вже не про тіло. Далі — про те, ким ти став. Тримай.")) === "closed") return false;
    return true;
  }
  /* після зриву — офіцер проти каскаду */
  async function fall(vowId) {
    const v = (D().VOWS || []).find((x) => x.id === vowId), k = (D().KEEPERS || {})[vowId]; if (!v || !k || !k.fall) return; const gone = lostAt(vowId), LF = (D().LOST || {})[alive(vowId) === "chronicler" ? "fall" : "fall2"];
    if (gone) stage(alive(vowId), { title: `веде протокол «${v.name}»` }); else show({ id: vowId, icon: v.icon });
    /* 9.12.2026: зрив б'є по стосунках з офіцером — тихий знак, як у розмовах */
    const bm = breachMarks().find((e) => e.d === crewDay() && e.who === (gone ? OFF2CREW[alive(vowId)] : VOW2CREW[vowId]) && e.v < 0); if (bm) setTimeout(() => { if (isOpen()) apSign([[bm.who, bm.v]]); }, 900);
    const r = await say(gone ? fresh("lost.fall", LF && LF.length ? LF : ["Записала. Решта протоколів ціла."], 1).v : fresh("fall." + vowId, k.fall, 2).v); if (r === "closed") return;
    /* 24.12.2026: «герметизація» — решта дня має свою ціль і нагороду (rules.js holdOf) */
    const DY = window.ORDO_DAY, hd = DY && DY.holdOf ? DY.holdOf(crewDay()) : null, on = hd && hd.st === "on";
    const i = await ask(on ? `Починаю герметизацію. Решта протоколів ціла, і це ще добрий день. ${hd.need ? `Закрий ${hd.need === 1 ? "одну справу" : "дві справи"} й дотягни` : "Дотягни"} до півночі без нового зриву: +${hd.pay[0]} досвіду, +${hd.pay[1]} ${window.ORDO_RULES.many(hd.pay[1], ["кредит", "кредити", "кредитів"])}.`
      : "І памʼятай: одне падіння — не причина для другого. Решта протоколів стоять.", ["Покликати Командора", on ? "Тримаю" : "Зрозумів"], "hall__acts--row");
    if (i === 0) { const P = D().PANIC; show(SUPREME); const dlg = fresh("panic.cascade", P.dialogs.filter((d) => d.st === "cascade"), 3);
      const A = API(); if (A.logPush) A.logPush({ k: "call", v: "supreme", d: A.todayKey(), st: "cascade" });
      if (dlg && await runDialog(dlg.v)) await toolsLoop(P); return; }
    close();
  }
  /* Рада екіпажу: відкриття цілей і вердикт після ревю. Місяць веде інтендант, рік — Командор */
  const fillDeep = (x, o) => typeof x === "string" ? x.replace(/\{(\w+)\}/g, (_, k) => o[k] != null ? o[k] : "")
    : Array.isArray(x) ? x.map((y) => fillDeep(y, o)) : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, fillDeep(v, o)])) : x;
  const chair = (kind) => kind === "y" ? (lostAt("sol") ? stageWho(alive("supreme")) : SUPREME) : lostAt("mateus") ? stageWho(alive("mateus")) : Object.assign({ id: "seneschal", head: "plume" }, D().SENESCHAL || {});
  async function scene(who, key, list, o) {
    if (!list || !list.length) return;
    show(who);
    const dlg = fresh(key, list, Math.min(3, list.length - 1));
    if (dlg) await runDialog(fillDeep(dlg.v, o || {}));
    if (isOpen()) close();
  }
  const lostCouncil = (kind, k) => (lostAt(kind === "y" ? "sol" : "mateus") && (D().LOST || {})[k]) || null;       // голови Ради нема (місяць — інтендант, рік — Командор) — веде наступник
  function council(kind, o) { const C = D().COUNCIL || {}, L = lostCouncil(kind, "council"); if (L) return scene(chair(kind), "lost.council", L, o); return scene(chair(kind), "council." + kind, (C.open || {})[kind], o); }
  function verdict(kind, tier, o) { const C = D().COUNCIL || {}, L = lostCouncil(kind, "verdict"); if (L) return scene(chair(kind), "lost.verdict", L, o); return scene(chair(kind), "verdict." + kind + "." + tier, ((C.verdict || {})[kind] || {})[tier], o); }

  /* вість: офіцер, що прийшов на сповіщення, — його слово, далі звичайна розмова */
  /* лист бортовою поштою: сургуч, від кого, діалог */
  /* o.offer — лист прийшов сам: «зламати пломбу» або «пізніше» (тоді повертає "later");
     пройдений до кінця — true і позначка в Дні (зарахування ревю), закритий посередині — false */
  async function letter(lid, o) {
    const L = (D().LETTERS || []).find((x) => x.id === lid), K = D().KEEPERS || {}; if (!L) return false;
    const v = (D().VOWS || []).find((x) => x.id === L.from);
    const from = v ? { id: L.from, icon: v.icon } : L.from === "supreme" ? SUPREME : Object.assign({ id: "seneschal", head: "plume" }, D().SENESCHAL || {});
    const fromName = from.id === "supreme" ? (K.supreme || {}).name : from.name || (K[from.id] || {}).name || "";
    /* спершу — сам лист із сургучем, тоді той, хто писав */
    show({ id: "letter", art: "art/s/letter.webp", name: "Бортова пошта", title: L.title ? `«${L.title}»` : "Лист із пломбою корабля" });
    if (o && o.offer) {
      const i = await ask(`✉ Бортова пошта: лист із пломбою корабля${fromName ? ". Від: " + fromName : ""}.`, ["Зламати пломбу", "Пізніше"], "hall__acts--row");
      if (i === "closed") return false;
      if (i === 1) { await say("Лист чекатиме в «Дні» — до кінця тижня."); if (isOpen()) close(); return "later"; }
    } else if ((await say(`✉ Лист із пломбою корабля${fromName ? ". Від: " + fromName : ""}. Торкнись, щоб зламати пломбу.`)) === "closed") return false;
    show(from);
    const pk = window.ORDO_DAY && window.ORDO_DAY.picker ? window.ORDO_DAY.picker("l:" + lid, L.n) : null;
    const ok = await runDialog(L, pk && pk.on);
    if (pk) pk.end(ok);
    if (isOpen()) close();
    if (ok && window.ORDO_DAY && window.ORDO_DAY.letterRead) window.ORDO_DAY.letterRead(lid);
    return ok;
  }
  async function summon(id, text, mode) {
    if (id === "letter") { const DY = window.ORDO_DAY; if (DY && DY.letterSeen && DY.letterSeen(text)) return null; return letter(text); }     // 29.11: прочитаний лист пуш не відкриває вдруге
    if (id === "moment") { const DY = window.ORDO_DAY; return DY && DY.playMomentId ? DY.playMomentId(text) : null; }
    if (id === "supreme" && mode === "legend") return morningSupreme();
    if (id === "xfer") { const T = window.ORDO_TREASURY; return T && T.xfer ? T.xfer(text) : null; }     // миттєва вість про переказ
    /* Інтендант і Каллі (вісті глашатая, напр. зі Трюму): сказав — і зала зачиняється; раніше такий виклик мовчки губився */
    if (id === "chronicler") {          // 30.11.2026: Каллі — власне меню (розділи життя, архів слів)
      const C = D().CHRONICLER || {}; stage(id); if (text && (await say(text)) === "closed") return;
      for (;;) { const o = (lifeNext(C) ? [["life", (C.menu || {}).life || "Розкажи про себе"]] : []).concat(hasArch("chronicler") ? [["arch", "Наш журнал розмов"]] : []).concat([["bye", "Дякую, Каллі"]]);
        if (o.length === 1) { close(); return; }
        const i = await ask("Ще щось для журналу?", o.map((x) => x[1]), "hall__acts--list"); if (i === "closed") return;
        if (o[i][0] === "life") { if (await coldRefuse("chronicler")) continue; if (!(await lifeTalk(C))) return; stage(id); continue; }
        if (o[i][0] === "arch") { if (!(await archiveMenu("chronicler"))) return; stage(id); continue; }
        close(); return; } }
    if (id === "seneschal") { stage(alive(id)); if (text && (await say(text)) === "closed") return; close(); return; }
    const K = D().KEEPERS || {}; if (!K[id]) return;
    const v = (D().VOWS || []).find((x) => x.id === id);
    if (v && lostAt(id)) { stage(alive(id), { title: `веде протокол «${v.name}»` }); if (text && (await say(text)) === "closed") return; return lostKeeper(id, v, K[id], !!text); }
    show(v ? { id, icon: v.icon } : SUPREME);
    if (text && (await say(text)) === "closed") return;
    if (v) return callKeeper(id);
    const tales = K.supreme.tales || [];
    for (;;) {
      /* 30.11.2026: цілі наступного місяця — коли власник сам скаже Командору (вміст ENTRY_EARLY) */
      const goalsK = (() => { const E = D().ENTRY_EARLY || {}, G = (() => { try { return JSON.parse(localStorage.getItem("ordo.goals") || "{}"); } catch (e) { return {}; } })();
        const td = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; })();
        return Object.keys(E).filter((x) => E[x] === true || (typeof E[x] === "string" && td >= E[x])).map((x) => x.split(":")).find(([kd, k]) => (kd === "m" || kd === "y") && !(((G[kd] || {})[k] || {}).items || []).length && k >= (kd === "y" ? td.slice(0, 4) : td.slice(0, 7))) || null; })();
      const MN = ["січень", "лютий", "березень", "квітень", "травень", "червень", "липень", "серпень", "вересень", "жовтень", "листопад", "грудень"];
      const o = (goalsK ? [["goals", goalsK[0] === "y" ? `Визначити цілі на ${goalsK[1]} рік` : `Визначити цілі на ${MN[+goalsK[1].slice(5) - 1]}`]] : []).concat([["chat", "Поговорімо, Командоре"]]).concat(lifeNext(K.supreme) ? [["life", (K.supreme.menu || {}).life || "Розкажіть про себе"]] : []).concat(hasArch("supreme") ? [["arch", "Що ви мені казали"]] : []).concat([["hard", "Мені важко — тривожний протокол"], ["bye", "Дякую, Командоре"]]);
      const i = await ask(pick(MENU_Q), o.map((x) => x[1]), o.length > 2 ? "hall__acts--list" : "hall__acts--row");
      if (i === "closed") return;
      if (o[i][0] === "life") { if (await coldRefuse("supreme")) continue; if (!(await lifeTalk(K.supreme))) return; show(SUPREME); continue; }
      if (o[i][0] === "chat") { o[i][0] = tales.length && Math.random() < 0.5 ? "tale" : "word"; }
      if (o[i][0] === "word") { const L = K.supreme.lines || []; if (L.length && (await say(fresh("keeper.supreme", L, 6).v)) === "closed") return; continue; }
      if (o[i][0] === "hard") { close(); setTimeout(() => panic(), 450); return; }
      if (o[i][0] === "goals") { try { localStorage.setItem("ordo.k.entryGo", JSON.stringify(Date.now())); localStorage.removeItem("ordo.k.entryAsk"); } catch (e) {} close(); setTimeout(() => document.dispatchEvent(new Event("visibilitychange")), 600); return; }
      if (o[i][0] === "tale") { if (!(await runDialog(fresh("tale.supreme", tales, 4).v))) return; continue; }
      if (o[i][0] === "arch") { if (!(await archiveMenu("supreme"))) return; show(SUPREME); continue; }
      close(); return;
    }
  }

  /* ранок: легендарна поява Командора (діалог з варіантами) */
  async function morningSupreme() {
    const M = D().SUPREME_MORNING; if (!M) return;
    show(SUPREME);
    const dlg = fresh("morning", M, 4);
    if (dlg) await runDialog(dlg.v);
    if (isOpen()) close();
  }

  /* сцена для інших модулів (День, квести): офіцер за id, далі say / ask / runDialog */
  /* 3.12.2026: зручні ключі екіпажу для сцен писаря (who: "kofi", "marta"… — те саме, що офіцер протоколу) */
  const CREW_HALL = { sol: "supreme", kofi: "sobriety", hiro: "gambling", marta: "nicotine", viss: "dignity", mateus: "treasury", kalli: "chronicler" };
  const stageOf = (id) => { const v = (D().VOWS || []).find((x) => x.id === id); return id === "supreme" ? SUPREME : id === "chronicler" ? Object.assign({ id: "chronicler", head: "hood" }, D().CHRONICLER || {}) : v ? { id, icon: v.icon } : SUPREME; };
  function stage(id, extra) { show(Object.assign({}, stageWho(id), extra || {})); }
  function stageWho(id) {
    const v = (D().VOWS || []).find((x) => x.id === id);
    const who = id === "seneschal" ? Object.assign({ id: "seneschal", head: "plume" }, D().SENESCHAL || {})
      : id === "chronicler" ? Object.assign({ id: "chronicler", head: "hood" }, D().CHRONICLER || {})
      : id === "narrator" ? Object.assign({ id: "narrator", head: "hood" }, (D().KEEPERS || {}).narrator || {})
      : String(id || "").startsWith("g:") && (D().GUESTS || {})[id.slice(2)] ? Object.assign({ id, head: "hood" }, D().GUESTS[id.slice(2)])     // 3.12.2026: гості «Сталої» — власний портрет
      : CREW_HALL[id] ? stageOf(CREW_HALL[id])
      : v ? { id, icon: v.icon } : SUPREME;
    return Object.assign({}, who);
  }
  const choose = (text, options, cls) => ask(text, options, cls || (options.length > 2 ? "hall__acts--list" : "hall__acts--row"));

  /* 30.11.2026: тап по символу — розмова з Командором (вість, якщо є, або її слово; далі меню) */
  async function commander() { const DY = window.ORDO_DAY, n = DY && DY.newsFor ? DY.newsFor("supreme") : null, K = D().KEEPERS || {};
    if (n) { DY.heard("supreme"); show(SUPREME); if ((await say(n.t)) === "closed") return; if (n.n && n.n.length && !(await runDialog({ n: n.n }))) return; return summon("supreme"); }
    const L = (K.supreme && K.supreme.lines) || []; return summon("supreme", moodLead("supreme") || (L.length ? fresh("keeper.supreme", L, 6).v : "Я на містку, пілоте. Про що поговоримо?")); }
  /* 23.12.2026: обличчя за ставленням — FACES (content/mood.js) каже, які варіанти намальовано: "engineer-cold" → art/s/engineer-cold.webp.
     Портрет скрізь береться з K.art, тож підміна — в одному місці: «прохолодно» й «холодно» → -cold, «тепло» й «близький» → -warm, «рівно» чи нема файла — базовий */
  function faces() {
    const have = new Set(D().FACES || []); if (!have.size) return;
    const face = (id, base) => { const r = relOf(id), m = r && ({ cold: "cold", cool: "cold", warm: "warm", close: "warm" })[r.cls], n = m && String(base).replace(/^.*\/|\.webp$/g, "") + "-" + m; return n && have.has(n) ? `art/s/${n}.webp` : base; };
    const put = (o, id) => { if (!o || !o.art || (Object.getOwnPropertyDescriptor(o, "art") || {}).get) return; let base = o.art; Object.defineProperty(o, "art", { enumerable: true, configurable: true, get: () => face(id, base), set: (v) => { base = v; } }); };
    Object.entries(D().KEEPERS || {}).forEach(([id, k]) => put(k, id)); put(D().CHRONICLER, "chronicler"); put(D().SENESCHAL, "seneschal");
  }
  window.ORDO_CREW.faces = faces;                                        // кличе app.js на старті, щойно вміст розшифровано
  window.ORDO_HALL = { commander, stage, chapter, say, choose, runDialog, figure, panic, callKeeper, fall, morningSupreme, council, verdict, summon, letter, card, isOpen, close, fresh, gainAt };
})();
