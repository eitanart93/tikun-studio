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
export function finish(k, design, storage = localStorage) {
  const at = parse(k), b = at && all(storage).find((x) => x.id === at.id);
  if (!b?.items) return;
  const done = [...new Set([...(b.done || []), at.n])];
  if (done.length >= b.items.length && !hasOrder(b)) remove(b.id, storage); else patch(b.id, { done, designs: { ...b.designs, [at.n]: design } }, storage);
}
/** יש בתיאור פרטי הזמנה, לא רק קופה לעיצוב. */
export const hasOrder = (b) => !!(b.goods?.length || (b.order && ['phone', 'email', 'address', 'shipping', 'price', 'deadline'].some((k) => b.order[k])));
/** התיאור שממנו הגיעה הטיוטה, או העיצוב שנעשה ממנה. */
export const ofDraft = (k, storage = localStorage) => { const at = parse(k); return all(storage).find((b) => b.items && (at ? b.id === at.id : Object.values(b.designs || {}).includes(k))) || null; };

/** תשובה בכתב לטיוטה: נשלחת כתיאור חדש עם כל מה שנאמר עד עכשיו. אם הקריאה תיכשל, הטיוטה הקודמת חוזרת. */
export function reply(id, newId, text, storage = localStorage) {
  const b = all(storage).find((x) => x.id === id);
  if (!b?.items) return;
  const left = b.items.filter((_, n) => !b.done?.includes(n));
  const round = { items: left.map(({ draft: d, questions, ...it }) => d || it), questions: [...(b.questions || []), ...left.flatMap((it) => it.questions || []), ...(b.goods || []).flatMap((g) => g.questions || [])], reply: text,
    ...(b.goods || b.order ? { goods: b.goods || [], order: b.order || {} } : {}) };
  // קופה שכבר עוצבה נשארת של ההזמנה, גם כשהתשובה נוגעת רק לשאר
  const kept = [...(b.kept || []), ...b.items.flatMap((item, n) => (b.designs?.[n] ? [{ item, design: b.designs[n] }] : []))];
  const next = { id: newId, text: b.text, image: b.image, rounds: [...(b.rounds || []), round], ...(kept.length ? { kept } : {}), before: { items: left, goods: b.goods, order: b.order, questions: b.questions || [], rounds: b.rounds || [] }, sent: false, items: null };
  write(all(storage).map((x) => (x.id === id ? next : x)), storage);
}
// כמה זמן בלי סימן מהמחשב עד שאומרים לבדוק אותו
export const SLOW = 60000;
/** איפה התיאור עכשיו: wait (במכשיר), sent (מחכה למחשב), reading (Claude קורא), ready. */
export function stage(b, now = Date.now()) {
  if (b.items) return { at: 'ready' };
  if (!b.sent) return { at: 'wait' };
  if (b.reading) return { at: 'reading' };
  return { at: 'sent', slow: !!b.sentAt && now - b.sentAt > SLOW };
}

/** שולח תיאורים שממתינים ואוסף תשובות. */
export async function exchange(client, storage = localStorage) {
  for (const b of waiting(storage).reverse()) {
    if (!b.sent) { await client.pushBrief({ v: 1, id: b.id, text: b.text, image: b.image, ...(b.rounds?.length ? { rounds: b.rounds } : {}) }); patch(b.id, { sent: true, sentAt: Date.now() }, storage); }
    const a = await client.answer(b.id);
    if (!a) {
      if (!b.reading && await client.progress(b.id)) patch(b.id, { reading: true }, storage);
      continue;
    }
    // תשובה שלא נקראה לא מוחקת את הטיוטה שכבר הייתה
    if (a.data.error && b.before) patch(b.id, { ...b.before, error: a.data.error, unread: b.rounds.at(-1).reply, before: null, done: [], designs: {} }, storage);
    else patch(b.id, { before: null, unread: null, items: Array.isArray(a.data.items) ? a.data.items : [], questions: a.data.questions || [], error: a.data.error || null, goods: a.data.goods || [], order: a.data.order || null, done: [], designs: {} }, storage);
    await client.dropAnswer(b.id, a.sha);
  }
}
