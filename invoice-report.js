// דוח חשבוניות לטווח תאריכים: טקסט להודעה, PDF ואקסל. אותו קובץ רץ ב-TIKUN OS, באפליקציה ובשרת.
// שורה: { date, supplier, kind, number, total, vat, currency, what }. זיכוי מגיע בסכום חיובי ונספר במינוס.
const SIGN = { ILS: '₪', USD: '$', EUR: '€' };
const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
const pad = (n) => String(n).padStart(2, '0'), round = (n) => Math.round(n * 100) / 100;
export const money = (n, c = 'ILS') => (n === null || n === undefined ? 'סכום חסר' : `${n < 0 ? '\u200e-' : ''}${SIGN[c] || `${c} `}${Math.abs(n).toLocaleString('he-IL', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`);
export const day = (d) => `${Number(d.slice(8, 10))}.${Number(d.slice(5, 7))}.${d.slice(0, 4)}`;
const signed = (r, k) => (r[k] === null || r[k] === undefined ? null : r.kind === 'חשבונית זיכוי' ? -Math.abs(r[k]) : r[k]);

/** טווחים מוכנים. today: YYYY-MM-DD. */
export function ranges(today) {
  const y = Number(today.slice(0, 4)), m = Number(today.slice(5, 7)), end = (yy, mm) => new Date(Date.UTC(yy, mm, 0)).toISOString().slice(0, 10);
  const span = (yy, mm, n) => { const d = new Date(Date.UTC(yy, mm - 1, 1)), a = d.getUTCFullYear(), b = d.getUTCMonth() + 1; return [`${a}-${pad(b)}-01`, end(a, b + n - 1)]; };
  const vat = m - ((m + 1) % 2);
  return [['month', 'החודש', ...span(y, m, 1)], ['last', 'החודש שעבר', ...span(y, m - 1, 1)], ['vat', 'תקופת המע"מ', ...span(y, vat, 2)], ['lastvat', 'תקופת המע"מ הקודמת', ...span(y, vat - 2, 2)], ['year', 'מתחילת השנה', `${y}-01-01`, `${y}-12-31`]]
    .map(([id, label, from, to]) => ({ id, label, from, to }));
}
/** שם קריא לטווח: חודש, תקופה, או מתאריך עד תאריך. */
export function rangeName(from, to) {
  const a = [Number(from.slice(0, 4)), Number(from.slice(5, 7))], b = [Number(to.slice(0, 4)), Number(to.slice(5, 7))], whole = from.endsWith('-01') && new Date(Date.UTC(b[0], b[1], 0)).toISOString().slice(0, 10) === to;
  if (whole && a[0] === b[0]) return a[1] === b[1] ? `${MONTHS[a[1] - 1]} ${a[0]}` : a[1] === 1 && b[1] === 12 ? `שנת ${a[0]}` : `${MONTHS[a[1] - 1]}-${MONTHS[b[1] - 1]} ${a[0]}`;
  return from === to ? day(from) : `${day(from)} עד ${day(to)}`;
}
const total = (rows) => {
  const out = new Map();
  for (const r of rows) { const t = out.get(r.currency) || { currency: r.currency, total: 0, vat: 0, count: 0 }; t.total = round(t.total + (signed(r, 'total') || 0)); t.vat = round(t.vat + (signed(r, 'vat') || 0)); t.count++; out.set(r.currency, t); }
  return [...out.values()].sort((a, b) => (b.currency === 'ILS') - (a.currency === 'ILS') || a.currency.localeCompare(b.currency));
};
/** what: expenses, income או both. supplier: ספק אחד בלבד. */
export function build({ docs = [], income = [], from, to, what = 'expenses', supplier = '' }) {
  if (!(from <= to)) throw Object.assign(new Error('range'), { he: 'תאריך ההתחלה מאוחר מתאריך הסיום.' });
  const pick = (list) => list.filter((d) => d.date >= from && d.date <= to && (!supplier || d.supplier === supplier)).sort((a, b) => a.date.localeCompare(b.date) || (a.id || 0) - (b.id || 0));
  const part = (key, title, who, rows) => ({ key, title, who, rows, totals: total(rows), groups: [...Map.groupBy(rows, (r) => r.supplier)].map(([name, l]) => ({ name, count: l.length, totals: total(l) })).sort((a, b) => (b.totals.find((t) => t.currency === 'ILS')?.total || 0) - (a.totals.find((t) => t.currency === 'ILS')?.total || 0) || b.count - a.count) });
  const parts = [...(what !== 'income' ? [part('expenses', 'הוצאות', 'ספק', pick(docs))] : []), ...(what !== 'expenses' ? [part('income', 'הכנסות', 'לקוח', pick(income))] : [])];
  return { title: `${what === 'both' ? 'הכנסות והוצאות' : parts[0].title}, ${rangeName(from, to)}`, business: 'תיקון ארט גרופ בע"מ', from, to, supplier, parts, count: parts.reduce((n, p) => n + p.rows.length, 0) };
}
const docsCount = (n) => (n === 1 ? 'מסמך אחד' : `${n} מסמכים`);

/** ההודעה לוואטסאפ. full: גם רשימת המסמכים. */
export function asText(r, { full = false } = {}) {
  const out = [`*${r.title}*`, r.business];
  for (const p of r.parts) {
    out.push('', r.parts.length > 1 ? `*${p.title}*` : null, docsCount(p.rows.length));
    for (const t of p.totals) out.push(`סה"כ: *${money(t.total, t.currency)}*${t.vat ? `, מתוכם מע"מ ${money(t.vat, t.currency)}` : ''}`);
    if (!p.rows.length) continue;
    out.push('');
    if (full) for (const d of p.rows) out.push(`${day(d.date)} ${d.supplier}: ${money(signed(d, 'total'), d.currency)}${d.number ? ` (${d.kind} ${d.number})` : ''}`);
    else if (p.key === 'expenses') for (const g of p.groups) out.push(`${g.name}: ${g.totals.map((t) => money(t.total, t.currency)).join(' + ')}`);
  }
  return out.filter((x) => x !== null).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

// ---------- ZIP ואקסל ----------
let table = null;
function crc(b) { if (!table) { table = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; table[i] = c >>> 0; } } let c = 0xffffffff; for (const x of b) c = table[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
const enc = new TextEncoder();
export const join = (list) => { const out = new Uint8Array(list.reduce((n, b) => n + b.length, 0)); let at = 0; for (const b of list) { out.set(b, at); at += b.length; } return out; };
/** ZIP בלי דחיסה: PDF ותמונות כבר דחוסים. files: { שם: Uint8Array | string } */
export function zip(files) {
  const body = [], dir = []; let at = 0;
  const head = (sig, size, f) => { const b = new Uint8Array(size), v = new DataView(b.buffer); v.setUint32(0, sig, true); f(v); return b; };
  for (const [name, raw] of Object.entries(files)) {
    const n = enc.encode(name), d = typeof raw === 'string' ? enc.encode(raw) : raw, c = crc(d);
    const meta = (v, o) => { v.setUint16(o, 20, true); v.setUint16(o + 2, 0x800, true); v.setUint16(o + 8, 0x5c21, true); v.setUint32(o + 10, c, true); v.setUint32(o + 14, d.length, true); v.setUint32(o + 18, d.length, true); v.setUint16(o + 22, n.length, true); };
    const local = head(0x04034b50, 30, (v) => meta(v, 4)); body.push(local, n, d);
    const start = at; dir.push(head(0x02014b50, 46, (v) => { v.setUint16(4, 20, true); meta(v, 6); v.setUint32(42, start, true); }), n); at += 30 + n.length + d.length;
  }
  const cd = join(dir), count = Object.keys(files).length;
  return join([...body, cd, head(0x06054b50, 22, (v) => { v.setUint16(8, count, true); v.setUint16(10, count, true); v.setUint32(12, cd.length, true); v.setUint32(16, at, true); })]);
}
const esc = (s) => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** חוברת אקסל מימין לשמאל. מספרים נשארים מספרים, וטקסט אף פעם לא נוסחה. */
export function workbook(sheets) {
  const cell = (v, r, c, bold) => { const at = `${String.fromCharCode(65 + c)}${r}`; return v === null || v === undefined || v === '' ? '' : typeof v === 'number' ? `<c r="${at}" s="${bold ? 3 : 2}"><v>${v}</v></c>` : `<c r="${at}" t="inlineStr" s="${bold ? 1 : 0}"><is><t xml:space="preserve">${esc(v)}</t></is></c>`; };
  const sheet = ({ rows, widths, bold = [] }) => `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView rightToLeft="1" workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.map((r, i) => `<row r="${i + 1}">${r.map((v, c) => cell(v, i + 1, c, i === 0 || bold.includes(i))).join('')}</row>`).join('')}</sheetData></worksheet>`;
  const x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', pkg = 'http://schemas.openxmlformats.org/package/2006';
  const files = {
    '[Content_Types].xml': `${x}<Types xmlns="${pkg}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`,
    '_rels/.rels': `${x}<Relationships xmlns="${pkg}/relationships"><Relationship Id="rId1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `${x}<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${rel}"><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `${x}<Relationships xmlns="${pkg}/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="${rel}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': `${x}<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><name val="Arial"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="4"><xf fontId="0"/><xf fontId="1" applyFont="1"/><xf fontId="0" numFmtId="4" applyNumberFormat="1"/><xf fontId="1" numFmtId="4" applyFont="1" applyNumberFormat="1"/></cellXfs></styleSheet>`,
  };
  sheets.forEach((s, i) => { files[`xl/worksheets/sheet${i + 1}.xml`] = sheet(s); });
  return zip(files);
}
export function asExcel(r) {
  return workbook(r.parts.flatMap((p) => {
    const rows = [['תאריך', p.who, 'סוג מסמך', 'מספר', 'סכום כולל', 'מע"מ', 'מטבע', 'פירוט'], ...p.rows.map((d) => [`${d.date.slice(8, 10)}/${d.date.slice(5, 7)}/${d.date.slice(0, 4)}`, d.supplier, d.kind, d.number, signed(d, 'total'), signed(d, 'vat'), d.currency, d.what])], bold = [];
    for (const t of p.totals) { bold.push(rows.length); rows.push(['סה"כ', '', '', '', t.total, t.vat, t.currency]); }
    return [{ name: p.title, rows, bold, widths: [12, 28, 18, 18, 13, 11, 8, 34] },
      ...(p.key === 'expenses' ? [{ name: 'לפי ספק', rows: [['ספק', 'מסמכים', 'סכום כולל', 'מע"מ', 'מטבע'], ...p.groups.flatMap((g) => g.totals.map((t) => [g.name, String(t.count), t.total, t.vat, t.currency]))], widths: [30, 10, 13, 11, 8] }] : [])];
  }));
}

// ---------- PDF ----------
/** pages: [{ jpeg: Uint8Array, w, h }] בפיקסלים. כל עמוד ברוחב A4, או בגובה A4 כשהוא ארוך. */
export function pdf(pages) {
  const out = [], at = []; let len = 0;
  const put = (x) => { const b = typeof x === 'string' ? enc.encode(x) : x; out.push(b); len += b.length; }, obj = (n, f) => { at[n] = len; put(`${n} 0 obj\n`); f(); put('\nendobj\n'); };
  put('%PDF-1.4\n%'); put(Uint8Array.of(226, 227, 207, 211, 10));
  obj(1, () => put('<</Type/Catalog/Pages 2 0 R>>'));
  obj(2, () => put(`<</Type/Pages/Count ${pages.length}/Kids[${pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ')}]>>`));
  pages.forEach((p, i) => {
    const k = Math.min(595 / p.w, 842 / p.h), w = (p.w * k).toFixed(1), h = (p.h * k).toFixed(1), n = 3 + i * 3, draw = `q ${w} 0 0 ${h} 0 0 cm /I Do Q`;
    obj(n, () => put(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${w} ${h}]/Resources<</XObject<</I ${n + 2} 0 R>>>>/Contents ${n + 1} 0 R>>`));
    obj(n + 1, () => put(`<</Length ${draw.length}>>stream\n${draw}\nendstream`));
    obj(n + 2, () => { put(`<</Type/XObject/Subtype/Image/Width ${p.w}/Height ${p.h}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${p.jpeg.length}>>stream\n`); put(p.jpeg); put('\nendstream'); });
  });
  const xref = len;
  put(`xref\n0 ${at.length}\n0000000000 65535 f \n${at.slice(1).map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}trailer<</Size ${at.length}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`);
  return join(out);
}
export const jpegOf = (canvas, q = 0.86) => ({ jpeg: Uint8Array.from(atob(canvas.toDataURL('image/jpeg', q).split(',')[1]), (c) => c.charCodeAt(0)), w: canvas.width, h: canvas.height });

/** הדוח כעמודי A4. רק בדפדפן: הדפדפן מסדר עברית ומספרים. */
export function asPdf(r, today = new Date().toLocaleDateString('sv-SE')) {
  const W = 1240, H = 1754, M = 80, pages = []; let g, y;
  const font = (s, b) => { g.font = `${b ? 700 : 400} ${s}px -apple-system, "SF Hebrew", Arial, sans-serif`; };
  const text = (t, x, { size = 25, bold = false, color = '#1c2138', align = 'right', max = 1e4, dir = 'rtl' } = {}) => { font(size, bold); g.fillStyle = color; g.textAlign = align; g.direction = dir; let s = String(t ?? ''); if (g.measureText(s).width > max) { while (s && g.measureText(`${s}…`).width > max) s = s.slice(0, -1); s += '…'; } g.fillText(s, x, y); };
  const rule = (color, at = y + 16) => { g.fillStyle = color; g.fillRect(M, at, W - 2 * M, 2); };
  const page = () => { const c = Object.assign(document.createElement('canvas'), { width: W, height: H }); g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); pages.push(c); y = 120; };
  const room = (n, again) => { if (y + n < H - 110) return; page(); again?.(); };
  const amount = (n, c, x, o = {}) => text(money(n, c), x, { align: 'left', dir: 'ltr', ...o });
  page();
  text(r.title, W - M, { size: 46, bold: true, max: W - 2 * M }); y += 46;
  text(`${r.business}${r.supplier ? `. רק ${r.supplier}` : ''}`, W - M, { color: '#5c6078', max: W - 2 * M }); y += 34;
  for (const p of r.parts) {
    room(260); y += 50; text(`${p.title} (${docsCount(p.rows.length)})`, W - M, { size: 34, bold: true }); y += 14;
    for (const t of p.totals) { y += 44; text('סה"כ', W - M, { size: 28 }); amount(t.total, t.currency, 780, { size: 34, bold: true }); if (t.vat) { text('מתוכם מע"מ', 640, { size: 28 }); amount(t.vat, t.currency, 280, { size: 28, bold: true }); } }
    if (!p.rows.length) { y += 40; text('אין מסמכים בטווח הזה.', W - M, { color: '#5c6078' }); continue; }
    const cols = () => { y += 60; const o = { size: 21, color: '#5c6078' }; text('תאריך', W - M, o); text(p.who, W - 240, o); text('מסמך', 640, o); text('מע"מ', 300, { ...o, align: 'left' }); text('סכום', M, { ...o, align: 'left' }); rule('#1c2138'); y += 8; };
    cols();
    for (const d of p.rows) {
      room(50, cols); y += 42;
      text(day(d.date), W - M); text(d.supplier, W - 240, { max: 340 }); text([d.kind, d.number].filter(Boolean).join(' '), 640, { size: 22, max: 300, color: '#5c6078' });
      if (signed(d, 'vat')) amount(signed(d, 'vat'), d.currency, 230, { size: 23 }); amount(signed(d, 'total'), d.currency, M, { bold: true, size: 23 }); rule('#e6e3da', y + 14);
    }
    if (p.key === 'expenses' && p.groups.length > 1) {
      const sub = () => { y += 66; text('סיכום לפי ספק', W - M, { size: 28, bold: true }); rule('#1c2138'); y += 8; };
      room(170); sub();
      for (const s of p.groups) for (const t of s.totals) { room(50, sub); y += 42; text(s.name, W - M, { max: 620 }); text(docsCount(t.count), 460, { size: 22, color: '#5c6078' }); amount(t.total, t.currency, M, { bold: true, size: 23 }); rule('#e6e3da', y + 14); }
    }
  }
  pages.forEach((c, i) => { g = c.getContext('2d'); y = H - 56; text(`הופק ב-${day(today)} מתוך TIKUN OS`, W - M, { size: 20, color: '#8b8d9c' }); text(`עמוד ${i + 1} מתוך ${pages.length}`, M, { size: 20, color: '#8b8d9c', align: 'left' }); });
  return pdf(pages.map((c) => jpegOf(c)));
}
export const fileName = (r, ext) => `${r.title.replace(/[^\p{L}\p{N}.-]+/gu, ' ').trim()}.${ext}`;
