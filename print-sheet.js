// החלון שלפני שליחה להדפסה: באיזו מדפסת מדפיסים כל חלק, ובהדפסה חוזרת גם כמה.
import { orders, printSetup } from './store.js';

const h = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter((k) => k != null)); return n; };
/** החלקים של העיצוב והמדפסות שהם נכנסים אליהן, כפי שהמחשב בדק. null כשהמחשב עוד לא כתב אותם. */
export function partsOf(d, storage = localStorage) {
  const key = d.order || d.again?.order || d.key, o = key && orders(storage).find((x) => x.key === key);
  return o?.parts || printSetup(storage).boxes?.[d.product]?.[d.size] || null;
}
/** מה שנשלח: רק חלקים שיש להם מדפסת. */
export const picked = (pairs) => Object.fromEntries(pairs.filter(([, v]) => v));

/** מחזיר { printers, qty }, או null כשהחלון נסגר בלי לשלוח. qty: null כשהכמות כבר נקבעה. */
export function choose({ title, note = '', parts, chosen = {}, qty = null, go = 'שליחה להדפסה' }) {
  if (!document.querySelector('link[href="share.css"]')) document.head.append(h('link', { rel: 'stylesheet', href: 'share.css' }));
  const names = printSetup().printers || {};
  const rows = (parts || []).map((p) => {
    const now = p.fits.includes(chosen[p.part]) ? chosen[p.part] : p.printer;
    const s = h('select', { disabled: !p.fits.length }, ...(p.fits.length ? p.fits.map((k) => h('option', { value: k, selected: k === now }, names[k] || k)) : [h('option', { value: '' }, 'אין מדפסת שמתאימה')]));
    return { part: p.part, s, node: h('label', {}, p.label, s) };
  });
  const many = h('input', { type: 'number', min: 1, max: 200, value: qty || 1, inputMode: 'numeric' }), err = h('p', { className: 'pf-err' }); err.setAttribute('role', 'alert');
  return new Promise((ok) => {
    let out = null;
    const box = h('dialog', { className: 'pf' }, h('h3', {}, title), note ? h('p', {}, note) : null,
      rows.length ? h('p', {}, 'באיזו מדפסת להדפיס כל חלק:') : h('p', {}, 'המחשב יבחר את המדפסת. בחירה מכאן תופיע אחרי ש-TIKUN OS יתעדכן.'), ...rows.map((r) => r.node),
      qty ? h('label', {}, 'כמות', many) : null,
      h('p', {}, 'במחשב ייווצר קובץ לכל מדפסת. ההדפסה עצמה מתחילה רק אחרי פריסה ושליחה מ-Orca.'), err,
      h('button', { className: 'pf-go', onclick: () => {
        const n = Number(many.value);
        if (qty && !(Number.isInteger(n) && n >= 1 && n <= 200)) { err.textContent = 'הכמות צריכה להיות מספר שלם בין 1 ל-200.'; many.focus(); return; }
        out = { printers: picked(rows.map((r) => [r.part, r.s.value])), qty: qty ? n : null }; box.close();
      } }, go),
      h('div', { className: 'pf-foot' }, h('button', { onclick: () => box.close() }, 'ביטול')));
    box.addEventListener('close', () => { box.remove(); ok(out); });
    document.body.append(box); box.showModal();
  });
}
