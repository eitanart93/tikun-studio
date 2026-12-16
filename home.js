import { getAuth, setAuth, list, orders, remove } from './store.js';
import { createClient } from './github.js';
import { flush } from './outbox.js';

const $ = (id) => document.getElementById(id);
const h = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter((k) => k != null)); return n; };
const sheet = $('sheet');
let problem = null, sending = false;

const texts = (d) => Object.entries(d.props || {}).filter(([k, v]) => (k.startsWith('כיתוב — ') || k === 'כיתוב בחזית') && v).map(([, v]) => String(v).replace(/\s*\n\s*/g, ' / '));
const drawer = (d) => d.props?.['צבע המגירה'];

function open(...kids) { sheet.replaceChildren(...kids); if (!sheet.open) sheet.showModal(); }
sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.close(); });

function row(d) {
  return h('article', { className: 'row' },
    d.thumb?.startsWith('data:image/') ? h('img', { src: d.thumb, alt: '' }) : h('div', { className: 'blank' }),
    h('div', {},
      h('b', {}, d.name || d.title),
      h('p', {}, [d.name ? d.title : null, d.size, d.color, drawer(d) && `מגירה: ${drawer(d)}`, d.qty > 1 ? `${d.qty} יחידות` : null].filter(Boolean).join(', ')),
      texts(d).length ? h('p', { dir: 'auto' }, texts(d).join(', ')) : null,
      h('div', { className: 'go' },
        h('span', { className: d.sent ? 'sent' : 'wait' }, d.sent ? 'נשלח' : sending ? 'נשלח כעת' : 'ממתין לשליחה'),
        h('span', {},
          h('button', { className: 'text', onclick: () => location.assign(`studio.html?d=${d.id}`) }, 'עותק לעריכה'), ' ',
          h('button', { className: 'text', onclick: () => askRemove(d) }, 'מחיקה')))));
}

const BOX = { kupa770: 'קופת 770', mikdash: 'בית המקדש' };
const METAL = { 'זהב': 'gold', 'כסף': 'silver', 'נחושת': 'copper' };
const STATE = { ready: ['sent', 'קובץ ההדפסה מוכן במחשב'], sent: ['sent', 'נפתח בסלייסר'], printed: ['sent', 'הודפס'] };
function orderRow(o) {
  const mine = list().find((d) => d.order === o.key);
  const [cls, label] = mine && !mine.sent ? ['wait', 'ממתין לשליחה'] : STATE[o.status] || (mine ? ['sent', 'נשלח, מחכה ל-TIKUN OS'] : ['wait', 'לבדיקה ושליחה']);
  return h('a', { className: 'row', href: `studio.html?o=${encodeURIComponent(o.key)}` },
    BOX[o.product] && METAL[o.color] ? h('img', { src: `${o.product}-${METAL[o.color]}.jpg`, alt: '' }) : h('div', { className: 'blank' }),
    h('div', {},
      h('b', {}, h('bdi', {}, o.name || 'בלי שם'), ', ', h('bdi', {}, o.order)),
      h('p', {}, [BOX[o.product], o.size, o.color, `מגירה: ${o.drawer}`, o.qty > 1 ? `${o.qty} יחידות` : null].filter(Boolean).join(', ')),
      h('p', { dir: 'auto' }, (o.texts || []).map((t) => String(t).replace(/\s*\n\s*/g, ' / ')).join(', ') || 'בלי כיתוב אישי'),
      o.problem ? h('p', { className: 'note' }, o.problem) : null,
      h('div', { className: 'go' }, h('span', { className: cls }, label))));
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
  const all = list().filter((d) => !d.order), auth = getAuth(), waiting = list().filter((d) => !d.sent).length;
  $('link').replaceChildren(!auth
    ? h('div', { className: 'state ask' }, h('span', {}, 'האפליקציה עוד לא מחוברת. אפשר לעצב, והעיצובים יחכו כאן.'), h('button', { className: 'text', onclick: connect }, 'חיבור'))
    : problem ? h('div', { className: 'state ask' }, h('span', {}, problem), h('button', { className: 'text', onclick: problem.includes('חיבור.') ? push : connect }, problem.includes('חיבור.') ? 'ניסיון נוסף' : 'תיקון'))
      : h('div', { className: 'state' }, h('span', {}, sending ? 'שולח' : waiting ? `${waiting} ממתינים לשליחה` : 'מחובר ל-TIKUN OS'), h('button', { className: 'text', onclick: waiting && !sending ? push : connect }, waiting && !sending ? 'שליחה' : 'הגדרות')));
  $('list').replaceChildren(...(all.length ? all.map(row) : [h('p', { className: 'empty' }, 'עיצוב שתסיימו יופיע כאן.')]));
}
async function push() { sending = true; render(); problem = await flush(); sending = false; render(); }

render();
if (getAuth()) push();
window.addEventListener('online', () => getAuth() && push());
document.addEventListener('visibilitychange', () => { if (!document.hidden && getAuth()) push(); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
