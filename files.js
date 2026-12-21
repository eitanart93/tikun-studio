// קופה שנשלחה להדפסה: קובצי STL לשיתוף, פתיחה בסלייסר במחשב, והדפסה ישירה במדפסת שבבית.
// הכול נעשה ב-TIKUN OS במחשב, דרך המאגר הפרטי: asks/<id>.json מכאן, progress ו-done משם.
import { getAuth, printSetup } from './store.js';
import { createClient } from './github.js';

const h = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter((k) => k != null)); return n; };
const SLOW = 40000, GIVE_UP = 15 * 60000;
export const size = (n) => (n < 1e6 ? `${Math.max(1, Math.round(n / 1000))}KB` : `${(n / 1e6).toFixed(1)}MB`);

/** שולח בקשה ומחכה לתשובה של המחשב. stage(text) על כל שלב. מחזיר את התשובה, אחרי שנמחקה מהמאגר. */
export async function follow(client, ask, stage, { every = 2500, signal } = {}) {
  const id = crypto.randomUUID(), start = Date.now();
  await client.ask({ v: 1, id, at: new Date().toISOString(), ...ask });
  stage('נשלח, מחכה למחשב');
  let seen = '', got = null;
  for (;;) {
    if (signal?.aborted) throw Object.assign(new Error('stopped'), { stopped: true });
    await new Promise((ok) => setTimeout(ok, every));
    const done = await client.done(id).catch(() => null);
    if (done) { await client.drop(`done/${id}.json`, done.sha).catch(() => {}); return done.data; }
    const p = await client.progress(id).catch(() => null);
    if (p?.stage) got = p.stage; // a stage the computer reached stays on the screen
    const now = Date.now() - start;
    const text = got || (now > SLOW ? (ask.what === 'print' ? 'המחשב לא ענה עדיין. אם הוא לא יענה תוך 10 דקות, ההדפסה לא תישלח.' : 'המחשב לא ענה עדיין. הבקשה תבוצע כשהוא יידלק.') : 'נשלח, מחכה למחשב');
    if (text !== seen) { seen = text; stage(text); }
    if (now > GIVE_UP) throw Object.assign(new Error('late'), { he: 'המחשב לא ענה. לבדוק ש-TIKUN OS פועל ולנסות שוב.' });
  }
}

/** מוריד את קובצי ה-STL ומוחק אותם מהמאגר. */
export async function fetchFiles(client, list) {
  const out = [];
  for (const f of list) {
    const { sha, bytes } = await client.file(f.path);
    out.push(new File([bytes], f.name, { type: 'model/stl' }));
    await client.drop(f.path, sha).catch(() => {});
  }
  return out;
}

// every piece in its own direction: "PLA+" and the printer names are written left to right
const line = (p, names) => [names[p.printer] || p.printer, p.material, p.color, p.plates > 1 ? `פלטה ${p.plate} מתוך ${p.plates}` : null].filter(Boolean)
  .flatMap((x, i) => [i ? ', ' : null, h('bdi', {}, x)]).filter(Boolean);

/** ref: { design } או { order }. prints: מה שהמחשב הכין, פלטה אחת לכל שורה. */
export function filesSheet({ title, ref, prints = [] }, { client = createClient(getAuth()), every } = {}) {
  if (!document.querySelector('link[href="share.css"]')) document.head.append(h('link', { rel: 'stylesheet', href: 'share.css' }));
  const { printers: names = {}, direct = [] } = printSetup();
  const ctl = new AbortController();
  const state = h('p', { className: 'pf-busy', role: 'status' }), err = h('p', { className: 'pf-err', role: 'alert' }), result = h('div', {});
  const buttons = [];
  const lock = (on) => buttons.forEach((b) => { b.disabled = on; });
  const btn = (label, onclick, cls = 'pf-go') => { const b = h('button', { className: cls, onclick }, label); buttons.push(b); return b; };

  async function run(ask, after) {
    err.textContent = ''; result.replaceChildren(); lock(true);
    try {
      const a = await follow(client, { ...ref, ...ask }, (t) => { state.textContent = t; }, { every, signal: ctl.signal });
      state.textContent = '';
      if (!a.ok) { err.textContent = a.error || 'הבקשה לא בוצעה.'; return; }
      await after(a);
    } catch (e) { if (!e.stopped) { state.textContent = ''; err.textContent = e.he || 'הבקשה לא נשלחה.'; } } finally { lock(false); }
  }

  const stl = () => run({ what: 'stl' }, async (a) => {
    state.textContent = 'מוריד את הקבצים';
    const files = await fetchFiles(client, a.files);
    state.textContent = '';
    const can = navigator.canShare?.({ files });
    result.replaceChildren(h('p', {}, `${files.length === 1 ? 'קובץ אחד מוכן' : `${files.length} קבצים מוכנים`}: ${a.files.map((f) => `${f.name} (${size(f.size)})`).join(', ')}`),
      can ? h('button', { className: 'pf-go', onclick: async () => { try { await navigator.share({ files, title }); } catch (e) { if (e.name !== 'AbortError') err.textContent = 'השיתוף לא הצליח.'; } } }, files.length === 1 ? 'שיתוף הקובץ' : `שיתוף ${files.length} הקבצים`)
        : h('div', {}, ...files.map((f) => h('a', { className: 'pf-file', href: URL.createObjectURL(f), download: f.name }, `שמירת ${f.name}`))));
  });
  const opener = (slicer) => run({ what: 'open', slicer }, async (a) => { result.replaceChildren(h('p', { className: 'pf-state' }, a.text)); });

  // הדפסה ישירה: רק אחרי אישור שהמשטח ריק והחומר הנכון טעון
  function confirm(p) {
    const remote = direct.includes(p.printer), name = names[p.printer] || p.printer;
    const box = h('input', { type: 'checkbox' }), go = btn(remote ? `להתחיל להדפיס ב-${name}` : 'לפרוס ולפתוח ב-Bambu Studio', () => {
      if (remote && !box.checked) { err.textContent = 'צריך לאשר שהמשטח ריק.'; return; }
      run({ what: 'print', output: p.output, plate: p.plate, clear: true }, async (a) => { result.replaceChildren(h('p', { className: 'pf-state' }, a.text)); });
    });
    go.disabled = remote; box.onchange = () => { go.disabled = !box.checked; };
    result.replaceChildren(h('p', { className: 'strong' }, `${p.part}: `, ...line(p, names)),
      remote ? h('label', { className: 'pf-model' }, box, h('span', {}, `המשטח של ${name} ריק ונקי, וטעון ${[p.material, p.color].filter(Boolean).join(' ')}`))
        : h('p', {}, `${name} במצב ענן ולא מקבלת הדפסה מבחוץ. הקובץ ייפרס עם הפריסט וייפתח ב-Bambu Studio במחשב, ושם לוחצים Print.`),
      go);
  }

  const box = h('dialog', { className: 'pf' }, h('h3', {}, 'קבצים והדפסה'), title ? h('p', {}, h('bdi', {}, title)) : null,
    h('h4', {}, 'קובץ STL'), h('p', {}, 'קובץ לכל חלק, עם החריטה, מוכן לשליחה מהאייפון לאן שרוצים.'), btn('הכנת קובצי STL', stl),
    h('h4', {}, 'פתיחה בסלייסר במחשב'), h('div', { className: 'pf-pair' }, btn('OrcaSlicer', () => opener('orca'), 'second'), btn('Bambu Studio', () => opener('bambu'), 'second')),
    h('h4', {}, 'הדפסה ישירה'), ...(prints.length ? prints.map((p) => btn(h('span', {}, h('b', {}, p.part), h('span', {}, ...line(p, names))), () => confirm(p), 'pf-model pf-print'))
      : [h('p', {}, 'קובץ ההדפסה עוד לא מוכן במחשב.')]),
    state, err, result,
    h('div', { className: 'pf-foot' }, h('button', { onclick: () => box.close() }, 'סגירה')));
  box.addEventListener('close', () => { ctl.abort(); box.remove(); });
  document.body.append(box); box.showModal();
  return box;
}

/** כמה קופות בפרויקט אחד בסלייסר: פרויקט לכל מדפסת וחומר, וכל חלק עם הפריסט של החומר שלו. items: [{ title, sub, ref }]. */
export function togetherSheet(items, { client = createClient(getAuth()), every } = {}) {
  if (!document.querySelector('link[href="share.css"]')) document.head.append(h('link', { rel: 'stylesheet', href: 'share.css' }));
  const ctl = new AbortController(), state = h('p', { className: 'pf-busy', role: 'status' }), err = h('p', { className: 'pf-err', role: 'alert' }), result = h('div', {});
  const rows = items.map((it) => { const c = h('input', { type: 'checkbox', checked: true }); return { it, c, node: h('label', { className: 'pf-model' }, c, h('span', {}, h('b', {}, h('bdi', {}, it.title)), it.sub ? h('span', {}, h('bdi', {}, it.sub)) : null)) }; });
  const buttons = [];
  const go = (slicer) => async () => {
    const together = rows.filter((r) => r.c.checked).map((r) => r.it.ref);
    if (!together.length) { err.textContent = 'בחרו לפחות קופה אחת.'; return; }
    err.textContent = ''; result.replaceChildren(); buttons.forEach((b) => { b.disabled = true; });
    try {
      const a = await follow(client, { what: 'open', slicer, together }, (t) => { state.textContent = t; }, { every, signal: ctl.signal });
      state.textContent = '';
      if (a.ok) result.replaceChildren(h('p', { className: 'pf-state' }, a.text)); else err.textContent = a.error || 'הבקשה לא בוצעה.';
    } catch (e) { if (!e.stopped) { state.textContent = ''; err.textContent = e.he || 'הבקשה לא נשלחה.'; } } finally { buttons.forEach((b) => { b.disabled = false; }); }
  };
  const btn = (label, slicer, cls) => { const b = h('button', { className: cls, onclick: go(slicer) }, label); buttons.push(b); return b; };
  const box = h('dialog', { className: 'pf' }, h('h3', {}, 'כמה קופות בפרויקט אחד'),
    h('p', {}, 'ייפתח פרויקט אחד לכל מדפסת וחומר, וכל קופה על פלטה משלה. כך כל חלק נשאר עם הפריסט של החומר שלו: הגגות בסילק בפרויקט אחד והבסיסים ב-PLA+ בפרויקט אחר. אפשר לסדר אותם יחד על פלטה אחת ב-Orca.'),
    h('fieldset', {}, h('legend', {}, 'הקופות'), ...rows.map((r) => r.node)),
    btn('פתיחה ב-OrcaSlicer', 'orca', 'pf-go'), btn('פתיחה ב-Bambu Studio', 'bambu', 'second'),
    state, err, result, h('div', { className: 'pf-foot' }, h('button', { onclick: () => box.close() }, 'סגירה')));
  box.addEventListener('close', () => { ctl.abort(); box.remove(); });
  document.body.append(box); box.showModal();
  return box;
}
