/* STOFFA HOME 11/12 · testata della home: teli sulla diagonale (stile DomGL Cloth, codice nostro: WebGL2 + verlet).
   Approvata da Giovanni l'11/12 (computer e iPhone). La pagina scorre normalmente: lo scorrimento dentro la testata fa avanzare i teli.
   Arricchimento progressivo: senza WebGL2 o con movimento ridotto non fa nulla e resta l'apertura di prima.
   La sezione la crea questo script e la rimette se la pagina si ricostruisce; l'apertura di prima è solo nascosta (CSS). */
(() => {
if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
const probe = document.createElement('canvas').getContext('webgl2');
if (!probe) return;
probe.getExtension('WEBGL_lose_context')?.loseContext();

const LAVORI = [
  { n: 'Nordal',          h: './Caso_Nordal.dc.html',        i: './assets/cb24a293408bf6a6a323f6d78ca02600.jpg' },
  { n: 'Plus Italia',     h: './Caso_Plus.dc.html',          i: './assets/cf80c31d80ca2981ab9faafedc3bbd19.jpg' },
  { n: 'Appress OS',      h: './Progetto_AppressOS.dc.html', i: './assets/6392b5671f18682e842d0fda33ad4917.jpg' },
  { n: 'The Yard',        h: './Caso_TheYard.dc.html',       i: './assets/ceff82a7465045930d2fc21da3feed03.jpg' },
  { n: 'Scuola Nautica',  h: './Caso_SNM.dc.html',           i: './assets/c0841f89affbc2de1d30f95b93a6285b.jpg' },
  { n: 'Simposio',        h: './Progetto_Simposio.dc.html',  i: './assets/7eea2e8dc6ccb607ceb5272d6eaec2e2.jpg' },
];
const N = LAVORI.length;

const css = document.createElement('style');
css.textContent = `@import url('https://fonts.googleapis.com/css2?family=Geist+Mono:wght@400;500&family=Geist:wght@500&display=swap');
#inizio>.hero-tr{display:none!important}
#stoffa{position:relative;height:calc(${N - 1} * 60vh + 100vh);background:#d9d9d7;color:#111}
#stoffa .st-in{position:sticky;top:48px;height:calc(100vh - 48px);height:calc(100svh - 48px);overflow:hidden}
#stoffa .st-nomi{position:absolute;inset:0;pointer-events:none}
#stoffa .st-nomi a{position:absolute;left:50%;top:50%;font:500 clamp(64px,13vw,210px)/1 'Geist',Helvetica,Arial,sans-serif;letter-spacing:-.045em;color:#111;text-decoration:none;white-space:nowrap;will-change:transform,opacity,filter;pointer-events:auto}
#stoffa .st-nomi a:focus-visible{outline:2px solid #111;outline-offset:8px}
#stoffa canvas{position:absolute;inset:0;width:100%;height:100%;display:block;cursor:grab;touch-action:pan-y}
#stoffa canvas.presa{cursor:grabbing}
#stoffa canvas.sopra{cursor:pointer}
#stoffa .st-ui{position:absolute;z-index:2;font:500 11px/1.6 'Geist Mono',ui-monospace,monospace;letter-spacing:.04em;text-transform:uppercase;pointer-events:none}
#stoffa .st-bl{left:96px;bottom:28px;max-width:360px}
#stoffa .st-bl p{text-transform:none;letter-spacing:0;font-size:12px;line-height:1.5;color:#3a3a38;margin:0 0 10px}
#stoffa .st-br{right:96px;bottom:28px;display:flex;gap:22px;color:#8a8a88}
@media (max-width:640px){
  #stoffa .st-nomi a{font-size:clamp(48px,17vw,96px)}
  #stoffa .st-bl{left:16px;bottom:16px;right:16px;max-width:none}
  #stoffa .st-br{right:16px;top:16px;bottom:auto}
}`;
document.head.append(css);

// ---------- sezione ----------
const sec = document.createElement('section');
sec.id = 'stoffa'; sec.setAttribute('aria-label', 'Lavori');
sec.innerHTML = `<div class="st-in"><div class="st-nomi"></div><canvas aria-hidden="true"></canvas>
<div class="st-ui st-bl"><p>Faccio social e pubblicità Meta per aziende siciliane. Costruisco strumenti e sistemi di automazione AI per migliorare l'efficienza e la qualità del mio lavoro.</p><span class="st-conta" aria-live="polite">01 / ${String(N).padStart(2, '0')}</span></div>
<div class="st-ui st-br" aria-hidden="true"><span>scroll, drag, click</span></div></div>`;
const nomi = sec.querySelector('.st-nomi'), cnv = sec.querySelector('canvas'), conta = sec.querySelector('.st-conta');
const A = LAVORI.map((L, k) => { const a = document.createElement('a'); a.href = L.h; a.textContent = L.n;
  a.addEventListener('focus', () => { const sc = sec.closest('.pg') || document.scrollingElement, r = sec.getBoundingClientRect();
    sc.scrollTop += r.top - (sc === document.scrollingElement ? 0 : sc.getBoundingClientRect().top) + k / (N - 1) * (sec.offsetHeight - innerHeight); });
  nomi.append(a); return a; });
// la pagina può ricostruirsi dopo il caricamento: rimetto la sezione prima di #inizio
const mount = () => { const ini = document.getElementById('inizio'); if (ini && sec.nextElementSibling !== ini) ini.before(sec); };
mount(); new MutationObserver(mount).observe(document.documentElement, { childList: true, subtree: true });

const gl = cnv.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true });
if (!gl) { sec.remove(); css.remove(); return; }

// ---------- scorrimento: viene dalla pagina ----------
let pos = 0, goal = 0, vel = 0, vis = true;
const mod = k => ((k % N) + N) % N;
const readScroll = () => { const r = sec.getBoundingClientRect(), span = sec.offsetHeight - innerHeight;
  goal = span > 0 ? Math.max(0, Math.min(1, -r.top / span)) * (N - 1) : 0; vis = r.bottom > 0 && r.top < innerHeight; };
document.addEventListener('scroll', readScroll, { passive: true, capture: true });   // la pagina scorre dentro .pg, non nella finestra

// ---------- geometria ----------
let W = 0, H = 0, DPR = 1, F = 1400, mobile = false;
function resize() {
  DPR = Math.min(devicePixelRatio || 1, 2); W = cnv.clientWidth || innerWidth; H = cnv.clientHeight || innerHeight; mobile = W < 640;
  cnv.width = Math.round(W * DPR); cnv.height = Math.round(H * DPR); gl.viewport(0, 0, cnv.width, cnv.height);
  F = Math.max(W, H) * 1.1; readScroll();
}
new ResizeObserver(resize).observe(cnv);
const diag = () => mobile ? { x: 0.42, y: -0.91, step: H * 0.42 } : { x: 0.86, y: -0.5, step: Math.min(W * 0.31, 460) };

// ---------- teli (verlet) ----------
const GX = 22, GY = 26, IT = 7;
function Telo(L, k) {
  const T = { L, k, P: new Float32Array(GX * GY * 3), O: new Float32Array(GX * GY * 3), tex: null, asp: 0.8, w: 0, h: 0, ok: false,
    vbo: gl.createBuffer(), seed: k * 2.3 + 0.7, slot: 0 };
  const img = new Image(); img.decoding = 'async'; img.src = L.i;
  img.onload = () => {
    T.asp = img.naturalWidth / img.naturalHeight;
    T.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, T.tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    T.ok = true; place(T);
  };
  return T;
}
const teli = LAVORI.map(Telo);
function dims(T) { const area = mobile ? 230 * 290 : 340 * 420; const h = Math.sqrt(area / T.asp); return [h * T.asp, h]; }
function anchor(T) {
  let s = T.k - pos; s = s - N * Math.round(s / N);
  const d = diag();
  return { x: d.x * d.step * s, y: d.y * d.step * s, z: Math.abs(s) * 70 + Math.sin(s * 1.7 + T.seed) * 40, s };
}
function place(T) {
  const [w, h] = dims(T); T.w = w; T.h = h;
  const a = anchor(T); T.slot = Math.round(a.s);
  const tilt = -0.35 + Math.sin(T.seed) * 0.5, c = Math.cos(tilt), sn = Math.sin(tilt);
  for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) {
    const u = i / (GX - 1) - 0.5, v = j / (GY - 1) - 0.5, q = (j * GX + i) * 3, x = u * w, y = v * h;
    T.P[q] = a.x + x * c - y * sn; T.P[q + 1] = a.y + x * sn + y * c; T.P[q + 2] = a.z + Math.sin(u * 5 + T.seed) * 18;
    T.O[q] = T.P[q]; T.O[q + 1] = T.P[q + 1]; T.O[q + 2] = T.P[q + 2];
  }
}

// presa (lo scorrimento verticale col dito resta alla pagina)
let grab = null, down = null, moved = 0;
const M = { x: 0, y: 0, px: 0, py: 0 };
const local = e => { const r = cnv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
function toWorld(cx, cy, z) { const k = (F + z) / F; return [(cx - W / 2) * k, (cy - H / 2) * k]; }
function proj(x, y, z) { const k = F / (F + z); return [x * k + W / 2, y * k + H / 2]; }
function pick(cx, cy) {
  let best = null, bd = (mobile ? 34 : 26) ** 2, bz = 1e9;
  for (const T of teli) { if (!T.ok) continue;
    for (let p = 0; p < GX * GY; p++) { const q = p * 3; const [sx, sy] = proj(T.P[q], T.P[q + 1], T.P[q + 2]);
      const d = (sx - cx) ** 2 + (sy - cy) ** 2; if (d < bd || (d < bd * 4 && T.P[q + 2] < bz - 40 && d < (mobile ? 50 : 40) ** 2)) { bd = Math.min(bd, d); bz = T.P[q + 2]; best = { T, p }; } } }
  return best;
}
cnv.addEventListener('pointerdown', e => {
  const [x, y] = local(e); down = { x, y, t: performance.now() }; moved = 0;
  grab = pick(x, y); if (grab) { cnv.setPointerCapture(e.pointerId); cnv.classList.add('presa'); }
  M.x = M.px = x; M.y = M.py = y;
});
cnv.addEventListener('pointermove', e => {
  const [x, y] = local(e); M.x = x; M.y = y;
  if (down) moved = Math.max(moved, Math.hypot(x - down.x, y - down.y));
  else if (e.pointerType === 'mouse') cnv.classList.toggle('sopra', !!pick(x, y));
});
const up = e => {
  if (!down) return;
  if (e.type === 'pointerup' && moved < 7 && performance.now() - down.t < 500) { const [x, y] = local(e); const h = pick(x, y); if (h) location.href = h.T.L.h; }
  if (grab) { const q = grab.p * 3, T = grab.T; T.O[q] = T.P[q] - (M.x - M.px) * 0.6; T.O[q + 1] = T.P[q + 1] - (M.y - M.py) * 0.6; }
  grab = null; down = null; cnv.classList.remove('presa');
};
cnv.addEventListener('pointerup', up); cnv.addEventListener('pointercancel', up);

// ---------- fisica ----------
function step(T, dt, t) {
  const P = T.P, O = T.O, w = T.w, h = T.h, rx = w / (GX - 1), ry = h / (GY - 1), rd = Math.hypot(rx, ry);
  const a = anchor(T), sl = Math.round(a.s);
  if (Math.abs(sl - T.slot) > N / 2 - 0.01) { place(T); return; }
  T.slot = sl;
  const damp = 0.985, g = 70 * dt * dt, sw = vel * 900, d = diag();
  for (let p = 0; p < GX * GY; p++) {
    const q = p * 3, i = p % GX, j = (p / GX) | 0;
    const vx = (P[q] - O[q]) * damp, vy = (P[q + 1] - O[q + 1]) * damp, vz = (P[q + 2] - O[q + 2]) * damp;
    O[q] = P[q]; O[q + 1] = P[q + 1]; O[q + 2] = P[q + 2];
    const u = i / GX, v = j / GY;
    const wind = Math.sin(t * 1.3 + u * 4 + v * 3 + T.seed) * 140 + Math.sin(t * 2.7 - v * 6 + T.seed * 2) * 70;
    P[q] += vx + (-sw * d.x * 0.6) * dt * dt;
    P[q + 1] += vy + g + (-sw * d.y * 0.6) * dt * dt;
    P[q + 2] += vz + (wind + sw * Math.sin(u * 6 + v * 5 + t * 3) * 0.8) * dt * dt;
  }
  const fo = Math.min(1, Math.abs(a.s) * 0.9), roll = Math.sin(t * 0.4 + T.seed) * (0.12 + 0.5 * fo);
  const tilt = (-0.35 + Math.sin(T.seed + t * 0.25) * 0.5) * (0.35 + 0.65 * fo) + vel * 1.2, c = Math.cos(tilt), sn = Math.sin(tilt);
  const K = grab && grab.T === T ? 0.012 : 0.05;
  for (const [i, j] of [[0, 0], [GX - 1, 0], [0, GY - 1], [GX - 1, GY - 1], [(GX / 2) | 0, (GY / 2) | 0]]) {
    const u = i / (GX - 1) - 0.5, v = j / (GY - 1) - 0.5, q = (j * GX + i) * 3;
    const lx = u * w * Math.cos(roll), lz = u * w * Math.sin(roll), ly = v * h;
    const tx = a.x + lx * c - ly * sn, ty = a.y + lx * sn + ly * c, tz = a.z + lz;
    const k = (i === ((GX / 2) | 0)) ? K * 1.6 : K;
    P[q] += (tx - P[q]) * k; P[q + 1] += (ty - P[q + 1]) * k; P[q + 2] += (tz - P[q + 2]) * k;
  }
  for (let it = 0; it < IT; it++) {
    for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) {
      const p = j * GX + i;
      if (i < GX - 1) link(P, p, p + 1, rx);
      if (j < GY - 1) link(P, p, p + GX, ry);
      if (i < GX - 1 && j < GY - 1) { link(P, p, p + GX + 1, rd); link(P, p + 1, p + GX, rd); }
      if (it % 2 === 0) { if (i < GX - 2) link(P, p, p + 2, rx * 2, 0.25); if (j < GY - 2) link(P, p, p + 2 * GX, ry * 2, 0.25); }
    }
    if (grab && grab.T === T) { const q = grab.p * 3, z = P[q + 2], [wx, wy] = toWorld(M.x, M.y, z); P[q] = wx; P[q + 1] = wy; P[q + 2] += (-140 - z) * 0.08; }
  }
}
function link(P, a, b, r, s = 0.5) {
  const qa = a * 3, qb = b * 3, dx = P[qb] - P[qa], dy = P[qb + 1] - P[qa + 1], dz = P[qb + 2] - P[qa + 2];
  const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, f = (d - r) / d * s;
  P[qa] += dx * f; P[qa + 1] += dy * f; P[qa + 2] += dz * f; P[qb] -= dx * f; P[qb + 1] -= dy * f; P[qb + 2] -= dz * f;
}

// ---------- disegno ----------
const VS = `#version 300 es
in vec3 p; in vec2 t; uniform vec2 res; uniform float f; out vec2 uv; out vec3 wp;
void main(){ uv = t; wp = p; float w = f + p.z;
  gl_Position = vec4(p.x * f / (res.x * .5), -p.y * f / (res.y * .5), (p.z / 3000.) * w, w); }`;
const FS = `#version 300 es
precision highp float; in vec2 uv; in vec3 wp; uniform sampler2D tx; out vec4 o;
void main(){
  vec3 n = normalize(cross(dFdx(wp), dFdy(wp)));
  vec3 L = normalize(vec3(-.35, -.7, -1.));
  float sh = .5 + .62 * abs(dot(n, L)), rim = pow(1. - abs(n.z), 3.) * .18;
  vec3 c = texture(tx, uv).rgb;
  float weave = .97 + .03 * sin(uv.x * 900.) * sin(uv.y * 900.);
  c = c * sh * weave + rim;
  if (!gl_FrontFacing) c *= .86;
  o = vec4(c, 1.);
}`;
const shd = (ty, src) => { const s = gl.createShader(ty); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw gl.getShaderInfoLog(s); return s; };
const pr = gl.createProgram(); gl.attachShader(pr, shd(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, shd(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
const uRes = gl.getUniformLocation(pr, 'res'), uF = gl.getUniformLocation(pr, 'f');
const UV = []; for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) UV.push(i / (GX - 1), j / (GY - 1));
const uvb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, uvb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(UV), gl.STATIC_DRAW);
const lT = gl.getAttribLocation(pr, 't'), lP = gl.getAttribLocation(pr, 'p');
const IDX = []; for (let j = 0; j < GY - 1; j++) for (let i = 0; i < GX - 1; i++) { const a = j * GX + i, b = a + 1, c = a + GX, d = c + 1; IDX.push(a, c, b, b, c, d); }
const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(IDX), gl.STATIC_DRAW);
gl.enable(gl.DEPTH_TEST);

// ---------- ciclo ----------
let prev = performance.now(), t = 0, lastIdx = -1;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min((now - prev) / 1000, 1 / 30); prev = now;
  if (!vis || !sec.isConnected) return;
  t += dt;
  const np = pos + (goal - pos) * Math.min(1, dt * 5);
  vel += ((np - pos) / Math.max(dt, 1e-3) * 0.08 - vel) * Math.min(1, dt * 6); pos = np;
  const lh = mobile ? Math.min(W * 0.17, 96) : Math.min(W * 0.13, 210);
  A.forEach((a, k) => { let s = k - pos; s -= N * Math.round(s / N); const as = Math.abs(s);
    a.style.transform = `translate(-50%,-50%) translateY(${-s * lh * 1.05}px)`;
    a.style.opacity = as < 0.5 ? 1 - as * 1.6 : Math.max(0.08, 0.26 - (as - 0.5) * 0.08);
    a.style.filter = as > 0.5 ? `blur(${Math.min(as * 2.5, 6)}px)` : 'none'; });
  const ci = mod(Math.round(pos)); if (ci !== lastIdx) { lastIdx = ci; conta.textContent = String(ci + 1).padStart(2, '0') + ' / ' + String(N).padStart(2, '0'); }
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.uniform2f(uRes, W, H); gl.uniform1f(uF, F);
  gl.bindBuffer(gl.ARRAY_BUFFER, uvb); gl.enableVertexAttribArray(lT); gl.vertexAttribPointer(lT, 2, gl.FLOAT, false, 0, 0);
  for (const T of teli) { if (!T.ok) continue;
    const [w, h] = dims(T); T.w = w; T.h = h;
    step(T, dt, t);
    gl.bindBuffer(gl.ARRAY_BUFFER, T.vbo); gl.bufferData(gl.ARRAY_BUFFER, T.P, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(lP); gl.vertexAttribPointer(lP, 3, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, T.tex);
    gl.drawElements(gl.TRIANGLES, IDX.length, gl.UNSIGNED_SHORT, 0);
  }
  M.px = M.x; M.py = M.y;
}
requestAnimationFrame(frame);
})();
