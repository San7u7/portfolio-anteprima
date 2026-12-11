/* STOFFA 07/12 · le foto di Nordal («Le scelte», «Il numero») diventano teli appesi.
   Arricchimento progressivo: senza WebGL2 o con movimento ridotto resta la foto ferma, identica.
   Il titolo resta testo HTML sopra il telo; il gradiente per leggerlo è dipinto sulla stoffa e la segue. */
(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const probe = document.createElement('canvas').getContext('webgl2');
  if (!probe) return;
  probe.getExtension('WEBGL_lose_context')?.loseContext();

  const COLS = 40, ROWS = 50;
  const VS = `#version 300 es
  in vec2 p; uniform float t, sw, ph; uniform vec2 m; uniform float mp, asp;
  out vec2 uv; out vec3 wp;
  void main(){
    uv = p;
    float hang = p.y * p.y;                     // in alto è cucito, in basso pesa
    vec2 q = vec2(p.x * asp, p.y);
    float z = 0.0;
    z += 0.018 * sin(q.x * 9.0 + t * 1.3 + ph) * hang;            // respiro
    z += 0.012 * sin(q.x * 17.0 - t * 2.1 + q.y * 4.0) * hang;     // pieghe fini
    z += sw * 0.09 * sin(q.x * 6.0 + q.y * 3.0 + t * 3.0) * hang;  // onda dello scorrimento
    vec2 d = q - vec2(m.x * asp, m.y);
    float b = exp(-dot(d, d) * 28.0) * mp;                         // il dito spinge la stoffa
    z -= 0.10 * b;
    vec2 xy = p * 2.0 - 1.0;
    xy.x += sw * 0.035 * hang * sin(t * 2.0 + ph);                 // l'orlo segue lo scorrimento
    xy.y += -0.012 * hang * (1.0 - cos(q.x * 9.0 + t)) ;           // l'orlo si arriccia appena
    xy += normalize(d + 1e-4) * b * 0.02 * vec2(1.0 / asp, 1.0);
    wp = vec3(xy, z);
    gl_Position = vec4(xy.x * 0.94, -xy.y * 0.93 + 0.004, z, 1.0 - z * 1.6);
  }`;
  const FS = `#version 300 es
  precision highp float;
  in vec2 uv; in vec3 wp; uniform sampler2D tx; uniform vec4 cv; uniform float gh; out vec4 o;
  void main(){
    vec3 n = normalize(cross(dFdx(wp), dFdy(wp)));
    vec3 L = normalize(vec3(-0.4, 0.6, 1.0));
    float sh = clamp(dot(n, L) * 0.45 + 0.72, 0.62, 1.1);         // pieghe: luce e ombra
    vec3 c = texture(tx, uv * cv.zw + cv.xy).rgb * sh;
    // gradiente del titolo, uguale a quello della pagina (0 → .6 al 55% → .9 in fondo), dipinto sulla stoffa
    float k = clamp((uv.y - (1.0 - gh)) / gh, 0.0, 1.0);
    float a = k < 0.55 ? 0.6 * k / 0.55 : 0.6 + 0.3 * (k - 0.55) / 0.45;
    c = mix(c, vec3(0.039, 0.031, 0.094), a);
    o = vec4(c, 1.0);
  }`;

  const sh = (gl, type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw gl.getShaderInfoLog(s); return s; };

  // griglia di triangoli
  const verts = [], idx = [];
  for (let y = 0; y <= ROWS; y++) for (let x = 0; x <= COLS; x++) verts.push(x / COLS, y / ROWS);
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const a = y * (COLS + 1) + x, b = a + 1, c = a + COLS + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }

  let lastY = scrollY, vel = 0;
  const teli = [];

  function telo(ph, img, i) {
    const cnv = document.createElement('canvas');
    cnv.setAttribute('aria-hidden', 'true');
    cnv.style.cssText = 'position:absolute;inset:-3%;width:106%;height:106%;display:block';
    const gl = cnv.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });
    if (!gl) return;
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl, gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl, gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(pr); gl.useProgram(pr);
    const vb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(verts), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW);
    const U = n => gl.getUniformLocation(pr, n);
    const u = { t: U('t'), sw: U('sw'), ph: U('ph'), m: U('m'), mp: U('mp'), asp: U('asp'), cv: U('cv'), gh: U('gh') };
    gl.uniform1f(u.ph, i * 1.7);
    gl.enable(gl.DEPTH_TEST);

    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.generateMipmap(gl.TEXTURE_2D);

    // object-fit: cover + object-position + scale() come nella foto originale
    const st = getComputedStyle(img);
    const [px, py] = st.objectPosition.split(' ').map(v => parseFloat(v) / 100);
    const sc = parseFloat((img.style.transform.match(/scale\(([\d.]+)/) || [0, 1])[1]);

    const T = { ph, img, cnv, gl, u, sc, px, py, vis: false, m: [0.5, 0.5], mp: 0, mpT: 0, ok: false };
    function size() {
      const r = cnv.getBoundingClientRect(), dpr = Math.min(devicePixelRatio, 2);
      cnv.width = Math.round(r.width * dpr); cnv.height = Math.round(r.height * dpr);
      gl.viewport(0, 0, cnv.width, cnv.height);
      const ca = ph.clientWidth / ph.clientHeight, ia = img.naturalWidth / img.naturalHeight;
      let w = 1, h = 1; if (ia > ca) w = ca / ia; else h = ia / ca;
      w /= sc; h /= sc;
      gl.uniform4f(u.cv, (1 - w) * px, (1 - h) * (sc > 1 ? 0 : py), w, h);
      gl.uniform1f(u.asp, ca);
      const ah = parseFloat(getComputedStyle(ph, '::after').height) / ph.clientHeight;
      gl.uniform1f(u.gh, ah > 0 && ah <= 1 ? ah : 0.58);
    }
    T.size = size;

    const pt = e => { const r = ph.getBoundingClientRect(); T.m = [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
    ph.addEventListener('pointermove', e => { pt(e); T.mpT = 1; }, { passive: true });
    ph.addEventListener('pointerdown', e => { pt(e); T.mpT = 1; }, { passive: true });
    ph.addEventListener('pointerleave', () => { T.mpT = 0; });
    ph.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') T.mpT = 0; });

    ph.prepend(cnv);
    ph.classList.add('stoffa-on');
    new ResizeObserver(size).observe(ph);
    new IntersectionObserver(([en]) => { T.vis = en.isIntersecting; }, { rootMargin: '100px' }).observe(ph);
    teli.push(T);
  }

  const css = document.createElement('style');
  css.textContent = `.stoffa-on{overflow:visible!important;background:transparent!important;border-radius:0!important}
.stoffa-on>img{visibility:hidden}
.stoffa-on::after{visibility:hidden}
.stoffa-on>canvas{pointer-events:none}`;
  document.head.append(css);

  // la pagina si ricostruisce dopo il caricamento: aggancio ogni foto nuova, una volta sola
  const scan = () => document.querySelectorAll('#scelte .s1-ph, #numero .n2-ph').forEach((ph, i) => {
    const img = ph.querySelector('img');
    if (!img || img.dataset.stoffa) return;
    img.dataset.stoffa = '1';
    const go = () => { try { telo(ph, img, i); } catch (e) { console.warn('stoffa', e); } };
    img.loading = 'eager';
    img.complete && img.naturalWidth ? go() : img.addEventListener('load', go, { once: true });
  });
  scan();
  new MutationObserver(scan).observe(document.documentElement, { childList: true, subtree: true });
  // via i teli staccati dal documento
  setInterval(() => { for (let k = teli.length; k--;) if (!teli[k].cnv.isConnected) teli.splice(k, 1); }, 2000);

  let t0 = performance.now(), prev = t0;
  function frame(now) {
    const dt = Math.min((now - prev) / 1000, 0.05); prev = now;
    const dy = scrollY - lastY; lastY = scrollY;
    vel += (Math.max(-1, Math.min(1, dy / 40)) - vel) * Math.min(1, dt * 6);   // molla morbida
    for (const T of teli) {
      if (!T.vis) continue;
      T.mp += (T.mpT - T.mp) * Math.min(1, dt * 8);
      const { gl, u } = T;
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1f(u.t, (now - t0) / 1000);
      gl.uniform1f(u.sw, vel);
      gl.uniform2f(u.m, T.m[0], T.m[1]);
      gl.uniform1f(u.mp, T.mp);
      gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_SHORT, 0);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
