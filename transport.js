// באפליקציה: העיצוב נשמר במכשיר ונשלח למאגר הפרטי, ומשם TIKUN OS מושך אותו למרכז ההדפסות.
import { companions, phoneFor } from './models.js';
import { list, orders, save, saveHeld } from './store.js';
import { flush } from './outbox.js';
import { draft, finish } from './briefs.js';
import { openShare } from './share.js';

export const TEXT = {
  go: 'שליחה להדפסה', shareLabel: 'תמונות לאישור הלקוח', busy: 'שומר ושולח', ready: 'העיצוב נשמר',
  fail: 'העיצוב לא נשמר. נסו שוב.',
  proof: 'העיצוב נשמר באייפון ונשלח ל-TIKUN OS. שם נוצר ממנו קובץ הדפסה.',
};
export async function send(design) {
  save(design);
  finish(new URLSearchParams(location.search).get('d'), design.id); // טיוטה שהוכנה מתיאור
  await Promise.race([flush(), new Promise((ok) => setTimeout(ok, 6000))]);
}
// הלקוח מקבל תמונות, והעיצוב מחכה במכשיר עד שהוא מאשר
export const share = (design, pics) => openShare([
  { key: 'now', title: design.title, sub: [design.size, design.color].filter(Boolean).join(', '), same: true, got: { design, pics } },
  ...companions(location.search, design.name),
], { name: design.name, phone: phoneFor(location.search, design), back: 'חזרה לעריכה' }, (sent, name) => {
  hold(sent, name);
  if (sent.includes(design)) finish(new URLSearchParams(location.search).get('d'), design.id);
  if (!design.order && sent.includes(design)) history.replaceState(null, '', `studio.html?d=${design.id}`);
});
/** כל קופה שנמסרה ללקוח מחכה לאישור שלו. מוצר בלי סימולטור אין מה לשמור. */
export function hold(sent, name) {
  for (const d of sent.filter((x) => x.id)) { const { from, ...design } = d; saveHeld({ ...design, name: design.name || name }); finish(from, d.id); }
}
export const done = () => location.assign('./');
export const close = () => location.assign('./');
export async function load(id, key) {
  if (!key) return draft(id) || list().find((d) => d.id === id) || null;
  const o = orders().find((x) => x.key === key);
  if (!o) return null;
  // תיקון שכבר נעשה כאן ועוד לא נקלט במחשב קודם למה שכתוב בהזמנה
  const mine = list().find((d) => d.order === key);
  return { ...o, order: o.key, orderName: o.order, state: mine?.state || o.state };
}
