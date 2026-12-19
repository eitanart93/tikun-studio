// תמונות של העיצוב ללקוח, דרך חלון השיתוף של האייפון: בוחרים WhatsApp ואת הלקוח.
// קישור ישיר לוואטסאפ לא יכול לצרף תמונות, לכן אין כאן wa.me.
const one = (t) => String(t).replace(/\s*\n\s*/g, ' / ');

/** הנוסח שנשלח עם התמונות. הכיתובים נלקחים מאותו מקור שממנו צוירו התמונות. */
export function message(design, pics) {
  const texts = pics.filter((p) => p.text).map((p) => `${p.label}: \u2068${one(p.text)}\u2069`); // בידוד כיוון: 770 לפני אנגלית לא מתהפך
  const drawer = design.props?.['צבע המגירה'];
  return [
    `שלום${design.name ? ` ${design.name}` : ''}, זו ההדמיה לאישור לפני ההדפסה.`,
    `${[design.title, design.size, design.color, drawer && `מגירה: ${drawer}`, design.qty > 1 && `${design.qty} יחידות`].filter(Boolean).join(', ')}.`,
    ...(texts.length ? ['', 'הכיתוב:', ...texts] : []),
    '', 'נא לבדוק את הכיתוב אות באות ולאשר. אחרי ההדפסה אי אפשר לתקן.',
  ].join('\n');
}
export function toFile({ url }, n) {
  const bin = atob(url.split(',')[1]), bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new File([bytes], `tikun-${n + 1}.jpg`, { type: 'image/jpeg' });
}

/** מציג את התמונות לבדיקה, ורק אחרי לחיצה נוספת פותח את השיתוף. onShared נקרא כשהן נמסרו. */
export function openShare(design, pics, onShared) {
  const h = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter((k) => k != null)); return n; };
  const files = pics.map(toFile), text = h('textarea', { rows: 7, value: message(design, pics) });
  const err = h('p', { className: 'pf-err' }), box = h('dialog', { className: 'pf' });
  err.setAttribute('role', 'alert');
  const can = !!navigator.canShare?.({ files });
  const go = h('button', { className: 'pf-go', disabled: !can, onclick: async () => {
    err.textContent = ''; go.disabled = true;
    const full = { files, text: text.value.trim() };
    try { await navigator.share(navigator.canShare(full) ? full : { files }); } catch (e) {
      if (e.name !== 'AbortError') err.textContent = 'השיתוף לא נפתח. נסו שוב.';
      return;
    } finally { go.disabled = false; }
    try { onShared(); box.close(); } catch (e) { err.textContent = e.he || 'התמונות נמסרו, אבל העיצוב לא נשמר באפליקציה.'; }
  } }, 'בחירת WhatsApp ושליחה');
  const copy = h('button', { onclick: async () => { try { await navigator.clipboard.writeText(text.value); copy.textContent = 'הנוסח הועתק'; } catch { err.textContent = 'ההעתקה לא הצליחה. סמנו את הנוסח והעתיקו ידנית.'; } } }, 'העתקת הנוסח');
  if (!can) err.textContent = 'הדפדפן הזה לא יכול לשתף תמונות. פתחו את האפליקציה באייפון.';
  box.append(h('h3', {}, 'תמונות לאישור הלקוח'),
    h('div', { className: 'pf-pics' }, ...pics.map((p) => h('figure', {}, h('img', { src: p.url, alt: p.label }), h('figcaption', {}, p.label, ...(p.text ? [': ', h('bdi', {}, one(p.text))] : []))))),
    h('label', {}, 'הנוסח ללקוח', text),
    h('p', {}, 'בחלון שייפתח בוחרים WhatsApp ואת הלקוח. אם הנוסח לא מופיע שם, העתיקו אותו מכאן והדביקו. העיצוב יחכה באפליקציה ולא יישלח להדפסה עד שתאשרו.'),
    err, go, h('div', { className: 'pf-foot' }, h('button', { onclick: () => box.close() }, 'חזרה לעריכה'), copy));
  box.addEventListener('close', () => box.remove());
  document.body.append(box); box.showModal();
}
