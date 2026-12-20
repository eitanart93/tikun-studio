// תמונות של דגם אחד או יותר ללקוח, דרך חלון השיתוף של האייפון: בוחרים WhatsApp ואת הלקוח.
// קישור ישיר לוואטסאפ לא יכול לצרף תמונות, לכן אין כאן wa.me.
import { customers } from './store.js';
import { drawerOf } from './models.js';

const one = (t) => String(t).replace(/\s*\n\s*/g, ' / ');
const line = (d) => [d.title, ...(d.values || [d.size, d.color]), drawerOf(d), d.qty > 1 && `${d.qty} יחידות`].filter(Boolean).join(', ');

/** הנוסח שנשלח עם התמונות. הכיתוב עצמו נמצא בתמונות. */
export function message(name, designs) {
  const many = designs.length > 1, hello = `שלום${name ? ` ${name}` : ''}`;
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

/**
 * מציג את התמונות לבדיקה, ורק אחרי לחיצה נוספת פותח את השיתוף.
 * models: [{ key, title, sub, same, load }]. דגם עם same מצורף מעצמו, השאר לפי סימון.
 * onShared מקבל את העיצובים שנמסרו ואת שם הלקוח.
 */
export function openShare(models, { name = '', back = 'סגירה' } = {}, onShared = () => {}) {
  const h = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter((k) => k != null)); return n; };
  if (!document.querySelector('link[href="share.css"]')) document.head.append(h('link', { rel: 'stylesheet', href: 'share.css' }));
  const box = h('dialog', { className: 'pf' }), err = h('p', { className: 'pf-err' }), busy = h('p', { className: 'pf-busy' }), pics = h('div', { className: 'pf-pics' });
  err.setAttribute('role', 'alert'); busy.setAttribute('role', 'status');
  const all = models.map((m) => ({ ...m, on: !!m.same, got: m.got || null, failed: false }));
  const who = h('input', { type: 'text', value: name, maxLength: 60, autocomplete: 'off', placeholder: 'השם יופיע בתחילת ההודעה' }), names = h('datalist', { id: 'pf-names' }, ...customers().map((c) => h('option', { value: c.name })));
  who.setAttribute('list', 'pf-names');
  const text = h('textarea', { rows: 6 }); let typed = false, files = [], working = false, sending = false;
  text.oninput = () => { typed = true; };
  const chosen = () => all.filter((m) => m.on && m.got);
  const compose = () => { if (!typed) text.value = message(who.value.trim(), chosen().map((m) => m.got.design)); };
  who.oninput = compose;
  const rows = all.length > 1 ? all.map((m) => {
    const c = h('input', { type: 'checkbox', checked: m.on, onchange: () => { m.on = c.checked; m.failed = false; paint(); work(); } }), state = h('span', { className: 'pf-state' });
    return Object.assign(h('label', { className: 'pf-model' }, c, h('span', {}, h('b', {}, m.title), m.sub ? h('span', {}, m.sub) : null, state)), { paint: () => { state.textContent = m.failed ? 'התמונות לא הוכנו. סמנו שוב לניסיון נוסף.' : m.on && !m.got ? 'מכין תמונות' : ''; } });
  }) : [];
  function paint() {
    const now = chosen(), many = now.length > 1;
    pics.replaceChildren(...now.flatMap((m, i) => m.got.pics.map((p) => h('figure', {}, h('img', { src: p.url, alt: p.label }), h('figcaption', {}, many ? `${i + 1}. ` : '', p.label, ...(p.text ? [': ', h('bdi', {}, one(p.text))] : []))))));
    files = now.flatMap((m) => m.got.pics).map(toFile);
    const left = all.filter((m) => m.on && !m.got).length, can = !!files.length && !!navigator.canShare?.({ files });
    busy.textContent = left ? `מכין תמונות, נשארו ${left} דגמים.` : ''; go.disabled = !!left || !can || sending;
    if (files.length) err.textContent = can ? '' : 'הדפדפן הזה לא יכול לשתף תמונות. פתחו את האפליקציה באייפון.';
    rows.forEach((r) => r.paint()); compose();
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
  const go = h('button', { className: 'pf-go', disabled: true, onclick: async () => {
    err.textContent = ''; sending = go.disabled = true;
    const full = { files, text: text.value.trim() }, sent = chosen().map((m) => m.got.design);
    try { await navigator.share(navigator.canShare(full) ? full : { files }); } catch (e) {
      if (e.name !== 'AbortError') err.textContent = 'השיתוף לא נפתח. נסו שוב.';
      return;
    } finally { sending = go.disabled = false; }
    try { onShared(sent, who.value.trim()); box.close(); } catch (e) { err.textContent = e.he || 'התמונות נמסרו, אבל העיצוב לא נשמר באפליקציה.'; }
  } }, 'בחירת WhatsApp ושליחה');
  const copy = h('button', { onclick: async () => { try { await navigator.clipboard.writeText(text.value); copy.textContent = 'הנוסח הועתק'; } catch { err.textContent = 'ההעתקה לא הצליחה. סמנו את הנוסח והעתיקו ידנית.'; } } }, 'העתקת הנוסח');
  box.append(h('h3', {}, 'תמונות לאישור הלקוח'), pics, busy,
    ...(rows.length ? [h('fieldset', {}, h('legend', {}, 'הדגמים בהודעה'), ...rows)] : []),
    h('label', {}, 'שם הלקוח', who), names, h('label', {}, 'הנוסח ללקוח', text),
    h('p', {}, 'בחלון שייפתח בוחרים WhatsApp ואת הלקוח. אם הנוסח לא מופיע שם, העתיקו אותו מכאן והדביקו. קופה שנשלחה לאישור תחכה באפליקציה ולא תישלח להדפסה עד שתאשרו.'),
    err, go, h('div', { className: 'pf-foot' }, h('button', { onclick: () => box.close() }, back), copy));
  box.addEventListener('close', () => box.remove());
  document.body.append(box); box.showModal(); paint(); work();
}
