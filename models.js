// דגמים להדמיה: קופה מצוירת בסימולטור, ומוצר אחר מקבל את תמונת החנות של הגרסה שנבחרה.
import { list, orders, catalog, groupOf } from './store.js';
import * as briefs from './briefs.js';

export const BOX = { kupa770: 'קופת צדקה 770', mikdash: 'קופת צדקה "בית המקדש"' };
const one = (t) => String(t).replace(/\s*\n\s*/g, ' / ');
export const drawerOf = (d) => (d.drawer || d.props?.['צבע המגירה']) === 'שחור' ? 'מגירה שחורה' : null; // חום הוא ברירת המחדל

/** התמונה של הגרסה שנבחרה. אפשרות שלא נבחרה לא מפריעה. */
export function photo(title, options = [], all = catalog()) {
  const p = all.find((x) => x.title === title);
  if (!p) return null;
  const want = options.map(([, v]) => v).filter(Boolean), hit = (s) => want.filter((v) => s[0].includes(v)).length;
  const best = [...p.skus].sort((a, b) => hit(b) - hit(a))[0];
  return p.images[best?.[2]] || p.images[0] || null;
}
export const sized = (url, width) => { const u = new URL(url); u.searchParams.set('width', width); return u.href; };

async function storePicture(title, options) {
  const url = photo(title, options);
  if (!url) throw new Error('photo');
  const blob = await (await fetch(sized(url, 1200), { signal: AbortSignal.timeout(20000) })).blob();
  return new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(blob); });
}
/** הסימולטור נפתח מאחור, מצייר ומחזיר את התמונות ואת העיצוב עצמו. */
export function render(query) {
  return new Promise((ok, no) => {
    const f = Object.assign(document.createElement('iframe'), { className: 'shots', title: 'הכנת תמונות', tabIndex: -1, src: `studio.html?${query}&shots=1` });
    f.setAttribute('aria-hidden', 'true');
    const end = (fn, v) => { clearTimeout(t); removeEventListener('message', got); f.remove(); fn(v); };
    const got = (e) => { if (e.source !== f.contentWindow || e.origin !== location.origin) return; if (e.data?.pics?.length) end(ok, e.data); else end(no, new Error('shots')); };
    const t = setTimeout(() => end(no, new Error('time')), 45000);
    addEventListener('message', got); document.body.append(f);
  });
}

const ofDesign = (d) => ({ key: `d=${d.id}`, title: d.title || BOX[d.product], sub: [d.name, d.size, d.color].filter(Boolean).join(', '), load: () => render(`d=${encodeURIComponent(d.id)}`) });
export function ofOrder(o) {
  if (o.product) return { key: `o=${o.key}`, title: BOX[o.product], sub: [o.size, o.color].filter(Boolean).join(', '), load: () => render(`o=${encodeURIComponent(o.key)}`) };
  return goods(`o=${o.key}`, o.title, o.options, o.qty, (o.texts || []).map(one).join(', '), o.name);
}
function goods(key, title, options = [], qty = 1, text = '', name = '') {
  const values = options.map(([, v]) => v).filter(Boolean);
  return { key, title, sub: values.join(', '), load: async () => ({ design: { title, values, qty, name }, pics: [{ label: [title, ...values].join(', '), text, url: await storePicture(title, options) }] }) };
}

/** הטלפון שנרשם בהזמנה של העיצוב הזה, או בתיאור שממנו הוא הוכן. */
export function phoneFor(query, design) {
  const q = new URLSearchParams(query), key = design.order || q.get('o');
  return (key && orders().find((o) => o.key === key)?.phone) || briefs.ofDraft(q.get('d'))?.order?.phone || '';
}
/** מה עוד אפשר לצרף להודעה. same: של אותו לקוח, ולכן מצורף מעצמו. */
export function companions(query, name = '') {
  const q = new URLSearchParams(query), d = q.get('d'), o = q.get('o'), out = [], seen = new Set([`d=${d}`, `o=${o}`]);
  const add = (m, same) => { if (!seen.has(m.key)) { seen.add(m.key); out.push({ ...m, same }); } };
  const mine = list().find((x) => x.id === d), order = o || mine?.order;
  if (order) { seen.add(`o=${order}`); orders().filter((x) => groupOf(x.key) === groupOf(order)).forEach((x) => add(ofOrder(x), true)); }
  const b = briefs.ofDraft(d);
  if (b) {
    b.items.forEach((it, n) => {
      const made = list().find((x) => x.id === b.designs?.[n]);
      if (made) add(ofDesign(made), true);
      else if (!b.done?.includes(n)) add({ key: `d=${briefs.key(b.id, n)}`, title: BOX[it.product], sub: [it.state?.size, it.state?.color].filter(Boolean).join(', '), load: () => render(`d=${briefs.key(b.id, n)}`) }, !!(it.state?.size && it.state?.color));
    });
    (b.goods || []).forEach((g, n) => add(goods(`g=${b.id}.${n}`, g.title, g.options, g.qty, g.text, b.order?.name), true));
  }
  const who = (name || mine?.name || '').trim();
  list().filter((x) => !x.sent && !x.order).slice(0, 8).forEach((x) => add(ofDesign(x), !!who && x.name === who));
  return out;
}
