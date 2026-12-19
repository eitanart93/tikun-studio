// העיצובים נשמרים קודם במכשיר ורק אחר כך נשלחים, כך שאין צורך ברשת כדי לעצב.
const KEY = 'tikun-studio.designs', AUTH = 'tikun-studio.auth', ORDERS = 'tikun-studio.orders';
const read = (k, storage) => { try { return JSON.parse(storage.getItem(k)); } catch { return null; } };

export const getAuth = (storage = localStorage) => read(AUTH, storage);
export const setAuth = (auth, storage = localStorage) => (auth ? storage.setItem(AUTH, JSON.stringify(auth)) : storage.removeItem(AUTH));

export const list = (storage = localStorage) => { const a = read(KEY, storage); return Array.isArray(a) ? a : []; };
const write = (all, storage) => storage.setItem(KEY, JSON.stringify(all));

/** שומר עיצוב חדש בראש הרשימה. כשהזיכרון מלא מוותר על תמונות ישנות, לא על עיצובים. */
export function save(design, storage = localStorage) {
  // עיצוב שחיכה ללקוח עבור אותה הזמנה מוחלף בחדש
  const all = [{ ...design, sent: false }, ...list(storage).filter((d) => d.id !== design.id && !(design.order && d.hold && d.order === design.order))];
  for (let keep = all.length; ; keep = Math.floor(keep / 2)) {
    try { return write(all.map((d, i) => (i < keep ? d : { ...d, thumb: '' })), storage); } catch (e) {
      if (!keep) throw Object.assign(e, { he: 'הזיכרון של האפליקציה מלא. מחקו עיצובים ישנים שכבר נשלחו ונסו שוב.' });
    }
  }
}
/** אצל הלקוח לאישור: נשמר במכשיר ולא נשלח להדפסה. */
export const saveHeld = (design, storage = localStorage) => save({ ...design, hold: true }, storage);
export const approve = (id, storage = localStorage) => patch(id, { hold: false }, storage);
export const toSend = (storage = localStorage) => list(storage).filter((d) => !d.sent && !d.hold);
export const patch = (id, change, storage = localStorage) => write(list(storage).map((d) => (d.id === id ? { ...d, ...change } : d)), storage);
export const remove = (id, storage = localStorage) => write(list(storage).filter((d) => d.id !== id), storage);

/** הזמנות האתר כפי ש-TIKUN OS כתב אותן לאחרונה. עיצוב שנשלח להזמנה שכבר נארזה נמחק מהמכשיר. */
export const orders = (storage = localStorage) => { const a = read(ORDERS, storage); return Array.isArray(a) ? a : []; };
export function setOrders(all, storage = localStorage) {
  storage.setItem(ORDERS, JSON.stringify(all));
  const open = new Set(all.map((o) => o.key));
  write(list(storage).filter((d) => !d.order || (!d.sent && !d.hold) || open.has(d.order)), storage);
}
