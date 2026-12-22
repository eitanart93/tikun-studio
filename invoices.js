// חשבוניות: סריקה ושליחה למחשב, החלטה עסקי או פרטי, מה חסר, ודוחות לשיתוף. המחשב קורא וממיין.
import { getAuth } from './store.js';
import { createClient } from './github.js';
import { scanSheet } from './scan-sheet.js';
import { fetchFiles, follow } from './files.js';
import { asExcel, asPdf, asText, build, day, fileName, money, ranges } from './invoice-report.js';

const $ = (id) => document.getElementById(id);
const h = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter((k) => k != null)); return n; };
const auth = getAuth(), client = auth && createClient(auth);
const PDF_MAX = 6e6, XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const date = (d) => `${Number(d.slice(8, 10))}.${Number(d.slice(5, 7))}`;

/** חלון השיתוף של האייפון, ומשם WhatsApp. במכשיר בלי שיתוף: הורדה, או העתקה של הטקסט. מחזיר מה קרה. */
async function share(files, { title, text } = {}) {
  const full = { ...(files.length ? { files } : {}), title, ...(text ? { text } : {}) }, able = (d) => navigator.share && (!d.files || navigator.canShare?.(d));
  const what = able(full) ? full : files.length && able({ files }) ? { files } : null;
  if (what) { try { await navigator.share(what); } catch (e) { if (e.name !== 'AbortError') throw e; } return ''; }
  if (!files.length) { await navigator.clipboard.writeText(text); return 'הטקסט הועתק.'; }
  for (const f of files) { const a = h('a', { href: URL.createObjectURL(f), download: f.name }); a.click(); }
  return 'הקובץ ירד למכשיר.';
}

const queue = [];
const base64 = (f) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.split(',')[1]); r.onerror = () => no(new Error('read')); r.readAsDataURL(f); });
function renderQueue() {
  $('queue').replaceChildren(...queue.map((q) => h('div', { className: 'line' }, h('b', {}, q.name),
    h('p', { className: q.error ? 'bad' : '' }, q.error || (q.sent ? 'נשלח. המחשב יקרא אותו.' : 'שולח...')),
    q.error && !q.final ? h('button', { className: 'text', onclick: () => send(q) }, 'ניסיון נוסף') : null)));
}
const failed = (name, error) => { queue.unshift({ name, error, final: true }); renderQueue(); };
async function send(q) {
  q.error = null; renderQueue();
  if (!client) { q.error = 'האפליקציה עוד לא מחוברת. מחברים אותה במסך הראשי.'; return renderQueue(); }
  try { await client.pushReceipt({ id: q.id, name: q.name, data: q.data, at: new Date().toISOString() }); q.sent = true; q.data = null; } catch (e) { q.error = e.status === 0 ? 'אין חיבור. המסמך עוד לא נשלח, להשאיר את המסך פתוח ולנסות שוב.' : e.he || 'השליחה לא הצליחה.'; }
  renderQueue();
}
async function take(e) {
  const files = [...e.target.files]; e.target.value = '';
  for (const file of files) {
    let made = null;
    try {
      if (file.type === 'application/pdf') {
        if (file.size > PDF_MAX) { failed(file.name, 'הקובץ גדול מדי לשליחה מכאן. לשתף אותו לתיקייה "להכניס כאן" ב-iCloud.'); continue; }
        made = { name: file.name, data: await base64(file) };
      } else made = await scanSheet(file, { share });
    } catch { failed(file.name || 'צילום', 'הקובץ לא נקרא. לבחור תמונה או PDF.'); continue; }
    if (!made) continue;
    const q = { id: crypto.randomUUID(), ...made }; queue.unshift(q); send(q);
  }
}
$('camera').onchange = take; $('files').onchange = take;
addEventListener('beforeunload', (e) => { if (queue.some((q) => !q.sent && !q.final)) e.preventDefault(); });

function supplierLine(s) {
  const line = h('div', { className: 'line' }), last = s.last;
  const decide = async (cls) => {
    for (const b of line.querySelectorAll('button')) b.disabled = true;
    try { await client.pushReceipt({ id: crypto.randomUUID(), supplier: s.key, class: cls }); line.replaceChildren(h('b', {}, s.name), h('p', {}, cls === 'business' ? 'נשמר כעסקי' : 'נשמר כפרטי')); } catch (e) {
      for (const b of line.querySelectorAll('button')) b.disabled = false;
      line.querySelector('p').textContent = e.status === 0 ? 'אין חיבור. לנסות שוב.' : e.he || 'לא נשמר. לנסות שוב.';
    }
  };
  line.append(h('b', {}, s.name), h('p', {}, [s.what, `${date(last.date)}`, money(last.total, last.currency), s.count > 1 ? `${s.count} מסמכים` : null].filter(Boolean).join(', ')),
    h('div', { className: 'two' }, h('button', { className: 'second', onclick: () => decide('business') }, 'עסקי'), h('button', { className: 'second', onclick: () => decide('private') }, 'פרטי')));
  return line;
}

// ---------- דוחות ----------
const today = new Date().toLocaleDateString('sv-SE'), READY = ranges(today), pick = { ...READY.find((r) => r.id === 'vat'), what: 'expenses', supplier: '' };
function reports(d) {
  const say = h('p', { className: 'say', role: 'status' }), result = h('div', {}), list = h('div', {}), sums = h('div', { className: 'sums' });
  const from = h('input', { type: 'date', value: pick.from, onchange: () => set({ id: '', from: from.value || pick.from }) }), to = h('input', { type: 'date', value: pick.to, onchange: () => set({ id: '', to: to.value || pick.to }) });
  const chips = READY.map((r) => { const b = h('button', { className: 'chip', onclick: () => set(r) }, r.label); b.of = r.id; return b; });
  const kinds = d.morning ? [['expenses', 'הוצאות'], ['income', 'הכנסות'], ['both', 'שניהם']].map(([w, label]) => { const b = h('button', { className: 'chip', onclick: () => set({ what: w, supplier: '' }) }, label); b.of = w; return b; }) : [];
  const names = [...new Set(d.docs.map((x) => x.supplier))].sort((a, b) => a.localeCompare(b, 'he'));
  const who = h('select', { onchange: () => set({ supplier: who.value }) }, h('option', { value: '' }, 'כל הספקים'), ...names.map((n) => h('option', { value: n }, n)));
  let r = null;
  const file = (bytes, ext, type) => new File([bytes], fileName(r, ext), { type });
  const go = (make) => async () => { say.textContent = ''; try { say.textContent = await make(); } catch { say.textContent = 'השיתוף לא הצליח. לנסות שוב.'; } };
  const buttons = [
    h('button', { className: 'main', onclick: go(() => share([file(asPdf(r, today), 'pdf', 'application/pdf')], { title: r.title, text: asText(r) })) }, 'שיתוף הדוח כ-PDF'),
    h('div', { className: 'two' }, h('button', { className: 'second', onclick: go(() => share([], { title: r.title, text: asText(r, { full: r.count <= 40 }) })) }, 'שיתוף כהודעה'),
      h('button', { className: 'second', onclick: go(() => share([file(asExcel(r), 'xlsx', XLSX)], { title: r.title })) }, 'שיתוף אקסל')),
  ];
  const originals = h('button', { className: 'second', onclick: () => fetchAnd({ from: pick.from, to: pick.to, supplier: pick.supplier }, r.title, say, result, originals) }, 'הכנת כל החשבוניות עצמן');
  function set(x) { Object.assign(pick, x); show(); }
  function show() {
    from.value = pick.from; to.value = pick.to; who.value = pick.supplier; who.hidden = pick.what === 'income'; result.replaceChildren(); say.textContent = '';
    for (const c of chips) { c.classList.toggle('on', c.of === pick.id); c.setAttribute('aria-pressed', c.of === pick.id); }
    for (const c of kinds) { c.classList.toggle('on', c.of === pick.what); c.setAttribute('aria-pressed', c.of === pick.what); }
    try { r = build({ docs: d.docs, income: d.income, ...pick }); } catch (e) { r = null; say.textContent = e.he || 'הטווח לא תקין.'; }
    for (const b of [buttons[0], ...buttons[1].children]) b.disabled = !r?.count;
    originals.disabled = !r?.parts.some((p) => p.key === 'expenses' && p.rows.length);
    sums.replaceChildren(...(r?.parts || []).flatMap((p) => (p.totals.length ? p.totals.flatMap((t) => [h('span', {}, h('b', {}, money(t.total, t.currency)), ` ${p.title}`), t.vat ? h('span', {}, h('b', {}, money(t.vat, t.currency)), ' מע"מ') : null]) : [h('span', {}, `אין ${p.title} בטווח הזה.`)])).filter(Boolean));
    list.replaceChildren(...(r?.parts || []).flatMap((p) => [...p.rows].reverse().map((i) => {
      const inside = [h('div', {}, h('b', {}, i.supplier), h('p', {}, [date(i.date), i.kind, i.number].filter(Boolean).join(', '))), h('span', {}, money(i.kind === 'חשבונית זיכוי' ? -Math.abs(i.total) : i.total, i.currency))];
      return p.key === 'expenses' ? h('button', { className: 'line pair', onclick: () => openDoc(i) }, ...inside) : h('div', { className: 'line pair' }, ...inside);
    })));
  }
  show();
  return [h('h2', {}, 'דוחות ושיתוף'), h('div', { className: 'chips' }, ...chips), h('div', { className: 'two dates' }, h('label', {}, 'מתאריך', from), h('label', {}, 'עד תאריך', to)),
    kinds.length ? h('div', { className: 'chips' }, ...kinds) : null, names.length > 1 ? who : null, sums, ...buttons, originals, say, result, list].filter(Boolean);
}
/** הקבצים המקוריים נמצאים במחשב: מבקשים, מחכים, ואז כפתור שיתוף (האייפון דורש לחיצה חדשה). */
async function fetchAnd(ask, title, say, result, button) {
  button.disabled = true; result.replaceChildren();
  try {
    const a = await follow(client, { what: 'invoices', ...ask }, (t) => { say.textContent = t; });
    if (!a.ok) { say.textContent = a.error || 'הבקשה לא בוצעה.'; return; }
    say.textContent = 'מוריד...';
    const files = await fetchFiles(client, a.files);
    say.textContent = files.length === 1 ? 'מוכן.' : `מוכן, ${files.length} קבצים.`;
    result.replaceChildren(h('button', { className: 'main', onclick: async () => { try { say.textContent = await share(files, { title }); } catch { say.textContent = 'השיתוף לא הצליח. לנסות שוב.'; } } }, 'שיתוף עכשיו'));
  } catch (e) { say.textContent = e.he || 'הבקשה לא נשלחה.'; } finally { button.disabled = false; }
}
function openDoc(i) {
  const say = h('p', { role: 'status' }), result = h('div', {}), get = h('button', { className: 'main', onclick: () => fetchAnd({ invoice: i.id }, i.supplier, say, result, get) }, 'הבאת המסמך לשיתוף');
  const box = h('dialog', { onclose: () => box.remove() }, h('h3', {}, i.supplier), h('p', {}, [day(i.date), i.kind, i.number ? `מספר ${i.number}` : null].filter(Boolean).join(', ')), i.what ? h('p', {}, i.what) : null,
    h('div', { className: 'sums' }, h('span', {}, h('b', {}, money(i.total, i.currency)), ' סך הכול'), i.vat ? h('span', {}, h('b', {}, money(i.vat, i.currency)), ' מע"מ') : null), get, say, result, h('div', { className: 'foot' }, h('button', { className: 'text', onclick: () => box.close() }, 'סגירה')));
  document.body.append(box); box.showModal();
}
function render(d) {
  $('data').replaceChildren(...[
    ...(d.waiting ? [h('p', { className: 'empty' }, d.waiting === 1 ? 'מסמך אחד מחכה לקריאה במחשב.' : `${d.waiting} מסמכים מחכים לקריאה במחשב.`)] : []),
    ...(d.suppliers.length ? [h('h2', {}, 'עסקי או פרטי?'), ...d.suppliers.map(supplierLine)] : []),
    ...(d.issues.length ? [h('h2', {}, 'חסר או דורש תיקון'), ...d.issues.map((i) => h('div', { className: 'line' }, h('b', {}, i.supplier), h('p', {}, i.text)))] : []),
    ...reports(d),
  ]);
}
async function load() {
  const say = (t) => $('data').replaceChildren(h('p', { className: 'empty' }, t));
  if (!client) return say('האפליקציה עוד לא מחוברת. מחברים אותה במסך הראשי.');
  try { const d = await client.invoices(); if (d?.v === 2) render(d); else say('המחשב עוד לא שלח נתונים.'); } catch (e) { say(e.status === 0 ? 'אין חיבור לאינטרנט.' : e.he || 'הנתונים לא נטענו.'); }
}
load();
