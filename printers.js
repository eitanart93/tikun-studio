// מסך המדפסות: ה-Raspberry Pi שבבית קורא אותן ומבצע השהיה, המשך ועצירה, דרך המאגר הפרטי.
import { getAuth } from './store.js';
import { createClient } from './github.js';

const STATE = { idle: 'פנויה', printing: 'מדפיסה', paused: 'מושהית', preparing: 'מתכוננת להדפסה', busy: 'מבצעת פעולה', done: 'סיימה. לפנות את המשטח', stopped: 'ההדפסה נעצרה', error: 'תקלה. לבדוק את המדפסת', off: 'לא עונה. כבויה או לא ברשת', unlinked: 'עוד לא מחוברת לאפליקציה' };
const ACT = { pause: 'השהיה', resume: 'המשך הדפסה', stop: 'עצירה' };
const LOOK = 50000, SLOW = 40000;
export const left = (m) => (m == null ? null : m < 60 ? `נשארו ${m} דק'` : `נשארו ${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')} שעות`);
export const detail = (p) => [p.pct != null ? `${p.pct}%` : null, p.layer ? `שכבה ${p.layer[0]} מתוך ${p.layer[1]}` : null, left(p.left)].filter(Boolean).join(', ');
const heat = (p) => [p.nozzle != null ? `ראש ${p.nozzle}°` : null, p.bed != null ? `משטח ${p.bed}°` : null].filter(Boolean).join(', ');

/** מצייר לתוך out עד ש-stop נקרא. client רק לבדיקות. */
export function watchPrinters(h, out, { client = createClient(getAuth()), every = 4000 } = {}) {
  let over = false, data = null, look = null, looked = 0, answered = false, missed = false, problem = null, sure = null, wait = null, note = null, timer = 0, seen = '';
  async function tell(p, action) {
    const id = crypto.randomUUID(); sure = null; note = null; wait = { id, key: p.key, action, at: Date.now() }; draw();
    try { await client.control({ id, action, printer: p.key, file: p.file, at: new Date().toISOString() }); } catch (e) { wait = null; note = { key: p.key, text: e.he || 'הפקודה לא נשלחה.' }; draw(); }
  }
  function row(p) {
    const mine = wait?.key === p.key, can = p.can || [];
    const bar = p.pct != null ? h('progress', { max: 100, value: p.pct }) : null; bar?.setAttribute('aria-label', `התקדמות ההדפסה ב-${p.name}`);
    return h('section', { className: 'printer' }, h('h4', {}, h('bdi', {}, p.name)), h('p', { className: p.state === 'printing' ? 'sent' : ['error', 'off'].includes(p.state) ? 'err' : 'strong' }, STATE[p.state] || p.state),
      p.file && p.state !== 'idle' ? h('p', { className: 'file' }, h('bdi', {}, p.file)) : null, bar, detail(p) ? h('p', { className: 'strong' }, detail(p)) : null, heat(p) ? h('p', {}, heat(p)) : null,
      note?.key === p.key ? h('p', { className: 'err', role: 'alert' }, note.text) : null,
      mine ? h('p', { role: 'status' }, `${ACT[wait.action]}: נשלח למדפסת, מחכה לאישור.`)
        : sure === p.key ? h('div', {}, h('p', { className: 'err' }, 'לעצור את ההדפסה הזאת? אי אפשר להמשיך אותה אחרי עצירה.'),
          h('div', { className: 'pair' }, h('button', { className: 'second stop', onclick: () => tell(p, 'stop') }, 'לעצור עכשיו'), h('button', { className: 'second', onclick: () => { sure = null; draw(); } }, 'להשאיר')))
          : can.length ? h('div', { className: 'pair' }, ...can.map((a) => h('button', { className: 'second', disabled: !!wait, onclick: () => { if (a === 'stop') { sure = p.key; note = null; draw(); } else tell(p, a); } }, ACT[a]))) : null);
  }
  function draw() {
    if (over) return;
    const now = JSON.stringify([answered && data, missed, problem, sure, wait, note]);
    if (now === seen) return; seen = now;
    out.replaceChildren(...[problem ? h('p', { className: 'err', role: 'alert' }, problem) : null,
      !answered && !problem ? h('p', { role: 'status' }, missed ? 'ה-Raspberry Pi לא ענה. בדקו שהוא דולק ומחובר לרשת בבית. הבדיקה נמשכת.' : 'קורא את המדפסות, עד חצי דקה.') : null,
      ...(answered ? [...data.printers].sort((a, b) => (a.state === 'unlinked') - (b.state === 'unlinked')).map(row) : [])].filter(Boolean));
  }
  async function round() {
    clearTimeout(timer);
    if (over) return;
    if (!document.hidden) try {
      const now = Date.now();
      if (now - looked > LOOK) {
        if (now - looked > 2 * LOOK) answered = false; // חזרה אחרי הפסקה: לא מציגים מצב ישן
        const id = crypto.randomUUID(); await client.control({ id, action: 'look', at: new Date().toISOString() }); look = id; looked = now;
      }
      data = await client.printers(); problem = null;
      if (data?.look === look) { answered = true; missed = false; } else if (now - looked > SLOW) { answered = false; missed = true; }
      if (wait && data?.last?.id === wait.id) { if (!data.last.ok) note = { key: wait.key, text: data.last.error }; wait = null; }
      else if (wait && now - wait.at > 60000) { note = { key: wait.key, text: 'לא הגיע אישור. בדקו את המדפסת לפני ניסיון נוסף.' }; wait = null; }
    } catch (e) { problem = e.he || 'לא הצלחנו לקרוא את המדפסות.'; }
    draw(); if (!over) timer = setTimeout(round, every);
  }
  draw(); round();
  return () => { over = true; clearTimeout(timer); };
}
