// באפליקציה: העיצוב נשמר במכשיר ונשלח למאגר הפרטי, ומשם TIKUN OS מושך אותו למרכז ההדפסות.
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
  finish(new URLSearchParams(location.search).get('d')); // טיוטה שהוכנה מתיאור
  await Promise.race([flush(), new Promise((ok) => setTimeout(ok, 6000))]);
}
// הלקוח מקבל תמונות, והעיצוב מחכה במכשיר עד שהוא מאשר
export const share = (design, pics) => openShare(design, pics, () => {
  saveHeld(design);
  const query = new URLSearchParams(location.search);
  finish(query.get('d'));
  if (!design.order) history.replaceState(null, '', `studio.html?d=${design.id}`);
});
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
