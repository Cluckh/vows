/* ============================================================================
   СВІТ НАВКОЛО «СТАЛОЇ» (23.12.2026, Андрій: «він же ще на землі в грудні… корегувати згідно розвитку подій»).
   Де корабель — каже застосунок (story.js place(), зберігає в ordo.k.ship): до справжнього старту — стартовий стіл, далі — точка маршруту.
     pad   — космодром: вежа, прискорювачі, сніг, пара; сам старт — launch()
     space — небо й тіла точки маршруту. 31.12.2026 (Андрій: «щоб ми знаходились приблизно там, де і маємо бути»): те, від чого летимо, — за кормою,
             те, до чого летимо, — попереду, і розмір кожного рахується з відстані. Відстані — справжні (LEGS, положення планет на дати маршруту).
             Одна вільність: на міжпланетних і міжзоряних відрізках диск більший, ніж був би насправді (FAR), інакше там лише крапки.
   Точки — за назвою картини (art/s/lib/<назва>); нова точка — рядок у WHERE.
   ========================================================================== */
import * as T from "./three.min.js";

const V3 = (x, y, z) => new T.Vector3(x, y, z), mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
export const GROUND = -11.8;

const NOISE = `float h(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n3(p);p=p*2.03+7.1;a*=.5;}return s;}
float cr(vec3 p){vec3 i=floor(p),f=fract(p)-.5;float r=length(f-(vec3(h(i),h(i+9.),h(i+31.))-.5)*.4);return smoothstep(.3,.36,r)*smoothstep(.46,.36,r)*.5-smoothstep(.34,.2,r)*.45;}`;
const DIR = "float a=u.x*6.2831853,b=(u.y-.5)*3.1415927;vec3 d=vec3(cos(b)*cos(a),sin(b),cos(b)*sin(a));";
const v3 = (c) => `vec3(${c.map((x) => x.toFixed(4)).join(",")})`;

/* небо: tint — колір туманності (два), g — її сила, band — Чумацький Шлях */
const DEEP = { tint: [[0.03, 0.05, 0.095], [0.1, 0.05, 0.03]], g: 1, neb: 0 };
const EARTH = { k: "earth", at: [0.14, 0.38, 0.9], au: 0.98 };
const MOON = { k: "rock", c: [[0.16, 0.16, 0.17], [0.36, 0.35, 0.34]], cr: 1, au: 0.98 };      // база й темний бік — той самий Місяць: між ними корабель на орбіті, нічого не меншає
export const WHERE = {
  "": { body: EARTH }, "cosmodrome-snow": { body: EARTH }, landing: { body: EARTH },
  "lunar-base": { body: MOON }, "moon-far-side": { body: MOON },
  "mars-dunes": { body: { k: "rock", c: [[0.2, 0.065, 0.03], [0.46, 0.2, 0.095]], cr: 0.35, pole: 1, at: [0.55, 0.3, 0.2], au: 1.67 } },
  "saturn-relay": { body: { k: "gas", c: [[0.36, 0.26, 0.15], [0.62, 0.5, 0.33], [0.24, 0.16, 0.1]], ring: [0.75, 0.62, 0.45], at: [0.5, 0.42, 0.28], au: 9.4 } },
  heliopause: { body: { k: "star", sun: 1, c: [1, 0.86, 0.6], s: 0.05 }, sky: { tint: [[0.02, 0.06, 0.12], [0.06, 0.05, 0.05]], g: 0.8, neb: 0.35 } },
  "oort-cloud": { body: { k: "star", sun: 1, c: [1, 0.9, 0.7], s: 0.03 }, belt: 1, sky: { tint: [[0.02, 0.05, 0.08], [0.04, 0.05, 0.06]], g: 0.8, neb: 0.2 } },
  barnard: { body: { k: "star", c: [1, 0.3, 0.12], s: 0.42 }, sky: { tint: [[0.05, 0.03, 0.05], [0.12, 0.04, 0.02]], g: 1.1, neb: 0.3 } },
  "alpha-centauri": { body: { k: "star", c: [1, 0.8, 0.45], s: 0.4, mate: [1, 0.55, 0.25] }, sky: { tint: [[0.03, 0.05, 0.09], [0.12, 0.07, 0.03]], g: 1.3, neb: 0.3 } },
  nebula: { sky: { tint: [[0.02, 0.16, 0.2], [0.2, 0.04, 0.13]], g: 1.6, neb: 1.5 } },
  "ring-planet": { body: { k: "gas", c: [[0.05, 0.2, 0.24], [0.16, 0.42, 0.44], [0.04, 0.1, 0.2]], ring: [0.5, 0.75, 0.8], at: [0.15, 0.55, 0.6] }, sky: { tint: [[0.02, 0.1, 0.14], [0.12, 0.04, 0.1]], g: 1.4, neb: 0.7 } },
  "double-star": { body: { k: "star", c: [0.5, 0.72, 1], s: 0.36, mate: [1, 0.5, 0.2] }, sky: { tint: [[0.03, 0.07, 0.15], [0.14, 0.06, 0.03]], g: 1.4, neb: 0.6 } },
  "galactic-core": { body: { k: "rift", c: [1, 0.78, 0.45] }, sky: { tint: [[0.13, 0.09, 0.05], [0.26, 0.14, 0.05]], g: 2.6, neb: 0.9 } },
  "quantum-rift": { body: { k: "rift", c: [0.55, 0.4, 1] }, sky: { tint: [[0.05, 0.05, 0.2], [0.14, 0.03, 0.2]], g: 1.6, neb: 1.1 } },
  tunnel: { body: { k: "rift", c: [0.45, 0.6, 1] }, sky: { tint: [[0.04, 0.09, 0.26], [0.13, 0.05, 0.24]], g: 1.9, neb: 1.5 } },
  "space-fold": { body: { k: "rift", c: [0.6, 0.85, 1] }, sky: { tint: [[0.03, 0.09, 0.17], [0.07, 0.05, 0.16]], g: 1.5, neb: 0.9 } }
};

/* ВІДРІЗКИ МАРШРУТУ: d — довжина, u — одиниця (км · ао · ср), v — відстань до Землі в млн км дорогою (для затримки звʼязку),
   m — невидимі межі, які корабель справді перетинає в порожнечі: [частка шляху, назва]. Пораховано на дати маршруту 2027 (astropy); немає рядка — показуємо лише відсотки. */
export const LEGS = {
  ">lunar-base": { d: 384060, u: "км", v: [0, 0.384], m: [[0.0932, "геостаціонарна орбіта"], [0.156, "край радіаційних поясів Землі"], [0.5, "половина шляху"], [0.8325, "Місяць тягне сильніше за Землю"]] },
  "lunar-base>moon-far-side": { orbit: 1, home: 392000, v: [0.392, 0.4] },
  "moon-far-side>mars-dunes": { d: 128.3e6, u: "км", v: [0.4, 10.9, 22.3, 34.3, 46.8, 59.9, 73.6, 87.8, 102.5], m: [[0.0055, "межа тяжіння Землі"], [0.5, "половина шляху"], [0.9955, "межа тяжіння Марса"]] },
  "mars-dunes>saturn-relay": { d: 1594.7e6, u: "км", v: [102.5, 152.8, 345.9, 546.5, 748, 949.5, 1150.7, 1351.3, 1551.4], m: [[0.105, "орбіта Землі"], [0.3, "внутрішній край поясу астероїдів"], [0.42, "зовнішній край поясу астероїдів"], [0.5, "половина шляху"], [0.604, "орбіта Юпітера"], [0.966, "межа тяжіння Сатурна"]] },
  "heliopause>oort-cloud": { d: 1877, u: "ао", m: [[0.026, "«Вояджер-1», найдальший апарат людства"], [0.5, "половина шляху"]] },
  "oort-cloud>barnard": { d: 5.93, u: "ср", m: [[0.26, "зовнішній край хмари Оорта"], [0.5, "половина шляху"]] },
  "barnard>alpha-centauri": { d: 6.47, u: "ср", m: [[0.5, "половина шляху"], [0.967, "Проксима Центавра"]] }
};
const FAR = 140;                                                               // найбільша відстань у радіусах тіла: далі диск уже не меншає
export const VIEW = { wide: { az: -0.86, el: 0.13 }, tall: { az: -0.72, el: 0.1 } };   // звідки дивимось: з-за корми, щоб ціль була попереду

export function makeWorld({ ren, scene, ship, sun, hemi, rim, glow, hullMat, darkMat, B, L8, rnd, calm }) {
  const dpr = ren.getPixelRatio(), space = new T.Group(), pad = new T.Group(); scene.add(space, pad); space.visible = pad.visible = false;
  function bake(w, h, frag) {                                                 // намалювати шейдер у текстуру один раз — далі це звичайна картинка
    const rt = new T.WebGLRenderTarget(w, h, { minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, depthBuffer: false }); rt.texture.wrapS = T.RepeatWrapping;
    const s = new T.Scene(), q = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ vertexShader: "varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}", fragmentShader: "varying vec2 u;" + NOISE + frag, depthTest: false }));
    s.add(q); ren.setRenderTarget(rt); ren.render(s, new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)); ren.setRenderTarget(null); q.material.dispose(); q.geometry.dispose(); rt.texture.rt = rt; return rt.texture;
  }
  const add = (c, o = {}) => new T.SpriteMaterial(Object.assign({ map: glow, color: c, blending: T.AdditiveBlending, depthWrite: false, transparent: true, fog: false }, o));
  const spr = (g, c, x, y, z, s, o) => { const m = new T.Sprite(add(c, o)); m.position.set(x, y, z); m.scale.setScalar(s); g.add(m); return m; };

  /* ------------------------------------------------------------ небо й зорі --- */
  const dome = new T.Mesh(new T.SphereGeometry(400, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { m: { value: null }, k: { value: 1 } },
    vertexShader: "varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: "uniform sampler2D m;uniform float k;varying vec2 u;void main(){gl_FragColor=vec4(texture2D(m,u).rgb*k,1.);}" }));
  dome.renderOrder = -2; scene.add(dome);
  const N = 5200, p = new Float32Array(N * 3), c = new Float32Array(N * 3), z = new Float32Array(N), v = V3(), k = new T.Color();
  for (let i = 0; i < N; i++) { v.set(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(); if (i % 2) { const b = v.y * 0.72 + v.x * 0.5 - v.z * 0.28; v.addScaledVector(V3(0.5, 0.72, -0.28), -b * 0.85).normalize(); } v.multiplyScalar(380); v.toArray(p, i * 3);
    const m = Math.pow(rnd(), 7); k.setHSL(rnd() > 0.7 ? 0.08 : 0.58, 0.5, 0.75).multiplyScalar(0.34 + m * 1.6).toArray(c, i * 3); z[i] = 1.1 + m * 3.6; }
  const G = new T.BufferGeometry(); G.setAttribute("position", new T.BufferAttribute(p, 3)); G.setAttribute("color", new T.BufferAttribute(c, 3)); G.setAttribute("z", new T.BufferAttribute(z, 1));
  const stars = new T.Points(G, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { d: { value: dpr }, o: { value: 1 } },
    vertexShader: "attribute vec3 color;attribute float z;varying vec3 c;uniform float d;void main(){c=color;gl_PointSize=z*d;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader: "varying vec3 c;uniform float o;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(c*smoothstep(1.,.1,r)*o,1.);}" })); stars.renderOrder = -1; scene.add(stars);
  let skyKey = ""; const setSky = (key, frag) => { if (key === skyKey) return; skyKey = key; const o = dome.material.uniforms.m; if (o.value) o.value.rt.dispose(); o.value = bake(2048, 1024, frag); };
  const spaceSky = (key, s) => setSky(key, `void main(){${DIR} float band=exp(-pow((d.y*.72+d.x*.5-d.z*.28)*2.6,2.)); float c=fbm(d*2.4+3.), f=fbm(d*7.+c*2.); float dust=smoothstep(.42,.75,fbm(d*5.+11.));
    vec3 A=${v3(s.tint[0])},E=${v3(s.tint[1])}; vec3 col=vec3(.0012,.002,.0055)+vec3(.004,.012,.026)*pow(c,3.)*2.2+band*(A*pow(f,3.)*2.4+E*pow(f,5.)*2.6)*(1.-dust*.85)*${s.g.toFixed(2)};
    float q=fbm(d*1.7+vec3(c*1.6,9.,f)); float w=fbm(d*3.+q*2.4+20.); col+=(A*pow(q,2.)*1.6+E*pow(w,3.)*2.2)*smoothstep(.3,.8,w)*${s.neb.toFixed(2)}; gl_FragColor=vec4(pow(col,vec3(.4545)),1.);}`);
  /* небо космодрому — у гамі тла застосунку: сутінки вдень, глибока бірюза вночі */
  const padSky = (night) => setSky(night ? "pad-n" : "pad-d", `void main(){${DIR} float y=max(d.y,0.); float cl=smoothstep(.45,.75,fbm(vec3(d.x*3.,d.y*13.,d.z*3.)+4.))*smoothstep(.0,.08,y)*smoothstep(.62,.18,y); vec3 c;
    ${night ? "c=mix(vec3(.007,.038,.05),vec3(.0008,.003,.009),smoothstep(0.,.36,y)); c+=vec3(.006,.03,.032)*cl*.5;"
      : "c=mix(vec3(.2,.105,.06),vec3(.018,.082,.112),smoothstep(0.,.15,y)); c=mix(c,vec3(.003,.013,.032),smoothstep(.1,.55,y)); c=mix(c,mix(vec3(.3,.125,.06),vec3(.014,.075,.095),smoothstep(.04,.26,y)),cl*.7);"}
    vec3 M=normalize(vec3(-.34,.5,-.8)); float m=smoothstep(.0225,.0205,length(d-M))*smoothstep(.0195,.0225,length(d-M-vec3(.008,.004,0.))); c+=vec3(.75,.85,.9)*m+vec3(.02,.05,.06)*exp(-length(d-M)*14.); gl_FragColor=vec4(pow(c,vec3(.4545)),1.);}`);

  /* ------------------------------------------------------------ планети й зорі маршруту --- */
  const S0 = { value: V3(-9, 13, 11).normalize() }, bodies = {};
  const SURF = {
    earth: () => `float l=fbm(d*1.9+vec3(4.2,1.,2.)); float land=smoothstep(.5,.53,l+.06*fbm(d*14.)); float dry=fbm(d*4.+20.);
      vec3 sea=mix(vec3(.006,.03,.085),vec3(.012,.09,.16),smoothstep(.38,.5,l)); vec3 gr=mix(vec3(.05,.085,.035),vec3(.24,.17,.095),smoothstep(.38,.62,dry)); gr*=.65+.7*fbm(d*22.); vec3 c=mix(sea,gr,land); c=mix(c,vec3(.75,.8,.86),smoothstep(.8,.93,abs(d.y)+.12*fbm(d*6.)));
      vec3 q=d*3.1+.9*vec3(fbm(d*2.2+5.),fbm(d*2.6+9.),0.); float cl=smoothstep(.52,.8,fbm(q*vec3(1.,2.1,1.))); c=mix(c,vec3(.83,.88,.94),cl*.93); e=land*(1.-cl)*smoothstep(.62,.8,fbm(d*34.))*smoothstep(.5,.6,fbm(d*6.+2.));`,
    rock: (b) => `vec3 c=mix(${v3(b.c[0])},${v3(b.c[1])},smoothstep(.34,.66,fbm(d*2.3+3.)+.12*(fbm(d*9.)-.5))); c*=.62+.76*fbm(d*21.); c*=1.+${b.cr.toFixed(2)}*(cr(d*5.)+cr(d*11.+3.)+.8*cr(d*23.+7.)+.6*cr(d*46.)); ${b.pole ? "c=mix(c,vec3(.8,.82,.85),smoothstep(.9,.95,abs(d.y)+.07*fbm(d*8.)));" : ""}`,
    gas: (b) => `float y=d.y+.022*(fbm(d*vec3(3.,14.,3.))-.5); float n=fbm(vec3(y*11.,1.7,3.)),m=fbm(vec3(y*34.,8.,1.)); vec3 c=mix(${v3(b.c[0])},${v3(b.c[1])},smoothstep(.3,.68,n)); c=mix(c,${v3(b.c[2])},smoothstep(.55,.75,m)*.55); c*=.86+.28*fbm(vec3(d.x*4.,y*30.,d.z*4.));`
  };
  /* поверхня зорі: край темніший і барвистий, зерно на диску — а не білий кружок */
  const hot = (c, w) => new T.ShaderMaterial({ uniforms: { c: { value: c }, w: { value: w } }, vertexShader: "varying vec3 n,v,q;void main(){q=normalize(position);n=normalize(normalMatrix*normal);vec4 p=modelViewMatrix*vec4(position,1.);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}",
    fragmentShader: "uniform vec3 c,w;varying vec3 n,v,q;" + NOISE + "void main(){float k=max(dot(normalize(n),normalize(v)),0.),g=.82+.36*n3(q*26.)*n3(q*9.+4.)+.12*(n3(q*60.)-.5);vec3 o=mix(c*.72,w*1.02,pow(k,.75))*g;gl_FragColor=vec4(pow(o,vec3(.4545)),1.);}" });
  const mark = new T.Group(); mark.k = "mark"; mark.r = 1.4; space.add(mark);          // точка без власного тіла (хмара, межа): у небі лише мітка
  function body(key) {
    if (bodies[key] !== undefined) return bodies[key]; const b = (WHERE[key] || WHERE[""]).body, g = new T.Group(); if (!b) return (bodies[key] = null); space.add(g); bodies[key] = g; g.k = b.k;
    if (b.k === "star" || b.k === "rift") {
      const col = new T.Color(...b.c), w = col.clone().lerp(new T.Color(1, 1, 1), 0.6);
      if (b.k === "star") { const r = 60 * b.s; g.add(new T.Mesh(new T.SphereGeometry(r, 48, 32), hot(col, w))); g.core = b.s; g.mate = !!b.mate; g.sun = b.sun; spr(g, col, 0, 0, 0, r * 9, { opacity: 0.9 }); spr(g, w, 0, 0, 0, r * 3.6);
        if (b.mate) { const c2 = new T.Color(...b.mate), q = new T.Mesh(new T.SphereGeometry(r * 0.45, 32, 24), hot(c2, c2.clone().lerp(new T.Color(1, 1, 1), 0.45))); q.position.set(-r * 2.7, r * 1.2, -r); g.add(q); spr(g, c2, -r * 2.7, r * 1.2, -r, r * 4.4); } }
      else { [[120, 9, 0.35], [20, 84, 0.2], [70, 40, 0.5], [26, 18, 1]].forEach(([x, y, o], i) => { const m = spr(g, i === 3 ? w : col, 0, 0, i, 1, { opacity: o }); m.scale.set(x, y, 1); m.material.rotation = 0.35; }); g.rift = 1; }
      return g;
    }
    const at = b.at || [0, 0, 0], mat = new T.ShaderMaterial({ uniforms: { m: { value: bake(2048, 1024, `void main(){${DIR} float e=0.; ${SURF[b.k](b)} gl_FragColor=vec4(pow(max(c,0.),vec3(.4545)),e);}`) }, s: S0, A: { value: V3(...at) } },
      vertexShader: "varying vec2 u;varying vec3 n,w;void main(){u=uv;n=normalize(mat3(modelMatrix)*normal);vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}",
      fragmentShader: `uniform sampler2D m;uniform vec3 s,A;varying vec2 u;varying vec3 n,w;void main(){vec4 t=texture2D(m,u);vec3 c=t.rgb*t.rgb;vec3 N=normalize(n),v=normalize(cameraPosition-w);float l=dot(N,s),d=smoothstep(-.12,.55,l);float f=pow(1.-max(dot(N,v),0.),2.6);
        vec3 o=c*d*1.2+vec3(1.,.62,.28)*t.a*(1.-smoothstep(-.1,.12,l))*.75+A*f*(.1+d*.7)+vec3(.9,.36,.12)*length(A)*f*smoothstep(.16,0.,abs(l))*.35;o=1.-exp(-o*.95);gl_FragColor=vec4(pow(o,vec3(.4545)),1.);}` });
    g.ball = new T.Mesh(new T.SphereGeometry(60, 96, 64), mat); g.add(g.ball);
    if (b.at) g.add(new T.Mesh(new T.SphereGeometry(61.9, 96, 48), new T.ShaderMaterial({ side: T.BackSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { s: S0, A: mat.uniforms.A },
      vertexShader: "varying vec3 n,w;void main(){n=normalize(mat3(modelMatrix)*normal);vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}",
      fragmentShader: "uniform vec3 s,A;varying vec3 n,w;void main(){vec3 v=normalize(w-cameraPosition);float k=pow(clamp(dot(normalize(n),v)*3.4,0.,1.),2.4);float d=smoothstep(-.25,.5,dot(normalize(n),s));gl_FragColor=vec4(A*1.15*k*(.1+d),1.);}" })));
    if (b.ring) g.add(new T.Mesh(new T.LatheGeometry([new T.Vector2(76, 0), new T.Vector2(140, 0)], 160), new T.ShaderMaterial({ side: T.DoubleSide, transparent: true, depthWrite: false, uniforms: { c: { value: V3(...b.ring) }, s: S0, o: { value: V3() } },
      vertexShader: "varying float r;varying vec3 w;void main(){r=(length(position.xz)-76.)/64.;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}",
      fragmentShader: "uniform vec3 c,s,o;varying float r;varying vec3 w;" + NOISE + "void main(){float b=.35+.65*n3(vec3(r*26.,1.,1.))*(.5+.8*n3(vec3(r*90.,4.,2.)));float gap=smoothstep(.0,.012,abs(r-.6)-.022);float a=b*gap*smoothstep(0.,.05,r)*smoothstep(1.,.93,r);gl_FragColor=vec4(pow(c*(.35+b*.5),vec3(.4545)),a*.88);}" })));
    return g;
  }
  const belt = new T.InstancedMesh(new T.SphereGeometry(1, 6, 5), new T.MeshStandardMaterial({ color: 0x4a5058, roughness: 0.95, metalness: 0 }), 90); belt.visible = false; belt.frustumCulled = false; space.add(belt);
  { const M = new T.Matrix4(), Q = new T.Quaternion(); for (let i = 0; i < 90; i++) { const a = rnd(6.28), r = rnd(22, 120), s = rnd(0.15, 1.1) * (r / 40); Q.setFromEuler(new T.Euler(rnd(6), rnd(6), rnd(6))); belt.setMatrixAt(i, M.compose(V3(Math.cos(a) * r, rnd(-34, 34), -Math.abs(Math.sin(a)) * r - 14), Q, V3(s, s * rnd(0.5, 0.9), s * rnd(0.6, 1)))); } }

  /* справжнє Сонце — там, звідки світло; що далі від нього, то менше */
  const star = new T.Group(); star.position.copy(S0.value).multiplyScalar(340); star.add(new T.Mesh(new T.SphereGeometry(1, 24, 16), new T.MeshBasicMaterial({ color: 0xfff6e4, toneMapped: false, fog: false }))); spr(star, 0xfff0d8, 0, 0, 0, 34); spr(star, 0xffc98a, 0, 0, 0, 110, { opacity: 0.32 }); space.add(star);
  /* порожнеча теж рухається: порох пролітає повз уздовж курсу, швидше з Імпульсом */
  const dust = new T.InstancedMesh(new T.BoxGeometry(1, 0.026, 0.026), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { s: { value: 0 }, l: { value: 1 } },
    vertexShader: "uniform float s,l;varying float a;void main(){vec3 o=instanceMatrix[3].xyz;float h=fract(o.y*7.3);o.x=mod(o.x-s*(.7+.6*h),90.)-45.;a=(.12+.3*h)*smoothstep(45.,30.,abs(o.x));gl_Position=projectionMatrix*modelViewMatrix*vec4(o+position*vec3(l*(.5+h),1.,1.),1.);}",
    fragmentShader: "varying float a;void main(){gl_FragColor=vec4(vec3(.62,.8,1.)*a,1.);}" }), 110); dust.frustumCulled = false; space.add(dust);
  { const M = new T.Matrix4(); for (let i = 0; i < 110; i++) { const a = rnd(6.28), r = rnd(6.5, 30); dust.setMatrixAt(i, M.makeTranslation(rnd(90), Math.sin(a) * r, Math.cos(a) * r)); } }

  /* ------------------------------------------------------------ космодром --- */
  let P = null; const SMOKE = innerWidth < 700 ? 34 : 50;
  const puffTex = (() => { const cv = document.createElement("canvas"); cv.width = cv.height = 128; const g = cv.getContext("2d"); for (let i = 0; i < 26; i++) { const a = rnd(6.28), q = rnd(30), x = 64 + Math.cos(a) * q, y = 64 + Math.sin(a) * q, r = rnd(14, 34), f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, "rgba(255,255,255,.2)"); f.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = f; g.fillRect(0, 0, 128, 128); } return new T.CanvasTexture(cv); })();
  function buildPad() {
    P = {}; const GR = GROUND, st = hullMat.clone(), dk = darkMat.clone(); st.color.set(0x77828e); dk.color.set(0x2c343d); st.metalness = dk.metalness = 0.35; P.st = st; P.dk = dk;
    const mesh = (l, m, g = pad) => { const x = new T.Mesh(T.mergeGeometries(l), m); x.castShadow = x.receiveShadow = true; g.add(x); return x; };
    /* земля: мокрий бетон, сніг, що нагорнуло вітром */
    const snow = bake(1024, 1024, "void main(){vec2 q=(u-.5)*2.;float r=length(q);float n=fbm(vec3(u*9.,1.)),m=fbm(vec3(u*46.,4.));float s=smoothstep(.42,.6,n+.3*(m-.5)+.1*smoothstep(.06,.5,r));vec3 c=mix(vec3(.022,.027,.032)*(.6+.8*m),vec3(.17,.2,.225)*(.7+.6*m),s);float road=smoothstep(.02,.014,abs(q.x+.09*sin(q.y*7.)))*step(0.,-q.y);c=mix(c,vec3(.012,.014,.017),road*.85);gl_FragColor=vec4(c*1.25,1.);}"); snow.colorSpace = T.SRGBColorSpace;
    const gr = new T.Mesh(new T.PlaneGeometry(620, 620), new T.MeshStandardMaterial({ map: snow, roughness: 0.96, metalness: 0 })); gr.rotation.x = -Math.PI / 2; gr.position.y = GR; gr.receiveShadow = true; pad.add(gr);
    const D = [], A = [];
    /* стіл: плита на опорах, полумʼяний жолоб, захвати */
    for (const s of [-1, 1]) D.push(B(3.6, 1.5, 9.4, s * 3.1, GR + 0.75, 0)); D.push(B(2.7, 1.5, 2.6, 0, GR + 0.75, -3.4), B(2.7, 1.5, 2.6, 0, GR + 0.75, 3.4)); A.push(B(9.9, 0.16, 0.3, 0, GR + 1.5, 4.7), B(9.9, 0.16, 0.3, 0, GR + 1.5, -4.7), B(0.3, 0.16, 9.4, 4.85, GR + 1.5, 0), B(0.3, 0.16, 9.4, -4.85, GR + 1.5, 0));
    for (const x of [-1, 1]) for (const q of [-1, 1]) D.push(B(0.34, 3.4, 0.34, x * 1.75, GR + 2.9, q * 1.75, q * -0.16, 0, x * 0.16), B(0.7, 0.3, 0.7, x * 1.5, GR + 4.4, q * 1.5));
    for (let i = 0; i < 9; i++) A.push(B(1.5, 0.09, 0.3, -1.9, GR + 0.1 + i * 0.17, 6.5 - i * 0.22)); D.push(B(13, 0.42, 0.42, -11.6, GR + 0.9, -2.6), B(13, 0.3, 0.3, -11.6, GR + 1.5, -2.6)); for (let i = 0; i < 6; i++) D.push(B(0.2, 1.4, 0.7, -6.2 - i * 2.2, GR + 0.6, -2.6));
    /* вежа обслуговування */
    const tx = 6.3, tz = -1.5, tw = 1.05, top = 12.4, lat = (x, z, w, y0, y1, q, st0) => { for (const a of [-1, 1]) for (const b of [-1, 1]) D.push(B(q, y1 - y0, q, x + a * w, (y0 + y1) / 2, z + b * w)); for (let y = y0 + st0; y <= y1; y += st0) { for (const a of [-1, 1]) { A.push(B(w * 2, q * 0.7, q * 0.7, x, y, z + a * w), B(q * 0.7, q * 0.7, w * 2, x + a * w, y, z)); const L = Math.hypot(w * 2, st0), an = Math.atan2(st0, w * 2) * ((Math.round((y - y0) / st0) % 2) ? 1 : -1); D.push(B(L, q * 0.5, q * 0.5, x, y - st0 / 2, z + a * w, 0, 0, an), B(q * 0.5, q * 0.5, L, x + a * w, y - st0 / 2, z, an, 0, 0)); } } };
    lat(tx, tz, tw, GR, top, 0.17, 1.55); for (let y = GR + 3.1; y < top; y += 3.1) D.push(B(2.7, 0.1, 2.7, tx, y, tz)); D.push(B(0.7, top - GR, 0.7, tx, (top + GR) / 2, tz), B(1.6, 1.1, 1.6, tx, top + 0.5, tz), B(0.07, 3.6, 0.07, tx, top + 2.6, tz)); A.push(B(4.2, 0.22, 0.3, tx - 1.4, top + 1.2, tz));
    lat(-9.4, -5, 0.34, GR, 9, 0.09, 1.4); D.push(B(0.05, 3, 0.05, -9.4, 10.4, -5)); lat(12.6, -9, 0.34, GR, 7, 0.09, 1.4);
    mesh(D, dk); mesh(A, st);
    /* рукави вежі: перед стартом відходять */
    const R = []; [[6.7, 1.0], [2.7, 2.72], [-2.55, 2.72], [-5.9, 1.9]].forEach(([y, x1], i) => { const w = tx - tw - x1, x = x1 + w / 2; R.push(B(w, 0.09, 0.09, x, y + 0.26, tz + 0.75), B(w, 0.09, 0.09, x, y - 0.26, tz + 0.75), B(w, 0.09, 0.09, x, y + 0.26, tz + 1.4), B(w, 0.09, 0.09, x, y - 0.26, tz + 1.4), B(w, 0.05, 0.6, x, y - 0.24, tz + 1.08), B(0.34, 0.74, 0.9, x1 + 0.15, y, tz + 1.1)); for (let a = 0.3; a < w; a += 0.52) R.push(B(0.05, 0.56, 0.05, x1 + a, y, tz + 1.4), B(0.05, 0.62, 0.05, x1 + a + 0.2, y, tz + 1.4, 0, 0, 0.75)); }); P.arms = mesh(R, st);
    /* заправні шланги */
    const H = []; [[2.1, -5.2], [1.6, 0.2]].forEach(([x1, y]) => { for (let i = 0; i < 10; i++) { const a = i / 10, b = (i + 1) / 10, f = (q) => [mix(x1, tx - tw, q), y + Math.pow(q * 2 - 1, 2) * 0.9 - 0.9 + q * 0.7], [x0, y0] = f(a), [x2, y2] = f(b); H.push(B(Math.hypot(x2 - x0, y2 - y0) + 0.05, 0.1, 0.1, (x0 + x2) / 2, (y0 + y2) / 2, tz + 0.5, 0, 0, Math.atan2(y2 - y0, x2 - x0))); } }); P.hose = mesh(H, dk);
    /* люди й машина — щоб було видно, який він великий */
    const pp = new T.InstancedMesh(new T.CapsuleGeometry(0.085, 0.2, 3, 8), new T.MeshStandardMaterial({ roughness: 0.8 }), 9), M = new T.Matrix4(); [[-2.6, 7.6], [-2.2, 7.9], [-1.1, 7.2], [4.4, 7.4], [4.8, 7.1], [-6.5, 5.4], [7.9, 3.4], [2.2, 9.3], [-4.6, 8.8]].forEach(([x, q], i) => { pp.setMatrixAt(i, M.makeTranslation(x, GR + 0.19, q)); pp.setColorAt(i, new T.Color(i % 3 ? 0xc65a1e : 0xbfd6e2)); }); pp.castShadow = true; pad.add(pp);
    mesh([B(1.7, 0.5, 0.62, 8.6, GR + 0.52, 6.2, 0, 0.5, 0), B(0.5, 0.62, 0.62, 7.45, GR + 0.52, 6.83, 0, 0.5, 0)], st);
    /* будівлі й обрій */
    const bl = [], wp = []; for (let i = 0; i < 46; i++) { const a = rnd(-2.95, -0.2), r = rnd(46, 120), h = rnd(1.4, 6.5), w = rnd(3, 11), x = Math.cos(a) * r, q = Math.sin(a) * r; if (Math.abs(x) < 9 && r < 60) continue; bl.push(B(w, h, rnd(3, 8), x, GR + h / 2, q)); for (let j = 0; j < 7; j++) wp.push(x + rnd(-w, w) * 0.5, GR + rnd(0.4, h), q + 4.2); } mesh(bl, dk).castShadow = false;
    for (let i = 0; i < 130; i++) { const a = rnd(-3.4, 0.3), r = rnd(60, 190); wp.push(Math.cos(a) * r, GR + rnd(0.4, 1.6), Math.sin(a) * r); }
    const lg = new T.BufferGeometry(); lg.setAttribute("position", new T.Float32BufferAttribute(wp, 3)); pad.add(new T.Points(lg, new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { d: { value: dpr } }, vertexShader: "varying float f;uniform float d;void main(){f=fract(position.x*7.31);vec4 p=modelViewMatrix*vec4(position,1.);gl_PointSize=d*clamp(260./-p.z,1.8,5.);gl_Position=projectionMatrix*p;}", fragmentShader: "varying float f;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(mix(vec3(1.,.62,.3),vec3(.35,.9,.95),step(.45,f))*smoothstep(1.,.1,r)*1.1,1.);}" })));
    const hv = [], hn = 520; for (let i = 0; i < hn; i++) { const q = (j) => { const a = j / hn * 6.2832, y = 9 + 9 * Math.sin(a * 3 + 1) * Math.sin(a * 7) + 3.4 * Math.sin(a * 23) + 1.5 * Math.sin(a * 51); return [Math.cos(a) * 285, GR + Math.max(1.5, y + 1.1 * Math.sin(a * 97) + 0.7 * Math.sin(a * 211 + 2)), Math.sin(a) * 285]; }, a = q(i), b = q(i + 1), a0 = [a[0], GR - 3, a[2]], b0 = [b[0], GR - 3, b[2]]; hv.push(...a0, ...b0, ...b, ...a0, ...b, ...a); }
    const hg = new T.BufferGeometry(); hg.setAttribute("position", new T.Float32BufferAttribute(hv, 3)); P.hills = new T.Mesh(hg, new T.MeshBasicMaterial({ side: T.DoubleSide, fog: false, toneMapped: false })); pad.add(P.hills);
    /* прожектори */
    const F = []; P.lampS = []; [[-7.6, 5.4], [9.8, 4.4], [-13.5, -8], [16, -6]].forEach(([x, q], i) => { const h = i < 2 ? 3.6 : 6.5; F.push(B(0.13, h, 0.13, x, GR + h / 2, q), B(1.3, 0.7, 0.2, x, GR + h, q, -0.3, x < 0 ? 0.6 : -0.6, 0)); P.lampS.push(spr(pad, 0xbff4ff, x, GR + h, q + 0.2, i < 2 ? 2.3 : 3.6), spr(pad, 0x35c8d8, x, GR + h, q + 0.1, i < 2 ? 8 : 13, { opacity: 0.32 })); }); mesh(F, dk);
    const pool = new T.Mesh(new T.PlaneGeometry(46, 46), new T.MeshBasicMaterial({ map: glow, color: 0x3fb7c4, transparent: true, opacity: 0.4, blending: T.AdditiveBlending, depthWrite: false, fog: false })); pool.rotation.x = -Math.PI / 2; pool.position.y = GR + 0.03; pad.add(pool); P.pool = pool;
    P.tl = []; for (let y = GR + 2; y < top; y += 3.1) P.tl.push(spr(pad, 0x9fefff, tx - tw, y + 0.8, tz + tw + 0.1, 0.9)); P.red = [spr(pad, 0xff3a2a, tx, top + 4.4, tz, 1.5), spr(pad, 0xff3a2a, -9.4, 11.9, -5, 1.3), spr(pad, 0xff3a2a, 12.6, 7.2, -9, 1.2)];
    /* прискорювачі — частина корабля лише до космосу */
    P.boost = new T.Group(); ship.add(P.boost); const b1 = [], b2 = []; P.bj = []; for (const s of [-1, 1]) { b1.push(L8([[-8.9, 0], [-8.9, 0.62], [-8.2, 0.82], [0.4, 0.82], [1.5, 0.5], [2.1, 0.12], [2.12, 0]], 0, s * 1.95, -1.75, 18, 0)); [-7.4, -4.6, -1.8].forEach((x) => b2.push(L8([[x, 0.8], [x, 0.87], [x + 0.3, 0.87], [x + 0.3, 0.8]], 0, s * 1.95, -1.75, 18, 0))); b2.push(L8([[-9.6, 0.62], [-8.9, 0.36], [-8.9, 0.3], [-9.6, 0.56], [-9.6, 0.62]], 0, s * 1.95, -1.75, 18, 0), B(0.3, 0.4, 1.2, -6.9, s * 1.5, -1.1), B(0.3, 0.4, 1.2, -0.6, s * 1.5, -1.0)); P.bj.push(spr(P.boost, 0xffc48a, -10, s * 1.95, -1.75, 4, { opacity: 0 })); }
    P.white = hullMat.clone(); P.white.color.set(0xaab4bf); P.white.metalness = 0.25; mesh(b1, P.white, P.boost); mesh(b2, dk, P.boost);
    /* сніг */
    const sn = new Float32Array(900 * 3); for (let i = 0; i < 900; i++) { sn[i * 3] = rnd(-24, 24); sn[i * 3 + 1] = rnd(28); sn[i * 3 + 2] = rnd(-24, 26); } const sg = new T.BufferGeometry(); sg.setAttribute("position", new T.BufferAttribute(sn, 3));
    P.snow = new T.Points(sg, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, d: { value: dpr } }, vertexShader: `uniform float t,d;varying float a;void main(){vec3 q=position;q.y=mod(q.y-t*(1.+.5*fract(q.x*3.1)),28.)+(${GR.toFixed(1)});q.x+=sin(t*.5+q.z)*.7+t*0.;a=.35+.5*fract(q.z*5.7);vec4 p=modelViewMatrix*vec4(q,1.);gl_PointSize=d*clamp(95./-p.z,1.4,6.);gl_Position=projectionMatrix*p;}`, fragmentShader: "varying float a;void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(.86,.95,1.,a*smoothstep(1.,.2,r));}" })); P.snow.frustumCulled = false; pad.add(P.snow);
    /* пара (завжди) і дим старту */
    P.steam = Array.from({ length: 22 }, (_, i) => { const m = new T.Sprite(new T.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0 })); m.o = rnd(); m.s = i % 2 ? 1 : -1; m.q = i; m.r = rnd(6.28); pad.add(m); return m; });
    P.smoke = Array.from({ length: SMOKE }, (_, i) => { const m = new T.Sprite(new T.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false, opacity: 0 })); m.o = i / SMOKE; m.a = rnd(6.28); m.v = rnd(0.6, 1.4); m.visible = false; m.material.rotation = rnd(6.28); pad.add(m); return m; });
  }

  /* ------------------------------------------------------------ перемикання --- */
  let mode = "", now = {}, wide = false, night = false;
  function set(p, w) {
    now = p; wide = w; const pd = p.st !== "fly", hr = new Date().getHours(); night = hr >= 21 || hr < 5;
    if (pd && !P) buildPad(); pad.visible = pd; space.visible = !pd; if (P) P.boost.visible = p.st === "pad"; mode = p.st;
    if (pd) {
      padSky(night); const fog = night ? 0x0b2027 : 0x3d3a3b; scene.fog = new T.Fog(fog, 55, 230); P.hills.material.color.set(night ? 0x050d12 : 0x11181d); stars.material.uniforms.o.value = night ? 0.85 : 0.22; dome.rotation.y = 0;
      sun.color.set(night ? 0xc4ecf6 : 0xffd2a4); sun.intensity = night ? 2.2 : 2.5; sun.position.set(-9, 11, 14); hemi.color.set(night ? 0x23495c : 0x5b7f92); hemi.groundColor.set(night ? 0x2c5f69 : 0x5a5f60); hemi.intensity = night ? 0.95 : 1.1; rim.color.set(0x4fdcea); rim.intensity = night ? 1.7 : 1.2; rim.position.set(9, -7, 9);
      const c = night ? 0xa9d3da : 0xd9cdc4; P.steam.concat(P.smoke).forEach((m) => m.material.color.set(c)); P.arms.position.x = P.hose.position.x = 0; P.smoke.forEach((m) => { m.visible = false; }); P.hose.visible = true;
    } else {
      const a = WHERE[p.lib] || WHERE[""], b = WHERE[p.next] || a, f = clamp(p.f || 0), sk = f > 0.6 ? b : a; spaceSky("s-" + (f > 0.6 ? p.next : p.lib), sk.sky || DEEP); scene.fog = null; stars.material.uniforms.o.value = 1; dome.material.uniforms.k.value = 1; belt.visible = !!(a.belt && f < 0.8 || b.belt && f > 0.5);
      sun.color.set(0xffecd2); sun.intensity = 4.2; sun.position.set(...(wide ? [-9, 13, 11] : [-3, 15, 5])); if (!wide) sun.intensity = 3; hemi.color.set(0x2a3444); hemi.groundColor.set(0x44688f); hemi.intensity = 0.6; rim.color.set(0x7db4f0); rim.intensity = 1.1; rim.position.set(6, -9, -10);
      const same = orbit = !!(p.next && a.body && a.body === b.body); A = body(p.lib || ""); Z = p.next && p.next !== p.lib && !same ? (b.body && !b.body.sun ? body(p.next) : mark) : null; mark.visible = Z === mark; E = same && a.body === MOON ? body("") : null;
      Object.values(bodies).forEach((g) => { if (g) g.visible = g === A || g === Z || g === E; }); au = [a.body && a.body.au, (b.body && b.body.au)]; move(f);
    }
  }

  /* місце на відрізку, f — частка шляху. Прибуття (f=1) і наступний відліт (f=0) — той самий кадр: тіло поруч, унизу */
  let A = null, Z = null, E = null, au = [], orbit = false;
  function move(f) {
    const v = wide ? VIEW.wide : VIEW.tall, dir = (h, e) => V3(Math.sin(h - v.az) * Math.cos(e), Math.sin(e), -Math.cos(h - v.az) * Math.cos(e));          // h — вправо від погляду за замовчуванням, e — вгору
    const ahead = wide ? dir(0.2, 0.05) : dir(0.118, 0.075), aft = wide ? dir(2.75, -0.12) : dir(2.9, -0.1), low = wide ? dir(0.34, -0.86) : dir(0.1, -0.86);
    const put = (g, x, far) => { if (!g) return; if (g === mark) { g.position.copy(far).multiplyScalar(230); return; } if (g.sun) { g.position.copy(aft).multiplyScalar(200); g.scale.setScalar(1 / (1 + x)); g.r = 60 * g.core * g.scale.x; return; } const soft = g.k === "star" || g.k === "rift", q = 1.6 + FAR * x;
      if (soft) { const k = Math.pow(clamp(x), 0.5); g.position.copy(wide ? dir(0.17, 0.0) : dir(0.06, 0.06)).lerp(far, k).normalize().multiplyScalar(mix(157, 200, k)); g.scale.setScalar((wide ? 0.72 : 0.5) / (1 + 11 * x)); }
      else { const k = 1 - Math.pow(1.6 / q, 0.8), r = Math.min(q * 60, 230); g.position.copy(low).lerp(far, k).normalize().multiplyScalar(r); g.scale.setScalar(r / (q * 60)); }
      g.r = 60 * g.scale.x * (soft ? g.core || 0.3 : 1); g.rotation.set(0.35, 3.4, 0.3); };
    /* відліт: спершу планета лишається під кораблем, а за добу-дві відходить за корму */
    if (A && !orbit && A.k !== "star" && A.k !== "rift") { const q = 1.6 + (A.k === "earth" ? 60 : FAR) * f, k = ease((q - 5) / 15), r = Math.min(q * 60, 230), e = -(0.185 + Math.asin(1 / q)); A.position.copy(dir(mix(wide ? 0.34 : 0.1, wide ? 2.75 : 2.9, k), mix(e, -0.12, k))).multiplyScalar(r); A.scale.setScalar(r / (q * 60)); A.r = 60 * A.scale.x; A.rotation.set(0.35, 3.4, 0.3); }
    else put(A, orbit ? 0 : f, aft); put(Z, 1 - f, ahead);
    if (E) { E.position.copy(dir(wide ? 0.2 : 0.1, mix(wide ? 0.13 : 0.085, -0.26, f))).multiplyScalar(260); E.scale.setScalar(260 * 0.026 / 60); E.r = 260 * 0.026; E.rotation.set(0.35, 3.4, 0.3); }          // Земля заходить за обрій Місяця
    const q = au[0] ? mix(au[0], au[1] || au[0], f) : 0; star.visible = !!q; if (q) { star.children[0].scale.setScalar(2.6 / q + 0.5); star.children[1].scale.setScalar(34 / Math.sqrt(q)); star.children[2].scale.setScalar(110 / Math.sqrt(q)); }
  }

  function tick(t, dt, power, L) {
    if (mode === "fly") { if (!calm) dust.material.uniforms.s.value = (dust.material.uniforms.s.value + dt * (2.5 + power * 22)) % 90; Object.values(bodies).forEach((g) => { if (!g || !g.visible) return; if (g.ball) g.ball.rotation.y = t * 0.0035; if (g.rift) g.children.forEach((m, i) => { m.material.rotation = 0.35 + 0.04 * Math.sin(t * 0.3 + i); }); }); belt.rotation.y = Math.sin(t * 0.01) * 0.1; return; }
    P.snow.material.uniforms.t.value = t; P.red.forEach((s, i) => { s.material.opacity = (t * 0.5 + i * 0.33) % 1 < 0.45 ? 1 : 0.12; });
    /* пара: холодні баки «дихають»; більше Імпульсу — повніші баки, більше пари */
    P.steam.forEach((m) => { const q = (t * (0.085 + 0.03 * m.o) + m.o) % 1, low = m.q % 3 === 0, y0 = low ? GROUND + 1.6 : m.q % 3 === 1 ? -6.2 : -3.4; m.position.set(m.s * (low ? 1.2 + q * 6.5 : 1.9 + q * 3.4) + 0.3 * Math.sin(t * 0.4 + m.r), y0 + (low ? q * 1.5 : 0.4 * q - q * q * 2.2), low ? 2.4 + q * 2.4 * Math.sin(m.r) : -0.2 + Math.sin(m.r) * 1.2); m.scale.setScalar((low ? 2 : 0.9) + q * (low ? 5.5 : 3.6)); m.material.rotation = m.r + t * 0.04; m.material.opacity = (now.st === "home" ? 0.12 : 0.34 + power * 0.4) * Math.min(1, q * 7) * (1 - q); });
    if (!L) return;
    const on = ease((L.t - 1.8) / 1.6), h = L.h; P.arms.position.x = P.hose.position.x = 2.2 * ease((L.t - 0.6) / 2); P.bj.forEach((m, i) => { m.material.opacity = on; m.scale.set(9 + 2 * Math.sin(t * 41 + i), 9 + 2 * Math.sin(t * 37 + i), 1); });
    P.smoke.forEach((m) => { const q = (L.t - 1.9) * 0.26 * m.v - m.o * 0.75; if (q <= 0) return; m.visible = true; const e = 1 - Math.exp(-q * 2.2), r = 2 + e * 27 * m.v; m.position.set(Math.cos(m.a) * r, GROUND + 1.2 + e * 5.5 * m.v, Math.sin(m.a) * r * 0.7); m.scale.setScalar(4 + e * 17); m.material.opacity = 0.62 * Math.min(1, q * 5) * Math.exp(-q * 0.55); });
    P.pool.material.opacity = 0.4 + on * 0.6 * Math.exp(-h * 0.04); P.pool.material.color.set(on > 0.3 ? 0xffb878 : 0x3fb7c4); dome.material.uniforms.k.value = mix(1, 0.12, ease(h / 85)); stars.material.uniforms.o.value = mix(night ? 0.85 : 0.22, 1, ease(h / 70)); scene.fog.near = 62 + h; scene.fog.far = 250 + h * 2;
  }
  return { set, tick, move: (f) => { if (mode === "fly") move(f); }, dust, WHERE, leg: () => ({ from: A, to: orbit ? A : Z, earth: E }), get night() { return night; } };
}
