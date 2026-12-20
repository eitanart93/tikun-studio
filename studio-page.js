// The 3D engraving editor as a page of its own. The same file runs in TIKUN OS and in the iPhone app;
// transport.js is what differs: here it opens a print job, in the app it queues the design for GitHub.
import * as transport from './transport.js';
import { freeEdit } from './free-edit.js';

const { TEXT, send, done, close, load, share, edit } = transport; // share: only where the platform has it

const SIZES = ['קטן', 'בינוני', 'גדול', 'ענק'], COLORS = ['זהב', 'כסף', 'נחושת'];
// letters per text, the same limits the store uses for each size
const PRODUCTS = { kupa770: { title: 'קופת צדקה 770', max: [40, 55, 70, 85] }, mikdash: { title: 'קופת צדקה "בית המקדש"', max: [55, 70, 85, 85] } };

const query = new URLSearchParams(location.search);
// opened behind another screen only to draw the pictures of this design
const shots = query.has('shots') && parent !== window ? (design, pics) => parent.postMessage({ design, pics }, location.origin) : null;
const saved = await load(query.get('d'), query.get('o'));
const product = saved?.product || query.get('p');
const P = PRODUCTS[product];

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

if (!P && shots) shots(null, []);
else if (!P) {
  const a = el('a', { href: './', textContent: 'חזרה' });
  if (location.pathname.startsWith('/studio/')) a.href = '/#/print';
  document.body.append(el('p', { className: 'sp-miss' }, 'העיצוב לא נמצא. ', a));
} else {
  const name = el('input', { type: 'text', maxLength: 60, value: saved?.name || '', placeholder: 'לדוגמה: כהן, ירושלים', autocomplete: 'off', enterKeyHint: 'done' });
  const qty = el('input', { type: 'number', min: 1, max: 200, value: saved?.qty || 1, inputMode: 'numeric' });
  const order = saved?.order || null; // a store order: size, metal and quantity were bought, the texts can be fixed
  const fields = order ? el('p', { className: 'sp-order' }, `הזמנה ${saved.orderName}${saved.name ? `, ${saved.name}` : ''}${saved.qty > 1 ? `. ${saved.qty} יחידות` : ''}`) : el('div', { className: 'sp-fields' }, el('label', {}, 'שם להזמנה', name), el('label', {}, 'כמות', qty));
  // one id per visit: pressing again after a lost connection cannot open the job twice
  // a design that waits for the customer is continued, not copied
  const id = saved?.hold ? saved.id : crypto.randomUUID();
  const pack = (d) => ({ v: 1, id, ...d, ...(shots && query.get('d') ? { from: query.get('d') } : {}), ...(order ? { order, orderName: saved.orderName } : {}), title: P.title, name: name.value.trim() || (order && saved.name) || '', qty: Math.min(200, Math.max(1, Math.round(Number(qty.value)) || 1)), created: new Date().toISOString() });
  window.TIKUN_STUDIO = {
    product, title: P.title, rtl: true, price: 0, font: 'TaameyFrankCLM-Medium.ttf', glb: `${product}.glb`,
    variants: SIZES.flatMap((o1, i) => COLORS.map((o2, j) => ({ id: i * 10 + j + 1, o1, o2, o3: null, price: 0, avail: true, max: P.max[i] }))).filter((v) => !order || (v.o1 === saved.size && v.o2 === saved.color)),
    app: {
      ...TEXT, fields, ...(edit && !shots ? { edit: freeEdit(el, { edit, editor: () => window.TIKUN_STUDIO.app.editor, qty, locked: !!order }) } : {}), state: saved?.state || null, close, done,
      send: (d) => send(pack(d)),
      ...(shots ? { auto: (d, pics) => shots(d && pack(d), pics) } : {}),
      ...(share ? { share: (d, pics) => share(pack(d), pics) } : {}),
    },
  };
  document.body.append(el('script', { src: 'tikun-studio.js' }));
}
