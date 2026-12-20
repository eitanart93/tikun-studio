// הזמנה שלמה: לקוח, משלוח ופריטים. מתמלאת מתיאור או מצילום מסך, והאדם בודק ושומר.
import { list, patch, customers, catalog, addOrder, dropOrder } from './store.js';
import { BOX } from './models.js';

export const SHIPPING = ['שליח עד הבית', 'איסוף עצמי'];
const SIZES = ['קטן', 'בינוני', 'גדול', 'ענק'], COLORS = ['זהב', 'כסף', 'נחושת'];
const one = (t) => String(t).replace(/\s*\n\s*/g, ' / ');

/** טופס ריק, או מלא במה שהובן מהתיאור. קופה שכבר עוצבה כאן נכנסת עם העיצוב שלה. */
export function formOf(b, storage = localStorage) {
  const o = b?.order || {};
  const box = (it, id) => {
    const d = id && list(storage).find((x) => x.id === id), s = d?.state || it.state || {};
    return { product: it.product, size: s.size || '', color: s.color || '', drawer: s.drawer === 'black' ? 'שחור' : 'חום', qty: d?.qty || it.qty || 1, state: s, texts: it.draft?.texts || [], design: d ? id : null, questions: d ? [] : it.questions || [] };
  };
  return {
    customer: { name: o.name || '', phone: o.phone || '', email: o.email || '' }, address: o.address || '', shipping: o.shipping || '', price: o.price ?? '', paid: o.paid ?? '', deadline: o.deadline || '', notes: o.notes || '',
    items: [...(b?.kept || []).map((k) => box(k.item, k.design)), ...(b?.items || []).map((it, n) => box(it, b.designs?.[n])), ...(b?.goods || []).map((g) => ({ title: g.title, options: g.options || [], qty: g.qty || 1, text: g.text || '', questions: g.questions || [] }))],
  };
}

/** מה חסר לפני שמירה, או null. */
export function missing(f) {
  if (!f.customer.name.trim()) return 'חסר שם הלקוח.';
  if (!f.items.length) return 'הוסיפו לפחות מוצר אחד.';
  const box = f.items.find((i) => i.product && (!i.size || !i.color));
  if (box) return `בחרו גודל וצבע ל${BOX[box.product]}.`;
  if (f.items.some((i) => !(Number.isInteger(Number(i.qty)) && i.qty >= 1 && i.qty <= 200))) return 'כמות היא מספר בין 1 ל-200.';
  if (f.shipping === SHIPPING[0] && !f.address.trim()) return 'למשלוח צריך כתובת.';
  return null;
}

/** מה שנשלח למחשב, ומה שמוצג כאן עד שהוא עונה. */
export function build(f, id, storage = localStorage) {
  const designs = f.items.map((i) => (i.design && list(storage).find((d) => d.id === i.design)) || null);
  const num = (v) => (v === '' || v == null ? null : Number(v));
  const items = f.items.map((i, n) => {
    if (!i.product) return { title: i.title, options: i.options.filter(([, v]) => v), qty: Number(i.qty), engraving: i.text.trim() };
    const d = designs[n], base = { product: i.product, size: i.size, color: i.color, drawer: i.drawer, qty: Number(i.qty) };
    // עיצוב שכבר נשלח להדפסה מצטרף להזמנה. עיצוב שמחכה ללקוח מגיע עם הכיתוב שבו.
    return d ? { ...base, size: d.size, color: d.color, drawer: d.props?.['צבע המגירה'] || i.drawer, ...(d.sent ? { design: d.id } : { props: d.props }) } : { ...base, texts: i.texts };
  });
  const common = { order: 'הזמנה חדשה', name: f.customer.name.trim(), created: new Date().toISOString(), status: 'new', phone: f.customer.phone.trim(), address: f.address.trim(), shipping: f.shipping, note: f.notes.trim() };
  const entries = items.map((i, n) => ({
    key: `${id}-${n}`, ...common, qty: i.qty,
    ...(i.product ? { product: i.product, title: BOX[i.product], size: i.size, color: i.color, drawer: i.drawer, texts: (designs[n]?.state || f.items[n].state).texts?.filter(Boolean) || [], state: { ...f.items[n].state, ...designs[n]?.state, size: i.size, color: i.color, drawer: i.drawer === 'שחור' ? 'black' : 'brown' } }
      : { title: i.title, options: i.options, texts: i.engraving ? [i.engraving] : [] }),
  }));
  return { id, sent: false, error: null, form: f, entries, payload: {
    v: 1, id, customer: { name: common.name, phone: common.phone, email: f.customer.email.trim() }, address: common.address, shipping: f.shipping,
    price: num(f.price), paid: num(f.paid), deadline: f.deadline || null, notes: common.note, approval: designs.some((d) => d?.hold), items,
  } };
}
export function saveOrder(f, id, replaces, storage = localStorage) {
  addOrder(build(f, id, storage), storage);
  f.items.forEach((i, n) => { if (i.design) patch(i.design, { order: `${id}-${n}`, orderName: 'הזמנה חדשה' }, storage); });
  if (replaces) dropOrder(replaces, storage);
}

// ---- המסך
export function orderForm(h, form, { source = [], replaces = null, onSaved, onClose }) {
  const f = structuredClone(form), people = customers(), shop = catalog();
  const field = (label, el) => h('label', {}, label, el);
  const bind = (obj, key, props = {}) => { const el = h('input', { value: obj[key], autocomplete: 'off', ...props }); el.oninput = () => { obj[key] = el.value; }; return el; };
  const choose = (value, options, set, empty) => { const el = h('select', {}, ...(empty ? [h('option', { value: '' }, empty)] : []), ...options.map((o) => h('option', { value: o }, o))); el.value = value; el.onchange = () => set(el.value); return el; };
  const name = bind(f.customer, 'name', { className: 'rtl', maxLength: 120 }), names = h('datalist', { id: 'people-names' }, ...people.map((c) => h('option', { value: c.name }, c.phone || '')));
  name.setAttribute('list', 'people-names');
  const phone = bind(f.customer, 'phone', { type: 'tel' }), email = bind(f.customer, 'email', { type: 'email', autocapitalize: 'off' }), address = bind(f, 'address', { className: 'rtl', maxLength: 300, placeholder: 'רחוב ומספר, דירה, עיר, מיקוד' });
  const known = h('p', { role: 'status' });
  const match = () => {
    const c = people.filter((x) => x.name.trim() === f.customer.name.trim());
    known.textContent = '';
    if (c.length !== 1) return;
    const filled = [[f.customer, 'phone', phone], [f.customer, 'email', email], [f, 'address', address]].filter(([o, k, el]) => { if (o[k] || !c[0][k]) return false; o[k] = el.value = c[0][k]; return true; });
    known.textContent = filled.length ? 'לקוח קיים. הפרטים החסרים הושלמו מהמאגר, לבדוק שהם עדכניים.' : 'לקוח קיים במאגר.';
  };
  name.onchange = match;

  const items = h('div', { className: 'items' }), err = h('p', { className: 'err', role: 'alert' });
  const draw = () => items.replaceChildren(...f.items.map((i, n) => {
    const p = !i.product && shop.find((x) => x.title === i.title);
    const qty = bind(i, 'qty', { type: 'number', min: 1, max: 200, inputMode: 'numeric' });
    const option = (o) => field(o.name, choose(i.options.find(([k]) => k === o.name)?.[1] || '', o.values, (v) => { i.options = [...i.options.filter(([k]) => k !== o.name), ...(v ? [[o.name, v]] : [])]; }, 'לא נבחר'));
    const locked = !!i.design, fixed = (label, v) => h('p', {}, `${label}: ${v}`);
    const inscription = i.product ? null : h('textarea', { rows: 2, maxLength: 500, value: i.text }); if (inscription) inscription.oninput = () => { i.text = inscription.value; };
    return h('fieldset', {}, h('legend', {}, i.product ? BOX[i.product] : i.title),
      h('div', { className: 'pair' }, ...(i.product
        ? locked ? [fixed('גודל', i.size), fixed('צבע', i.color)] : [field('גודל', choose(i.size, SIZES, (v) => { i.size = v; }, 'לא נבחר')), field('צבע', choose(i.color, COLORS, (v) => { i.color = v; }, 'לא נבחר')), field('צבע הבסיס', choose(i.drawer, ['חום', 'שחור'], (v) => { i.drawer = v; }))]
        : (p?.options || []).filter((o) => o.values.length > 1).map(option)), field('כמות', qty)),
      i.product ? h('p', {}, 'כיתוב: ', h('bdi', {}, (i.state?.texts || []).filter(Boolean).map(one).join(', ') || 'בלי כיתוב אישי. אפשר להוסיף בסימולטור אחרי השמירה.')) : field('כיתוב או בקשה אישית', inscription),
      i.questions?.length ? h('ul', {}, ...i.questions.map((q) => h('li', {}, q))) : null,
      h('button', { className: 'text', onclick: () => { f.items.splice(n, 1); draw(); } }, 'הסרת המוצר'));
  }));
  const titles = [...new Set([...Object.values(BOX), ...shop.filter((p) => !p.editor).map((p) => p.title)])];
  const more = choose('', titles, (t) => {
    const product = Object.keys(BOX).find((k) => BOX[k] === t);
    f.items.push(product ? { product, size: '', color: '', drawer: 'חום', qty: 1, state: {}, texts: [], design: null, questions: [] } : { title: t, options: [], qty: 1, text: '', questions: [] });
    more.value = ''; draw();
  }, f.items.length ? 'הוספת מוצר' : 'בחירת מוצר');
  draw();
  const notes = h('textarea', { rows: 2, maxLength: 1000, value: f.notes }); notes.oninput = () => { f.notes = notes.value; };
  const save = h('button', { className: 'main', onclick: () => {
    err.textContent = missing(f) || ''; if (err.textContent) return;
    const id = crypto.randomUUID();
    try { saveOrder(f, id, replaces); } catch (e) { err.textContent = e.he || 'ההזמנה לא נשמרה. הזיכרון של האפליקציה מלא.'; return; }
    onSaved(id);
  } }, 'שמירת ההזמנה');
  if (f.customer.name) match();
  return [h('h3', {}, 'פרטי ההזמנה'), ...source,
    field('שם הלקוח', name), names, known, h('div', { className: 'pair' }, field('טלפון', phone), field('אימייל', email)),
    field('שיטת משלוח', choose(f.shipping, SHIPPING, (v) => { f.shipping = v; }, 'לא נקבע')), field('כתובת למשלוח', address),
    h('h4', {}, 'מוצרים'), items, field('עוד מוצר', more),
    h('h4', {}, 'תשלום ומועד'), h('div', { className: 'pair' }, field('מחיר בשקלים', bind(f, 'price', { type: 'number', min: 0, step: '0.01', inputMode: 'decimal' })), field('שולם', bind(f, 'paid', { type: 'number', min: 0, step: '0.01', inputMode: 'decimal' }))),
    field('עד מתי', bind(f, 'deadline', { type: 'date' })), field('הערות', notes), err, save,
    h('div', { className: 'foot' }, h('button', { className: 'text', onclick: onClose }, 'סגירה'))];
}
