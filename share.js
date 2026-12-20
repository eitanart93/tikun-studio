// תמונות של דגם אחד או יותר ללקוח.
// חלון השיתוף של האייפון: בוחרים WhatsApp ואת הלקוח. יש מספר: הוא כבר מועתק, ומדביקים אותו בחיפוש של WhatsApp.
// קישור ישיר לצ'אט לא יכול לצרף תמונות, לכן אין כאן wa.me.
import { customers } from './store.js';
import { drawerOf } from './models.js';

const one = (t) => String(t).replace(/\s*\n\s*/g, ' / ');
const line = (d) => [d.title, ...(d.values || [d.size, d.color]), drawerOf(d), d.qty > 1 && `${d.qty} יחידות`].filter(Boolean).join(', ');

/** השם שפונים בו ללקוח: הפרטי בלבד. תואר נשאר עם המילה שאחריו ("הרב ישראל", "משפחת כהן"). */
export function firstName(name) {
  const w = String(name || '').trim().split(/\s+/).filter(Boolean), title = /^(הרב|הרבנית|רבי|ר['׳]|ד["״]ר|פרופ['׳]|מר|גב['׳]|גברת|משפחת)$/;
  return w.slice(0, title.test(w[0]) ? 2 : 1).join(' ').replace(/[,;:]+$/, '');
}
/** הנוסח שנשלח עם התמונות. הכיתוב עצמו נמצא בתמונות. */
export function message(name, designs) {
  const many = designs.length > 1, first = firstName(name), hello = `שלום${first ? ` ${first}` : ''}`;
  return [
    many ? `${hello}, אלה ההדמיות לאישור לפני ההדפסה.` : `${hello}, זו ההדמיה לאישור לפני ההדפסה.`,
    ...designs.map((d, i) => `${many ? `${i + 1}. ` : ''}${line(d)}.`),
    '', 'נא לבדוק את הכיתוב בתמונות אות באות ולאשר. אחרי ההדפסה אי אפשר לתקן.',
  ].join('\n');
}
export function toFile({ url }, n) {
  const [head, data] = url.split(','), type = /^data:([\w/+.-]+)/.exec(head)[1];
  const bin = atob(data), bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new File([bytes], `tikun-${n + 1}.${{ 'image/png': 'png', 'image/webp': 'webp' }[type] || 'jpg'}`, { type });
}

/** מספר נייד בצורה שמחפשים ב-WhatsApp, או null: ישראלי כמו שמחייגים, אחר עם קידומת המדינה. */
export function waNumber(phone) {
  const raw = String(phone || '').replace(/[^\d+]/g, ''), n = raw.replace(/\D/g, '').replace(/^00/, '').replace(/^9720?/, '0');
  if (n.startsWith('0')) return /^05\d{8}$/.test(n) ? n : null;
  return /^(\+|00)/.test(raw) && /^[1-9]\d{7,14}$/.test(n) ? `+${n}` : null;
}
/** הטלפון של לקוח מהמאגר. שני לקוחות באותו שם: לא מנחשים. */
export function phoneOf(name, all = customers()) {
  const hit = all.filter((c) => name && c.name.trim() === name.trim());
  return hit.length === 1 ? hit[0].phone || '' : '';
}
/**
 * מציג את התמונות לבדיקה, ורק אחרי לחיצה נוספת פותח את השיתוף.
 * models: [{ key, title, sub, same, load }]. דגם עם same מצורף מעצמו, השאר לפי סימון.
 * onShared מקבל את העיצובים שנמסרו ואת שם הלקוח.
 */
export function openShare(models, { name = '', phone = '', back = 'סגירה' } = {}, onShared = () => {}) {
  const h = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter((k) => k != null)); return n; };
  if (!document.querySelector('link[href="share.css"]')) document.head.append(h('link', { rel: 'stylesheet', href: 'share.css' }));
  const box = h('dialog', { className: 'pf' }), err = h('p', { className: 'pf-err' }), busy = h('p', { className: 'pf-busy' }), pics = h('div', { className: 'pf-pics' });
  err.setAttribute('role', 'alert'); busy.setAttribute('role', 'status');
  const all = models.map((m) => ({ ...m, on: !!m.same, got: m.got || null, failed: false }));
  const who = h('input', { type: 'text', value: name, maxLength: 60, autocomplete: 'off', placeholder: 'השם יופיע בתחילת ההודעה' }), names = h('datalist', { id: 'pf-names' }, ...customers().map((c) => h('option', { value: c.name })));
  who.setAttribute('list', 'pf-names');
  const tel = h('input', { type: 'tel', value: phone || phoneOf(name), maxLength: 30, autocomplete: 'off', placeholder: 'יועתק לחיפוש ב-WhatsApp' }); let dialed = false;
  const text = h('textarea', { rows: 6 }); let typed = false, files = [], working = false, sending = false;
  text.oninput = () => { typed = true; };
  const chosen = () => all.filter((m) => m.on && m.got);
  const compose = () => { if (!typed) text.value = message(who.value.trim(), chosen().map((m) => m.got.design)); };
  who.oninput = () => { const n = who.value.trim(); if (!dialed) tel.value = (n === name.trim() && phone) || phoneOf(n); compose(); target(); };
  tel.oninput = () => { dialed = true; target(); };
  let left = 0, can = false;
  function target() {
    how.textContent = waNumber(tel.value) ? 'המספר של הלקוח יועתק בלחיצה. בחלון שייפתח בוחרים WhatsApp, מדביקים את המספר בחיפוש ובוחרים את הלקוח.'
      : `${tel.value.trim() ? 'המספר לא נראה כמו נייד, ולכן לא יועתק. ' : ''}בחלון שייפתח בוחרים WhatsApp ואת הלקוח. אם הנוסח לא מופיע שם, העתיקו אותו מכאן והדביקו.`;
    go.disabled = !!left || !can || sending;
  }
  const rows = all.length > 1 ? all.map((m) => {
    const c = h('input', { type: 'checkbox', checked: m.on, onchange: () => { m.on = c.checked; m.failed = false; paint(); work(); } }), state = h('span', { className: 'pf-state' });
    return Object.assign(h('label', { className: 'pf-model' }, c, h('span', {}, h('b', {}, m.title), m.sub ? h('span', {}, m.sub) : null, state)), { paint: () => { state.textContent = m.failed ? 'התמונות לא הוכנו. סמנו שוב לניסיון נוסף.' : m.on && !m.got ? 'מכין תמונות' : ''; } });
  }) : [];
  function paint() {
    const now = chosen(), many = now.length > 1;
    pics.replaceChildren(...now.flatMap((m, i) => m.got.pics.map((p) => h('figure', {}, h('img', { src: p.url, alt: p.label }), h('figcaption', {}, many ? `${i + 1}. ` : '', p.label, ...(p.text ? [': ', h('bdi', {}, one(p.text))] : []))))));
    files = now.flatMap((m) => m.got.pics).map(toFile);
    left = all.filter((m) => m.on && !m.got).length; can = !!files.length && !!navigator.canShare?.({ files });
    busy.textContent = left ? `מכין תמונות, נשארו ${left} דגמים.` : ''; if (files.length) err.textContent = can ? '' : 'הדפדפן הזה לא יכול לשתף תמונות. פתחו את האפליקציה באייפון.';
    rows.forEach((r) => r.paint()); compose(); target();
  }
  async function work() {
    if (working) return; working = true;
    for (let m; box.isConnected && (m = all.find((x) => x.on && !x.got));) {
      try { m.got = await m.load(); } catch { m.on = false; m.failed = true; rows[all.indexOf(m)]?.querySelector('input') && (rows[all.indexOf(m)].querySelector('input').checked = false); }
      paint();
      if (m.failed) err.textContent = `התמונות של ${m.title} לא הוכנו, ולכן הדגם לא יצורף.`;
    }
    working = false;
  }
  async function pick() {
    err.textContent = ''; sending = true; target();
    const full = { files, text: text.value.trim() }, sent = chosen().map((m) => m.got.design);
    // באותה לחיצה ובלי להמתין: האייפון פותח את השיתוף רק מיד אחרי נגיעה
    const to = waNumber(tel.value); if (to) navigator.clipboard?.writeText(to).catch(() => {});
    try { await navigator.share(navigator.canShare(full) ? full : { files }); } catch (e) {
      if (e.name !== 'AbortError') err.textContent = 'השיתוף לא נפתח. נסו שוב.';
      return;
    } finally { sending = false; target(); }
    try { onShared(sent, who.value.trim()); box.close(); } catch (e) { err.textContent = e.he || 'התמונות נמסרו, אבל העיצוב לא נשמר באפליקציה.'; }
  }
  const go = h('button', { className: 'pf-go', disabled: true, onclick: pick }, 'בחירת WhatsApp ושליחה'), how = h('p');
  const copy = h('button', { onclick: async () => { try { await navigator.clipboard.writeText(text.value); copy.textContent = 'הנוסח הועתק'; } catch { err.textContent = 'ההעתקה לא הצליחה. סמנו את הנוסח והעתיקו ידנית.'; } } }, 'העתקת הנוסח');
  box.append(h('h3', {}, 'תמונות לאישור הלקוח'), pics, busy,
    ...(rows.length ? [h('fieldset', {}, h('legend', {}, 'הדגמים בהודעה'), ...rows)] : []),
    h('label', {}, 'שם הלקוח', who), names, h('label', {}, 'מספר ה-WhatsApp של הלקוח', tel), h('label', {}, 'הנוסח ללקוח', text),
    how, h('p', {}, 'קופה שנשלחה לאישור תחכה באפליקציה ולא תישלח להדפסה עד שתאשרו.'),
    err, go, h('div', { className: 'pf-foot' }, h('button', { onclick: () => box.close() }, back), copy));
  box.addEventListener('close', () => box.remove());
  document.body.append(box); box.showModal(); paint(); work();
}
