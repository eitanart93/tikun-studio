// באפליקציה: העיצוב נשמר במכשיר ונשלח למאגר הפרטי, ומשם TIKUN OS מושך אותו למרכז ההדפסות.
import { companions, phoneFor } from './models.js';
import { getAuth, list, orders, save, saveHeld } from './store.js';
import { createClient } from './github.js';
import { flush } from './outbox.js';
import { draft, finish } from './briefs.js';
import { openShare } from './share.js';
import { choose, partsOf } from './print-sheet.js';

export const TEXT = {
  go: 'שליחה להדפסה', shareLabel: 'תמונות לאישור הלקוח', busy: 'שומר ושולח', ready: 'העיצוב נשמר',
  fail: 'העיצוב לא נשמר. נסו שוב.',
  proof: 'העיצוב נשמר באייפון ונשלח ל-TIKUN OS. שם נוצר ממנו קובץ לכל מדפסת.',
};
/** הזמנה שהקובץ שלה כבר נשלח למדפסת לא משתנה יותר: מה שנערך עכשיו הופך לעבודה נפרדת. */
export function detach(design, o) {
  if (!design.order || !['sent', 'printed'].includes(o?.status)) return design;
  const { order, orderName, ...rest } = design;
  return { ...rest, name: `${rest.name || ''} ${orderName || ''}`.trim() };
}
export async function send(opened) {
  const design = detach(opened, orders().find((o) => o.key === opened.order)), parts = partsOf(opened), apart = design !== opened;
  if (parts?.length) {
    const c = await choose({ title: 'שליחה להדפסה', note: apart ? 'ההזמנה הזאת כבר נשלחה למדפסת, ולכן תיפתח עבודה נוספת.' : '', parts, chosen: opened.printers, off: apart ? [] : opened.skip || null, none: 'שמירה בלי הדפסה' });
    if (!c) throw Object.assign(new Error('cancel'), { he: 'העיצוב לא נשלח. אפשר להמשיך לערוך.' });
    design.printers = c.printers; design.skip = c.skip;
  }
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
/** עריכה חופשית של העיצוב הפתוח: הבקשה עוברת דרך המאגר הפרטי, והמחשב מחזיר את העיצוב אחרי השינוי. */
export async function edit({ text, image, design }, stage, signal, { client, every = 2500, id = crypto.randomUUID() } = {}) {
  const auth = getAuth();
  if (!client && !auth) throw Object.assign(new Error('auth'), { he: 'האפליקציה לא מחוברת. החיבור נמצא במסך הראשי.' });
  const c = client || createClient(auth), { product, size, color, props, qty } = design, began = Date.now();
  await c.pushBrief({ v: 1, id, text, image, edit: { id, product, size, color, props, qty } });
  stage('sent');
  for (let reading = false; ;) {
    if (signal?.aborted) throw new DOMException('', 'AbortError');
    const a = await c.answer(id);
    if (a) {
      await c.dropAnswer(id, a.sha);
      if (a.data.error || !a.data.edit) throw Object.assign(new Error('answer'), { he: a.data.error || 'המחשב לא הבין את הבקשה. צריך להפעיל מחדש את TIKUN OS.' });
      return a.data.edit;
    }
    if (!reading && await c.progress(id)) { reading = true; stage('reading'); } else if (!reading && Date.now() - began > 60000) stage('slow');
    await new Promise((ok) => setTimeout(ok, every));
  }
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
