// העיצובים נשמרים קודם במכשיר ורק אחר כך נשלחים, כך שאין צורך ברשת כדי לעצב.
const KEY = 'tikun-studio.designs', AUTH = 'tikun-studio.auth', ORDERS = 'tikun-studio.orders';
const CATALOG = 'tikun-studio.catalog', CUSTOMERS = 'tikun-studio.customers', NEW = 'tikun-studio.new-orders', PRINT = 'tikun-studio.print', JOBS = 'tikun-studio.jobs';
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
export const approve = (id, change = {}, storage = localStorage) => patch(id, { ...change, hold: false }, storage);
export const toSend = (storage = localStorage) => list(storage).filter((d) => !d.sent && !d.hold);
export const patch = (id, change, storage = localStorage) => write(list(storage).map((d) => (d.id === id ? { ...d, ...change } : d)), storage);
export const remove = (id, storage = localStorage) => write(list(storage).filter((d) => d.id !== id), storage);

/** הזמנות האתר כפי ש-TIKUN OS כתב אותן לאחרונה. עיצוב שנשלח להזמנה שכבר נארזה נמחק מהמכשיר. */
export const groupOf = (key) => String(key).replace(/-\d{1,3}$/, ''); // כל הפריטים של אותה הזמנה
const array = (k, storage) => { const a = read(k, storage); return Array.isArray(a) ? a : []; };
export const orders = (storage = localStorage) => {
  const got = array(ORDERS, storage), known = new Set(got.map((o) => groupOf(o.key)));
  return [...newOrders(storage).filter((n) => !known.has(n.id)).flatMap((n) => n.entries.map((e) => ({ ...e, pending: true, problem: n.error || null }))), ...got];
};
export function setOrders(all, { opened = [], failed = {}, jobs } = {}, storage = localStorage) {
  if (jobs) storage.setItem(JOBS, JSON.stringify(jobs));
  storage.setItem(ORDERS, JSON.stringify(all));
  writeNew(newOrders(storage).filter((n) => !opened.includes(n.id)).map((n) => (failed[n.id] ? { ...n, error: failed[n.id] } : n)), storage);
  const open = new Set(orders(storage).map((o) => o.key));
  write(list(storage).filter((d) => !d.order || (!d.sent && !d.hold) || open.has(d.order)), storage);
}

// ---- הזמנה שנכתבה כאן: נשארת במכשיר עד ש-TIKUN OS פותח אותה אצלו
export const newOrders = (storage = localStorage) => array(NEW, storage);
const writeNew = (all, storage) => storage.setItem(NEW, JSON.stringify(all));
export const addOrder = (o, storage = localStorage) => writeNew([o, ...newOrders(storage).filter((n) => n.id !== o.id)], storage);
export const patchOrder = (id, change, storage = localStorage) => writeNew(newOrders(storage).map((n) => (n.id === id ? { ...n, ...change } : n)), storage);
export const dropOrder = (id, storage = localStorage) => writeNew(newOrders(storage).filter((n) => n.id !== id), storage);

// ---- מוצרי החנות ומאגר הלקוחות, כפי ש-TIKUN OS כתב אותם
export const catalog = (storage = localStorage) => array(CATALOG, storage);
export const customers = (storage = localStorage) => array(CUSTOMERS, storage);
/** לאילו מדפסות נכנס כל חלק של קופה, והשמות שלהן. */
export const printSetup = (storage = localStorage) => read(PRINT, storage) || {};
/** מה קרה במחשב לעיצוב שנשלח מכאן: { status, problem }. */
export const jobOf = (id, storage = localStorage) => read(JOBS, storage)?.[id] || null;
export const setLists = ({ products, customers: people, print }, storage = localStorage) => {
  if (print) storage.setItem(PRINT, JSON.stringify(print));
  if (products) storage.setItem(CATALOG, JSON.stringify(products));
  if (people) storage.setItem(CUSTOMERS, JSON.stringify(people));
};
