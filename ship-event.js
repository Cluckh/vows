/* ============================================================================
   ПОДІЇ ЗА БОРТОМ (31.12.2026, Андрій: «захожу — пілоте, ми помітили щось… і я можу якусь дію виконати або прийняти квест»).
   Що показати, каже застосунок (day.js skyMark → ordo.k.shipev: ev — подія, job — узята звідси місія, її обʼєкт летить поруч, доки вона в роботі).
   Вибір лягає в ordo.k.shipact, нагороду й місію записує вже застосунок (skyTake) — ця сторінка даних не чіпає.
   Вигляд: KINDS — готові обʼєкти; або складений з частин просто в події: obj: { parts: [ … ] } (мова частин — PART нижче, опис — WRITER.md).
   Щось зовсім нове — функція в KINDS: повертає групу розміром ~2 одиниці, g.userData.tick(t, dt) — рух.
   ========================================================================== */
import * as T from "./three.min.js";

const V3 = (x, y, z) => new T.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), mix = (a, b, t) => a + (b - a) * t, ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const RARC = { rare: "#f2d84c", legend: "#ff6b1f", myth: "#b07cff", sing: "#a9d8ff" };
const LS = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
const esc = (x) => String(x == null ? "" : x).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])).replace(/\*([^*]+)\*/g, "<em>$1</em>");
const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) % 2147483646 + 1; };

/* K: { scene, cam, C, B, L8, glow, hullMat, darkMat, wake, home, near, calm, view() → { left, bottom, w, h }, base() → { az, el, d, y }, fly() } */
/* майстерня обʼєктів: спільна для вигляду іззовні (ship.js) і палуби (walk-out.js). K: { B, L8, glow, hullMat, darkMat, dpr } */
export function makeObjects(K) {
  let seed = 1; const rnd = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const x = seed / 2147483647; return b == null ? x * a : a + x * (b - a); };
  const { B, L8 } = K, add = (o) => Object.assign({ transparent: true, depthWrite: false, blending: T.AdditiveBlending }, o);

  /* ------------------------------------------------------------ матеріали --- */
  const noise3 = (s) => { const h = (x, y, z) => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483629) ^ s; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967295; }, f = (t) => t * t * (3 - 2 * t);
    return (x, y, z) => { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = f(x - i), v = f(y - j), w = f(z - k), q = (a, b) => mix(mix(h(i, j + a, k + b), h(i + 1, j + a, k + b), u), 0, 0); return mix(mix(q(0, 0), q(1, 0), v), mix(q(0, 1), q(1, 1), v), w); }; };
  let grit = null; const gritTex = () => { if (grit) return grit; const c = document.createElement("canvas"); c.width = c.height = 512; const g = c.getContext("2d"); g.fillStyle = "#8a8a8a"; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9000; i++) { const l = Math.random() * 255 | 0; g.fillStyle = `rgba(${l},${l},${l},${Math.random() * 0.2})`; g.beginPath(); g.arc(Math.random() * 512, Math.random() * 512, Math.random() * 3.2, 0, 7); g.fill(); }
    grit = new T.CanvasTexture(c); grit.wrapS = grit.wrapT = T.RepeatWrapping; return grit; };
  const std = (c, m, r, o) => new T.MeshStandardMaterial(Object.assign({ color: c, metalness: m, roughness: r }, o));
  const M = { hull: () => { const m = K.hullMat.clone(); m.color.set(0x9aa4b2); return m; }, dark: () => K.darkMat.clone(), rust: () => { const m = K.hullMat.clone(); m.color.set(0xa86f4a); m.roughness = 0.85; m.metalness = 0.3; return m; },
    rock: () => std(0x6e665e, 0.05, 0.95, { bumpMap: gritTex(), bumpScale: 2.4, map: gritTex() }), ice: () => std(0xa9d4ea, 0.1, 0.22, { bumpMap: gritTex(), bumpScale: 0.7, transparent: true, opacity: 0.93 }),
    gold: () => std(0xd8a03e, 0.95, 0.3), foil: () => std(0xc99a4a, 0.9, 0.38, { bumpMap: gritTex(), bumpScale: 5 }), white: () => std(0xdfe5ec, 0.15, 0.55), black: () => std(0x0b0d12, 0.5, 0.35), glass: () => std(0x9fd6ff, 0.1, 0.06, { transparent: true, opacity: 0.32 }), sail: () => std(0xd9dde4, 0.95, 0.16, { side: T.DoubleSide, bumpMap: gritTex(), bumpScale: 0.8 }) };
  const mat = (n, tint) => { if (n === "glow") return new T.MeshBasicMaterial({ color: new T.Color(tint).multiplyScalar(1.5), toneMapped: false }); if (M[n]) return M[n](); return std(/^#[0-9a-f]{6}$/i.test(n || "") ? n : 0x8d98a8, 0.3, 0.6); };
  const spr = (c, s, o = 1) => { const m = new T.Sprite(new T.SpriteMaterial(add({ map: K.glow, color: c, opacity: o }))); m.scale.setScalar(s); return m; };
  /* обвід кольором рідкості: світиться край самого обʼєкта, не лише мітка */
  const rimMat = (c, k = 1) => new T.ShaderMaterial(add({ uniforms: { c: { value: new T.Color(c) }, k: { value: k } }, vertexShader: "varying vec3 n,v;void main(){n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position*1.004,1.);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}",
    fragmentShader: "varying vec3 n,v;uniform vec3 c;uniform float k;void main(){float f=pow(1.-abs(dot(normalize(n),v)),2.6);gl_FragColor=vec4(c*f*k,1.);}" }));
  function rock(r, tint, o = {}) {                                             // камінь: куля, помʼята шумом, з кратерами
    const g = new T.SphereGeometry(r, 64, 44), p = g.attributes.position, n = noise3((rnd() * 1e9) | 0), v = V3(), cr = Array.from({ length: o.cr == null ? 9 : o.cr }, () => ({ d: V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(), a: rnd(0.16, 0.42) })), sx = rnd(1.05, 1.5), sy = rnd(0.72, 0.95);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); let k = 0.72 + 0.5 * n(v.x * 1.7 + 9, v.y * 1.7 + 9, v.z * 1.7 + 9) + 0.2 * n(v.x * 4.2 + 30, v.y * 4.2 + 30, v.z * 4.2 + 30) + 0.07 * n(v.x * 11 + 60, v.y * 11 + 60, v.z * 11 + 60);
      cr.forEach((c) => { const a = Math.acos(clamp(v.dot(c.d), -1, 1)) / c.a; if (a < 1.25) k += a < 1 ? -0.12 * (1 - a * a) : 0.03 * (1 - Math.abs(a - 1.1) / 0.15); }); v.multiplyScalar(r * k); p.setXYZ(i, v.x * sx, v.y * sy, v.z); }
    g.computeVertexNormals(); const N = g.attributes.normal, W = V3(); for (let i = 0; i < p.count; i += 65) { v.fromBufferAttribute(N, i).add(W.fromBufferAttribute(N, i + 64)).normalize(); N.setXYZ(i, v.x, v.y, v.z); N.setXYZ(i + 64, v.x, v.y, v.z); } return g;          // шов кулі не видно
  }
  const mesh = (g, geo, m, tint, k = 0.8) => { const x = new T.Mesh(geo, m); g.add(x); if (tint) { const y = new T.Mesh(geo, rimMat(tint, k)); y.position.copy(x.position); g.add(y); x.userData.rim = y; } return x; };
  const lathe = (pts, seg = 16) => L8(pts, 0, 0, 0, seg, 0);
  const blink = (g, x, y, z, c, s = 0.9, per = 1.6) => { const b = spr(c, s); b.position.set(x, y, z); b.userData.per = per; g.add(b); (g.userData.bl = g.userData.bl || []).push(b); return b; };

  /* ------------------------------------------------------------ готові обʼєкти --- */
  const KINDS = {
    asteroid: (c) => { const g = new T.Group(); mesh(g, rock(1.7, c), M.rock(), c); for (let i = 0; i < 7; i++) { const s = mesh(g, rock(rnd(0.07, 0.24), c, { cr: 0 }), M.rock()), a = rnd(6.28), r = rnd(2.4, 3.6); s.position.set(Math.cos(a) * r, rnd(-0.9, 0.9), Math.sin(a) * r); } return g; },
    crystal: (c) => { const g = new T.Group(); mesh(g, rock(1.6, c), M.rock(), c, 0.5); const col = new T.Color(c), cm = std(col.clone().multiplyScalar(0.5), 0.1, 0.12, { emissive: col, emissiveIntensity: 1.1 });
      for (let q = 0; q < 4; q++) { const d = V3(rnd(-1, 1), rnd(-0.4, 1), rnd(-0.2, 1)).normalize(); for (let i = 0; i < 7; i++) { const h = rnd(0.5, 1.5), x = new T.Mesh(new T.ConeGeometry(rnd(0.08, 0.2), h, 6), cm), n = d.clone().add(V3(rnd(-0.35, 0.35), rnd(-0.35, 0.35), rnd(-0.35, 0.35))).normalize(); x.position.copy(n).multiplyScalar(1.45 + h * 0.3); x.quaternion.setFromUnitVectors(V3(0, 1, 0), n); g.add(x); } const s = spr(c, 2.6, 0.35); s.position.copy(d).multiplyScalar(1.9); g.add(s); } return g; },
    comet: (c) => { const g = new T.Group(), n = new T.Group(); g.add(n); mesh(n, rock(1.1, c), M.ice(), c); g.add(spr(0x9fdcff, 5.4, 0.55)); g.userData.spin = n;
      const tail = (len, r, col, k) => { const x = new T.Mesh(new T.CylinderGeometry(r, 0.55, len, 28, 10, true).translate(0, len / 2, 0), new T.ShaderMaterial(add({ side: T.DoubleSide, uniforms: { t: { value: 0 }, c: { value: new T.Color(col) }, k: { value: k } }, vertexShader: "varying vec2 u;varying vec3 n,v;void main(){u=uv;n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}",
        fragmentShader: "varying vec2 u;varying vec3 n,v;uniform float t,k;uniform vec3 c;void main(){float e=pow(abs(dot(normalize(n),v)),2.);float w=.8+.2*sin(u.x*37.+u.y*9.-t*2.);gl_FragColor=vec4(c*pow(1.-u.y,2.)*e*w*k,1.);}" }))); x.quaternion.setFromUnitVectors(V3(0, 1, 0), V3(0.72, 0.5, -0.48).normalize()); g.add(x); return x; };
      const a = tail(9, 1.9, 0x7fc8ff, 0.7), b = tail(6.5, 1.1, c, 0.6); g.userData.tick = (t) => { a.material.uniforms.t.value = b.material.uniforms.t.value = t; }; g.userData.still = true; return g; },
    probe: (c) => { const g = new T.Group(); mesh(g, lathe([[-0.35, 0], [-0.35, 0.62], [0.35, 0.62], [0.35, 0]], 8), M.foil(), c, 0.6); const dish = mesh(g, new T.LatheGeometry([[0, 0], [0.45, 0.07], [0.85, 0.26], [1.12, 0.55]].map(([r, y]) => new T.Vector2(r, y)), 28), M.white(), c, 0.5); dish.material.side = T.DoubleSide; dish.rotation.z = dish.userData.rim.rotation.z = -Math.PI / 2; dish.position.x = dish.userData.rim.position.x = 0.4;
      mesh(g, B(0.9, 0.04, 0.04, 1.15, 0, 0), M.dark()); mesh(g, B(0.05, 3.4, 0.05, -0.1, 2.1, 0), M.dark()); mesh(g, B(0.3, 0.5, 0.3, -0.1, 3.8, 0), M.black()); for (const s of [-1, 1]) { mesh(g, B(0.05, 0.05, 1.4, -0.1, -0.1, s * 1.2), M.dark()); mesh(g, B(0.5, 0.4, 0.5, -0.1, -0.1, s * 2), M.gold(), c, 0.4); } blink(g, 1.62, 0, 0, c, 0.8, 2.6); return g; },
    container: (c) => { const g = new T.Group(), a = [B(2.8, 1.4, 1.4, 0, 0, 0)], d = []; for (let i = 0; i < 9; i++) d.push(B(0.1, 1.5, 1.5, -1.35 + i * 0.3375, 0, 0)); for (const y of [-1, 1]) for (const z of [-1, 1]) d.push(B(2.95, 0.16, 0.16, 0, y * 0.72, z * 0.72)); mesh(g, T.mergeGeometries(a), M.rust(), c); mesh(g, T.mergeGeometries(d), M.dark()); mesh(g, B(0.7, 0.36, 1.53, 0.5, 0.1, 0), M.white()); mesh(g, B(0.02, 1, 0.05, 1.45, 0, 0.12), M.black()); blink(g, -1.4, 0.8, 0.8, c, 0.8, 2.2); return g; },
    beacon: (c) => { const g = new T.Group(); mesh(g, lathe([[-0.8, 0], [-0.7, 0.3], [-0.2, 0.52], [0.2, 0.52], [0.7, 0.3], [0.8, 0]], 8), M.dark(), c); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; mesh(g, B(0.05, 1.7, 0.05, 0, Math.sin(a) * 1.2, Math.cos(a) * 1.2, -a + Math.PI / 2 * (i % 2)), M.hull()); }
      const ring = new T.Mesh(new T.TorusGeometry(1.7, 0.045, 10, 64), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(1.3), toneMapped: false })); ring.rotation.y = 0.7; g.add(ring); const core = spr(c, 3, 0.8); g.add(core); const w = [0, 1].map(() => { const x = new T.Mesh(new T.TorusGeometry(1, 0.012, 6, 72), new T.MeshBasicMaterial(add({ color: c }))); x.rotation.y = 0.7; g.add(x); return x; });
      const seq = [2, 3, 5, 7], len = 17 * 0.36 + 4 * 1.1; g.userData.tick = (t) => { let q = t % len, on = 0; for (const n of seq) { if (q < n * 0.36) { on = q % 0.36 < 0.17 ? 1 : 0; break; } q -= n * 0.36 + 1.1; if (q < 0) break; } core.material.opacity = 0.18 + on * 0.82; w.forEach((x, i) => { const k = (t * 0.28 + i / 2) % 1; x.scale.setScalar(1.7 + k * 3); x.material.opacity = 0.5 * (1 - k); }); }; return g; },
    wreck: (c) => { const g = new T.Group(), A = [L8([[-2, 0.7], [-2, 0.86], [0.1, 0.9], [0.5, 0.74], [0.5, 0.6]], 0, 0, 0, 10, 0)], D = [L8([[-2.1, 0], [-2.1, 0.62], [0.2, 0.62], [0.2, 0]], 0, 0, 0, 8, 0)]; for (let i = 0; i < 5; i++) D.push(L8([[-0.05, 0.86], [-0.05, 0.98], [0.05, 0.98], [0.05, 0.86]], -1.8 + i * 0.5, 0, 0, 10, 0)); for (let i = 0; i < 8; i++) { const a = i * 0.785; D.push(B(rnd(0.8, 1.7), 0.06, 0.06, 1 + rnd(-0.2, 0.3), Math.sin(a) * 0.72, Math.cos(a) * 0.72, 0, rnd(-0.3, 0.3), rnd(-0.3, 0.3))); } D.push(B(0.9, 0.05, 2.2, -1.4, 0.2, 1.8, 0.2, 0, 0.12)); mesh(g, T.mergeGeometries(A), M.rust(), c, 0.6); mesh(g, T.mergeGeometries(D), M.dark(), c, 0.4);
      const bits = Array.from({ length: 12 }, () => { const x = mesh(g, B(rnd(0.08, 0.4), rnd(0.03, 0.1), rnd(0.08, 0.3), 0, 0, 0), M.hull()); x.position.set(rnd(0.9, 3.2), rnd(-1.3, 1.3), rnd(-1.4, 1.4)); x.userData.w = V3(rnd(-0.6, 0.6), rnd(-0.6, 0.6), rnd(-0.6, 0.6)); return x; }), lamp = spr(0xffc27a, 1.1); lamp.position.set(-1.2, 0, 0.9); g.add(lamp); g.userData.tick = (t, dt) => { bits.forEach((x) => { x.rotation.x += x.userData.w.x * dt; x.rotation.y += x.userData.w.y * dt; }); lamp.material.opacity = Math.sin(t * 13) * Math.sin(t * 3.7) > 0.3 ? 0.9 : 0.06; }; return g; },
    capsule: (c) => { const g = new T.Group(); mesh(g, lathe([[-1.05, 0], [-1.1, 0.5], [-1, 1.02], [-0.82, 1.1], [0.75, 0.5], [0.95, 0.3], [0.98, 0]], 26), M.white(), c); mesh(g, lathe([[-1.12, 0.3], [-1.18, 0.9], [-0.98, 1.13], [-0.8, 1.13], [-0.8, 1.05]], 26), M.dark()); for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.4, w = new T.Mesh(new T.SphereGeometry(0.17, 16, 12), new T.MeshBasicMaterial({ color: i ? 0x33291c : 0xffd9a0, toneMapped: false })); w.position.set(0.1, Math.sin(a) * 0.76, Math.cos(a) * 0.76); g.add(w); } blink(g, 1.05, 0, 0, c, 1.2, 1.4); return g; },
    swarm: (c) => { const g = new T.Group(), n = 160, p = new Float32Array(n * 3), q = Array.from({ length: n }, () => ({ a: rnd(6.28), b: rnd(6.28), r: rnd(0.6, 2.5), s: rnd(0.2, 0.7), y: rnd(-1.1, 1.1) })), geo = new T.BufferGeometry(); geo.setAttribute("position", new T.BufferAttribute(p, 3).setUsage(T.DynamicDrawUsage));
      const pt = new T.Points(geo, new T.ShaderMaterial(add({ uniforms: { c: { value: new T.Color(c) }, d: { value: K.dpr || 1 }, t: { value: 0 } }, vertexShader: "uniform float d,t;varying float f;void main(){vec4 p=modelViewMatrix*vec4(position,1.);f=.55+.45*sin(t*1.7+position.x*3.+position.y*5.);gl_PointSize=d*150./-p.z*(.5+f*.7);gl_Position=projectionMatrix*p;}", fragmentShader: "varying float f;uniform vec3 c;void main(){float r=length(gl_PointCoord-.5)*2.;float g=smoothstep(1.,0.,r);gl_FragColor=vec4(mix(c,vec3(1.),g*g*.7)*g*f,1.);}" }))); pt.frustumCulled = false; g.add(pt); g.add(spr(c, 6, 0.16));
      g.userData.tick = (t) => { q.forEach((o, i) => { const a = o.a + t * o.s, r = o.r * (0.85 + 0.15 * Math.sin(t * 0.6 + o.b)); p[i * 3] = Math.cos(a) * r; p[i * 3 + 1] = o.y * Math.cos(t * 0.35 + o.b) + 0.35 * Math.sin(a * 2 + t); p[i * 3 + 2] = Math.sin(a) * r; }); geo.attributes.position.needsUpdate = true; pt.material.uniforms.t.value = t; }; g.userData.still = true; return g; },
    leviathan: (c) => { const g = new T.Group(), n = 900, p = new Float32Array(n * 3), sz = new Float32Array(n), q = Array.from({ length: n }, () => { const u = Math.pow(rnd(), 0.8), a = rnd(6.28), w = 0.95 * Math.sin(Math.PI * Math.pow(u, 0.62)) * (1 - u * 0.35) + 0.05; return { u, y: Math.sin(a) * w * 0.7, z: Math.cos(a) * w }; });          // щось велике й живе: тіло з вогників, хвиля йде від голови до хвоста
      for (let i = 0; i < 170; i++) { const o = q[i], s = i % 2 ? 1 : -1, k = rnd(); o.u = 0.34 + k * 0.16; o.fin = s; o.z = s * (0.8 + k * 1.9); o.y = 0; } q.forEach((o, i) => { sz[i] = rnd(0.5, 1.5); }); const geo = new T.BufferGeometry(); geo.setAttribute("position", new T.BufferAttribute(p, 3).setUsage(T.DynamicDrawUsage)); geo.setAttribute("z", new T.BufferAttribute(sz, 1));
      const pt = new T.Points(geo, new T.ShaderMaterial(add({ uniforms: { c: { value: new T.Color(c) }, d: { value: K.dpr || 1 }, t: { value: 0 } }, vertexShader: "attribute float z;uniform float d,t;varying float f;void main(){vec4 p=modelViewMatrix*vec4(position,1.);f=.45+.55*pow(.5+.5*sin(position.x*1.5+t*1.3),3.);gl_PointSize=d*z*125./-p.z*(.6+f);gl_Position=projectionMatrix*p;}", fragmentShader: "varying float f;uniform vec3 c;void main(){float r=length(gl_PointCoord-.5)*2.;float g=smoothstep(1.,0.,r);gl_FragColor=vec4(mix(c,vec3(.75,.95,1.),f*.7)*g*(.4+f),1.);}" }))); pt.frustumCulled = false; g.add(pt); g.add(spr(c, 5, 0.2)); const L = [1, -1].map(() => { const e = spr(0xffffff, 0.55, 0.9); g.add(e); return e; });
      const at = (u, t) => 0.55 * u * Math.sin(t * 0.8 - u * 4.6); g.userData.tick = (t) => { q.forEach((o, i) => { const x = 2.9 - o.u * 6.2; p[i * 3] = x; p[i * 3 + 1] = o.y + at(o.u, t) + (o.fin ? Math.sin(t * 0.8 - 1.4) * 0.42 * (Math.abs(o.z) - 0.6) : 0); p[i * 3 + 2] = o.z; }); geo.attributes.position.needsUpdate = true; pt.material.uniforms.t.value = t; L.forEach((e, i) => { e.position.set(2.15, 0.16 + at(0.12, t), (i ? -1 : 1) * 0.42); }); }; g.userData.still = true; g.userData.size = 0.95; return g; },
    lens: (c) => { const g = new T.Group(), u = { t: { value: 0 }, c: { value: new T.Color(c) } }; const s = new T.Mesh(new T.PlaneGeometry(6.4, 6.4), new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: u, vertexShader: "varying vec2 u;void main(){u=uv*2.-1.;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy;gl_Position=projectionMatrix*p;}",          // гравітаційна лінза: завжди обличчям до камери
      fragmentShader: `varying vec2 u;uniform float t;uniform vec3 c;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        void main(){float r=length(u),a=atan(u.y,u.x);float ring=exp(-pow((r-.52)*17.,2.))*(.55+.45*sin(a*2.+t*.15)*n(vec2(a*3.,t*.2)));float ring2=exp(-pow((r-.6)*30.,2.))*.35;float s=a+3.4*log(max(r,.02))-t*.12;float g=pow(.5+.5*cos(s*2.),2.)*exp(-r*5.2)*(.5+.8*n(u*22.));
        vec3 k=c*ring*1.7+vec3(1.,.92,.8)*ring2+mix(vec3(1.,.82,.6),vec3(.5,.7,1.),smoothstep(0.,.4,r))*g*1.9+vec3(1.,.9,.7)*exp(-r*22.)*1.6;float al=smoothstep(.56,.48,r)*.8+ring;gl_FragColor=vec4(k*smoothstep(1.,.7,r),clamp(max(al,ring2),0.,1.)*smoothstep(1.,.7,r));}` })); g.add(s); g.userData.tick = (t) => { u.t.value = t; }; g.userData.still = true; return g; },
    sail: (c) => { const g = new T.Group(), geo = new T.PlaneGeometry(4.4, 4.4, 26, 26), p = geo.attributes.position, p0 = p.array.slice(), n = noise3(77); mesh(g, geo, M.sail(), c, 0.5); for (let i = 0; i < 4; i++) { const x = mesh(g, B(3.1, 0.03, 0.03, 1.55, 0, 0), M.dark()); x.rotation.z = Math.PI / 4 + i * Math.PI / 2; } mesh(g, B(0.4, 0.4, 0.4, 0, 0, 0.1), M.foil(), c);
      g.userData.tick = (t) => { for (let i = 0; i < p.count; i++) { const x = p0[i * 3], y = p0[i * 3 + 1], tear = x > 0.6 && y > 0.2 ? (x - 0.6) * (y - 0.2) * 0.55 : 0; p.setZ(i, 0.3 * Math.sin(x * 1.4 + t * 0.7) * Math.cos(y * 1.1 - t * 0.5) + 0.5 * (n(x * 2 + 9, y * 2 + 9, 1) - 0.5) - tear * (1.2 + 0.35 * Math.sin(t * 1.1))); } p.needsUpdate = true; geo.computeVertexNormals(); }; return g; }
  };

  /* ------------------------------------------------------------ обʼєкт із частин: { parts: [ { s, p, r, d, m, spin, orbit, blink } ], scale?, spin? } --- */
  const RAD = Math.PI / 180, num = (x, d) => (isFinite(+x) ? +x : d), v3 = (a, d = 0) => (Array.isArray(a) ? V3(num(a[0], d), num(a[1], d), num(a[2], d)) : V3(d, d, d));
  const PART = { box: (d) => new T.BoxGeometry(d[0] || 1, d[1] || 1, d[2] || 1), ball: (d) => new T.SphereGeometry(d[0] || 1, 40, 28), rock: (d, c) => rock(d[0] || 1, c), tube: (d) => new T.CylinderGeometry(d[1] || 0.4, d[2] != null ? d[2] : d[1] || 0.4, d[0] || 1, 28), cone: (d) => new T.ConeGeometry(d[1] || 0.5, d[0] || 1, 28), ring: (d) => new T.TorusGeometry(d[0] || 1, d[1] || 0.08, 14, 80), plate: (d) => new T.PlaneGeometry(d[0] || 1, d[1] || 1) };
  function parts(o, c) {
    const g = new T.Group(), mv = [];
    (o.parts || []).slice(0, 80).forEach((x) => { const d = [].concat(x.d || []).map(Number), h = new T.Group(); h.position.copy(v3(x.p)); if (x.r) h.rotation.set(...v3(x.r).multiplyScalar(RAD).toArray()); const col = /^#[0-9a-f]{6}$/i.test(x.c || "") ? x.c : c;
      if (x.s === "light") { const s = spr(col, d[0] || 1, 0.9); h.add(s); mv.push((t) => { s.material.opacity = x.blink ? (t % x.blink < x.blink * 0.2 ? 1 : 0.1) : 0.9; }); }
      else { const f = PART[x.s]; if (!f) return; const m = mat(x.m || "hull", col); if (x.s === "plate") m.side = T.DoubleSide; mesh(h, f(d, col), m, x.m === "glow" || x.m === "glass" ? null : c, 0.6); }
      if (x.spin) { const w = v3(x.spin); mv.push((t, dt) => { h.rotation.x += w.x * dt; h.rotation.y += w.y * dt; h.rotation.z += w.z * dt; }); }
      if (x.orbit) { const r = Math.hypot(h.position.x, h.position.z), a0 = Math.atan2(h.position.z, h.position.x); mv.push((t) => { const a = a0 + t * x.orbit; h.position.x = Math.cos(a) * r; h.position.z = Math.sin(a) * r; }); }
      if (x.wave) { const y0 = h.position.y; mv.push((t) => { h.position.y = y0 + Math.sin(t * 1.2 + h.position.x) * x.wave; }); }
      g.add(h); });
    g.userData.tick = (t, dt) => mv.forEach((f) => f(t, dt)); g.userData.size = clamp(num(o.scale, 1), 0.2, 3); if (o.spin === 0) g.userData.still = true; return g;
  }
  const make = (obj, rar) => { const o = typeof obj === "string" ? { k: obj } : obj || {}, c = RARC[rar] || RARC.rare; seed = hash(JSON.stringify(o)); let g; try { g = o.parts ? parts(o, c) : (KINDS[o.k] || KINDS.asteroid)(c); } catch (e) { console.error(e); g = KINDS.asteroid(c); } const halo = spr(c, 7.5, 0.2); g.add(halo); g.userData.halo = halo; g.scale.setScalar((g.userData.size || 1) * (o.parts ? 1 : clamp(num(o.scale, 1), 0.3, 2.5))); return g; };
  return { make, spr, rnd, add, rimMat, mesh, std, KINDS };
}
export function makeSky(K) {
  const { make, spr, rnd, add, rimMat, mesh, std, KINDS } = makeObjects(K);

  /* ------------------------------------------------------------ місце, мітка --- */
  const el = (cls, tag = "div") => { const e = document.createElement(tag); e.className = cls; return e; };
  const mark = el("skm", "button"); mark.type = "button"; mark.innerHTML = "<i></i><b></b>"; mark.hidden = true; document.body.appendChild(mark);
  const pane = el("evt"); pane.hidden = true; pane.setAttribute("aria-live", "polite"); document.getElementById("pan").prepend(pane);
  let D = null, ev = null, job = null, on = false, seen = false, bye = null, sel = -1, tk = 0; const P0 = V3(), Q0 = V3(), R0 = V3(), U0 = V3();
  /* місце в кадрі: частка видимого поля від центру (угорі ліворуч — там корабель не заступає ні на телефоні, ні на ПК) */
  function spot(k) { const b = K.base(), v = K.view(), hh = b.d * Math.tan(K.cam.fov * Math.PI / 360) * ((v.h - v.bottom) / v.h), hw = b.d * Math.tan(K.cam.fov * Math.PI / 360) * ((v.w - v.left) / v.h), f = k ? [0.6, -0.56] : [v.left ? -0.56 : -0.5, 0.6];
    R0.set(Math.cos(b.az), 0, -Math.sin(b.az)); Q0.set(Math.sin(b.az) * Math.cos(b.el), Math.sin(b.el), Math.cos(b.az) * Math.cos(b.el)); U0.crossVectors(Q0, R0); return V3().copy(b.p || V3(0, b.y || 0, 0)).addScaledVector(R0, f[0] * hw).addScaledVector(U0, f[1] * hh).addScaledVector(Q0, 1.5); }
  const fit = (g) => { const b = K.base(), v = K.view(); return clamp(b.d * Math.tan(K.cam.fov * Math.PI / 360) * Math.min((v.w - v.left) / v.h, (v.h - v.bottom) / v.h) * 0.13, 0.75, 1.5) * (g.userData.s0 || (g.userData.s0 = g.scale.x)); };
  const drop = (o) => { if (o) K.scene.remove(o.g); return null; };
  function sync() {                                                            // свіжий стан із застосунку
    const v = K.fly() ? LS("ordo.k.shipev") || {} : {}, act = LS("ordo.k.shipact"), e = v.ev && !(act && act.id === v.ev.id) ? v.ev : null, j = v.job || null; if (on || bye) return;
    if (!e || !ev || ev.d.id !== e.id) { ev = drop(ev); if (e) { ev = { d: e, g: make(e.obj, e.rar), k: 0 }; K.scene.add(ev.g); } } else ev.d = e;
    if (!j || !job || job.d.id !== j.id) { job = drop(job); if (j) { job = { d: j, g: make(j.obj, j.rar), k: 1 }; K.scene.add(job.g); } } else job.d = j;
    lay(); pose();
  }
  function lay() { [ev, job].forEach((o) => { if (!o) return; o.p = spot(o.k); o.g.scale.setScalar(fit(o.g) * (o.k ? 0.62 : 1)); }); }
  /* що на панелі: 0 — тихо, 1 — «помітили», 2 — розмова */
  function pose() {
    const b = document.body, st = on ? 2 : ev && sel < 0 && !(seen = K.look()) && !b.classList.contains("is-ex") ? 1 : 0; b.classList.toggle("is-evt", st > 0); b.classList.toggle("is-talk", st === 2); pane.hidden = !st;
    mark.hidden = !ev || on || K.look(); if (ev) { mark.style.setProperty("--rc", RARC[ev.d.rar]); mark.querySelector("b").textContent = ev.d.title || "Щось поруч"; mark.setAttribute("aria-label", "Роздивитись: " + (ev.d.title || "щось поруч")); }
    if (st === 1) { talk(ev.d.call || "Пілоте, ми щось помітили.", [["Роздивитись", () => open()]]); } K.wake();
  }
  function talk(text, btns, extra = "") { const w = (ev || bye || {}).d || {}; pane.style.setProperty("--rc", RARC[w.rar] || RARC.rare);
    pane.innerHTML = `<div class="evt__w">${w.who && w.who.art ? `<img src="${esc(w.who.art)}" alt="">` : ""}<div><b>${esc((w.who || {}).name || "Екіпаж")}</b><i>${esc(w.title || "")}</i></div></div><p>${esc(text)}</p>${extra}<div class="evt__c"></div>${on && ev ? `<button type="button" class="evt__x" aria-label="Повернутись до цього пізніше">×</button>` : ""}`; const c = pane.querySelector(".evt__c");
    const x0 = pane.querySelector(".evt__x"); if (x0) x0.addEventListener("click", () => K.home());
    btns.forEach(([t, f, cls]) => { const x = el(cls || "", "button"); x.type = "button"; x.textContent = t; x.addEventListener("click", () => { K.wake(); f(); }); c.appendChild(x); }); aim(); }
  /* камера: обʼєкт посередині вільного місця над (телефон) чи праворуч від (ПК) розмови */
  function aim() { if (!on) return; const o = ev || bye; if (!o) return; const b = K.base(), v = K.view(), ph = v.left ? 0 : document.getElementById("pan").offsetHeight - 64, tan = Math.tan(K.cam.fov * Math.PI / 360), free = clamp((v.h - ph) / v.h, 0.3, 1), r = (v.left ? 3.5 : 2.7) * o.g.scale.x / (o.g.userData.s0 || 1) * (o.g.userData.size > 1 ? o.g.userData.size : 1), d = Math.max(r / tan / free * 1.15, r / tan / ((v.w - v.left) / v.h) * 1.15);
    K.C.td = d; K.C.taz = K.near(b.az + 0.35); K.C.tel = 0.1; K.C.tp.copy(o.p); K.C.tp.y -= d * tan * ((ph - v.bottom) / v.h); K.wake(); }

  /* ------------------------------------------------------------ розмова --- */
  let run = 0;
  const ask = (text, btns, extra) => new Promise((ok) => talk(text, btns.map(([t, v, cls]) => [t, () => ok(v), cls]), extra));
  async function walk(n, ks, me) {
    for (let i = 0; i < n.length; i++) { const x = n[i]; if (!x.c || !x.c.length) { await ask(x.s, [["Далі", 1]]); if (me !== run) return false; continue; }
      let c; for (;;) { c = await ask(x.s, x.c.map((y) => [y.t, y, y.q ? "is-q" : ""])); if (me !== run) return false; if (!c.q) break;
        const q = c.q, card = `<div class="evt__q" style="--rc:${RARC[q.rar] || RARC.rare}"><i>${esc(q.kind)}</i><b>${esc(q.t)}</b><span>${esc(q.desc)}</span><em>${esc(q.due)} · ${esc(q.rew)}</em>${q.lock ? `<u>${esc(q.lock)}</u>` : ""}</div>`;
        const a = await ask(q.lock ? "Зараз не вийде." : "Ось що треба зробити.", q.lock ? [["Назад", 0]] : [["Приймаю", 1, "is-q"], ["Назад", 0]], card); if (me !== run) return false; if (a) break; }
      ks.push(c.k); if (c.fx) fx(c.fx); if (c.r) { await ask(c.r, [["Далі", 1]]); if (me !== run) return false; } if (c.n && c.n.length && !(await walk(c.n, ks, me))) return false; if (c.q) ks.q = c.q; }
    return true;
  }
  async function open() {
    if (on || !ev) return; on = true; const me = ++run, d = ev.d, ks = []; pose(); K.pick(); const ok = await walk(d.n || [], ks, me); if (!ok || me !== run) return;
    try { localStorage.setItem("ordo.k.shipact", JSON.stringify({ id: d.id, ks: ks.slice(), at: Date.now() })); } catch (e) {}
    const take = ks.q; if (ev) bye = Object.assign(bye || { t: 0, how: take ? "keep" : "leave" }, ev); ev = null; if (!take) { shut(); return; }
    talk("Місію записано в журнал. Нагадаю про неї на Добі.", [["До місій", () => { location.href = "./"; }, "is-q"], ["Лишитись тут", () => { job = drop(job); job = { d: { id: "new", obj: d.obj, rar: d.rar }, g: bye.g, k: 1, p: bye.p.clone(), go: 1 }; bye = null; shut(); }]]);
  }
  const shut = () => { on = false; run++; pose(); K.home(); };
  /* вийти з розмови, не вибравши: нічого не записано, подія лишається */
  function cancel() { if (!on) return false; if (!ev) return true; run++; on = false; act = null; ev.g.visible = true; ev.off = null; beam.visible = dust.m.visible = false; lay(); pose(); return false; }

  /* ------------------------------------------------------------ що стається з обʼєктом --- */
  let act = null; const beam = new T.Mesh(new T.TorusGeometry(2.6, 0.02, 8, 90), new T.MeshBasicMaterial(add({ color: 0x9fe0ff }))); beam.visible = false; K.scene.add(beam);
  const dust = (() => { const n = 90, g = new T.BufferGeometry(), p = new Float32Array(n * 3), v = Array.from({ length: n }, () => V3(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(0.6, 3.4))); g.setAttribute("position", new T.BufferAttribute(p, 3).setUsage(T.DynamicDrawUsage)); const m = new T.Points(g, new T.ShaderMaterial(add({ uniforms: { a: { value: 0 }, c: { value: new T.Color(1, 1, 1) }, d: { value: K.dpr || 1 } }, vertexShader: "uniform float d;void main(){vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=d*90./-p.z;gl_Position=projectionMatrix*p;}", fragmentShader: "uniform float a;uniform vec3 c;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(mix(c,vec3(1.),.4)*smoothstep(1.,0.,r)*a,1.);}" }))); m.visible = false; m.frustumCulled = false; K.scene.add(m); return { m, v, p }; })();
  function fx(k) { const o = ev || bye; if (!o) return; act = { k, t: 0, o }; if (k === "burst") { dust.m.material.uniforms.c.value.set(RARC[o.d.rar] || RARC.rare); dust.m.visible = true; } }
  function acting(dt) {
    if (!act) return; const { k, o } = act, g = o.g, t = (act.t += dt), s = fit(g); K.wake();
    if (k === "scan") { beam.visible = t < 3.2; beam.position.copy(o.p); beam.position.y += Math.sin(t * 2.6) * 2.2; beam.rotation.x = Math.PI / 2; beam.material.opacity = 0.9 * Math.sin(clamp(t / 3.2) * Math.PI); beam.scale.setScalar(g.scale.x / (g.userData.s0 || 1)); if (t > 3.2) act = null; }
    else if (k === "take") { const q = ease(t / 2.6); o.off = V3().copy(o.p).multiplyScalar(-0.92 * q); g.scale.setScalar(s * mix(1, 0.05, q)); if (t > 2.6) { g.visible = false; act = null; } }          // на борт
    else if (k === "push") { o.off = V3().copy(o.p).normalize().multiplyScalar(26 * Math.pow(t / 5, 2)); if (t > 5) { g.visible = false; act = null; } }
    else if (k === "burst") { const q = clamp(t / 2.4); g.visible = t < 0.12; const a = dust.p; dust.v.forEach((v, i) => { a[i * 3] = o.p.x + v.x * q * 2.2; a[i * 3 + 1] = o.p.y + v.y * q * 2.2; a[i * 3 + 2] = o.p.z + v.z * q * 2.2; }); dust.m.geometry.attributes.position.needsUpdate = true; dust.m.material.uniforms.a.value = Math.pow(1 - q, 1.6) * 1.6; if (q >= 1) { dust.m.visible = false; act = null; } }
    else if (k === "wake") { const q = Math.sin(clamp(t / 3) * Math.PI); g.scale.setScalar(s * (1 + 0.16 * q)); g.userData.halo.material.opacity = 0.2 + 0.7 * q; if (t > 3) act = null; }          // спалахнув у відповідь
    else act = null;
  }
  function tick(t, dt) {
    tk = t; acting(dt);
    [ev, job, bye].forEach((o) => { if (!o) return; const g = o.g, u = g.userData; if (o.go) { const q = 1 - Math.exp(-dt * 1.1); o.p.lerp(spot(1), q); g.scale.setScalar(mix(g.scale.x, fit(g) * 0.62, q)); }
      g.position.copy(o.p); if (o.off) g.position.add(o.off); g.position.y += Math.sin(t * 0.5 + o.k) * 0.14; if (!u.still) { g.rotation.y += dt * 0.14; g.rotation.x = 0.25 + Math.sin(t * 0.21) * 0.12; } else if (u.spin) u.spin.rotation.y += dt * 0.3;
      if (u.tick) u.tick(t, dt); (u.bl || []).forEach((b) => { b.material.opacity = t % b.userData.per < 0.16 ? 1 : 0.07; }); if (!act) u.halo.material.opacity = o.k ? 0.12 : 0.17 + 0.09 * Math.sin(t * 2.1); });
    if (bye && !on && !act) { bye.t += dt; bye.off = (bye.off || V3()).addScaledVector(V3().copy(bye.p).normalize(), dt * (0.6 + bye.t * 2.2)); if (bye.t > 6) bye = drop(bye); }          // відлітає, коли на неї вже не дивляться
    if (!mark.hidden && ev) { const v = K.view(); P0.copy(ev.g.position).project(K.cam); const z = P0.z > 1, x = (z ? -P0.x : P0.x) * 0.5 + 0.5, y = 0.5 - (z ? -P0.y : P0.y) * 0.5, top = 66, bot = v.left ? 40 : document.getElementById("pan").offsetHeight - 20, X = clamp(x * v.w, v.left + 46, v.w - 46), Y = clamp(y * v.h, top, v.h - bot - 40), off = z || Math.abs(X - x * v.w) > 30 || Math.abs(Y - y * v.h) > 30;
      const r = Math.max(56, 2.5 * ev.g.scale.x / (ev.g.userData.s0 || 1) / K.C.d / Math.tan(K.cam.fov * Math.PI / 360) * v.h); mark.style.transform = `translate(${X.toFixed(1)}px,${Y.toFixed(1)}px)`; mark.style.setProperty("--s", (off ? 44 : Math.min(r, 190)).toFixed(0) + "px"); mark.classList.toggle("is-off", off); mark.classList.toggle("is-l", X > v.w - 120); }
  }
  mark.addEventListener("click", () => open());
  const box = new T.SphereGeometry(2.6, 10, 8), hit = new T.Mesh(box, new T.MeshBasicMaterial({ visible: false })); K.scene.add(hit);
  return {
    sync, tick, open, cancel, KINDS: Object.keys(KINDS), state: () => ({ ev: ev && ev.d.id, job: job && job.d.id, on, bye: !!bye, act: act && act.k }),
    frame: () => { lay(); aim(); pose(); }, sel: (i, ex) => { sel = i; document.body.classList.toggle("is-ex", !!ex); if (!on) pose(); }, busy: () => on, see: () => { if (!on && ev && seen !== K.look()) { seen = K.look(); pose(); } },          // підзорна труба: дивимось на ціль — мітка й панель чекають
    show: (v) => { [ev, job].forEach((o) => { if (o) o.g.visible = v; }); if (!v) mark.hidden = true; else pose(); },
    tap: (r) => { if (!ev || on) return false; hit.position.copy(ev.g.position); hit.scale.setScalar(ev.g.scale.x / (ev.g.userData.s0 || 1)); hit.updateMatrixWorld(); if (!r.intersectObject(hit, false).length) return false; open(); return true; }
  };
}
