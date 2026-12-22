// סורק: מוצא את הדף בצילום, חותך ומיישר אותו, מנקה צללים ומחדד. הכול במכשיר.
// הפונקציות עובדות על { data, width, height } כמו ImageData, ולכן נבדקות גם בלי דפדפן.

const lumaOf = ({ data, width, height }) => { const g = new Float32Array(width * height); for (let i = 0, p = 0; i < g.length; i++, p += 4) g[i] = data[p] * 0.299 + data[p + 1] * 0.587 + data[p + 2] * 0.114; return g; };
function shrinkTo(img, edge) {
  const k = Math.max(1, Math.max(img.width, img.height) / edge), w = Math.max(1, Math.round(img.width / k)), h = Math.max(1, Math.round(img.height / k)), out = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const x0 = Math.floor(x * k), x1 = Math.max(x0 + 1, Math.min(img.width, Math.floor((x + 1) * k))), y0 = Math.floor(y * k), y1 = Math.max(y0 + 1, Math.min(img.height, Math.floor((y + 1) * k)));
    let r = 0, g = 0, b = 0, n = 0;
    for (let yy = y0; yy < y1; yy++) for (let xx = x0; xx < x1; xx++) { const p = (yy * img.width + xx) * 4; r += img.data[p]; g += img.data[p + 1]; b += img.data[p + 2]; n++; }
    const o = (y * w + x) * 4; out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n; out[o + 3] = 255;
  }
  return { data: out, width: w, height: h };
}
function blur(src, w, h, r) {
  const pass = (a, len, lines, step, jump) => {
    const o = new Float32Array(a.length);
    for (let l = 0; l < lines; l++) {
      let s = 0; const at = (i) => a[l * jump + Math.min(len - 1, Math.max(0, i)) * step];
      for (let i = -r; i <= r; i++) s += at(i);
      for (let i = 0; i < len; i++) { o[l * jump + i * step] = s / (2 * r + 1); s += at(i + r + 1) - at(i - r); }
    }
    return o;
  };
  return pass(pass(src, w, h, 1, w), h, w, w, 1);
}

// ---------- מציאת הדף ----------
function otsu(g) {
  const hist = new Float64Array(256); for (const v of g) hist[Math.min(255, Math.max(0, v | 0))]++;
  let sum = 0; for (let i = 0; i < 256; i++) sum += i * hist[i];
  let wb = 0, sb = 0, best = 0, t = 128;
  for (let i = 0; i < 256; i++) { wb += hist[i]; if (!wb) continue; const wf = g.length - wb; if (!wf) break; sb += i * hist[i]; const d = sb / wb - (sum - sb) / wf, v = wb * wf * d * d; if (v > best) { best = v; t = i; } }
  return t;
}
/** הגוש הרציף הגדול ביותר, אחרי סגירת רווחים קטנים. */
function largest(mask, w, h) {
  const seen = new Uint8Array(mask.length), stack = new Int32Array(mask.length); let best = null;
  for (let s = 0; s < mask.length; s++) {
    if (!mask[s] || seen[s]) continue;
    let top = 0; const cells = []; stack[top++] = s; seen[s] = 1;
    while (top) {
      const c = stack[--top], x = c % w; cells.push(c);
      for (const n of [x > 0 ? c - 1 : -1, x < w - 1 ? c + 1 : -1, c - w, c + w]) if (n >= 0 && n < mask.length && mask[n] && !seen[n]) { seen[n] = 1; stack[top++] = n; }
    }
    if (!best || cells.length > best.length) best = cells;
  }
  return best;
}
function morph(mask, w, h, r, keep) { // keep=1 הרחבה, keep=0 כיווץ
  const f = blur(Float32Array.from(mask), w, h, r), edge = 0.5 / ((2 * r + 1) ** 2);
  return Uint8Array.from(f, (v) => (keep ? (v > edge ? 1 : 0) : (v > 1 - edge ? 1 : 0)));
}
const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
function hullOf(points) {
  const p = points.sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = (list) => { const s = []; for (const q of list) { while (s.length > 1 && cross(s.at(-2), s.at(-1), q) <= 0) s.pop(); s.push(q); } s.pop(); return s; };
  return [...half(p), ...half([...p].reverse())];
}
const areaOf = (q) => Math.abs(q.reduce((s, a, i) => { const b = q[(i + 1) % q.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;
const meet = (a, b, c, d) => { const x1 = b[0] - a[0], y1 = b[1] - a[1], x2 = d[0] - c[0], y2 = d[1] - c[1], k = x1 * y2 - y1 * x2; if (Math.abs(k) < 1e-6) return null; const t = ((c[0] - a[0]) * y2 - (c[1] - a[1]) * x2) / k; return t > 0 ? [a[0] + x1 * t, a[1] + y1 * t] : null; };
/** ארבע פינות מתוך קו מתאר: בכל צעד מבטלים את הצלע שביטולה מוסיף הכי פחות שטח. פינה מקופלת חוזרת למקומה. */
function toQuad(hull) {
  let q = hull;
  while (q.length > 4) {
    let best = null;
    for (let i = 0; i < q.length; i++) {
      const n = q.length, a = q[(i + n - 1) % n], b = q[i], c = q[(i + 1) % n], d = q[(i + 2) % n], x = meet(a, b, d, c);
      if (!x) continue;
      const add = Math.abs(cross(b, c, x)) / 2;
      if (!best || add < best.add) best = { i, x, add };
    }
    if (!best) return null;
    q = q.flatMap((p, j) => (j === best.i ? [best.x] : j === (best.i + 1) % q.length ? [] : [p]));
  }
  return q.length === 4 ? q : null;
}
/** סדר קבוע: שמאל למעלה, ימין למעלה, ימין למטה, שמאל למטה. */
export function order(q) {
  const cx = q.reduce((s, p) => s + p[0], 0) / 4, cy = q.reduce((s, p) => s + p[1], 0) / 4, r = [...q].sort((a, b) => Math.atan2(a[1] - cy, a[0] - cx) - Math.atan2(b[1] - cy, b[0] - cx));
  const first = r.reduce((b, p, i) => (p[0] + p[1] < r[b][0] + r[b][1] ? i : b), 0);
  return [...r.slice(first), ...r.slice(0, first)];
}
/** מצמיד כל צלע לקו החזק שלידה, ומחשב מחדש את הפינות מהמפגש ביניהן. */
function refine(q, grad, w, h) {
  const lines = q.map((a, i) => {
    const b = q[(i + 1) % 4], len = Math.hypot(b[0] - a[0], b[1] - a[1]), dx = (b[0] - a[0]) / len, dy = (b[1] - a[1]) / len, at = [];
    if ([0, 1].some((c) => Math.min(a[c], b[c]) < 3 && Math.max(a[c], b[c]) < 5) || (a[0] > w - 5 && b[0] > w - 5) || (a[1] > h - 5 && b[1] > h - 5)) return [a, b];
    for (let t = len * 0.08; t < len * 0.92; t += 2) {
      let sum = 0, mid = 0;
      for (let o = -8; o <= 8; o++) { const x = Math.round(a[0] + dx * t - dy * o), y = Math.round(a[1] + dy * t + dx * o); if (x < 0 || y < 0 || x >= w || y >= h) continue; const g = grad[y * w + x] ** 3; sum += g; mid += g * o; }
      if (sum) at.push([t, mid / sum]);
    }
    if (at.length < 8) return [a, b];
    // קו ישר דרך הנקודות, בלי החריגות
    let use = at, m = 0, c = 0;
    for (let r = 0; r < 4; r++) {
      const n = use.length, st = use.reduce((s, p) => s + p[0], 0) / n, so = use.reduce((s, p) => s + p[1], 0) / n, v = use.reduce((s, p) => s + (p[0] - st) ** 2, 0) || 1;
      m = use.reduce((s, p) => s + (p[0] - st) * (p[1] - so), 0) / v; c = so - m * st;
      const left = use.map((p) => Math.abs(p[1] - m * p[0] - c)), cut = Math.max(0.8, [...left].sort((x, y) => x - y)[Math.floor(n * 0.75)]), next = use.filter((_, j) => left[j] <= cut);
      if (next.length < 6) break; use = next;
    }
    const on = (t) => { const o = m * t + c; return [a[0] + dx * t - dy * o + 0.5, a[1] + dy * t + dx * o + 0.5]; };
    return [on(0), on(len)];
  });
  const out = lines.map(([c, d], i) => { const [a, b] = lines[(i + 3) % 4], x1 = b[0] - a[0], y1 = b[1] - a[1], x2 = d[0] - c[0], y2 = d[1] - c[1], z = x1 * y2 - y1 * x2, t = ((c[0] - a[0]) * y2 - (c[1] - a[1]) * x2) / z; return [a[0] + x1 * t, a[1] + y1 * t]; });
  return out.every((p, i) => Math.hypot(p[0] - q[i][0], p[1] - q[i][1]) < 16) ? out : q;
}
/** מחזיר ארבע פינות בפיקסלים של התמונה, או null כשאין דף ברור. */
export function detect(img) {
  const s = shrinkTo(img, 420), { width: w, height: h } = s, n = w * h, k = img.width / w, luma = blur(lumaOf(s), w, h, 2);
  // דף לבן: בהיר וחסר צבע. על שולחן עץ בהיר ההבדל הוא בצבע
  const white = new Float32Array(n); for (let i = 0, p = 0; i < n; i++, p += 4) { const a = s.data[p], b = s.data[p + 1], c = s.data[p + 2]; white[i] = Math.max(0, Math.min(255, luma[i] - (Math.max(a, b, c) - Math.min(a, b, c)) * 1.2)); }
  const whiteness = blur(white, w, h, 2), grad = new Float32Array(n);
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; grad[i] = Math.hypot(luma[i + 1] - luma[i - 1], luma[i + w] - luma[i - w]) + Math.hypot(whiteness[i + 1] - whiteness[i - 1], whiteness[i + w] - whiteness[i - w]) * 0.6; }
  const sorted = Float32Array.from(grad).sort(), strong = Math.max(6, sorted[Math.floor(n * 0.9)]);
  const masks = [];
  for (const g of [luma, whiteness]) { const t = otsu(g); for (const d of [-22, 0, 22]) masks.push(Uint8Array.from(g, (v) => (v > t + d ? 1 : 0))); }
  // לפי קווי מתאר: מה שהרקע שמחוץ לקווים לא מגיע אליו
  for (const f of [0.6, 1]) {
    const wall = morph(Uint8Array.from(grad, (v) => (v > strong * f ? 1 : 0)), w, h, 1, 1), out = new Uint8Array(n), st = [];
    for (let x = 0; x < w; x++) st.push(x, (h - 1) * w + x); for (let y = 0; y < h; y++) st.push(y * w, y * w + w - 1);
    while (st.length) { const c = st.pop(); if (out[c] || wall[c]) continue; out[c] = 1; const x = c % w; if (x) st.push(c - 1); if (x < w - 1) st.push(c + 1); if (c >= w) st.push(c - w); if (c < n - w) st.push(c + w); }
    masks.push(morph(Uint8Array.from(out, (v) => 1 - v), w, h, 1, 0));
  }
  let best = null;
  for (const m of masks) {
    const cells = largest(morph(morph(morph(m, w, h, 2, 0), w, h, 4, 1), w, h, 2, 0), w, h);
    if (!cells || cells.length < n * 0.06) continue;
    const row = new Map(); for (const c of cells) { const y = (c / w) | 0, x = c % w, r = row.get(y); if (!r) row.set(y, [x, x]); else { if (x < r[0]) r[0] = x; if (x > r[1]) r[1] = x; } }
    const hull = hullOf([...row].flatMap(([y, [a, b]]) => [[a, y], [b + 1, y], [a, y + 1], [b + 1, y + 1]])), raw = hull.length >= 4 && toQuad(hull);
    if (!raw) continue;
    const q = order(raw.map(([x, y]) => [Math.min(w, Math.max(0, x)), Math.min(h, Math.max(0, y))])), area = areaOf(q);
    if (area < n * 0.08 || area > n * 0.985) continue;
    const side = q.map((a, i) => Math.hypot(a[0] - q[(i + 1) % 4][0], a[1] - q[(i + 1) % 4][1]));
    if (Math.min(...side) < Math.min(w, h) * 0.12) continue;
    const angles = q.map((p, i) => { const a = q[(i + 3) % 4], b = q[(i + 1) % 4]; return Math.abs(Math.acos(Math.max(-1, Math.min(1, ((a[0] - p[0]) * (b[0] - p[0]) + (a[1] - p[1]) * (b[1] - p[1])) / (Math.hypot(a[0] - p[0], a[1] - p[1]) * Math.hypot(b[0] - p[0], b[1] - p[1]) || 1)))) * 180 / Math.PI - 90); });
    if (Math.max(...angles) > 38) continue;
    // כמה מהצלעות יושבות על קו אמיתי בתמונה. צלע על שפת התמונה: הדף יצא מהפריים
    let hits = 0, all = 0;
    q.forEach((a, i) => { const b = q[(i + 1) % 4], len = Math.ceil(side[i] / 3); for (let j = 1; j < len; j++) { const x = a[0] + (b[0] - a[0]) * j / len, y = a[1] + (b[1] - a[1]) * j / len; all++; if (x < 3 || y < 3 || x > w - 4 || y > h - 4) { hits += 0.45; continue; } let g = 0; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) g = Math.max(g, grad[Math.min(n - 1, Math.max(0, (Math.round(y) + dy) * w + Math.round(x) + dx))]); if (g > strong * 0.7) hits++; } });
    const score = (hits / all) * 1.6 + Math.min(1, cells.length / area) + Math.sqrt(area / n) * 0.9 - Math.max(...angles) / 90;
    if (hits / all > 0.55 && cells.length / area > 0.75 && (!best || score > best.score)) best = { q, score };
  }
  return best && refine(best.q, grad, w, h).map(([x, y]) => [Math.min(img.width, Math.max(0, x * k)), Math.min(img.height, Math.max(0, y * k))]);
}

// ---------- חיתוך ויישור ----------
function solve(a, b) { const n = b.length; for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(a[r][i]) > Math.abs(a[p][i])) p = r; [a[i], a[p]] = [a[p], a[i]]; [b[i], b[p]] = [b[p], b[i]]; for (let r = i + 1; r < n; r++) { const f = a[r][i] / a[i][i]; for (let c = i; c < n; c++) a[r][c] -= f * a[i][c]; b[r] -= f * b[i]; } } for (let i = n - 1; i >= 0; i--) { for (let c = i + 1; c < n; c++) b[i] -= a[i][c] * b[c]; b[i] /= a[i][i]; } return b; }
export const full = (img) => [[0, 0], [img.width, 0], [img.width, img.height], [0, img.height]];
export function warp(img, quad, edge = 2200) {
  const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), W = Math.max(d(quad[0], quad[1]), d(quad[3], quad[2])), H = Math.max(d(quad[0], quad[3]), d(quad[1], quad[2])), k = Math.min(1, edge / Math.max(W, H));
  const w = Math.max(1, Math.round(W * k)), h = Math.max(1, Math.round(H * k)), to = [[0, 0], [w, 0], [w, h], [0, h]], A = [], B = [];
  to.forEach(([x, y], i) => { const [u, v] = quad[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); B.push(u); A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); B.push(v); });
  const m = solve(A, B), out = new Uint8ClampedArray(w * h * 4), src = img.data, sw = img.width, sh = img.height;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const X = x + 0.5, Y = y + 0.5, z = m[6] * X + m[7] * Y + 1, u = Math.min(sw - 1.001, Math.max(0, (m[0] * X + m[1] * Y + m[2]) / z - 0.5)), v = Math.min(sh - 1.001, Math.max(0, (m[3] * X + m[4] * Y + m[5]) / z - 0.5));
    const x0 = u | 0, y0 = v | 0, fx = u - x0, fy = v - y0, p = (y0 * sw + x0) * 4, r = p + (y0 < sh - 1 ? sw * 4 : 0), e = x0 < sw - 1 ? 4 : 0, o = (y * w + x) * 4;
    for (let c = 0; c < 3; c++) out[o + c] = (src[p + c] * (1 - fx) + src[p + e + c] * fx) * (1 - fy) + (src[r + c] * (1 - fx) + src[r + e + c] * fx) * fy;
    out[o + 3] = 255;
  }
  return { data: out, width: w, height: h };
}
/** הזווית של שורות הכתב, במעלות. 0 כשאין תשובה ברורה. */
export function skew(img) {
  const s = shrinkTo(img, 520), { width: w, height: h } = s, g = blur(lumaOf(s), w, h, 1), pts = [];
  for (let y = 2; y < h - 2; y++) for (let x = 2; x < w - 2; x++) { const i = y * w + x; if (g[i + w] - g[i - w] > 14) pts.push(x, y); }
  if (pts.length < 600) return 0;
  const score = (deg) => { const t = Math.tan(deg * Math.PI / 180), bins = new Float64Array(h + w); for (let i = 0; i < pts.length; i += 2) bins[Math.round(pts[i + 1] - (pts[i] - w / 2) * t + w / 4)]++; let v = 0; for (const b of bins) v += b * b; return v; };
  let best = 0, top = score(0); const zero = top;
  for (let d = -8; d <= 8; d += 0.5) { const v = score(d); if (v > top) { top = v; best = d; } }
  for (let d = best - 0.4; d <= best + 0.4; d += 0.1) { const v = score(d); if (v > top) { top = v; best = d; } }
  return top > zero * 1.12 ? Math.round(best * 10) / 10 : 0;
}
/** מסובב את הארבע פינות כך שהשורות יהיו אופקיות, בלי לחתוך תוכן. */
export function level(img, deg) {
  if (Math.abs(deg) < 0.3) return img;
  const a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), w = img.width / 2, h = img.height / 2;
  return warp(img, full(img).map(([x, y]) => [w + (x - w) * c - (y - h) * s, h + (x - w) * s + (y - h) * c]), Math.max(img.width, img.height));
}
export function turn(img) {
  const { width: w, height: h, data } = img, out = new Uint8ClampedArray(data.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = (y * w + x) * 4, o = (x * h + h - 1 - y) * 4; out[o] = data[p]; out[o + 1] = data[p + 1]; out[o + 2] = data[p + 2]; out[o + 3] = 255; }
  return { data: out, width: h, height: w };
}

// ---------- צבע, צל וקו ----------
/** mode: color, gray, none. light ו-contrast: בין 50- ל-50. */
export function enhance(img, { mode = 'color', light = 0, contrast = 0 } = {}) {
  const { width: w, height: h, data } = img, out = new Uint8ClampedArray(data.length), n = w * h;
  if (mode === 'none') {
    const k = 1 + contrast / 60; for (let i = 0; i < data.length; i++) out[i] = i % 4 === 3 ? 255 : (data[i] - 128) * k + 128 + light * 1.4;
    return { data: out, width: w, height: h };
  }
  // צבע הנייר בכל אזור, כדי לבטל צל וגוון של תאורה
  const B = Math.max(12, Math.round(Math.max(w, h) / 40)), gw = Math.ceil(w / B), gh = Math.ceil(h / B), grid = [0, 1, 2].map(() => new Float32Array(gw * gh)), hist = new Uint32Array(256);
  for (let c = 0; c < 3; c++) {
    for (let by = 0; by < gh; by++) for (let bx = 0; bx < gw; bx++) {
      hist.fill(0); let t = 0;
      for (let y = by * B; y < Math.min(h, by * B + B); y += 2) for (let x = bx * B; x < Math.min(w, bx * B + B); x += 2) { hist[data[(y * w + x) * 4 + c]]++; t++; }
      let need = t * 0.12, v = 255; while (v > 0 && (need -= hist[v]) > 0) v--;
      grid[c][by * gw + bx] = v;
    }
    // אזור כהה באמת (לוגו, פס צבע) נשען על הנייר שסביבו
    const src = grid[c], paper = Float32Array.from(src).sort()[Math.floor(src.length * 0.8)], wide = new Float32Array(src.length);
    for (let y = 0; y < gh; y++) for (let x = 0; x < gw; x++) { let m = 0; for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (y + dy >= 0 && y + dy < gh && x + dx >= 0 && x + dx < gw) m = Math.max(m, src[(y + dy) * gw + x + dx]); const own = src[y * gw + x]; wide[y * gw + x] = own > m * 0.82 ? own : Math.max(m, paper * 0.45); }
    grid[c] = blur(wide, gw, gh, 1);
  }
  const lo = 0.2 + contrast / 250, hi = 0.93 - contrast / 700 - light / 300, gamma = 1.18 - light / 90, lut = new Float32Array(1025);
  for (let i = 0; i <= 1024; i++) lut[i] = Math.min(1, Math.max(0, (i / 1024 * 1.1 - lo) / (hi - lo))) ** gamma * 255;
  const f = [0, 0, 0], L = new Float32Array(n), rgb = mode === 'color' ? new Uint8ClampedArray(n * 3) : null;
  for (let y = 0; y < h; y++) {
    const gy = Math.max(0, Math.min(gh - 1, (y + 0.5) / B - 0.5)), y0 = gy | 0, y1 = Math.min(gh - 1, y0 + 1), fy = gy - y0;
    for (let x = 0; x < w; x++) {
      const gx = Math.max(0, Math.min(gw - 1, (x + 0.5) / B - 0.5)), x0 = gx | 0, x1 = Math.min(gw - 1, x0 + 1), fx = gx - x0, i = y * w + x;
      for (let c = 0; c < 3; c++) { const g = grid[c], bg = (g[y0 * gw + x0] * (1 - fx) + g[y0 * gw + x1] * fx) * (1 - fy) + (g[y1 * gw + x0] * (1 - fx) + g[y1 * gw + x1] * fx) * fy; f[c] = Math.min(1.1, data[i * 4 + c] / Math.max(24, bg)); }
      const l = f[0] * 0.299 + f[1] * 0.587 + f[2] * 0.114; L[i] = lut[(l / 1.1 * 1024) | 0];
      if (rgb) for (let c = 0; c < 3; c++) rgb[i * 3 + c] = Math.min(1.1, Math.max(0, l + (f[c] - l) * 1.25)) / 1.1 * 255;
    }
  }
  const soft = blur(L, w, h, Math.max(1, Math.round(Math.max(w, h) / 1100)));
  for (let i = 0; i < n; i++) {
    const v = L[i], sharp = Math.min(255, Math.max(0, v + (v - soft[i]) * 0.7)), o = i * 4;
    if (!rgb) out[o] = out[o + 1] = out[o + 2] = sharp;
    else { const q = i * 3, a = rgb[q], b = rgb[q + 1], c = rgb[q + 2], y = a * 0.299 + b * 0.587 + c * 0.114, sat = Math.max(a, b, c) - Math.min(a, b, c), k = Math.min(0.85, Math.max(0, sat - 25) / 90), l = sharp * (1 - k) + y * k; out[o] = l + (a - y); out[o + 1] = l + (b - y); out[o + 2] = l + (c - y); if (sharp > 250 && sat < 14) out[o] = out[o + 1] = out[o + 2] = 255; }
    out[o + 3] = 255;
  }
  return { data: out, width: w, height: h };
}
/** הצעד האוטומטי: פינות (או כל התמונה), חיתוך, ויישור לפי השורות. */
export function flatten(img, quad) { const flat = warp(img, quad || full(img)); return level(flat, skew(flat)); }
