import { getAuth, setAuth, list, orders, newOrders, dropOrder, customers, groupOf, remove, approve, save, jobOf, toSend } from './store.js';
import { BOX, drawerOf, photo, sized, ofOrder } from './models.js';
import { orderForm, formOf } from './order-form.js';
import { openShare } from './share.js';
import { shrink } from './shrink.js';
import { choose, partsOf } from './print-sheet.js';
import { watchPrinters } from './printers.js';
import { filesSheet, togetherSheet } from './files.js';
import { hold } from './transport.js';
import { createClient } from './github.js';
import { flush } from './outbox.js';
import * as briefs from './briefs.js';

const $ = (id) => document.getElementById(id);
const h = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter((k) => k != null)); return n; };
const sheet = $('sheet');
let problem = null, sending = false;

const texts = (d) => Object.entries(d.props || {}).filter(([k, v]) => (k.startsWith('כיתוב — ') || k === 'כיתוב בחזית') && v).map(([, v]) => String(v).replace(/\s*\n\s*/g, ' / '));

function open(...kids) { shown = null; sheet.replaceChildren(...kids.filter((k) => k != null)); if (!sheet.open) sheet.showModal(); }
sheet.addEventListener('click', (e) => { if (e.target === sheet) sheet.close(); });

const JOB = { new: ['wait', 'הגיע למחשב, הקובץ עוד לא מוכן'], ready: ['sent', 'קובץ ההדפסה מוכן במחשב'], sent: ['sent', 'נפתח בסלייסר'], printed: ['sent', 'הודפס'], packed: ['sent', 'נארז'] };
/** only: החלקים שמודפסים, כשלא מדפיסים את כולם. רשימה ריקה: נשמר בלי להדפיס. */
const NONE = ['sent', 'נשמר במחשב, בלי הדפסה'];
const onlyLine = (x) => (x?.only?.length ? h('p', {}, `להדפסה: ${new Intl.ListFormat('he').format(x.only)} בלבד`) : null);
const stateOf = (d) => (d.hold ? ['wait', 'אצל הלקוח, מחכה לאישור'] : d.sent && jobOf(d.id)?.only?.length === 0 ? NONE : d.sent ? JOB[jobOf(d.id)?.status] || ['wait', 'נשלח, מחכה למחשב'] : ['wait', sending ? 'נשלח כעת' : 'ממתין לשליחה']);
const later = () => { render(); if (getAuth()) push(); };
/** הלקוח אישר: בוחרים חלקים ומדפסות ושולחים. */
async function approved(d) {
  const parts = partsOf(d), c = parts?.length ? await choose({ title: 'שליחה להדפסה', parts, chosen: d.printers, off: d.skip || null, none: 'שמירה בלי הדפסה' }) : {};
  if (c) { approve(d.id, c.printers ? { printers: c.printers, skip: c.skip } : {}); later(); }
}
/** הדפסה חוזרת היא עבודה חדשה במחשב, עם אותם כיתובים וצבעים. from: עיצוב שנשלח, או שורה של הזמנה. */
async function printAgain(from) {
  const c = await choose({ title: 'הדפסה נוספת', note: 'תיפתח עבודה חדשה עם אותם כיתובים וצבעים.', parts: partsOf(from), chosen: from.printers, off: [], qty: from.qty || 1 });
  if (!c) return;
  const { order, orderName, hold: _, sent, error, key, parts, status, problem: __, only, ...rest } = from;
  const d = key ? { name: rest.name, title: rest.product ? BOX[rest.product] : rest.title, product: rest.product, size: rest.size, color: rest.color, drawer: rest.drawer, state: rest.state, again: { order: key } } : { ...rest, again: order ? { order } : { design: from.id } };
  try { save({ ...d, v: 1, id: crypto.randomUUID(), qty: c.qty, printers: c.printers, skip: c.skip, created: new Date().toISOString() }); } catch (e) { open(h('h3', {}, 'לא נשלח'), h('p', { className: 'err' }, e.he || 'העבודה לא נשמרה. נסו שוב.'), h('div', { className: 'foot' }, h('button', { className: 'text', onclick: () => sheet.close() }, 'סגירה'))); return; }
  later();
}

function row(d) {
  const [cls, label] = stateOf(d), note = d.sent && jobOf(d.id)?.problem, pic = d.thumb?.startsWith('data:image/') ? d.thumb : d.product && picOf(d);
  return h('article', { className: 'row' },
    thumb(pic),
    h('div', {},
      h('b', {}, d.name || d.title),
      h('p', {}, [d.name ? d.title : null, d.size, d.color, drawerOf(d), d.qty > 1 ? `${d.qty} יחידות` : null].filter(Boolean).join(', ')),
      texts(d).length ? h('p', { dir: 'auto' }, texts(d).join(', ')) : null,
      d.sent ? onlyLine(jobOf(d.id)) : null, note ? h('p', { className: 'note' }, note) : null,
      h('div', { className: 'go' },
        h('span', { className: cls }, d.again ? `${label} (הדפסה נוספת)` : label),
        h('span', {},
          d.product && d.state ? h('button', { className: 'text', onclick: () => location.assign(`studio.html?d=${d.id}`) }, d.hold ? 'פתיחה' : 'עותק לעריכה') : null, ' ',
          h('button', { className: 'text', onclick: () => askRemove(d) }, 'מחיקה'))),
      d.hold ? h('button', { className: 'second', onclick: () => approved(d) }, 'הלקוח אישר, שליחה להדפסה')
        : d.sent ? h('button', { className: 'second', onclick: () => printAgain(d) }, jobOf(d.id)?.only?.length === 0 ? 'הדפסה' : 'הדפסה נוספת') : null,
      d.sent && MADE.includes(jobOf(d.id)?.status) ? h('button', { className: 'second', onclick: () => filesSheet({ title: [d.name, d.title].filter(Boolean).join(', '), ref: { design: d.id }, prints: jobOf(d.id)?.prints }) }, 'קבצים והדפסה') : null));
}
/** במחשב כבר יש קובץ הדפסה */
const MADE = ['ready', 'sent', 'printed'];

const METAL = { 'זהב': 'gold', 'כסף': 'silver', 'נחושת': 'copper' };
const STATE = { ready: ['sent', 'קובץ ההדפסה מוכן במחשב'], sent: ['sent', 'נפתח בסלייסר'], printed: ['sent', 'הודפס'] };
const flat = (t) => String(t).replace(/\s*\n\s*/g, ' / ');
function picOf(o) {
  if (o.product) return METAL[o.color] ? `${o.product}-${METAL[o.color]}.jpg` : `${o.product}.jpg`;
  const url = photo(o.title, o.options); return url && sized(url, 200);
}
const big = (url) => (url.startsWith('http') ? sized(url, 900) : url);
const thumb = (src) => (src ? h('img', { src, alt: '' }) : h('div', { className: 'blank' }));
const about = (o) => [...(o.product ? [o.size, o.color, drawerOf(o)] : (o.options || []).map(([, v]) => v)), o.qty > 1 ? `${o.qty} יחידות` : null].filter(Boolean).join(', ');
function itemRow(o) {
  const mine = list().find((d) => d.order === o.key);
  const [cls, label] = mine?.hold ? ['wait', 'אצל הלקוח, מחכה לאישור'] : mine && !mine.sent ? ['wait', 'ממתין לשליחה'] : o.only?.length === 0 ? NONE : STATE[o.status] || (mine ? ['sent', 'נשלח, מחכה ל-TIKUN OS'] : o.product ? ['wait', 'לבדיקה ושליחה'] : ['wait', 'פתוח']);
  const inside = [thumb(picOf(o)), h('div', {}, h('b', {}, o.product ? BOX[o.product] : o.title), h('p', {}, about(o)),
    o.texts?.length ? h('p', { dir: 'auto' }, o.texts.map(flat).join(', ')) : o.product ? h('p', {}, 'בלי כיתוב אישי') : null,
    o.paint ? h('p', { className: 'paint' }, 'לצביעה: ', h('bdi', {}, o.paint)) : null,
    onlyLine(o), o.problem ? h('p', { className: 'note' }, o.problem) : null, h('div', { className: 'go' }, h('span', { className: cls }, label)))];
  return h('div', {}, o.product ? h('a', { className: 'row', href: `studio.html?o=${encodeURIComponent(o.key)}` }, ...inside) : h('button', { className: 'row', onclick: () => openOrder(groupOf(o.key)) }, ...inside),
    mine?.hold ? h('button', { className: 'second', onclick: () => approved(mine) }, 'הלקוח אישר, שליחה להדפסה')
      : ['sent', 'printed'].includes(o.status) && o.parts ? h('button', { className: 'second', onclick: () => printAgain(o) }, 'הדפסה נוספת') : null,
    (o.product || o.prints?.length) && !mine?.hold && MADE.includes(o.status) ? h('button', { className: 'second', onclick: () => filesSheet({ title: [o.name, o.order, o.product ? null : o.title].filter(Boolean).join(', '), ref: { order: o.key }, prints: o.prints, paint: o.paint }) }, 'קבצים והדפסה') : null);
}
function orderGroups() {
  const groups = new Map();
  for (const o of orders()) groups.set(groupOf(o.key), [...(groups.get(groupOf(o.key)) || []), o]);
  return [...groups].map(([id, all]) => h('section', { className: 'order' },
    h('button', { className: 'order-head', onclick: () => openOrder(id) }, h('span', {}, h('b', {}, h('bdi', {}, all[0].name || 'בלי שם')), h('span', {}, h('bdi', {}, all[0].order), all[0].shipping ? `, ${all[0].shipping}` : '', all[0].pending && !all[0].problem ? ', נשמרה כאן ומחכה למחשב' : '')), h('span', { className: 'text' }, 'פרטים')),
    ...all.map(itemRow)));
}
const copyButton = (label, value) => { const b = h('button', { className: 'text', onclick: async () => { try { await navigator.clipboard.writeText(value); b.textContent = 'הועתק'; } catch { b.textContent = 'ההעתקה לא הצליחה'; } } }, label); return b; };
const tel = (v) => h('a', { className: 'text', href: `tel:${v.replace(/[^\d+]/g, '')}` }, h('bdi', { dir: 'ltr' }, v));
function openOrder(id) {
  const all = orders().filter((o) => groupOf(o.key) === id), o = all[0], own = newOrders().find((n) => n.id === id);
  if (!o) return;
  open(h('h3', {}, h('bdi', {}, o.name || 'בלי שם')), h('p', {}, h('bdi', {}, o.order), `, ${new Date(o.created).toLocaleDateString('he-IL')}`),
    o.problem && own ? h('p', { className: 'err' }, `המחשב לא פתח את ההזמנה: ${o.problem}`) : null,
    o.phone ? h('p', {}, 'טלפון: ', tel(o.phone)) : null, h('p', {}, `משלוח: ${o.shipping || 'לא נקבע'}`),
    o.address ? h('p', {}, 'כתובת: ', h('bdi', { className: 'strong' }, o.address)) : null, o.note ? h('p', { className: 'source', dir: 'auto' }, o.note) : null,
    ...all.map((x) => h('div', {}, h('p', {}, h('span', { className: 'strong' }, x.product ? BOX[x.product] : x.title), about(x) ? `: ${about(x)}` : ''),
      // a product painted by hand: the store's picture of the variant the customer chose is the preview
      !x.product && picOf(x) ? h('img', { className: 'variant', src: big(picOf(x)), alt: `${x.title}, ${about(x)}` }) : null,
      x.paint ? h('p', { className: 'paint' }, 'לצביעה ידנית: ', h('bdi', {}, x.paint)) : null)),
    own?.error ? h('button', { className: 'main', onclick: () => editOrder(own.form, { replaces: id }) }, 'תיקון ושמירה מחדש')
      : h('button', { className: 'main', onclick: () => { sheet.close(); openShare(all.map((x) => ({ ...ofOrder(x), same: true })), { name: o.name, phone: o.phone }, (sent, name) => { hold(sent, name); render(); }); } }, 'תמונות לאישור הלקוח'),
    h('div', { className: 'foot' }, h('button', { className: 'text', onclick: () => sheet.close() }, 'סגירה'), own?.error ? h('button', { className: 'text', onclick: () => { dropOrder(id); sheet.close(); render(); } }, 'מחיקה') : o.address ? copyButton('העתקת הכתובת', [o.name, o.phone, o.address].filter(Boolean).join('\n')) : null));
}
function editOrder(form, { source = [], replaces = null, briefId = null } = {}) {
  open(...orderForm(h, form, { source, replaces, onClose: () => sheet.close(), onSaved: () => { if (briefId) briefs.remove(briefId); sheet.close(); render(); scrollTo(0, 0); if (getAuth()) push(); } }));
  sheet.scrollTop = 0;
}

// ---- מדפסות
function machines() {
  if (!getAuth()) { connect(); return; }
  const out = h('div', {});
  open(h('h3', {}, 'מדפסות'), out, h('div', { className: 'foot' }, h('button', { className: 'text', onclick: () => sheet.close() }, 'סגירה')));
  sheet.addEventListener('close', watchPrinters(h, out), { once: true });
}

// ---- לקוחות
function people() {
  const find = h('input', { type: 'search', className: 'rtl', placeholder: 'שם, טלפון או עיר', autocomplete: 'off' }), out = h('div', {});
  const draw = () => {
    const q = find.value.trim().toLowerCase(), digits = q.replace(/\D/g, ''), all = customers();
    const hit = all.filter((c) => !q || [c.name, c.address, c.email].some((v) => String(v || '').toLowerCase().includes(q)) || (digits.length > 2 && String(c.phone).replace(/\D/g, '').includes(digits)));
    out.replaceChildren(...(hit.length ? hit.slice(0, 60).map((c) => h('button', { className: 'person', onclick: () => person(c) }, h('b', {}, h('bdi', {}, c.name)), h('span', {}, [c.orders.length === 1 ? 'הזמנה אחת' : `${c.orders.length} הזמנות`, c.address].filter(Boolean).join(', ')))) : [h('p', {}, all.length ? 'לא נמצא לקוח כזה.' : 'המאגר עוד לא הגיע מהמחשב. הוא מתעדכן כש-TIKUN OS פועל.')]));
    if (hit.length > 60) out.append(h('p', {}, `מוצגים 60 מתוך ${hit.length}. חפשו כדי לצמצם.`));
  };
  find.oninput = draw; draw();
  open(h('h3', {}, 'לקוחות'), h('label', {}, 'חיפוש', find), out, h('div', { className: 'foot' }, h('button', { className: 'text', onclick: () => sheet.close() }, 'סגירה')));
}
function person(c) {
  open(h('h3', {}, h('bdi', {}, c.name)), c.phone ? h('p', {}, 'טלפון: ', tel(c.phone)) : null, c.email ? h('p', {}, 'אימייל: ', h('bdi', {}, c.email)) : null, c.address ? h('p', {}, 'כתובת: ', h('bdi', {}, c.address)) : null, c.notes ? h('p', { className: 'source', dir: 'auto' }, c.notes) : null,
    h('h4', {}, 'הזמנות'), ...(c.orders.length ? c.orders.map((o) => h('p', {}, h('bdi', { className: 'strong' }, o.order), `, ${new Date(o.date).toLocaleDateString('he-IL')}: ${o.items}${o.total != null ? `, ${o.total} ₪` : ''}`)) : [h('p', {}, 'אין הזמנות.')]),
    h('button', { className: 'main', onclick: () => editOrder({ ...formOf(null), customer: { name: c.name, phone: c.phone, email: c.email }, address: c.address }) }, 'הזמנה חדשה ללקוח'),
    h('div', { className: 'foot' }, h('button', { className: 'text', onclick: people }, 'חזרה ללקוחות')));
  sheet.scrollTop = 0;
}

// ---- הכנה מתיאור
const picture = (b) => `data:image/jpeg;base64,${b.image}`;

function describe(from = {}) {
  let image = from.image || null;
  const text = h('textarea', { rows: 5, maxLength: 4000, value: from.text || '', placeholder: 'לדוגמה: קופה 770 בינונית בכסף, בחזית "לזכר אברהם בן יצחק". משלוח למשפחת כהן, הרצל 5, חיפה, 050-0000000' });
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
    if (!text.value.trim() && !image) { err.textContent = 'כתבו מה הוזמן או בחרו צילום מסך.'; return; }
    const id = crypto.randomUUID();
    try { briefs.add({ id, text: text.value.trim(), image }); } catch (e) { err.textContent = e.he || 'התיאור לא נשמר.'; return; }
    if (from.id) briefs.remove(from.id);
    openBrief(id); sheet.scrollTop = 0; render(); if (getAuth()) push();
  } }, 'שליחה לקריאה');
  open(h('h3', {}, 'מטקסט או מצילום מסך'),
    h('label', {}, 'מה הוזמן ולמי', text), h('label', { className: 'pick' }, 'בחירת צילום מסך', pick), shot, drop,
    h('p', {}, 'המחשב קורא את הטקסט בעזרת Claude, כולל שם, טלפון וכתובת שמופיעים בו, ומחזיר קופות והזמנה לבדיקה. TIKUN OS צריך לפעול במחשב.'), err, go,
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
  } else if (n === ORDER || (!b.items.length && (b.goods?.length || briefs.hasOrder(b)))) {
    n = ORDER; openBriefOrder(b, said);
  } else {
    const it = b.items[n], s = it?.state || {}, notes = [...(b.questions || []), ...(it?.questions || [])], words = wordsOf(it), placed = (it?.draft?.texts || []).filter((t) => t.text);
    open(h('h3', {}, it ? 'מה הבנתי מהתיאור' : 'התיאור לא הפך להזמנה'),
      it ? h('p', {}, [BOX[it.product], s.size, s.color, s.drawer === 'black' ? 'מגירה שחורה' : null, it.qty > 1 ? `${it.qty} יחידות` : null].filter(Boolean).join(', ')) : null,
      ...(placed.length ? placed.map((t) => h('p', {}, `${t.location}: `, h('bdi', {}, t.text.replace(/\s*\n\s*/g, ' / ')))) : words ? [h('p', { dir: 'auto' }, words)] : []), b.error ? h('p', { className: 'err' }, b.error) : null, asks(notes),
      it || !b.error ? answerBox(b, n) : null,
      it ? h('p', {}, 'בדקו את הכיתוב אות באות מול המקור:') : null, ...source(b), ...said,
      it ? h('button', { className: 'main', onclick: () => location.assign(`studio.html?d=${briefs.key(b.id, n)}`) }, 'פתיחה בסימולטור')
        : h('button', { className: 'main', onclick: () => describe(b) }, 'תיקון ושליחה מחדש'),
      it ? h('button', { className: 'second', onclick: () => editOrder(formOf(b), { briefId: b.id }) }, 'שמירה כהזמנה עם פרטי הלקוח') : null,
      forget(b));
  }
  shown = { id, n, look: look(b) };
}
const ORDER = -1; // במקום מספר של קופה: ההזמנה כולה
function openBriefOrder(b, said) {
  const o = b.order || {}, f = formOf(b), row = (label, v) => (v || v === 0 ? h('p', {}, `${label}: `, h('bdi', { className: 'strong' }, String(v))) : null);
  open(h('h3', {}, 'מה הבנתי מההזמנה'), row('לקוח', o.name), row('טלפון', o.phone), row('אימייל', o.email), row('משלוח', o.shipping), row('כתובת', o.address), row('מחיר', o.price != null ? `${o.price} ₪` : ''), row('שולם', o.paid != null ? `${o.paid} ₪` : ''), row('עד', o.deadline), row('הערות', o.notes),
    h('h4', {}, 'מוצרים'), ...f.items.map((i) => h('p', {}, h('span', { className: 'strong' }, i.product ? BOX[i.product] : i.title), ': ', [...(i.product ? [i.size || 'בלי גודל', i.color || 'בלי צבע', drawerOf(i)] : i.options.map(([, v]) => v)), `${i.qty} יח'`].filter(Boolean).join(', '), ...((i.product ? (i.state.texts || []).filter(Boolean).map(flat).join(', ') : i.text) ? ['. ', h('bdi', {}, i.product ? (i.state.texts || []).filter(Boolean).map(flat).join(', ') : flat(i.text))] : []))),
    b.error ? h('p', { className: 'err' }, b.error) : null, asks([...(b.questions || []), ...f.items.flatMap((i) => i.questions || [])]),
    h('button', { className: 'main', onclick: () => editOrder(f, { briefId: b.id }) }, 'בדיקה ושמירת ההזמנה'),
    answerBox(b, ORDER), h('p', {}, 'המקור:'), ...source(b), ...said, forget(b));
}
function answerBox(b, n) {
  const text = h('textarea', { rows: 3, maxLength: 2000, value: b.unread || '', placeholder: 'לדוגמה: רק "כהן", בגב מימין. מגירה שחורה. החזית בסדר.' });
  const err = h('p', { className: 'err', role: 'alert' });
  return h('div', {}, h('label', {}, 'תשובה או תיקון', text), err, h('button', { className: 'second', onclick: () => {
    if (!text.value.trim()) { err.textContent = 'כתבו תשובה לפני השליחה.'; text.focus(); return; }
    const id = crypto.randomUUID();
    try { briefs.reply(b.id, id, text.value.trim()); } catch (e) { err.textContent = e.he || 'התשובה לא נשמרה.'; return; }
    openBrief(id, n === ORDER ? ORDER : b.items.slice(0, n).filter((_, i) => !b.done?.includes(i)).length); sheet.scrollTop = 0; render(); if (getAuth()) push();
  } }, 'שליחת התשובה'));
}
function refreshBrief() {
  if (!shown) return;
  const b = briefs.all().find((x) => x.id === shown.id);
  if (!b || look(b) === shown.look) return;
  openBrief(b.id, shown.n === ORDER ? ORDER : b.items?.length ? Math.min(shown.n, b.items.length - 1) : 0); sheet.scrollTop = 0;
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
  const whole = briefs.hasOrder(b) ? line(own || (b.goods?.length ? picOf(b.goods[0]) : null), `הזמנה${b.order?.name ? `: ${b.order.name}` : ''}`, [b.order?.address, b.order?.shipping, ...(b.goods || []).map((g) => g.title)].filter(Boolean).join(', '), 'wait', b.error ? 'התשובה לא נקראה' : 'לבדיקה ושמירה', ORDER) : null;
  if (!b.items.length && !whole) return [line(own, 'התיאור לא הפך להזמנה', b.error || b.questions.join(' ') || short, 'wait', 'לתיקון', 0)];
  return [whole, ...b.items.map((it, n) => {
    if (b.done?.includes(n)) return null;
    const s = it.state || {}, ask = b.error || b.questions?.length || it.questions?.length;
    return line(METAL[s.color] ? `${it.product}-${METAL[s.color]}.jpg` : `${it.product}.jpg`, [BOX[it.product], s.size, s.color].filter(Boolean).join(', '), wordsOf(it) || 'בלי כיתוב אישי', ask ? 'wait' : 'sent', b.error ? 'התשובה לא נקראה' : ask ? 'מוכן, יש מה לבדוק' : 'מוכן לבדיקה ושליחה', n);
  })].filter(Boolean);
}
// כל עוד המחשב קורא, התשובה נבדקת כל כמה שניות
let timer = 0;
function watch() {
  clearTimeout(timer);
  if (getAuth() && !document.hidden && !problem && (briefs.waiting().length || newOrders().some((o) => !o.error))) timer = setTimeout(async () => { problem = await flush(); render(); watch(); }, 5000);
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

/** הקופות שקובץ ההדפסה שלהן כבר נעשה במחשב, לפתיחה יחד */
function made() {
  const mine = list().filter((d) => !d.order && d.sent && d.product && MADE.includes(jobOf(d.id)?.status)).map((d) => ({ title: d.name || d.title, sub: [d.title, d.size, d.color].filter(Boolean).join(', '), ref: { design: d.id }, prints: jobOf(d.id)?.prints }));
  const shop = orders().filter((o) => (o.product || o.prints?.length) && !list().find((d) => d.order === o.key)?.hold && MADE.includes(o.status)).map((o) => ({ title: o.name || o.order, sub: [o.product ? BOX[o.product] : o.title, o.size, o.color, o.paint, o.order].filter(Boolean).join(', '), ref: { order: o.key }, prints: o.prints }));
  return [...shop, ...mine];
}

function render() {
  const shop = orderGroups();
  $('shop').hidden = !getAuth() && !shop.length;
  $('orders').replaceChildren(...(shop.length ? shop : [h('p', { className: 'empty' }, 'אין הזמנות פתוחות. הזמנה חדשה תופיע כאן כש-TIKUN OS פועל במחשב.')]));
  const all = list().filter((d) => !d.order), auth = getAuth(), waiting = toSend().length + newOrders().filter((o) => !o.sent).length + briefs.waiting().filter((b) => !b.sent).length;
  $('link').replaceChildren(!auth
    ? h('div', { className: 'state ask' }, h('span', {}, 'האפליקציה עוד לא מחוברת. אפשר לעצב, והעיצובים יחכו כאן.'), h('button', { className: 'text', onclick: connect }, 'חיבור'))
    : problem ? h('div', { className: 'state ask' }, h('span', {}, problem), h('button', { className: 'text', onclick: problem.includes('חיבור.') ? push : connect }, problem.includes('חיבור.') ? 'ניסיון נוסף' : 'תיקון'))
      : h('div', { className: 'state' }, h('span', {}, sending ? 'שולח' : waiting ? `${waiting} ממתינים לשליחה` : 'מחובר ל-TIKUN OS'), h('button', { className: 'text', onclick: waiting && !sending ? push : connect }, waiting && !sending ? 'שליחה' : 'הגדרות')));
  $('briefs').replaceChildren(...briefs.all().flatMap(briefRows));
  $('list').replaceChildren(...(all.length ? all.map(row) : [h('p', { className: 'empty' }, 'עיצוב שתסיימו יופיע כאן.')]));
  const many = made(); $('together').hidden = many.length < 2; $('together').onclick = () => togetherSheet(made());
  refreshBrief();
}
async function push() { sending = true; render(); problem = await flush(); sending = false; render(); watch(); }

$('describe').onclick = () => describe();
$('new-order').onclick = () => editOrder(formOf(null));
$('people').onclick = people;
$('printers').onclick = machines;
$('invoices').onclick = () => location.assign('invoices.html');
render();
if (getAuth()) push();
window.addEventListener('online', () => getAuth() && push());
document.addEventListener('visibilitychange', () => { if (!document.hidden && getAuth()) push(); });
// אפליקציה במסך הבית נשארת פתוחה ברקע ימים. בכל חזרה אליה בודקים אם יש גרסה חדשה, ועוברים אליה כשאין חלון פתוח.
if ('serviceWorker' in navigator) {
  const sw = navigator.serviceWorker; let fresh = false;
  const move = () => { if (fresh && !sending && !document.querySelector('dialog[open]')) location.reload(); };
  if (sw.controller) sw.addEventListener('controllerchange', () => { fresh = true; move(); });
  const check = () => sw.register('sw.js', { updateViaCache: 'none' }).then((r) => r.update()).catch(() => {});
  check();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { move(); check(); } });
  sheet.addEventListener('close', () => setTimeout(move, 1500));
}
