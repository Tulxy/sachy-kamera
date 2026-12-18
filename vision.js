// vision.js – kamera, kalibrace šachovnice a rozpoznání změněných polí

const S = 6; // vzorků na pole v každém směru
const CORNERS = ['a1', 'h1', 'h8', 'a8'];
const FILES = 'abcdefgh';

let video, overlay, octx, opts;
const proc = document.createElement('canvas');
const pctx = proc.getContext('2d', { willReadFrequently: true });

const st = {
  stream: null, H: null,
  calibrating: false, calibPts: [], onCalibrated: null,
  ref: null, prev: null, lastMotion: 0, armed: false,
};

export const sqIndex = sq => (sq.charCodeAt(1) - 49) * 8 + (sq.charCodeAt(0) - 97);

// ---------------------------------------------------------------- homografie
function solve(A, b) {
  const n = b.length;
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r;
    [A[i], A[p]] = [A[p], A[i]]; [b[i], b[p]] = [b[p], b[i]];
    for (let r = i + 1; r < n; r++) {
      const f = A[r][i] / A[i][i];
      for (let c = i; c < n; c++) A[r][c] -= f * A[i][c];
      b[r] -= f * b[i];
    }
  }
  const x = new Array(n);
  for (let i = n - 1; i >= 0; i--) {
    let s = b[i];
    for (let c = i + 1; c < n; c++) s -= A[i][c] * x[c];
    x[i] = s / A[i][i];
  }
  return x;
}
function homography(src, dst) {
  const A = [], b = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i], [u, v] = dst[i];
    A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
    A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
  }
  return [...solve(A, b), 1];
}
function project(H, x, y) {
  const w = H[6] * x + H[7] * y + H[8];
  return [(H[0] * x + H[1] * y + H[2]) / w, (H[3] * x + H[4] * y + H[5]) / w];
}
function setCorners(c) { st.H = homography([[0, 0], [8, 0], [8, 8], [0, 8]], c); shadowCache = null; }

// „Stín“ pole = pole, přes která v obraze přečnívá figurka stojící na tomto poli.
// Při záběru shora je prázdný, při šikmém záběru z boku sahá i přes 2–3 pole dozadu.
// Úhel kamery odhadneme z toho, jak je pole v obraze zkrácené do hloubky.
const PIECE_H = 1.3; // typická výška figurky v délkách pole
let shadowCache = null;
function shadows() {
  const aspect = overlay.width && overlay.height ? overlay.width / overlay.height : 16 / 9;
  if (shadowCache && shadowCache.aspect === aspect) return shadowCache.sets;
  const px = (x, y) => { const [u, v] = project(st.H, x, y); return [u * aspect, v]; };
  const sets = [];
  for (let sq = 0; sq < 64; sq++) {
    const cx = (sq % 8) + 0.5, cy = (sq >> 3) + 0.5, e = 0.01;
    const p0 = px(cx, cy), p1 = px(cx + e, cy), p2 = px(cx, cy + e);
    const a = (p1[0] - p0[0]) / e, b = (p2[0] - p0[0]) / e, c = (p1[1] - p0[1]) / e, d = (p2[1] - p0[1]) / e;
    const det = a * d - b * c;
    const set = new Set();
    if (Math.abs(det) > 1e-9) {
      // směr na desce, který se v obraze promítne přímo nahoru (dál od kamery)
      let vx = b / det, vy = -a / det;
      const len = Math.hypot(vx, vy);
      vx /= len; vy /= len;
      const up = 1 / len, across = Math.hypot(a * -vy + b * vx, c * -vy + d * vx);
      const sinE = Math.min(1, up / across);
      const L = Math.min(3, PIECE_H * Math.sqrt(1 - sinE * sinE) / Math.max(sinE, 0.05));
      for (let t = 0.3; t <= L; t += 0.2) {
        const f = Math.floor(cx + vx * t), r = Math.floor(cy + vy * t);
        if (f >= 0 && f < 8 && r >= 0 && r < 8 && r * 8 + f !== sq) set.add(r * 8 + f);
      }
    }
    sets.push(set);
  }
  shadowCache = { aspect, sets };
  return sets;
}

// ---------------------------------------------------------------- veřejné API
export function init(o) {
  opts = o;
  video = o.video; overlay = o.overlay; octx = overlay.getContext('2d');
  video.addEventListener('loadedmetadata', () => {
    overlay.width = video.videoWidth; overlay.height = video.videoHeight;
    proc.width = 640; proc.height = Math.round(640 * video.videoHeight / video.videoWidth);
  });
  overlay.addEventListener('click', onOverlayClick);
  const saved = localStorage.getItem('sachy.corners');
  if (saved) { try { setCorners(JSON.parse(saved)); } catch {} }
  setInterval(tick, 200);
}

export const hasStream = () => !!st.stream;
export const ready = () => !!(st.stream && st.H && video.readyState >= 2 && proc.width);

// Kontrola, jestli z kamery chodí skutečný obraz (ne jen černé snímky)
export function frameLevel() {
  if (!video.videoWidth) return 0;
  const c = document.createElement('canvas');
  c.width = 32; c.height = 24;
  const x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(video, 0, 0, 32, 24);
  const d = x.getImageData(0, 0, 32, 24).data;
  let s = 0;
  for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2];
  return s / (d.length / 4) / 3;
}
export const trackInfo = () => {
  const t = st.stream?.getVideoTracks()[0];
  return t ? { muted: t.muted, state: t.readyState, label: t.label } : null;
};

export async function startCamera(deviceId, plain = false) {
  if (st.stream) st.stream.getTracks().forEach(t => t.stop());
  // plain = bez požadavku na rozlišení (některé kamery, např. iPhone přes Continuity Camera, s ním neposílají obraz)
  const size = plain ? {} : { width: { ideal: 1280 }, height: { ideal: 720 } };
  st.stream = await navigator.mediaDevices.getUserMedia({
    video: deviceId ? { deviceId: { exact: deviceId }, ...size } : size, audio: false,
  });
  video.srcObject = st.stream;
  // když kamera neposílá snímky, play() se nemusí nikdy dokončit – nečekáme na něj déle než 2 s
  await Promise.race([video.play().catch(() => {}), new Promise(r => setTimeout(r, 2000))]);
  st.prev = null;
  localStorage.setItem('sachy.camera', st.stream.getVideoTracks()[0]?.getSettings().deviceId || '');
}

// Vypne kameru úplně (zhasne i kontrolka kamery v systému)
export function stopCamera() {
  if (st.stream) st.stream.getTracks().forEach(t => t.stop());
  st.stream = null; st.prev = null; st.ref = null;
  video.srcObject = null;
}

export async function listCameras() {
  const devs = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
  const current = st.stream?.getVideoTracks()[0]?.getSettings().deviceId;
  return devs.map((d, i) => ({ id: d.deviceId, label: d.label || `Kamera ${i + 1}`, current: d.deviceId === current }));
}

export function beginCalibration(onStep, onDone) {
  st.calibrating = true; st.calibPts = []; st.onStep = onStep; st.onCalibrated = onDone;
  onStep(CORNERS[0], 0);
}
export const isCalibrating = () => st.calibrating;

function onOverlayClick(e) {
  if (!st.calibrating) return;
  const r = overlay.getBoundingClientRect();
  st.calibPts.push([(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]);
  if (st.calibPts.length < 4) { st.onStep(CORNERS[st.calibPts.length], st.calibPts.length); return; }
  st.calibrating = false;
  setCorners(st.calibPts);
  localStorage.setItem('sachy.corners', JSON.stringify(st.calibPts));
  st.prev = null;
  st.onCalibrated?.();
}

export function snapshot() {
  const w = proc.width, h = proc.height;
  pctx.drawImage(video, 0, 0, w, h);
  const data = pctx.getImageData(0, 0, w, h).data;
  const out = new Float32Array(64 * S * S * 3);
  let k = 0;
  for (let r = 0; r < 8; r++) for (let f = 0; f < 8; f++) {
    for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) {
      const [x, y] = project(st.H, f + 0.2 + 0.6 * (j + 0.5) / S, r + 0.2 + 0.6 * (i + 0.5) / S);
      const px = Math.min(w - 2, Math.max(0, Math.round(x * w)));
      const py = Math.min(h - 2, Math.max(0, Math.round(y * h)));
      const o = (py * w + px) * 4, o2 = o + w * 4;
      out[k++] = (data[o] + data[o + 4] + data[o2] + data[o2 + 4]) / 4;
      out[k++] = (data[o + 1] + data[o + 5] + data[o2 + 1] + data[o2 + 5]) / 4;
      out[k++] = (data[o + 2] + data[o + 6] + data[o2 + 2] + data[o2 + 6]) / 4;
    }
  }
  return out;
}

export function setReference(snap) { st.ref = snap || (ready() ? snapshot() : null); st.armed = false; }
export const hasReference = () => !!st.ref;

// Průměrná změna barvy na každém poli (s odečtením celkové změny osvětlení)
export function changes(a, b) {
  let dr = 0, dg = 0, db = 0;
  const n = a.length / 3;
  for (let i = 0; i < a.length; i += 3) { dr += b[i] - a[i]; dg += b[i + 1] - a[i + 1]; db += b[i + 2] - a[i + 2]; }
  dr /= n; dg /= n; db /= n;
  const per = new Float32Array(64), spp = S * S;
  for (let sq = 0; sq < 64; sq++) {
    let s = 0;
    const base = sq * spp * 3;
    for (let t = 0; t < spp * 3; t += 3) {
      const i = base + t;
      s += Math.abs(b[i] - a[i] - dr) + Math.abs(b[i + 1] - a[i + 1] - dg) + Math.abs(b[i + 2] - a[i + 2] - db);
    }
    per[sq] = s / (spp * 3);
  }
  return per;
}
export const diffFromReference = snap => changes(st.ref, snap);

function affected(m) {
  const s = [m.from, m.to];
  const back = m.color === 'w' ? '1' : '8';
  if (m.flags.includes('k')) s.push('h' + back, 'f' + back);
  if (m.flags.includes('q')) s.push('a' + back, 'd' + back);
  if (m.flags.includes('e')) s.push(m.to[0] + m.from[1]);
  return s;
}

// Seřadí legální tahy podle toho, jak dobře odpovídají změnám v obraze
export function rankMoves(chess, per, thr) {
  const uniq = new Map();
  for (const m of chess.moves({ verbose: true })) {
    const key = m.from + m.to;
    if (!uniq.has(key) || m.promotion === 'q') uniq.set(key, m);
  }
  // Tah dostane body za změny na polích, kterých se týká, poloviční body za změny ve „stínu“
  // těchto polí (kam přečnívají figurky při záběru z boku) a ztratí body za změny, které nevysvětlí.
  const sh = shadows();
  const changed = [];
  for (let i = 0; i < 64; i++) if (per[i] > thr) changed.push(i);
  return [...uniq.values()]
    .map(m => {
      const A = new Set(affected(m).map(sqIndex));
      const B = new Set();
      for (const i of A) for (const j of sh[i]) if (!A.has(j)) B.add(j);
      let score = 0;
      for (const i of A) score += per[i] - thr;
      for (const i of changed) {
        if (B.has(i)) score += 0.5 * (per[i] - thr);
        else if (!A.has(i)) score -= per[i] - thr;
      }
      return { m, score };
    })
    .sort((a, b) => b.score - a.score);
}

// ---------------------------------------------------------------- smyčka + kreslení
function tick() {
  if (!st.stream || video.readyState < 2 || !overlay.width) return;
  if (st.calibrating || !st.H) { draw(null); return; }
  const cur = snapshot();
  const thr = opts.threshold();
  const per = st.ref ? changes(st.ref, cur) : null;
  const now = performance.now();
  if (st.prev && changes(st.prev, cur).some(v => v > thr * 0.6)) {
    st.lastMotion = now;
    if (opts.watching()) st.armed = true;
  }
  st.prev = cur;
  draw(per);
  if (st.armed && per && now - st.lastMotion > 1500) {
    st.armed = false;
    const n = per.filter(v => v > thr).length;
    if (n >= 2) opts.onSettled(cur);
  }
}

function draw(per) {
  const W = overlay.width, Hh = overlay.height;
  octx.clearRect(0, 0, W, Hh);
  const lw = Math.max(1.5, W / 500);
  if (st.calibrating) {
    octx.font = `bold ${Math.round(W / 30)}px sans-serif`;
    st.calibPts.forEach(([x, y], i) => {
      octx.fillStyle = '#81b64c';
      octx.beginPath(); octx.arc(x * W, y * Hh, lw * 5, 0, Math.PI * 2); octx.fill();
      octx.fillText(CORNERS[i], x * W + lw * 7, y * Hh - lw * 7);
    });
    return;
  }
  if (!st.H) return;
  const P = (u, v) => { const [x, y] = project(st.H, u, v); return [x * W, y * Hh]; };
  const quad = (sq, color) => {
    const f = sq % 8, r = sq >> 3;
    octx.fillStyle = color;
    octx.beginPath();
    octx.moveTo(...P(f, r)); octx.lineTo(...P(f + 1, r)); octx.lineTo(...P(f + 1, r + 1)); octx.lineTo(...P(f, r + 1));
    octx.closePath(); octx.fill();
  };
  if (per) { const t = opts.threshold(); for (let sq = 0; sq < 64; sq++) if (per[sq] > t) quad(sq, 'rgba(255,70,60,0.35)'); }

  const pend = opts.pending();
  if (pend) {
    quad(sqIndex(pend.from), 'rgba(129,182,76,0.55)');
    quad(sqIndex(pend.to), 'rgba(129,182,76,0.55)');
    const c = sq => { const i = sqIndex(sq); return P((i % 8) + 0.5, (i >> 3) + 0.5); };
    const [x1, y1] = c(pend.from), [x2, y2] = c(pend.to);
    octx.strokeStyle = '#9be25c'; octx.lineWidth = lw * 4; octx.lineCap = 'round';
    octx.beginPath(); octx.moveTo(x1, y1); octx.lineTo(x2, y2); octx.stroke();
    const a = Math.atan2(y2 - y1, x2 - x1), hl = lw * 14;
    octx.beginPath();
    octx.moveTo(x2, y2); octx.lineTo(x2 - hl * Math.cos(a - 0.5), y2 - hl * Math.sin(a - 0.5));
    octx.moveTo(x2, y2); octx.lineTo(x2 - hl * Math.cos(a + 0.5), y2 - hl * Math.sin(a + 0.5));
    octx.stroke();
  }
  octx.strokeStyle = 'rgba(255,255,255,0.5)'; octx.lineWidth = lw;
  octx.beginPath();
  for (let i = 0; i <= 8; i++) {
    octx.moveTo(...P(i, 0)); octx.lineTo(...P(i, 8));
    octx.moveTo(...P(0, i)); octx.lineTo(...P(8, i));
  }
  octx.stroke();
  octx.fillStyle = 'rgba(255,255,255,0.85)';
  octx.font = `bold ${Math.round(W / 50)}px sans-serif`;
  octx.textAlign = 'center'; octx.textBaseline = 'middle';
  for (let i = 0; i < 8; i++) {
    octx.fillText(FILES[i], ...P(i + 0.5, -0.3));
    octx.fillText(String(i + 1), ...P(-0.3, i + 0.5));
  }
}
