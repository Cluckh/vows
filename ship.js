/* ============================================================================
   «СТАЛА» У 3D — прототип (23.12.2026): вісім відсіків корабля = вісім протоколів.
   Стан читається з тих самих даних, що й застосунок (localStorage, правила — rules.js); сюди нічого не пишеться.
     стрік      — скільки ілюмінаторів світиться (1 доба — кілька, 90 — усі, 365 — золота обшивка)
     зрив нині  — відсік темний, пробоїна, іскри, пара, уламки
     вікно нині — відсік у паморозі
     Імпульс    — довжина й колір струменів двигунів
   Батарея: 30 кадрів, після 20 с спокою — 15, схований екран — нічого; тіні й планета рахуються один раз.
   Three.js — three.min.js (лише потрібне, збірка esbuild; r188).
   ========================================================================== */
import * as T from "./three.min.js";

const R = window.ORDO_RULES, $ = (id) => document.getElementById(id), V3 = (x, y, z) => new T.Vector3(x, y, z);
const LS = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
let seed = 7; const rnd = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const x = seed / 2147483647; return b == null ? x * a : a + x * (b - a); };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t;

/* ---------------------------------------------------------------- дані --- */
async function vows() {                                                     // назви протоколів — із зашифрованого вмісту, ключем цього пристрою
  try {
    const key = LS("ordo.k.content", null); if (!key) return null;
    const un = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)), box = await (await fetch("vault.json", { cache: "no-cache" })).json();
    const k = await crypto.subtle.importKey("raw", un(key), "AES-GCM", false, ["decrypt"]);
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: un(box.iv) }, k, un(box.ct));
    const txt = box.z === "gzip" ? await new Response(new Blob([pt]).stream().pipeThrough(new DecompressionStream("gzip"))).text() : new TextDecoder().decode(pt);
    return JSON.parse(txt).VOWS;
  } catch (e) { return null; }
}
const DEMO = [["goblet", 420], ["dice", 34], ["smoke", 12], ["force", 61], ["chest", 5], ["seal", 90], ["lily", 0], ["feast", 2]];
function state(V) {
  if (!V) return { demo: true, power: 24, mods: DEMO.map(([icon, days], i) => ({ id: "d" + i, name: `Відсік ${i + 1}`, icon, days, lost: !days, ice: false })) };
  const n = new Date(), today = `${n.getFullYear()}-${R.p2(n.getMonth() + 1)}-${R.p2(n.getDate())}`, gone = new Set(LS("ordo.logdel", []) || []);
  const LOG = (LS("ordo.log", []) || []).filter((e) => e && !gone.has([e.k, e.v, e.d, e.ts, e.gid || ""].join("|"))), ST = LS("ordo.starts", {}) || {};
  const on = (k, v) => LOG.some((e) => e.k === k && e.v === v.id && e.d === today);
  const mods = V.slice(0, 8).map((v) => ({ id: v.id, name: v.name, icon: v.icon, days: R.streak(LOG, v, ST[v.id] || v.start, today), lost: on("breach", v), ice: on("mark", v) }));
  /* Імпульс — як у day.js valorMap, без бонусів обладнання */
  const S = Object.assign({ tasks: {}, log: {}, loh: {} }, LS("ordo.day", {})), bad = R.moveIdx(S, R.MOVE_FREE).bad, br = new Set(LOG.filter((e) => e.k === "breach").map((e) => e.d)); let power = 0;
  const perfect = (k) => { if (bad[k]) return false; const s = R.items(S, k).map(({ t, r }) => R.stOf(S, t, r, k, today)).filter((x) => x !== "moved" && x !== "cancel"); return s.length >= 3 && s.every((x) => x === "done"); };
  for (let k = "2026-11-21"; k < today; k = R.add(k, 1)) { if (br.has(k)) power = 0; else if (S.loh && S.loh[k]) continue; else power = perfect(k) ? Math.min(80, power + 1) : Math.max(0, power - 10); }
  const app = new URLSearchParams(location.search).get("i"); if (app != null && app !== "" && isFinite(app)) power = clamp(+app, 0, 90);          // з застосунку приходить точне число (з бонусами обладнання)
  return { mods, power, demo: false };
}
const health = (m) => m.lost ? 0 : clamp(0.16 + 0.84 * Math.log(1 + m.days) / Math.log(91));

/* ---------------------------------------------------------------- сцена --- */
let ren, scene, cam, ship, env;
const cv = $("c"), LIGHT = V3(-9, 13, 11);
function canvas(w, h, f) { const c = document.createElement("canvas"); c.width = w; c.height = h; f(c.getContext("2d"), w, h); return c; }
function tex(c, srgb, rep) { const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; return t; }

/* обшивка: панелі різного тону, шви, заклепки, патьоки — одна текстура на весь корпус */
function hullMaps() {
  const N = 1024, P = [];
  (function cut(x, y, w, h, d) { if (d > 0 && (w > 90 || h > 90) && rnd() > 0.08) { if (w > h * rnd(0.7, 1.3)) { const a = Math.round(w * rnd(0.3, 0.7) / 8) * 8; cut(x, y, a, h, d - 1); cut(x + a, y, w - a, h, d - 1); } else { const a = Math.round(h * rnd(0.3, 0.7) / 8) * 8; cut(x, y, w, a, d - 1); cut(x, y + a, w, h - a, d - 1); } } else P.push([x, y, w, h, rnd()]); })(0, 0, N, N, 7);
  const col = canvas(N, N, (g) => {
    P.forEach(([x, y, w, h, r]) => { const l = 150 + r * 62 - (r > 0.93 ? 70 : 0); g.fillStyle = `rgb(${l * 0.95},${l * 0.99},${l * 1.05})`; g.fillRect(x, y, w, h); });
    for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(${rnd() > 0.5 ? "255,255,255" : "0,0,0"},${rnd(0.05)})`; g.fillRect(rnd(N), rnd(N), rnd(1, 50), rnd(1, 3)); }
    P.forEach(([x, y, w, h, r]) => { g.strokeStyle = "rgba(8,12,20,.75)"; g.lineWidth = 2.5; g.strokeRect(x, y, w, h); g.fillStyle = "rgba(255,255,255,.1)"; g.fillRect(x + 2, y + 2, w - 4, 1.5);
      if (r < 0.16) { const s = g.createLinearGradient(0, y, 0, y + h); s.addColorStop(0, "rgba(20,14,8,.45)"); s.addColorStop(1, "rgba(20,14,8,0)"); g.fillStyle = s; g.fillRect(x + w * 0.2, y, w * 0.18, h); } });
  });
  const bmp = canvas(N, N, (g) => { P.forEach(([x, y, w, h, r]) => { const l = 120 + r * 60; g.fillStyle = `rgb(${l},${l},${l})`; g.fillRect(x, y, w, h); });
    P.forEach(([x, y, w, h]) => { g.strokeStyle = "#000"; g.lineWidth = 4; g.strokeRect(x, y, w, h); g.fillStyle = "#fff"; if (w > 60 && h > 60) for (let a = 12; a < w - 8; a += 26) { g.fillRect(x + a, y + 8, 3, 3); g.fillRect(x + a, y + h - 11, 3, 3); } }); });
  return { map: tex(col, true, true), bump: tex(bmp, false, true) };
}
/* рівна густина текстури на будь-якій формі: UV за головною віссю кожної грані */
function box(geo, s = 0.16) {
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, uv = new Float32Array(p.count * 2), a = V3(), b = V3(), c = V3(), n = V3(), o1 = rnd(), o2 = rnd();
  for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2); n.copy(b).sub(a).cross(c.clone().sub(a)); const x = Math.abs(n.x), y = Math.abs(n.y), z = Math.abs(n.z);
    [a, b, c].forEach((v, j) => { uv[(i + j) * 2] = (x > y && x > z ? v.z : v.x) * s + o1; uv[(i + j) * 2 + 1] = (y >= x && y >= z ? v.z : v.y) * s + o2; }); }
  g.setAttribute("uv", new T.BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { g.applyMatrix4(new T.Matrix4().compose(V3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), V3(1, 1, 1))); return g; };
const B = (w, h, d, x, y, z, rx, ry, rz) => box(at(new T.BoxGeometry(w, h, d), x, y, z, rx, ry, rz));
/* тіло обертання вздовж осі X: точки [x, радіус] */
const lathe = (pts, seg = 8, turn = Math.PI / 8) => { const g = new T.LatheGeometry(pts.map(([x, r]) => new T.Vector2(r, x)), seg); g.rotateY(turn); g.rotateZ(-Math.PI / 2); return g; };
const L8 = (pts, x, y, z, seg, turn) => box(at(lathe(pts, seg, turn), x, y, z));
const glowTex = () => tex(canvas(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.18, "rgba(255,255,255,.5)"); r.addColorStop(0.45, "rgba(255,255,255,.13)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); }));

const NOISE = `float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n3(p);p=p*2.03+7.1;a*=.5;}return s;}`;
/* намалювати шейдер у текстуру один раз — далі це звичайна картинка */
function bake(w, h, frag) {
  const rt = new T.WebGLRenderTarget(w, h, { minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, depthBuffer: false }); rt.texture.wrapS = T.RepeatWrapping;
  const s = new T.Scene(), q = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ vertexShader: "varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: "varying vec2 u;" + NOISE + frag, depthTest: false }));
  s.add(q); ren.setRenderTarget(rt); ren.render(s, new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)); ren.setRenderTarget(null); q.material.dispose(); return rt.texture;
}
const DIR = "float a=u.x*6.2831853,b=(u.y-.5)*3.1415927;vec3 d=vec3(cos(b)*cos(a),sin(b),cos(b)*sin(a));";

function sky() {
  const g = new T.Mesh(new T.SphereGeometry(400, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false,
    vertexShader: "varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: "uniform sampler2D m;varying vec2 u;void main(){gl_FragColor=vec4(texture2D(m,u).rgb,1.);}",
    uniforms: { m: { value: bake(2048, 1024, `void main(){${DIR} float band=exp(-pow((d.y*.72+d.x*.5-d.z*.28)*2.6,2.)); float c=fbm(d*2.4+3.), f=fbm(d*7.+c*2.); float dust=smoothstep(.42,.75,fbm(d*5.+11.));
      vec3 col=vec3(.0012,.002,.0055)+vec3(.004,.012,.026)*pow(c,3.)*2.2+band*(vec3(.03,.05,.095)*pow(f,3.)*2.4+vec3(.1,.05,.03)*pow(f,5.)*2.6)*(1.-dust*.85); gl_FragColor=vec4(pow(col,vec3(.4545)),1.);}`) } } }));
  scene.add(g);
  const N = 5200, p = new Float32Array(N * 3), c = new Float32Array(N * 3), z = new Float32Array(N), v = V3(), k = new T.Color();
  for (let i = 0; i < N; i++) { v.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(); if (i % 2) { const b = v.y * 0.72 + v.x * 0.5 - v.z * 0.28; v.addScaledVector(V3(0.5, 0.72, -0.28), -b * 0.85).normalize(); } v.multiplyScalar(380); v.toArray(p, i * 3);
    const m = Math.pow(rnd(), 7); k.setHSL(rnd() > 0.7 ? 0.08 : 0.58, 0.5, 0.75).multiplyScalar(0.34 + m * 1.6).toArray(c, i * 3); z[i] = 1.1 + m * 3.6; }
  const G = new T.BufferGeometry(); G.setAttribute("position", new T.BufferAttribute(p, 3)); G.setAttribute("color", new T.BufferAttribute(c, 3)); G.setAttribute("z", new T.BufferAttribute(z, 1));
  scene.add(new T.Points(G, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { d: { value: ren.getPixelRatio() } },
    vertexShader: "attribute vec3 color;attribute float z;varying vec3 c;uniform float d;void main(){c=color;gl_PointSize=z*d;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: "varying vec3 c;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*smoothstep(1.,.1,r),1.);}" })));
}
/* Земля: материки, хмари, міста на нічному боці, атмосфера */
let planet;
function earth() {
  const day = bake(2048, 1024, `void main(){${DIR} float l=fbm(d*1.9+vec3(4.2,1.,2.)); float land=smoothstep(.5,.53,l+.06*fbm(d*14.)); float dry=fbm(d*4.+20.);
    vec3 sea=mix(vec3(.006,.03,.085),vec3(.012,.09,.16),smoothstep(.38,.5,l)); vec3 gr=mix(vec3(.05,.085,.035),vec3(.24,.17,.095),smoothstep(.38,.62,dry)); gr*=.65+.7*fbm(d*22.); vec3 c=mix(sea,gr,land); c=mix(c,vec3(.75,.8,.86),smoothstep(.8,.93,abs(d.y)+.12*fbm(d*6.)));
    vec3 q=d*3.1+.9*vec3(fbm(d*2.2+5.),fbm(d*2.6+9.),0.); float cl=smoothstep(.52,.8,fbm(q*vec3(1.,2.1,1.))); c=mix(c,vec3(.83,.88,.94),cl*.93);
    float city=land*(1.-cl)*smoothstep(.62,.8,fbm(d*34.))*smoothstep(.5,.6,fbm(d*6.+2.)); gl_FragColor=vec4(pow(c,vec3(.4545)),city);}`);
  const sun = LIGHT.clone().normalize();
  planet = new T.Group();
  const mat = new T.ShaderMaterial({ uniforms: { m: { value: day }, s: { value: sun } }, vertexShader: "varying vec2 u;varying vec3 n,w;void main(){u=uv;n=normalize(mat3(modelMatrix)*normal);vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}",
    fragmentShader: `uniform sampler2D m;uniform vec3 s;varying vec2 u;varying vec3 n,w;void main(){vec4 t=texture2D(m,u);vec3 c=t.rgb*t.rgb;vec3 N=normalize(n),v=normalize(cameraPosition-w);float l=dot(N,s),d=smoothstep(-.12,.55,l);float f=pow(1.-max(dot(N,v),0.),2.6);
      vec3 o=c*d*1.05+vec3(1.,.62,.28)*t.a*(1.-smoothstep(-.1,.12,l))*.75+vec3(.14,.38,.9)*f*(.1+d*.7)+vec3(.9,.36,.12)*f*smoothstep(.16,0.,abs(l))*.35;gl_FragColor=vec4(pow(o,vec3(.4545)),1.);}` });
  const ball = new T.Mesh(new T.SphereGeometry(60, 96, 64), mat); planet.add(ball); planet.ball = ball;
  planet.add(new T.Mesh(new T.SphereGeometry(61.9, 96, 48), new T.ShaderMaterial({ side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { s: { value: sun } },
    vertexShader: "varying vec3 n,w;void main(){n=normalize(mat3(modelMatrix)*normal);vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}",
    fragmentShader: "uniform vec3 s;varying vec3 n,w;void main(){vec3 v=normalize(w-cameraPosition);float k=pow(clamp(dot(normalize(n),v)*3.4,0.,1.),2.4);float d=smoothstep(-.25,.5,dot(normalize(n),s));gl_FragColor=vec4(vec3(.2,.5,1.)*k*(.1+d),1.);}" })));
  scene.add(planet);
}

/* ---------------------------------------------------------------- корабель --- */
const ST = [4.0, 1.35, -1.3, -3.95], RAD = 0.98, OUT = 1.62, mods = [];
let hullMat, darkMat, glow, engines = [], nav = [], sparks, rocks, lamps = [];
const PW = 0.115, PH = 0.15;
const slot = (i) => ({ x: ST[i >> 1], y: i % 2 ? -OUT : OUT });
function buildShip() {
  const H = hullMaps(); glow = glowTex();
  hullMat = new T.MeshStandardMaterial({ map: H.map, bumpMap: H.bump, bumpScale: 1.6, color: 0x8d98a8, metalness: 0.62, roughness: 0.5, envMapIntensity: 0.9 });
  darkMat = new T.MeshStandardMaterial({ map: H.map, bumpMap: H.bump, bumpScale: 2, color: 0x39414e, metalness: 0.72, roughness: 0.55, envMapIntensity: 0.8 });
  ship = new T.Group(); scene.add(ship);
  const A = [], D = [], add = (l, m) => { const x = new T.Mesh(T.mergeGeometries(l), m); x.castShadow = x.receiveShadow = true; ship.add(x); return x; };
  /* хребет: труба, лонжерони, шпангоути */
  D.push(L8([[-5.6, 0], [-5.6, 0.46], [5.6, 0.46], [5.6, 0]], 0, 0, 0));
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2; A.push(B(11, 0.09, 0.09, 0, Math.sin(a) * 0.72, Math.cos(a) * 0.72, a)); }
  for (let x = -5.4; x <= 5.4; x += 0.6) A.push(L8([[-0.04, 0.44], [-0.04, 0.8], [0.04, 0.8], [0.04, 0.44]], x, 0, 0));
  for (let i = 0; i < 90; i++) { const a = rnd(6.28), x = rnd(-5.2, 5.2); D.push(B(rnd(0.12, 0.5), rnd(0.08, 0.2), rnd(0.08, 0.24), x, Math.sin(a) * 0.55, Math.cos(a) * 0.55, -a)); }
  /* ніс: місток */
  A.push(L8([[5.5, 0.5], [5.7, 0.98], [6.5, 1.16], [7.5, 1.1], [8.3, 0.86], [8.95, 0.5], [9.2, 0.18], [9.22, 0]], 0, 0, 0, 12, 0));
  D.push(L8([[5.35, 0.4], [5.35, 0.86], [5.62, 0.9], [5.62, 0.4]], 0, 0, 0, 12, 0), L8([[6.55, 1.13], [6.62, 1.2], [6.86, 1.2], [6.93, 1.12]], 0, 0, 0, 12, 0));
  A.push(B(1.7, 0.36, 0.9, 6.6, 1.16, 0), B(0.9, 0.28, 0.6, 6.3, 1.44, 0)); D.push(B(0.05, 1.3, 0.05, 6.1, 2.1, 0), B(0.05, 0.8, 0.05, 6.35, 1.9, 0.18), B(1.5, 0.05, 0.05, 9.7, 0, 0), B(0.12, 0.12, 0.12, 10.45, 0, 0), B(0.9, 0.26, 0.7, 6.9, -1.16, 0));
  /* тарілка звʼязку */
  A.push(box(at(new T.LatheGeometry([[0, 0], [0.3, 0.05], [0.58, 0.2], [0.72, 0.4]].map(([r, y]) => new T.Vector2(r, y)), 20), 5.25, 0.2, 1.55, 1.05, 0.5, 0))); D.push(B(0.07, 0.07, 1.1, 5.25, 0.1, 1.05), B(0.05, 0.62, 0.05, 5.33, 0.46, 1.82, 1.05, 0.5, 0));
  /* корма: баки, рама, двигуни, радіатори */
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, y = Math.sin(a) * 1.02, z = Math.cos(a) * 1.02; A.push(L8([[-7.5, 0], [-7.45, 0.34], [-7.2, 0.6], [-6.9, 0.7], [-6.1, 0.7], [-5.8, 0.6], [-5.55, 0.34], [-5.5, 0]], 0, y, z, 16, 0)); [-7.0, -6.5, -6.0].forEach((x) => D.push(L8([[-0.05, 0.68], [-0.05, 0.75], [0.05, 0.75], [0.05, 0.68]], x, y, z, 16, 0))); }
  D.push(L8([[-7.95, 0], [-7.95, 1.5], [-7.8, 1.78], [-7.55, 1.78], [-7.45, 1.5], [-7.45, 0]], 0, 0, 0), L8([[-7.8, 0], [-7.8, 0.4], [-5, 0.4], [-5, 0]], 0, 0, 0));
  [[0.86, 0], [-0.5, 0.86], [-0.5, -0.86]].forEach(([y, z]) => { D.push(L8([[-9.15, 0.74], [-8.95, 0.7], [-8.55, 0.56], [-8.2, 0.34], [-7.9, 0.3], [-7.9, 0.24], [-8.2, 0.28], [-8.55, 0.5], [-9.15, 0.69], [-9.15, 0.74]], 0, y, z, 20, 0)); A.push(L8([[-8.3, 0.36], [-8.3, 0.44], [-8.12, 0.44], [-8.12, 0.36]], 0, y, z, 20, 0)); engines.push({ y, z }); });
  for (const s of [-1, 1]) { D.push(B(2.1, 0.06, 2.9, -5.1, 0, s * 2.75)); A.push(B(2.3, 0.12, 0.1, -5.1, 0, s * 1.3), B(2.3, 0.1, 0.08, -5.1, 0, s * 4.2), B(0.14, 0.14, 0.9, -5.1, 0, s * 0.9)); for (let i = 0; i < 9; i++) A.push(B(0.035, 0.1, 2.8, -6.05 + i * 0.238, 0, s * 2.75)); }
  /* пілони відсіків */
  for (let i = 0; i < 8; i++) { const { x, y } = slot(i), s = Math.sign(y); D.push(B(0.9, 0.55, 0.62, x, s * 0.68, 0), B(0.16, 0.6, 1.0, x - 0.62, s * 0.66, 0), B(0.16, 0.6, 1.0, x + 0.62, s * 0.66, 0)); }
  add(A, hullMat); add(D, darkMat);

  /* радіатори жевріють */
  const heat = new T.MeshBasicMaterial({ color: 0x0a2c46, transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false });
  for (const s of [-1, 1]) for (const f of [-1, 1]) { const p = new T.Mesh(new T.PlaneGeometry(2.05, 2.8), heat); p.rotation.x = -f * Math.PI / 2; p.position.set(-5.1, f * 0.036, s * 2.75); ship.add(p); }

  /* вісім відсіків: одна форма, свій стан */
  const body = [L8([[-1.16, 0], [-1.16, 0.62], [-0.98, 0.9], [-0.86, RAD], [0.86, RAD], [0.98, 0.9], [1.16, 0.62], [1.16, 0]], 0, 0, 0)], trim = [];
  [-0.84, -0.3, 0.3, 0.84].forEach((x) => trim.push(L8([[-0.045, 0.94], [-0.045, 1.035], [0.045, 1.035], [0.045, 0.94]], x, 0, 0)));
  for (const s of [-1, 1]) trim.push(L8([[s * 1.16 - 0.06, 0.2], [s * 1.16 - 0.06, 0.46], [s * 1.16 + 0.06, 0.46], [s * 1.16 + 0.06, 0.2]], 0, 0, 0, 12));
  const roof = []; for (let i = 0; i < 16; i++) roof.push(B(rnd(0.14, 0.5), rnd(0.06, 0.18), rnd(0.12, 0.36), rnd(-0.7, 0.7), 0.93, rnd(-0.26, 0.26))); roof.push(B(1.5, 0.05, 0.05, 0, 0.98, 0.32), B(1.5, 0.05, 0.05, 0, 0.98, -0.32));
  const Gb = T.mergeGeometries(body.concat(roof)), Gt = T.mergeGeometries(trim), Gw = new T.PlaneGeometry(PW, PH), pick = new T.BoxGeometry(2.5, 2.1, 2.1), face = RAD * Math.cos(Math.PI / 8);
  /* місця ілюмінаторів: дві бічні грані та скоси, по обидва боки від знака */
  const W = []; for (const s of [-1, 1]) { for (const row of [-0.2, 0, 0.2]) for (let j = 0; j < 9; j++) { const x = -0.74 + j * 0.185; if (Math.abs(x) < 0.29 || Math.abs(Math.abs(x) - 0.3) < 0.02) continue; W.push({ x, y: row, z: s * (face + 0.004), rx: 0, ry: s > 0 ? 0 : Math.PI }); }
    for (const q of [-1, 1]) for (let j = 0; j < 8; j++) { const x = -0.74 + j * 0.2114, a = q * Math.PI / 4; if (Math.abs(Math.abs(x) - 0.3) < 0.08) continue; W.push({ x, y: Math.sin(a) * (face + 0.004), z: s * Math.cos(a) * (face + 0.004), rx: -a * s, ry: s > 0 ? 0 : Math.PI, up: q }); } }
  for (let i = 0; i < 8; i++) {
    const { x, y } = slot(i), g = new T.Group(); g.position.set(x, y, 0); if (y < 0) g.rotation.x = Math.PI; ship.add(g);
    const bm = hullMat.clone(), tm = darkMat.clone(), b = new T.Mesh(Gb, bm), t = new T.Mesh(Gt, tm); b.castShadow = b.receiveShadow = t.castShadow = t.receiveShadow = true; g.add(b, t);
    const win = new T.InstancedMesh(Gw, new T.MeshBasicMaterial({ toneMapped: false }), W.length), M = new T.Matrix4(), Q = new T.Quaternion();
    W.forEach((w, j) => { Q.setFromEuler(new T.Euler(w.rx, 0, 0)).multiply(new T.Quaternion().setFromEuler(new T.Euler(0, w.ry, 0))); M.compose(V3(w.x, w.y, w.z), Q, V3(1, 1, 1)); win.setMatrixAt(j, M); win.setColorAt(j, new T.Color(0)); }); g.add(win);
    const signs = [-1, 1].map((s) => { const m = new T.Mesh(new T.PlaneGeometry(0.5, 0.5), new T.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false })); m.position.z = s * (face + 0.012); m.rotation.y = s > 0 ? 0 : Math.PI; if (y < 0) m.rotation.z = Math.PI; g.add(m); return m; });
    const halo = [-1, 1].map((s) => { const m = new T.Sprite(new T.SpriteMaterial({ map: glow, blending: T.AdditiveBlending, depthWrite: false, transparent: true })); m.scale.set(4.2, 2.6, 1); m.position.z = s * 1.25; g.add(m); return m; });
    const crack = [-1, 1].map((s) => { const m = new T.Mesh(new T.PlaneGeometry(1.25, 0.95), new T.MeshBasicMaterial({ map: crackTex(i * 2 + s), transparent: true, depthWrite: false, toneMapped: false })); m.position.set(0.12, 0, s * (face + 0.02)); m.rotation.y = s > 0 ? 0 : Math.PI; g.add(m); return m; });
    const steam = [0, 1, 2, 3, 4].map((j) => { const m = new T.Sprite(new T.SpriteMaterial({ map: glow, color: 0x9fb4c8, depthWrite: false, transparent: true, opacity: 0 })); m.userData.o = j / 5; m.userData.s = j % 2 ? 1 : -1; g.add(m); return m; });
    const hit = new T.Mesh(pick, new T.MeshBasicMaterial({ visible: false })); hit.userData.i = i; g.add(hit);
    mods.push({ g, bm, tm, win, W, signs, halo, crack, steam, hit, h: 0, seedW: W.map(() => rnd()) });
  }
  /* місток світиться завжди: поки є кому тримати курс */
  const bw = new T.InstancedMesh(new T.PlaneGeometry(0.24, 0.13), new T.MeshBasicMaterial({ color: 0xffe2b0, toneMapped: false }), 22), M = new T.Matrix4(); let n = 0;
  for (let j = 0; j < 11; j++) { const a = -1.15 + j * 0.23; for (const [x, r, tilt] of [[8.02, 0.985, 0.31], [7.0, 1.15, 0.06]]) { const m = new T.Matrix4().makeRotationX(-a + Math.PI / 2 * 0).multiply(new T.Matrix4().makeTranslation(x, r + 0.012, 0)).multiply(new T.Matrix4().makeRotationZ(-tilt)).multiply(new T.Matrix4().makeRotationX(-Math.PI / 2)); bw.setMatrixAt(n++, m); } } ship.add(bw);
  /* двигуни */
  engines.forEach((e) => {
    e.disc = new T.Mesh(new T.CylinderGeometry(0.6, 0.6, 0.02, 24), new T.MeshBasicMaterial({ toneMapped: false })); e.disc.rotation.z = Math.PI / 2; e.disc.position.set(-8.86, e.y, e.z);
    e.jet = new T.Mesh(new T.CylinderGeometry(0.62, 0.12, 1, 24, 12, true).translate(0, -0.5, 0).rotateZ(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, uniforms: { t: { value: 0 }, p: { value: 0 } },
      vertexShader: "varying vec2 u;varying vec3 n,v;void main(){u=uv;n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}",
      fragmentShader: "varying vec2 u;varying vec3 n,v;uniform float t,p;void main(){float k=u.y;float e=pow(abs(dot(n,v)),1.4);float b=.86+.14*sin(k*46.-t*30.);vec3 c=mix(vec3(.12,.42,1.),vec3(.75,.95,1.),k*k);gl_FragColor=vec4(c*pow(k,1.7)*e*b*(.35+p*1.1),1.);}" }));
    e.jet.position.set(-9.05, e.y, e.z); e.halo = new T.Sprite(new T.SpriteMaterial({ map: glow, color: 0x4da3ff, blending: T.AdditiveBlending, depthWrite: false, transparent: true })); e.halo.position.set(-9.3, e.y, e.z); ship.add(e.disc, e.jet, e.halo);
  });
  /* ходові вогні */
  [[10.45, 0, 0, 0xffffff], [6.1, 2.78, 0, 0xffffff], [-5.1, 0, 4.3, 0x46ff9a], [-5.1, 0, -4.3, 0xff4a4a]].forEach(([x, y, z, c], i) => { const s = new T.Sprite(new T.SpriteMaterial({ map: glow, color: c, blending: T.AdditiveBlending, depthWrite: false, transparent: true })); s.scale.setScalar(0.7); s.position.set(x, y, z); ship.add(s); nav.push({ s, o: i > 1 ? 0 : i * 0.5 }); });
  /* іскри, уламки, відблиски пробоїн */
  const K = 8 * 26, sg = new T.BufferGeometry(); sg.setAttribute("position", new T.BufferAttribute(new Float32Array(K * 3), 3).setUsage(T.DynamicDrawUsage)); sg.setAttribute("a", new T.BufferAttribute(new Float32Array(K), 1).setUsage(T.DynamicDrawUsage));
  sparks = new T.Points(sg, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { d: { value: ren.getPixelRatio() } }, vertexShader: "attribute float a;varying float f;uniform float d;void main(){f=a;vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=(a>0.?1.:0.)*d*62./-p.z*(.6+a);gl_Position=projectionMatrix*p;}",
    fragmentShader: "varying float f;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(mix(vec3(1.,.25,.05),vec3(1.,.9,.65),f)*smoothstep(1.,.0,r)*f*1.8,1.);}" })); sparks.frustumCulled = false; sparks.p = Array.from({ length: K }, () => ({ l: 0 })); ship.add(sparks);
  rocks = new T.InstancedMesh(new T.BoxGeometry(1, 1, 1), darkMat, 8 * 9); rocks.frustumCulled = false; rocks.d = Array.from({ length: 72 }, () => ({ v: V3(rnd(-1, 1), rnd(-0.5, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(1.3, 2.5)), s: V3(rnd(0.05, 0.24), rnd(0.02, 0.07), rnd(0.05, 0.2)), r: rnd(6), w: rnd(-0.5, 0.5) })); ship.add(rocks);
  for (let i = 0; i < 2; i++) { const l = new T.PointLight(0xff5a28, 0, 7, 1.6); ship.add(l); lamps.push(l); }
}
function crackTex(s) { const o = seed; seed = 991 + s * 77; const c = tex(canvas(256, 192, (g) => {
  const ray = [], N = 15; for (let i = 0; i < N; i++) { const a = i / N * 6.283, r = (i % 2 ? rnd(24, 42) : rnd(52, 92)); ray.push([128 + Math.cos(a) * r * 1.15, 96 + Math.sin(a) * r * 0.82]); }
  const soot = g.createRadialGradient(128, 96, 20, 128, 96, 126); soot.addColorStop(0, "rgba(0,0,0,.92)"); soot.addColorStop(0.55, "rgba(4,4,7,.6)"); soot.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = soot; g.fillRect(0, 0, 256, 192);
  const p = (k) => { g.beginPath(); ray.forEach(([x, y], i) => { const X = 128 + (x - 128) * k, Y = 96 + (y - 96) * k; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.closePath(); };
  p(0.74); g.fillStyle = "#020204"; g.fill(); g.shadowColor = "#ff5a1e"; g.shadowBlur = 16; g.strokeStyle = "#ff8a3c"; g.lineWidth = 2.6; g.stroke(); g.shadowBlur = 6; g.strokeStyle = "#ffd9a0"; g.lineWidth = 1; g.stroke();
  g.shadowBlur = 0; g.strokeStyle = "rgba(255,120,50,.5)"; g.lineWidth = 1.4; for (let i = 0; i < 6; i++) { const [x, y] = ray[(i * 5) % N]; g.beginPath(); g.moveTo(128 + (x - 128) * 0.7, 96 + (y - 96) * 0.7); g.lineTo(128 + (x - 128) * 1.05 + rnd(-9, 9), 96 + (y - 96) * 1.1 + rnd(-9, 9)); g.stroke(); }
}), true); seed = o; return c; }

/* ---------------------------------------------------------------- стан → вигляд --- */
let S, shown, power = 0, sel = -1, icons = {};
const WARM = new T.Color(1.5, 1.12, 0.68), COOL = new T.Color(0.62, 1.12, 1.5), OFF = new T.Color(0.012, 0.016, 0.026), ICE = new T.Color(0.9, 1.25, 1.5);
function iconTex(id, color) {                                                // знак протоколу — той самий SVG, що в застосунку
  const key = id + color; if (icons[key]) return icons[key];
  const c = canvas(192, 192, () => {}), t = icons[key] = tex(c, true), im = new Image(), sym = icons.src && icons.src.getElementById("i-" + id); if (!sym) return t;
  im.onload = () => { const g = c.getContext("2d"); g.shadowColor = color; g.shadowBlur = 14; g.drawImage(im, 24, 24, 144, 144); g.shadowBlur = 0; g.drawImage(im, 24, 24, 144, 144); t.needsUpdate = true; wake(); };
  im.src = "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="144" height="144" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" color="${color}">${sym.innerHTML}</svg>`); return t;
}
function paint(i, m) {
  const o = mods[i], h = health(m), gold = m.days >= 365 && !m.lost, c = new T.Color(); o.m = m; o.h = h;
  o.W.forEach((w, j) => { const lit = o.seedW[j] < h * 1.02; c.copy(lit ? (m.ice ? ICE : (j * 7 + i * 3) % 5 < 3 || gold ? WARM : COOL) : OFF); if (lit) c.multiplyScalar(0.62 + 0.38 * ((o.seedW[j] * 97) % 1)); o.win.setColorAt(j, c); }); o.win.instanceColor.needsUpdate = true;
  o.bm.color.set(m.lost ? 0x3a3f49 : m.ice ? 0xb9d6ec : gold ? 0xa89a86 : 0x8d98a8); o.bm.roughness = m.ice ? 0.28 : 0.5; o.tm.color.set(m.lost ? 0x15181e : m.ice ? 0x7fb0d6 : gold ? 0xd29a3e : 0x39414e); o.tm.roughness = gold ? 0.3 : 0.55; o.tm.metalness = gold ? 0.95 : 0.72;
  o.signs.forEach((s) => { s.material.map = iconTex(m.icon, gold ? "#ffdc9a" : m.ice ? "#e6f6ff" : "#a8dcff"); s.material.needsUpdate = true; s.visible = !m.lost; }); o.crack.forEach((x) => { x.visible = m.lost; }); o.steam.forEach((x) => { x.visible = m.lost; });
  o.halo.forEach((x) => { x.material.color.set(gold ? 0xffb45c : m.ice ? 0xbfe6ff : 0x5fb2ff); });
}
function apply(st) { shown = st; st.mods.forEach((m, i) => paint(i, m)); const L = st.mods.map((m, i) => (m.lost ? i : -1)).filter((i) => i >= 0); lamps.forEach((l, k) => { l.i = L[k] == null ? -1 : L[k]; if (l.i >= 0) { const { x, y } = slot(l.i); l.position.set(x + 0.1, y, 1.7); } else l.intensity = 0; });
  rocks.count = 0; const q = []; L.forEach((i) => { for (let j = 0; j < 9; j++) q.push([i, j]); }); rocks.q = q; rocks.count = q.length; list(); wake(); }
const dn = (n) => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? "доба" : a > 1 && a < 5 && !(b > 11 && b < 15) ? "доби" : "діб"; };
function say(m) { if (m.lost) return "Пробито сьогодні. Відсік без світла, завтра почне відновлюватись."; if (m.ice) return "Вікно: добу заморожено, стрік чекає."; if (m.days >= 365) return "Рік і більше: золота обшивка, відсік світиться повністю."; if (m.days >= 90) return "Усі ілюмінатори світяться.";
  if (m.days < 7) return "Відсік відновлюється: щодоби засвічуються нові ілюмінатори."; return `Світиться ${Math.round(health(m) * 100)} % ілюмінаторів, усі засвітяться на 90-ту добу.`; }
function list() {
  $("mods").innerHTML = shown.mods.map((m, i) => `<button type="button" data-i="${i}" class="${m.lost ? "is-lost" : m.days >= 365 ? "is-gold" : ""}${i === sel ? " is-on" : ""}" aria-label="${m.name}, ${m.days} ${dn(m.days)}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${((icons.src && icons.src.getElementById("i-" + m.icon)) || { innerHTML: "" }).innerHTML}</svg><span>${m.name}</span><i>${m.days}</i></button>`).join("");
  const w = $("who"), m = shown.mods[sel], ok = shown.mods.filter((x) => !x.lost).length; w.className = "who" + (m && m.lost ? " is-lost" : "");
  w.innerHTML = m ? `<b>${m.name}</b><strong>${m.days}<small>${dn(m.days)}</small></strong><span>${say(m)}</span>` : `<b>${ok === 8 ? "Усі відсіки цілі" : `${ok} з 8 відсіків цілі`}</b><strong>${shown.power}<small>Імпульс</small></strong><span>${S.demo ? "Показ без твоїх даних: відкрий сторінку там, де ввійшов у «Сталу»." : shown.power ? "Довжина струменів двигунів показує Імпульс. Торкнись відсіку, щоб підлетіти." : "Двигуни на холостому ходу, бо Імпульс нульовий. Торкнись відсіку, щоб підлетіти."}</span>`;
}

/* ---------------------------------------------------------------- камера --- */
const C = { az: 0, el: 0, d: 30, taz: 0, tel: 0, td: 30, p: V3(), tp: V3(), vaz: 0 }; let base, wide;
function frame() {
  const w = innerWidth, h = innerHeight; wide = w / h > 1; ren.setSize(w, h, false); cam.aspect = w / h; cam.fov = wide ? 30 : 38; 
  const left = w >= 900 ? 340 : 0, bottom = w >= 900 ? 0 : 190; cam.setViewOffset(w, h, -left / 2, bottom / 2, w, h); cam.updateProjectionMatrix();
  ship.rotation.z = wide ? 0.2 : 0.86; ship.updateMatrixWorld();
  const t = Math.tan(cam.fov * Math.PI / 360), W = wide ? 21.5 : 14.4, H = wide ? 9 : 16, d = Math.max(H / 2 / t / ((h - bottom) / h), W / 2 / t / cam.aspect / ((w - left) / w));
  base = { az: wide ? 0.5 : 0.42, el: wide ? 0.16 : 0.12, d }; planet.position.set(wide ? 26 : 14, wide ? -72 : -78, -58); planet.rotation.set(0.35, 3.4, 0.3); if (sel < 0) home(); else focus(sel); wake();
}
const home = () => { sel = -1; Object.assign(C, { taz: near(base.az), tel: base.el, td: base.d }); C.tp.set(0, 0, 0); if (shown) list(); wake(); };
const near = (a) => C.az + Math.atan2(Math.sin(a - C.az), Math.cos(a - C.az));
function focus(i) { sel = i; const p = mods[i].g.getWorldPosition(V3()); C.tp.copy(p); C.td = base.d * (wide ? 0.46 : 0.46); C.taz = near(0.32); C.tel = slot(i).y > 0 ? 0.26 : -0.2; list(); wake(); }
function place(dt) {
  const k = 1 - Math.exp(-dt * 4.2); if (Math.abs(C.vaz) > 1e-4) { C.taz += C.vaz * dt; C.vaz *= Math.exp(-dt * 2.6); }
  C.az = mix(C.az, C.taz, k); C.el = mix(C.el, C.tel, k); C.d = mix(C.d, C.td, k); C.p.lerp(C.tp, k); const sway = calm || drag ? 0 : Math.sin(clock * 0.13) * 0.09, a = C.az + sway;
  cam.position.set(C.p.x + Math.sin(a) * Math.cos(C.el) * C.d, C.p.y + Math.sin(C.el) * C.d, C.p.z + Math.cos(a) * Math.cos(C.el) * C.d); cam.lookAt(C.p);
}
let drag = null; const pts = new Map();
function wire() {
  cv.addEventListener("pointerdown", (e) => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); drag = { x: e.clientX, y: e.clientY, m: 0, t: performance.now() }; C.vaz = 0; wake(); });
  cv.addEventListener("pointermove", (e) => { if (!pts.has(e.pointerId)) return; const o = pts.get(e.pointerId), gap = () => { const [a, b] = [...pts.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); };
    if (pts.size === 2) { const g0 = gap(); pts.set(e.pointerId, [e.clientX, e.clientY]); C.td = clamp(C.td * g0 / Math.max(20, gap()), 6, base.d * 1.6); drag.m = 99; }
    else { const dx = e.clientX - o[0], dy = e.clientY - o[1], n = performance.now(), s = 0.0062; pts.set(e.pointerId, [e.clientX, e.clientY]); C.taz -= dx * s; C.tel = clamp(C.tel + dy * s * 0.8, -1.2, 1.3); C.vaz = -dx * s / Math.max(0.008, (n - drag.t) / 1000) * 0.35; drag.t = n; drag.m += Math.abs(dx) + Math.abs(dy); } wake(); });
  const up = (e) => { if (!pts.delete(e.pointerId)) return; if (e.type === "pointerup" && drag && drag.m < 8) { const r = new T.Raycaster(); cam.updateMatrixWorld(); r.setFromCamera(new T.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), cam); const h = r.intersectObjects(mods.map((m) => m.hit), false)[0]; if (h) focus(h.object.userData.i); else home(); } if (performance.now() - (drag ? drag.t : 0) > 90) C.vaz = 0; if (!pts.size) drag = null; };
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
  cv.addEventListener("webglcontextrestored", () => location.reload());          // iPhone міг забрати памʼять, поки застосунок був згорнутий: запечені небо й планету треба намалювати знову
  cv.addEventListener("wheel", (e) => { e.preventDefault(); C.td = clamp(C.td * Math.exp(e.deltaY * 0.0012), 6, base.d * 1.6); wake(); }, { passive: false });
  $("mods").addEventListener("click", (e) => { const b = e.target.closest("[data-i]"); if (b) { const i = +b.dataset.i; if (i === sel) home(); else focus(i); } });
  addEventListener("keydown", (e) => { if (e.key === "Escape") home(); }); addEventListener("resize", frame);
  const show = (id, mk) => $(id).addEventListener("click", () => { const on = $(id).getAttribute("aria-pressed") !== "true"; ["hit", "best"].forEach((x) => $(x).setAttribute("aria-pressed", "false")); if (!on) { apply(S); return; } $(id).setAttribute("aria-pressed", "true"); const i = sel < 0 ? S.mods.findIndex((m) => !m.lost) : sel; apply(mk(i)); if (id === "hit") focus(i); else home(); });
  show("hit", (i) => ({ demo: S.demo, power: 0, mods: S.mods.map((m, j) => (j === i ? Object.assign({}, m, { days: 0, lost: true, ice: false }) : m)) }));
  show("best", () => ({ demo: S.demo, power: 80, mods: S.mods.map((m) => Object.assign({}, m, { days: Math.max(365, m.days), lost: false, ice: false })) }));
  document.querySelector(".back").addEventListener("click", (e) => { if (document.referrer.startsWith(location.origin) && history.length > 1) { e.preventDefault(); history.back(); } });
  if (navigator.serviceWorker) navigator.serviceWorker.addEventListener("message", (e) => { if (e.data && e.data.type === "ordo-call") location.href = "./"; });          // тап по вісті, поки відкрито корабель
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { if (!S.demo && $("hit").getAttribute("aria-pressed") !== "true" && $("best").getAttribute("aria-pressed") !== "true" && base) { load.then((V) => { S = state(V); apply(S); }); } wake(); } });
}

/* ---------------------------------------------------------------- рух --- */
let clock = 0, last = 0, lastIn = 0, raf = 0; const M4 = new T.Matrix4(), QT = new T.Quaternion(), EU = new T.Euler(), P3 = V3();
function wake() { lastIn = performance.now(); if (!raf && base) { last = 0; raf = requestAnimationFrame(loop); } }
function loop(t) { raf = 0; if (document.hidden) return; const idle = t - lastIn, gap = idle > 20000 ? 64 : 31; if (calm && idle > 2500) return; raf = requestAnimationFrame(loop); if (last && t - last < gap) return; const dt = last ? Math.min(0.1, (t - last) / 1000) : 0.016; last = t; draw(dt); }
function draw(dt) {
  clock += dt; const t = clock; power = mix(power, shown.power / 80, 1 - Math.exp(-dt * 1.6)); place(dt); planet.ball.rotation.y = t * 0.0035;
  engines.forEach((e, i) => { const p = power, f = 0.94 + 0.06 * Math.sin(t * 23 + i * 2); e.disc.material.color.setRGB(0.1 + p * 1.5, 0.3 + p * 1.7, 0.62 + p * 1.7).multiplyScalar(f); e.jet.scale.set(0.7 + p * 6.6 * f, 1, 1); e.jet.material.uniforms.t.value = t; e.jet.material.uniforms.p.value = 0.12 + p; e.halo.scale.setScalar(2.1 + p * 4.6); e.halo.material.opacity = (0.3 + p * 0.6) * f; });
  nav.forEach((n) => { const k = (t * 0.55 + n.o) % 1; n.s.material.opacity = k < 0.09 ? 1 : 0.1; });
  mods.forEach((o, i) => { if (!o.m) return; const lost = o.m.lost, on = i === sel; const fl = lost ? 0 : 1; o.halo.forEach((s) => { s.material.opacity = fl * (0.05 + o.h * 0.15) * (on ? 1.7 : 1) * (1 + 0.05 * Math.sin(t * 0.8 + i)); });
    if (lost) { const z = Math.sin(t * 17 + i) * Math.sin(t * 7.3) > 0.55 ? 1 : 0.45; o.crack.forEach((c) => c.material.color.setScalar(z + 0.3)); o.steam.forEach((s) => { const k = (t * 0.22 + s.userData.o) % 1; s.position.set(0.12 + k * 0.9, k * 0.7 * s.userData.s, s.userData.s * (0.95 + k * 1.5)); s.scale.setScalar(0.3 + k * 2.1); s.material.opacity = 0.2 * (1 - k) * Math.min(1, k * 6); }); } });
  lamps.forEach((l, i) => { if (l.i >= 0) l.intensity = 5 + 13 * Math.max(0, Math.sin(t * 17 + l.i) * Math.sin(t * 7.3)); });
  const pa = sparks.geometry.attributes.position, aa = sparks.geometry.attributes.a; let any = false;
  sparks.p.forEach((q, j) => { const i = (j / 26) | 0, lost = mods[i].m && mods[i].m.lost; if (q.l <= 0) { if (lost && rnd() < dt * (Math.sin(t * 1.7 + i * 2) > 0.2 ? 2.6 : 0.3)) { const { x, y } = slot(i), s = rnd() > 0.5 ? 1 : -1; q.l = 1; q.k = rnd(0.7, 1.6); q.p = V3(x + rnd(-0.3, 0.5), y + rnd(-0.3, 0.3), s * 0.95); q.v = V3(rnd(-1.5, 1.8), rnd(-1.6, 1.6), s * rnd(0.6, 2.6)); } else { aa.setX(j, 0); return; } }
    any = true; q.l -= dt * q.k; q.p.addScaledVector(q.v, dt); pa.setXYZ(j, q.p.x, q.p.y, q.p.z); aa.setX(j, Math.max(0, q.l)); }); if (any || sparks.was) { pa.needsUpdate = aa.needsUpdate = true; } sparks.was = any;
  if (rocks.count) { rocks.q.forEach(([i, j], n) => { const d = rocks.d[(i * 9 + j) % 72], { x, y } = slot(i), k = 1 + 0.12 * Math.sin(t * 0.2 + d.r); P3.set(x, y, 0).addScaledVector(d.v, k); QT.setFromEuler(EU.set(d.r + t * d.w, t * d.w * 0.7, d.r)); rocks.setMatrixAt(n, M4.compose(P3, QT, d.s)); }); rocks.instanceMatrix.needsUpdate = true; }
  ren.render(scene, cam);
}

/* ---------------------------------------------------------------- старт --- */
const load = vows();
(async () => {
  try { ren = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: "low-power" }); } catch (e) { $("msg").textContent = "Цей пристрій не показує 3D у браузері."; return; }
  ren.setPixelRatio(Math.min(devicePixelRatio || 1, innerWidth >= 900 ? 1.5 : 2)); ren.toneMapping = T.ACESFilmicToneMapping; ren.toneMappingExposure = 1.12; ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFShadowMap;
  scene = new T.Scene(); cam = new T.PerspectiveCamera(32, 1, 0.5, 900);
  const [V, html] = await Promise.all([load, fetch("index.html").then((r) => r.text()).catch(() => "")]); icons.src = new DOMParser().parseFromString(html, "text/html");
  /* відбиття: темний космос, сонце, синя планета знизу */
  const es = new T.Scene(), eb = (c, k, x, y, z, w, h) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m); };
  es.add(new T.Mesh(new T.SphereGeometry(50, 16, 12), new T.MeshBasicMaterial({ color: 0x05080f, side: T.BackSide }))); eb(0xfff2dd, 16, -14, 22, 18, 9, 9); eb(0x6fa4e0, 0.85, 0, -24, -4, 60, 30); eb(0x9cc4ff, 1.6, 26, 6, -20, 12, 26); eb(0xffffff, 1.1, -26, 4, 4, 3, 30);
  const pm = new T.PMREMGenerator(ren); scene.environment = pm.fromScene(es, 0.03).texture;
  const sun = new T.DirectionalLight(0xffecd2, 4.2); sun.position.copy(LIGHT); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12, near: 1, far: 50 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; scene.add(sun);
  scene.add(new T.HemisphereLight(0x2a3444, 0x44688f, 0.6)); const rim = new T.DirectionalLight(0x7db4f0, 1.1); rim.position.set(6, -9, -10); scene.add(rim);
  sky(); earth(); buildShip(); S = state(V); frame(); C.az = C.taz - 0.7; C.el = C.tel + 0.25; C.d = C.td * 1.5; $("pan").hidden = false; apply(S); wire(); draw(0.016); ren.shadowMap.autoUpdate = false; ren.shadowMap.needsUpdate = true; document.body.classList.add("is-ready"); addEventListener("resize", () => { ren.shadowMap.needsUpdate = true; }); wake();
  window.SHIP = { C, draw, focus, home, apply, state: () => shown, ren, stop: () => { cancelAnimationFrame(raf); raf = 1; } };          // для перевірок і знімків
})().catch((e) => { $("msg").textContent = "Корабель не зібрався: " + e.message; console.error(e); });
