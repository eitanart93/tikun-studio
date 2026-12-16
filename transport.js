// באפליקציה: העיצוב נשמר במכשיר ונשלח למאגר הפרטי, ומשם TIKUN OS מושך אותו למרכז ההדפסות.
import { list, save } from './store.js';
import { flush } from './outbox.js';

export const TEXT = {
  go: 'שליחה להדפסה', busy: 'שומר ושולח', ready: 'העיצוב נשמר',
  fail: 'העיצוב לא נשמר. נסו שוב.',
  proof: 'העיצוב נשמר באייפון ונשלח ל-TIKUN OS. שם נוצר ממנו קובץ הדפסה.',
};
export async function send(design) {
  save(design);
  await Promise.race([flush(), new Promise((ok) => setTimeout(ok, 6000))]);
}
export const done = () => location.assign('./');
export const close = () => location.assign('./');
export const load = async (id) => list().find((d) => d.id === id) || null;
