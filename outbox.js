import { getAuth, list, patch, setOrders } from './store.js';
import { createClient } from './github.js';
import { exchange } from './briefs.js';

let running = null;
/** שולח את כל מה שממתין, אחד אחרי השני. כשהמפתח או הרשת לא תקינים עוצר ומחזיר את הסיבה. */
export function flush(client) {
  return (running ??= (async () => {
    const auth = getAuth();
    if (!client && !auth) return null;
    const c = client || createClient(auth);
    for (const d of list().filter((x) => !x.sent).reverse()) {
      try { await c.push(d); patch(d.id, { sent: true }); } catch (e) { return e.he || 'השליחה לא הצליחה.'; }
    }
    try { const all = await c.orders(); if (all) setOrders(all); } catch (e) { return e.he || 'לא הצלחנו לקרוא את ההזמנות מהאתר.'; }
    try { await exchange(c); } catch (e) { return e.he || 'התיאור לא נשלח.'; }
    return null;
  })().finally(() => { running = null; }));
}
