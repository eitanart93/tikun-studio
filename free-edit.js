// עריכה חופשית בתוך מסך העיצוב: כותבים מה לשנות או מצרפים צילום מסך, והעיצוב הפתוח מתעדכן.
import { shrink } from './shrink.js';

const flat = (t) => String(t || '').replace(/\s+/g, ' ').trim();
/**
 * רק מה שהתבקש משתנה: משווים את התשובה למה שנשלח לקריאה, כך שתיקון ידני שנעשה בזמן ההמתנה נשאר.
 * locked: הזמנה מהחנות, שבה הגודל והצבע כבר נקנו.
 */
export function merge(sent, answer, now, locked = false) {
  const next = { ...now, texts: [...now.texts], scale: [...now.scale] }, notes = [];
  for (const k of ['size', 'color']) if (answer[k] && answer[k] !== sent[k]) {
    if (locked) notes.push(`${k === 'size' ? 'הגודל' : 'הצבע'} נקבע בהזמנה ולא השתנה.`); else next[k] = answer[k];
  }
  if (answer.drawer !== sent.drawer) next.drawer = answer.drawer;
  const own = answer.front === 'own';
  if (answer.front !== sent.front || (own && flat(answer.texts[0]) !== flat(sent.texts[0]))) { next.front = answer.front; if (own) next.texts[0] = answer.texts[0]; }
  if (own && answer.scale[0] !== sent.scale[0]) next.scale[0] = answer.scale[0];
  for (let i = 1; i < now.texts.length; i += 1) {
    if (flat(answer.texts[i]) !== flat(sent.texts[i])) next.texts[i] = answer.texts[i];
    if (flat(answer.texts[i]) && answer.scale[i] !== sent.scale[i]) next.scale[i] = answer.scale[i];
  }
  return { state: next, notes };
}
export const same = (a, b) => ['size', 'color', 'front', 'drawer'].every((k) => a[k] === b[k]) && a.texts.every((t, i) => t === b.texts[i] && a.scale[i] === b.scale[i]);

/**
 * edit({ text, image, design }, onStage, signal) מחזיר { state, qty, questions }.
 * editor: { design(), apply(state) } של העורך. apply מחזיר מקומות שהכיתוב בהם נחתך.
 */
export function freeEdit(el, { edit, editor, qty, locked }) {
  let image = null, stop = null, undo = null;
  const text = el('textarea', { rows: 2, maxLength: 2000, dir: 'rtl', placeholder: 'לדוגמה: להחליף לכסף, ובגב מימין לכתוב "משפחת כהן"' });
  const shot = el('img', { alt: 'צילום המסך שצורף', hidden: true }), drop = el('button', { type: 'button', textContent: 'הסרת התמונה', hidden: true, onclick: () => show(null) });
  const show = (b64) => { image = b64; shot.hidden = drop.hidden = !b64; if (b64) shot.src = `data:image/jpeg;base64,${b64}`; else shot.removeAttribute('src'); };
  const state = el('p', { className: 'sp-state' }); state.setAttribute('role', 'status');
  const list = el('ul', { hidden: true }), back = el('button', { type: 'button', textContent: 'ביטול השינוי', hidden: true, onclick: () => {
    if (undo) { editor().apply(undo.state); if (!locked) qty.value = undo.qty; }
    undo = null; back.hidden = list.hidden = true; state.textContent = 'השינוי בוטל.';
  } });
  const file = el('input', { type: 'file', accept: 'image/*', onchange: async () => {
    const f = file.files[0]; if (!f) return;
    try { show(await shrink(f)); state.textContent = ''; } catch { state.textContent = 'התמונה לא נפתחה. נסו תמונה אחרת.'; } finally { file.value = ''; }
  } });
  const pick = el('label', { className: 'sp-pick' }, 'צירוף צילום מסך', file);
  const busy = (on) => { text.disabled = file.disabled = drop.disabled = on; pick.classList.toggle('is-off', on); go.textContent = on ? 'ביטול' : 'עדכון העיצוב'; };
  const STAGE = { send: 'שולח למחשב', sent: 'נשלח, מחכה למחשב', slow: 'המחשב עוד לא ענה. בדקו ש-TIKUN OS פועל.', reading: 'קורא את הבקשה' };
  const go = el('button', { type: 'button', className: 'sp-go', textContent: 'עדכון העיצוב', onclick: async () => {
    if (stop) { stop.abort(); return; }
    if (!text.value.trim() && !image) { state.textContent = 'כתבו מה לשנות או צרפו צילום מסך.'; return; }
    const mine = stop = new AbortController(), sent = { design: editor().design(), qty: Number(qty.value) || 1 };
    busy(true); back.hidden = list.hidden = true; state.textContent = STAGE.send;
    try {
      const a = await edit({ text: text.value.trim(), image, design: { ...sent.design, thumb: undefined, qty: sent.qty } }, (s) => { if (!mine.signal.aborted) state.textContent = STAGE[s] || ''; }, mine.signal);
      if (mine.signal.aborted) throw new DOMException('', 'AbortError');
      const now = editor().design().state, { state: next, notes } = merge(sent.design.state, a.state, now, locked);
      const before = { state: now, qty: qty.value }, cut = same(now, next) ? [] : editor().apply(next);
      let changed = !same(now, next);
      if (a.qty !== sent.qty) { if (locked) notes.push('הכמות נקבעה בהזמנה ולא השתנתה.'); else { qty.value = a.qty; changed = true; } }
      notes.push(...cut.map((l) => `הכיתוב ב"${l}" ארוך מדי לקופה הזו ונחתך. לקצר או לבחור גודל אחר.`), ...(a.questions || []));
      undo = changed ? before : null; back.hidden = !changed;
      state.textContent = changed ? 'העיצוב עודכן. בדקו את הכיתוב לפני השליחה.' : 'לא נמצא מה לשנות.';
      list.replaceChildren(...notes.map((n) => el('li', {}, n))); list.hidden = !notes.length;
      if (changed) { text.value = ''; show(null); }
    } catch (e) {
      state.textContent = e.name === 'AbortError' ? 'הבקשה בוטלה.' : e.he || 'העדכון לא הצליח. נסו שוב.';
    } finally { stop = null; busy(false); }
  } });
  return el('section', { className: 'sp-edit' }, el('label', {}, 'שינוי במילים או מצילום מסך', text), el('div', { className: 'sp-row' }, pick, go), shot, drop, state, list, back);
}
