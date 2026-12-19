import { getAuth, setAuth, list, orders, remove, approve, toSend } from './store.js';
import { createClient } from './github.js';
import { flush } from './outbox.js';
import * as briefs from './briefs.js';

const $ = (id) => document.getElementById(id);
const h = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter((k) => k != null)); return n; };
const sheet = $('sheet');
let problem = null, sending = false;

const texts = (d) => Object.entries(d.props || {}).filter(([k, v]) => (k.startsWith('כיתוב — ') || k === 'כיתוב בחזית') && v).map(([, v]) => String(v).replace(/\s*\n\s*/g, ' / '));
const drawer = (d) => d.props?.['צבע המגירה'];

function open(...kids) { shown = null; sheet.replaceChildren(...kids.filter((k) => k != null)); if (!sheet.open) sheet.showModal(); }
sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.close(); });

function row(d) {
  return h('article', { className: 'row' },
    d.thumb?.startsWith('data:image/') ? h('img', { src: d.thumb, alt: '' }) : h('div', { className: 'blank' }),
    h('div', {},
      h('b', {}, d.name || d.title),
      h('p', {}, [d.name ? d.title : null, d.size, d.color, drawer(d) && `מגירה: ${drawer(d)}`, d.qty > 1 ? `${d.qty} יחידות` : null].filter(Boolean).join(', ')),
      texts(d).length ? h('p', { dir: 'auto' }, texts(d).join(', ')) : null,
      h('div', { className: 'go' },
        h('span', { className: d.sent ? 'sent' : 'wait' }, d.hold ? 'אצל הלקוח, מחכה לאישור' : d.sent ? 'נשלח' : sending ? 'נשלח כעת' : 'ממתין לשליחה'),
        h('span', {},
          h('button', { className: 'text', onclick: () => location.assign(`studio.html?d=${d.id}`) }, d.hold ? 'פתיחה' : 'עותק לעריכה'), ' ',
          h('button', { className: 'text', onclick: () => askRemove(d) }, 'מחיקה'))),
      d.hold ? h('button', { className: 'second', onclick: () => { approve(d.id); render(); if (getAuth()) push(); } }, 'הלקוח אישר, שליחה להדפסה') : null));
}

const BOX = { kupa770: 'קופת 770', mikdash: 'בית המקדש' };
const METAL = { 'זהב': 'gold', 'כסף': 'silver', 'נחושת': 'copper' };
const STATE = { ready: ['sent', 'קובץ ההדפסה מוכן במחשב'], sent: ['sent', 'נפתח בסלייסר'], printed: ['sent', 'הודפס'] };
function orderRow(o) {
  const mine = list().find((d) => d.order === o.key);
  const [cls, label] = mine?.hold ? ['wait', 'אצל הלקוח, מחכה לאישור'] : mine && !mine.sent ? ['wait', 'ממתין לשליחה'] : STATE[o.status] || (mine ? ['sent', 'נשלח, מחכה ל-TIKUN OS'] : ['wait', 'לבדיקה ושליחה']);
  return h('a', { className: 'row', href: `studio.html?o=${encodeURIComponent(o.key)}` },
    BOX[o.product] && METAL[o.color] ? h('img', { src: `${o.product}-${METAL[o.color]}.jpg`, alt: '' }) : h('div', { className: 'blank' }),
    h('div', {},
      h('b', {}, h('bdi', {}, o.name || 'בלי שם'), ', ', h('bdi', {}, o.order)),
      h('p', {}, [BOX[o.product], o.size, o.color, `מגירה: ${o.drawer}`, o.qty > 1 ? `${o.qty} יחידות` : null].filter(Boolean).join(', ')),
      h('p', { dir: 'auto' }, (o.texts || []).map((t) => String(t).replace(/\s*\n\s*/g, ' / ')).join(', ') || 'בלי כיתוב אישי'),
      o.problem ? h('p', { className: 'note' }, o.problem) : null,
      h('div', { className: 'go' }, h('span', { className: cls }, label))));
}

// ---- הכנה מתיאור
const MAX_IMAGE = 900000; // תווי base64. GitHub מחזיר קובץ עד 1MB בקריאה אחת
async function shrink(file) {
  const url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(file); });
  const img = h('img'); await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; });
  for (let edge = 2000; edge >= 500; edge *= 0.8) {
    const k = Math.min(1, edge / Math.max(img.naturalWidth, img.naturalHeight)), c = h('canvas', { width: Math.round(img.naturalWidth * k), height: Math.round(img.naturalHeight * k) }), g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    const out = c.toDataURL('image/jpeg', 0.85).split(',')[1];
    if (out && out.length <= MAX_IMAGE) return out;
  }
  throw new Error('size');
}
const picture = (b) => `data:image/jpeg;base64,${b.image}`;

function describe(from = {}) {
  let image = from.image || null;
  const text = h('textarea', { rows: 5, maxLength: 4000, value: from.text || '', placeholder: 'לדוגמה: קופה 770 בינונית בכסף, בחזית "לזכר אברהם בן יצחק", ובצד ימין "משפחת כהן"' });
  const shot = h('img', { className: 'shot', alt: 'צילום המסך שנבחר', hidden: true });
  const drop = h('button', { className: 'text', hidden: true, onclick: () => show(null) }, 'הסרת התמונה');
  const show = (b64) => { image = b64; shot.hidden = drop.hidden = !b64; if (b64) shot.src = picture({ image }); };
  const err = h('p', { className: 'err', role: 'alert' });
  const pick = h('input', { type: 'file', accept: 'image/*', onchange: async () => {
    const f = pick.files[0]; if (!f) return;
    err.textContent = ''; go.disabled = true;
    try { show(await shrink(f)); } catch { err.textContent = 'התמונה לא נפתחה. נסו תמונה אחרת.'; } finally { go.disabled = false; pick.value = ''; }
  } });
  const go = h('button', { className: 'main', onclick: () => {
    if (!text.value.trim() && !image) { err.textContent = 'כתבו תיאור או בחרו צילום מסך.'; return; }
    const id = crypto.randomUUID();
    try { briefs.add({ id, text: text.value.trim(), image }); } catch (e) { err.textContent = e.he || 'התיאור לא נשמר.'; return; }
    if (from.id) briefs.remove(from.id);
    openBrief(id); sheet.scrollTop = 0; render(); if (getAuth()) push();
  } }, 'שליחה לקריאה');
  open(h('h3', {}, 'הכנה מתיאור'),
    h('label', {}, 'תיאור הקופה', text), h('label', { className: 'pick' }, 'בחירת צילום מסך', pick), shot, drop,
    h('p', {}, 'המחשב קורא את התיאור בעזרת Claude, כולל שמות שמופיעים בו, ומחזיר קופה לבדיקה. TIKUN OS צריך לפעול במחשב.'), err, go,
    h('div', { className: 'foot' }, h('button', { className: 'text', onclick: () => sheet.close() }, 'סגירה')));
  if (image) show(image);
}
const source = (b) => [b.text ? h('p', { className: 'source', dir: 'auto' }, b.text) : null, b.image ? h('img', { className: 'shot', src: picture(b), alt: 'צילום המסך המקורי' }) : null];
const asks = (list) => (list.length ? h('ul', {}, ...list.map((q) => h('li', {}, q))) : null);
const forget = (b) => h('div', { className: 'foot' }, h('button', { className: 'text', onclick: () => sheet.close() }, 'סגירה'), h('button', { className: 'text', onclick: () => { briefs.remove(b.id); sheet.close(); render(); } }, 'מחיקת התיאור'));

// ---- המצב של תיאור שנשלח
const STEPS = [['wait', 'שולח מהאייפון', 'נשלח מהאייפון'], ['sent', 'מחכה שהמחשב יקבל', 'המחשב קיבל'], ['reading', 'Claude קורא ומכין', '']];
const STAGE = { wait: 'ממתין לשליחה', sent: 'נשלח, מחכה למחשב', reading: 'Claude קורא עכשיו' };
const clock = (b) => { const s = Math.max(0, Math.round((Date.now() - b.sentAt) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function steps(b) {
  const now = briefs.stage(b), i = STEPS.findIndex(([k]) => k === now.at);
  return h('div', {},
    h('ol', { className: 'steps' }, ...STEPS.map(([, label, past], n) => {
      const li = h('li', { className: n < i ? 'done' : n === i ? 'now' : '' }, n < i ? past : label);
      if (n === i) li.setAttribute('aria-current', 'step');
      return li;
    })),
    b.sentAt ? h('p', {}, 'זמן מהשליחה: ', h('span', { id: 'clock' }, clock(b))) : null,
    now.slow ? h('p', { className: 'err' }, 'המחשב עוד לא התחיל לקרוא. בדקו שהוא דולק, לא במצב שינה ומחובר לאינטרנט. ההודעה תחכה לו.') : null,
    now.at === 'wait' ? h('p', {}, !getAuth() ? 'האפליקציה עוד לא מחוברת. ההודעה תישלח אחרי החיבור.' : problem || 'ההודעה נשלחת.') : null);
}

// החלון הפתוח של תיאור מתעדכן לבד כשהמצב שלו משתנה, אבל לא באמצע כתיבה
let shown = null;
sheet.addEventListener('close', () => { shown = null; });
const look = (b) => JSON.stringify([briefs.stage(b), b.items, b.error, b.items ? null : problem]);
function openBrief(id, n = 0) {
  const b = briefs.all().find((x) => x.id === id);
  if (!b) { sheet.close(); return; }
  const said = (b.rounds || []).map((r) => h('p', { className: 'source', dir: 'auto' }, r.reply));
  if (!b.items) {
    open(h('h3', {}, b.rounds?.length ? 'התשובה בטיפול' : 'התיאור בטיפול'), steps(b), ...said.slice(-1), ...source(b), forget(b));
  } else {
    const it = b.items[n], s = it?.state || {}, notes = [...(b.questions || []), ...(it?.questions || [])], words = wordsOf(it), placed = (it?.draft?.texts || []).filter((t) => t.text);
    open(h('h3', {}, it ? 'מה הבנתי מהתיאור' : 'התיאור לא הפך לקופה'),
      it ? h('p', {}, [BOX[it.product], s.size, s.color, s.drawer === 'black' ? 'מגירה: שחור' : 'מגירה: חום', it.qty > 1 ? `${it.qty} יחידות` : null].filter(Boolean).join(', ')) : null,
      ...(placed.length ? placed.map((t) => h('p', {}, `${t.location}: `, h('bdi', {}, t.text.replace(/\s*\n\s*/g, ' / ')))) : words ? [h('p', { dir: 'auto' }, words)] : []), b.error ? h('p', { className: 'err' }, b.error) : null, asks(notes),
      it || !b.error ? answerBox(b, n) : null,
      it ? h('p', {}, 'בדקו את הכיתוב אות באות מול המקור:') : null, ...source(b), ...said,
      it ? h('button', { className: 'main', onclick: () => location.assign(`studio.html?d=${briefs.key(b.id, n)}`) }, 'פתיחה בסימולטור')
        : h('button', { className: 'main', onclick: () => describe(b) }, 'תיקון ושליחה מחדש'),
      forget(b));
  }
  shown = { id, n, look: look(b) };
}
function answerBox(b, n) {
  const text = h('textarea', { rows: 3, maxLength: 2000, value: b.unread || '', placeholder: 'לדוגמה: רק "כהן", בגב מימין. מגירה שחורה. החזית בסדר.' });
  const err = h('p', { className: 'err', role: 'alert' });
  return h('div', {}, h('label', {}, 'תשובה או תיקון', text), err, h('button', { className: 'second', onclick: () => {
    if (!text.value.trim()) { err.textContent = 'כתבו תשובה לפני השליחה.'; text.focus(); return; }
    const id = crypto.randomUUID();
    try { briefs.reply(b.id, id, text.value.trim()); } catch (e) { err.textContent = e.he || 'התשובה לא נשמרה.'; return; }
    openBrief(id, b.items.slice(0, n).filter((_, i) => !b.done?.includes(i)).length); sheet.scrollTop = 0; render(); if (getAuth()) push();
  } }, 'שליחת התשובה'));
}
function refreshBrief() {
  if (!shown) return;
  const b = briefs.all().find((x) => x.id === shown.id);
  if (!b || look(b) === shown.look) return;
  openBrief(b.id, b.items?.length ? Math.min(shown.n, b.items.length - 1) : 0); sheet.scrollTop = 0;
}
setInterval(() => {
  const c = $('clock'), b = shown && briefs.all().find((x) => x.id === shown.id);
  if (c && b?.sentAt) { c.textContent = clock(b); refreshBrief(); }
}, 1000);

const wordsOf = (it) => (it?.state?.texts || []).filter(Boolean).map((t) => t.replace(/\s*\n\s*/g, ' / ')).join(', ');
function briefRows(b) {
  const line = (img, title, sub, cls, label, n) => h('button', { className: 'row', onclick: () => openBrief(b.id, n) }, img ? h('img', { src: img, alt: '' }) : h('div', { className: 'blank' }),
    h('div', {}, h('b', {}, title), sub ? h('p', { dir: 'auto' }, sub) : null, h('div', { className: 'go' }, h('span', { className: cls }, label))));
  const short = b.text.length > 90 ? `${b.text.slice(0, 90)}…` : b.text, own = b.image ? picture(b) : null;
  if (!b.items) { const reply = b.rounds?.at(-1)?.reply; return [line(own, reply ? 'תשובה לתיאור' : 'תיאור', reply || short, 'wait', STAGE[briefs.stage(b).at], 0)]; }
  if (!b.items.length) return [line(own, 'התיאור לא הפך לקופה', b.error || b.questions.join(' ') || short, 'wait', 'לתיקון', 0)];
  return b.items.map((it, n) => {
    if (b.done?.includes(n)) return null;
    const s = it.state || {}, ask = b.error || b.questions?.length || it.questions?.length;
    return line(METAL[s.color] ? `${it.product}-${METAL[s.color]}.jpg` : `${it.product}.jpg`, [BOX[it.product], s.size, s.color].filter(Boolean).join(', '), wordsOf(it) || 'בלי כיתוב אישי', ask ? 'wait' : 'sent', b.error ? 'התשובה לא נקראה' : ask ? 'מוכן, יש מה לבדוק' : 'מוכן לבדיקה ושליחה', n);
  }).filter(Boolean);
}
// כל עוד המחשב קורא, התשובה נבדקת כל כמה שניות
let timer = 0;
function watch() {
  clearTimeout(timer);
  if (getAuth() && !document.hidden && !problem && briefs.waiting().length) timer = setTimeout(async () => { problem = await flush(); render(); watch(); }, 5000);
}

function askRemove(d) {
  open(h('h3', {}, 'למחוק את העיצוב מהאייפון?'),
    h('p', {}, d.sent ? 'העבודה שכבר נשלחה ל-TIKUN OS תישאר שם.' : 'העיצוב עוד לא נשלח, והמחיקה סופית.'),
    h('button', { className: 'main', onclick: () => { remove(d.id); sheet.close(); render(); } }, 'מחיקה'),
    h('div', { className: 'foot' }, h('button', { className: 'text', onclick: () => sheet.close() }, 'להשאיר')));
}

function connect() {
  const auth = getAuth();
  const guess = location.hostname.endsWith('.github.io') ? location.hostname.split('.')[0] : '';
  const owner = h('input', { value: auth?.owner || guess, autocapitalize: 'off', autocomplete: 'off', spellcheck: false });
  const repo = h('input', { value: auth?.repo || 'tikun-designs', autocapitalize: 'off', autocomplete: 'off', spellcheck: false });
  const token = h('input', { type: 'password', autocomplete: 'off', placeholder: auth ? 'שמור במכשיר' : 'github_pat_' });
  const err = h('p', { className: 'err', role: 'alert' });
  const go = h('button', { className: 'main', onclick: async () => {
    const next = { owner: owner.value.trim(), repo: repo.value.trim(), token: token.value.trim() || auth?.token };
    if (!next.owner || !next.repo || !next.token) { err.textContent = 'מלאו שם משתמש, מאגר ומפתח.'; return; }
    go.disabled = true; err.textContent = '';
    try { await createClient(next).check(); setAuth(next); sheet.close(); await push(); } catch (e) { err.textContent = e.he || 'החיבור לא הצליח.'; } finally { go.disabled = false; }
  } }, 'חיבור');
  open(h('h3', {}, 'חיבור ל-TIKUN OS'),
    h('p', {}, 'העיצובים עוברים דרך מאגר פרטי ב-GitHub. המפתח נשמר רק באייפון הזה.'),
    h('label', {}, 'שם המשתמש ב-GitHub', owner), h('label', {}, 'המאגר הפרטי', repo), h('label', {}, 'מפתח גישה', token), err, go,
    h('div', { className: 'foot' }, h('button', { className: 'text', onclick: () => sheet.close() }, 'סגירה'),
      auth ? h('button', { className: 'text', onclick: () => { setAuth(null); problem = null; sheet.close(); render(); } }, 'ניתוק מהמכשיר') : null));
}

function render() {
  const shop = orders();
  $('shop').hidden = !getAuth();
  $('orders').replaceChildren(...(shop.length ? shop.map(orderRow) : [h('p', { className: 'empty' }, 'אין הזמנות פתוחות. הזמנה חדשה תופיע כאן כש-TIKUN OS פועל במחשב.')]));
  const all = list().filter((d) => !d.order), auth = getAuth(), waiting = toSend().length + briefs.waiting().filter((b) => !b.sent).length;
  $('link').replaceChildren(!auth
    ? h('div', { className: 'state ask' }, h('span', {}, 'האפליקציה עוד לא מחוברת. אפשר לעצב, והעיצובים יחכו כאן.'), h('button', { className: 'text', onclick: connect }, 'חיבור'))
    : problem ? h('div', { className: 'state ask' }, h('span', {}, problem), h('button', { className: 'text', onclick: problem.includes('חיבור.') ? push : connect }, problem.includes('חיבור.') ? 'ניסיון נוסף' : 'תיקון'))
      : h('div', { className: 'state' }, h('span', {}, sending ? 'שולח' : waiting ? `${waiting} ממתינים לשליחה` : 'מחובר ל-TIKUN OS'), h('button', { className: 'text', onclick: waiting && !sending ? push : connect }, waiting && !sending ? 'שליחה' : 'הגדרות')));
  $('briefs').replaceChildren(...briefs.all().flatMap(briefRows));
  $('list').replaceChildren(...(all.length ? all.map(row) : [h('p', { className: 'empty' }, 'עיצוב שתסיימו יופיע כאן.')]));
  refreshBrief();
}
async function push() { sending = true; render(); problem = await flush(); sending = false; render(); watch(); }

$('describe').onclick = () => describe();
render();
if (getAuth()) push();
window.addEventListener('online', () => getAuth() && push());
document.addEventListener('visibilitychange', () => { if (!document.hidden && getAuth()) push(); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
