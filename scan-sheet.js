// מסך הסריקה: התוצאה מופיעה מיד, חתוכה ומיושרת. אפשר לתקן פינות, לסובב, לשנות צבע וניגודיות, ולהוסיף עמודים.
import { detect, enhance, flatten, full, turn, warp } from './scan.js';
import { jpegOf, pdf } from './invoice-report.js';

const h = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter((k) => k != null)); return n; };
const SOURCE = 2600, PREVIEW = 1000, LIMIT = 1350000; // בתים של JPEG לעמוד
const paint = (img, canvas = document.createElement('canvas')) => { canvas.width = img.width; canvas.height = img.height; canvas.getContext('2d').putImageData(new ImageData(img.data, img.width, img.height), 0, 0); return canvas; };
async function pixels(file) {
  const url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(file); });
  const img = new Image(); await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; });
  const k = Math.min(1, SOURCE / Math.max(img.naturalWidth, img.naturalHeight)), w = Math.round(img.naturalWidth * k), t = Math.round(img.naturalHeight * k);
  const g = Object.assign(document.createElement('canvas'), { width: w, height: t }).getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#fff'; g.fillRect(0, 0, w, t); g.drawImage(img, 0, 0, w, t);
  return g.getImageData(0, 0, w, t);
}
const small = (img) => { const k = Math.min(1, PREVIEW / Math.max(img.width, img.height)); return k === 1 ? img : warp(img, full(img), PREVIEW); };
/** עמוד מוכן: JPEG עד הגבול. קודם יורדת האיכות, ורק אחר כך הגודל. */
function finish(p) {
  let img = enhance(p.flat, p.look);
  for (;;) {
    const c = paint(img);
    for (const q of [0.86, 0.76, 0.66]) { const j = jpegOf(c, q); if (j.jpeg.length <= LIMIT) return j; }
    img = warp(img, full(img), Math.max(img.width, img.height) * 0.8);
  }
}
const base64 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768)); return btoa(s); };
const breath = () => new Promise((ok) => setTimeout(ok, 30)); // המסך מתעדכן לפני חישוב

/** פותח את הסורק על צילום. מחזיר { data, name } לשליחה, או null כשבוטל. */
export function scanSheet(file, { share } = {}) {
  return new Promise((resolve, reject) => {
    const pages = []; let at = 0, view = 'page', busy = true, result = null;
    const stage = h('canvas', { className: 'sc-stage' }), note = h('p', { className: 'sc-note', role: 'status' }, 'מחפש את הדף...'), title = h('h3', {}, 'סריקה');
    const more = h('input', { type: 'file', accept: 'image/*', id: 'sc-more', onchange: async () => { const f = more.files[0]; more.value = ''; if (f) await add(f).catch(() => { note.textContent = 'התמונה לא נקראה.'; lock(false); }); } });
    const tool = (label, onclick) => h('button', { className: 'sc-tool', onclick }, label);
    const crop = tool('תיקון חיתוך', () => (view === 'crop' ? apply() : (view = 'crop', draw()))), rotate = tool('סיבוב', () => work(() => { cur().flat = turn(cur().flat); cur().turned = (cur().turned + 1) % 4; cur().mini = small(cur().flat); }));
    const whole = tool('כל התמונה', () => { cur().quad = full(cur().src); draw(); });
    const modes = [['color', 'צבע'], ['gray', 'שחור-לבן'], ['none', 'מקור']].map(([m, label]) => { const b = tool(label, () => { cur().look.mode = m; draw(); }); b.mode = m; return b; });
    const slider = (label, key) => { const i = h('input', { type: 'range', min: -50, max: 50, step: 5, oninput: () => { cur().look[key] = Number(i.value); cancelAnimationFrame(i.frame); i.frame = requestAnimationFrame(draw); } }); i.key = key; return { i, node: h('label', { className: 'sc-slide' }, h('span', {}, label), i) }; };
    const sliders = [slider('בהירות', 'light'), slider('ניגודיות', 'contrast')];
    const send = h('button', { className: 'main', onclick: () => done() }, 'שליחה למחשב'), out = h('button', { className: 'second', onclick: () => pass() }, 'שיתוף'), addPage = h('label', { className: 'second pick', htmlFor: 'sc-more' }, 'עמוד נוסף');
    const strip = h('div', { className: 'sc-pages' }), looks = h('div', { className: 'sc-tools' }, ...modes), slides = h('div', {}, ...sliders.map((s) => s.node)), foot = h('div', { className: 'sc-two' }, addPage, out);
    const box = h('dialog', { className: 'scan', oncancel: (e) => { e.preventDefault(); leave(); } },
      h('div', { className: 'sc-top' }, title, h('button', { className: 'text', onclick: () => leave() }, 'ביטול')), strip, note, stage,
      h('div', { className: 'sc-tools' }, crop, whole, rotate), looks, slides, more, foot, send);
    const cur = () => pages[at];
    const lock = (on) => { busy = on; for (const b of box.querySelectorAll('button, input')) if (b.textContent !== 'ביטול') b.disabled = on; };
    const close = (value) => { removeEventListener('resize', draw); box.close(); box.remove(); resolve(value); };
    const leave = () => { if (!pages.length || confirm('לבטל את הסריקה? הצילום לא יישלח.')) close(null); };
    async function work(fn, text = 'מעבד...') { lock(true); note.textContent = text; await breath(); try { await fn(); } finally { lock(false); } draw(); }
    async function add(f) {
      lock(true); note.textContent = 'מחפש את הדף...'; await breath();
      const src = await pixels(f), found = detect(src), flat = flatten(src, found);
      pages.push({ src, quad: found || full(src), found: !!found, flat, mini: small(flat), turned: 0, look: { mode: 'color', light: 0, contrast: 0, ...(cur() ? { mode: cur().look.mode } : {}) } });
      at = pages.length - 1; view = 'page'; lock(false); draw();
    }
    const apply = () => work(() => { const p = cur(); p.flat = flatten(p.src, p.quad); for (let i = 0; i < p.turned; i++) p.flat = turn(p.flat); p.mini = small(p.flat); p.found = true; view = 'page'; }, 'חותך ומיישר...');

    let scale = 1, drag = -1, base = null, baseOf = null;
    const PAD = 22;
    function draw() {
      const p = cur(); if (!p || !box.open) return;
      result = null;
      const cropping = view === 'crop';
      box.classList.toggle('cropping', cropping);
      crop.textContent = cropping ? 'סיום החיתוך' : 'תיקון חיתוך'; crop.classList.toggle('on', cropping); whole.hidden = !cropping; rotate.hidden = cropping;
      for (const n of [looks, slides, foot, send]) n.hidden = cropping;
      for (const b of modes) { b.classList.toggle('on', b.mode === p.look.mode); b.setAttribute('aria-pressed', b.mode === p.look.mode); }
      for (const s of sliders) s.i.value = p.look[s.i.key];
      title.textContent = pages.length > 1 ? `סריקה, עמוד ${at + 1} מתוך ${pages.length}` : 'סריקה';
      strip.replaceChildren(...(pages.length > 1 && !cropping ? [...pages.map((_, i) => { const b = tool(`עמוד ${i + 1}`, () => { at = i; draw(); }); b.classList.toggle('on', i === at); return b; }), h('button', { className: 'text', onclick: () => { pages.splice(at, 1); at = Math.min(at, pages.length - 1); draw(); } }, 'הסרת העמוד')] : []));
      note.textContent = cropping ? 'גוררים כל פינה לפינה של הדף.' : p.found ? '' : 'לא נמצאו גבולות ברורים של דף, ולכן לא נחתך. אפשר לסמן ב"תיקון חיתוך".';
      if (!cropping) { stage.style.touchAction = ''; paint(enhance(p.mini, p.look), stage); return; }
      stage.style.touchAction = 'none';
      if (baseOf !== p) { base = paint(small(p.src)); baseOf = p; }
      const dpr = Math.min(2, devicePixelRatio || 1), room = Math.min(box.clientWidth - 40, 600), k = Math.min((room - PAD * 2) / p.src.width, (innerHeight * 0.6 - PAD * 2) / p.src.height);
      scale = k; stage.width = (p.src.width * k + PAD * 2) * dpr; stage.height = (p.src.height * k + PAD * 2) * dpr;
      const g = stage.getContext('2d'); g.scale(dpr, dpr); g.drawImage(base, PAD, PAD, p.src.width * k, p.src.height * k);
      const q = p.quad.map(([x, y]) => [x * k + PAD, y * k + PAD]), W = stage.width / dpr, H = stage.height / dpr;
      g.fillStyle = 'rgba(22,28,51,.6)'; g.beginPath(); g.rect(PAD, PAD, W - PAD * 2, H - PAD * 2); q.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill('evenodd');
      g.strokeStyle = '#e3b07c'; g.lineWidth = 2; g.beginPath(); q.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.stroke();
      q.forEach(([x, y], i) => { g.beginPath(); g.arc(x, y, i === drag ? 6 : 12, 0, 7); g.fillStyle = 'rgba(227,176,124,.45)'; g.fill(); g.stroke(); });
      if (drag >= 0) { // זכוכית מגדלת בצד השני מהאצבע
        const [x, y] = q[drag], r = 52, cx = x < W / 2 ? W - r - 6 : r + 6, cy = r + 6, z = 2.6;
        g.save(); g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fillStyle = '#161c33'; g.fill(); g.clip(); g.drawImage(base, cx - (x - PAD) * z, cy - (y - PAD) * z, p.src.width * k * z, p.src.height * k * z); g.restore();
        g.beginPath(); g.arc(cx, cy, r, 0, 7); g.moveTo(cx - 12, cy); g.lineTo(cx + 12, cy); g.moveTo(cx, cy - 12); g.lineTo(cx, cy + 12); g.stroke();
      }
    }
    const spot = (e) => { const r = stage.getBoundingClientRect(), z = (cur().src.width * scale + PAD * 2) / r.width; return [((e.clientX - r.left) * z - PAD) / scale, ((e.clientY - r.top) * z - PAD) / scale]; };
    let off = [0, 0];
    stage.onpointerdown = (e) => {
      if (view !== 'crop' || busy) return;
      const [x, y] = spot(e), d = cur().quad.map((c) => Math.hypot(c[0] - x, c[1] - y)), i = d.indexOf(Math.min(...d));
      if (d[i] * scale > 60) return;
      drag = i; off = [cur().quad[i][0] - x, cur().quad[i][1] - y]; try { stage.setPointerCapture(e.pointerId); } catch { /* נגיעה שכבר הסתיימה */ } draw();
    };
    stage.onpointermove = (e) => { if (drag < 0) return; const [x, y] = spot(e), s = cur().src; cur().quad = cur().quad.map((c, i) => (i === drag ? [Math.min(s.width, Math.max(0, x + off[0])), Math.min(s.height, Math.max(0, y + off[1]))] : c)); draw(); };
    stage.onpointerup = stage.onpointercancel = () => { if (drag >= 0) { drag = -1; draw(); } };

    async function make() {
      if (result) return result;
      lock(true); note.textContent = 'מכין את המסמך...'; await breath();
      try {
        const ready = []; for (const p of pages) { ready.push(finish(p)); await breath(); }
        const one = ready.length === 1, bytes = one ? ready[0].jpeg : pdf(ready);
        result = { bytes, name: one ? 'סריקה.jpg' : 'סריקה.pdf', type: one ? 'image/jpeg' : 'application/pdf' };
      } finally { lock(false); note.textContent = ''; }
      return result;
    }
    async function done() { try { const r = await make(); close({ name: r.name, data: base64(r.bytes) }); } catch { note.textContent = 'ההכנה לא הצליחה. לנסות שוב.'; } }
    async function pass() { try { const r = await make(); await share([new File([r.bytes], r.name, { type: r.type })], { title: 'חשבונית' }); } catch { note.textContent = 'השיתוף לא הצליח.'; } }
    out.hidden = !share; addEventListener('resize', draw);
    document.body.append(box); box.showModal();
    add(file).catch((e) => { box.close(); box.remove(); reject(e); });
  });
}
