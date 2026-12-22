// החלון שלפני שליחה להדפסה: אילו חלקים מדפיסים, באיזו מדפסת כל אחד, ובהדפסה חוזרת גם כמה.
import { orders, printSetup } from './store.js';

const h = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter((k) => k != null)); return n; };
/** החלקים של העיצוב והמדפסות שהם נכנסים אליהן, כפי שהמחשב בדק. null כשהמחשב עוד לא כתב אותם. */
export function partsOf(d, storage = localStorage) {
  const key = d.order || d.again?.order || d.key, o = key && orders(storage).find((x) => x.key === key);
  return o?.parts || printSetup(storage).boxes?.[d.product]?.[d.size] || null;
}
/** מה שנשלח: רק חלקים שיש להם מדפסת. */
export const picked = (pairs) => Object.fromEntries(pairs.filter(([, v]) => v));
/** כל חלק בשורה משלו. הכתר והמכסה (also) מודפסים במדפסת של החלק שהם שייכים אליו, ולכן אין להם מדפסת משלהם.
 *  off: מה לא לסמן; null: כמו בעבודה שבמחשב. */
export const piecesOf = (p, off = null) => [{ part: p.part, label: p.name || p.label }, ...(p.also || [])]
  .map((x, i) => ({ part: x.part, label: x.label, on: off ? !off.includes(x.part) : !(i ? x : p).off }));

/** מחזיר { printers, skip, qty }, או null כשהחלון נסגר בלי לשלוח. skip: החלקים שלא סומנו. qty: null כשהכמות כבר נקבעה.
 *  none: מה כתוב על הכפתור כשלא סומן אף חלק. בלעדיו חייבים לסמן לפחות אחד. */
export function choose({ title, note = '', parts, chosen = {}, off = null, qty = null, go = 'שליחה להדפסה', none = null }) {
  if (!document.querySelector('link[href="share.css"]')) document.head.append(h('link', { rel: 'stylesheet', href: 'share.css' }));
  const names = printSetup().printers || {}, ticks = [];
  const rows = (parts || []).map((p) => {
    const now = p.fits.includes(chosen?.[p.part]) ? chosen[p.part] : p.printer, pieces = piecesOf(p, off);
    const s = h('select', { disabled: !p.fits.length, ariaLabel: `המדפסת של ${p.label}` }, ...(p.fits.length ? p.fits.map((k) => h('option', { value: k, selected: k === now }, names[k] || k)) : [h('option', { value: '' }, 'אין מדפסת שמתאימה')]));
    const mine = pieces.map((x) => { const c = h('input', { type: 'checkbox', checked: x.on, onchange: () => show() }); ticks.push({ part: x.part, c }); return h('label', { className: 'pf-model' }, c, h('span', {}, h('b', {}, x.label))); });
    const at = ticks.slice(-pieces.length);
    return { part: p.part, s, show: () => { s.hidden = !at.some((t) => t.c.checked); }, node: h('div', { className: 'pf-part' }, ...mine, s) };
  });
  const many = h('input', { type: 'number', min: 1, max: 200, value: qty || 1, inputMode: 'numeric' }), err = h('p', { className: 'pf-err' }); err.setAttribute('role', 'alert');
  const nothing = () => ticks.length > 0 && !ticks.some((t) => t.c.checked);
  const send = h('button', { className: 'pf-go' }, go), what = h('p', {});
  const show = () => {
    rows.forEach((r) => r.show()); err.textContent = '';
    send.textContent = none && nothing() ? none : go;
    what.textContent = nothing() ? (none ? 'לא ייווצר קובץ הדפסה. הכיתובים והצבעים יישמרו במחשב, ואפשר להדפיס אחר כך.' : '') : 'במחשב ייווצר קובץ לכל מדפסת, רק מהחלקים שסומנו. ההדפסה עצמה מתחילה רק אחרי פריסה ושליחה מ-Orca.';
  };
  return new Promise((ok) => {
    let out = null;
    send.onclick = () => {
      const n = Number(many.value);
      if (!none && nothing()) { err.textContent = 'סמנו לפחות חלק אחד.'; return; }
      if (qty && !(Number.isInteger(n) && n >= 1 && n <= 200)) { err.textContent = 'הכמות צריכה להיות מספר שלם בין 1 ל-200.'; many.focus(); return; }
      out = { printers: picked(rows.map((r) => [r.part, r.s.value])), skip: ticks.filter((t) => !t.c.checked).map((t) => t.part), qty: qty ? n : null }; box.close();
    };
    const box = h('dialog', { className: 'pf' }, h('h3', {}, title), note ? h('p', {}, note) : null,
      rows.length ? h('p', {}, 'מה להדפיס, ובאיזו מדפסת:') : h('p', {}, 'המחשב יבחר את המדפסת. בחירה מכאן תופיע אחרי ש-TIKUN OS יתעדכן.'), ...rows.map((r) => r.node),
      qty ? h('label', {}, 'כמות', many) : null, what, err, send,
      h('div', { className: 'pf-foot' }, h('button', { onclick: () => box.close() }, 'ביטול')));
    box.addEventListener('close', () => { box.remove(); ok(out); });
    show(); document.body.append(box); box.showModal();
  });
}
