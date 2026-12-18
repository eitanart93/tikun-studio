// הכנה מתיאור: המלל או צילום המסך נשלחים למאגר הפרטי, TIKUN OS קורא אותם במחשב ומחזיר טיוטה שנפתחת בסימולטור.
const KEY = 'tikun-studio.briefs';
export const all = (storage = localStorage) => { try { const a = JSON.parse(storage.getItem(KEY)); return Array.isArray(a) ? a : []; } catch { return []; } };
/** כשהזיכרון מלא מוותר על צילומים שכבר נשלחו. צילום שעוד לא נשלח לא נמחק. */
function write(list, storage) {
  try { storage.setItem(KEY, JSON.stringify(list)); } catch {
    try { storage.setItem(KEY, JSON.stringify(list.map((b) => (b.sent ? { ...b, image: null } : b)))); } catch (e) {
      throw Object.assign(e, { he: 'הזיכרון של האפליקציה מלא. מחקו עיצובים ישנים שכבר נשלחו ונסו שוב.' });
    }
  }
}
export const add = ({ id, text, image }, storage = localStorage) => write([{ id, text, image: image || null, sent: false, items: null }, ...all(storage)], storage);
export const patch = (id, change, storage = localStorage) => write(all(storage).map((b) => (b.id === id ? { ...b, ...change } : b)), storage);
export const remove = (id, storage = localStorage) => write(all(storage).filter((b) => b.id !== id), storage);
export const waiting = (storage = localStorage) => all(storage).filter((b) => !b.items);

// brief.<id>.<n>: הקופה ה-n מתוך התשובה
export const key = (id, n) => `brief.${id}.${n}`;
const parse = (k) => { const m = /^brief\.([\w-]+)\.(\d+)$/.exec(k || ''); return m && { id: m[1], n: Number(m[2]) }; };
export function draft(k, storage = localStorage) {
  const at = parse(k);
  return (at && all(storage).find((b) => b.id === at.id)?.items?.[at.n]) || null;
}
/** הטיוטה נשלחה להדפסה. כשכל הקופות של התיאור נשלחו הוא יורד מהמסך. */
export function finish(k, storage = localStorage) {
  const at = parse(k), b = at && all(storage).find((x) => x.id === at.id);
  if (!b?.items) return;
  const done = [...new Set([...(b.done || []), at.n])];
  if (done.length >= b.items.length) remove(b.id, storage); else patch(b.id, { done }, storage);
}

/** שולח תיאורים שממתינים ואוסף תשובות. */
export async function exchange(client, storage = localStorage) {
  for (const b of waiting(storage).reverse()) {
    if (!b.sent) { await client.pushBrief({ v: 1, id: b.id, text: b.text, image: b.image }); patch(b.id, { sent: true }, storage); }
    const a = await client.answer(b.id);
    if (!a) continue;
    patch(b.id, { items: Array.isArray(a.data.items) ? a.data.items : [], questions: a.data.questions || [], error: a.data.error || null, done: [] }, storage);
    await client.dropAnswer(b.id, a.sha);
  }
}
