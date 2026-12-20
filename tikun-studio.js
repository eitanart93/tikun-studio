/* TIKUN — עורך העיצוב האישי (תלת־ממד) · v1 · 16.12.2026
   עורך אחד לכל הקופות. כל מוצר מתואר ב-PRODUCTS: מודל, מיקומי חריטה, כיתוב קבוע ומידות.
   מחליף את tikun-3d.js ואת מסלול 770 שב-tikun-engraving.js. שאר המוצרים נשארים עם tikun-engraving.js.
   שמות המאפיינים בהזמנה ("כיתוב — <מיקום>", "גודל הכיתוב — <מיקום>", "כיתוב בחזית") זהים לקודמים: מרכז ההדפסה קורא אותם. */
(function () {
  'use strict';
  var C = window.TIKUN_STUDIO;
  if (!C || !C.product) return;
  var RTL = !!C.rtl;
  // A = העורך כאפליקציה (TIKUN OS או האייפון): בלי עמוד מוצר ובלי מחירים, והסיום שולח את העיצוב להדפסה
  var A = C.app || null;
  var PRICE = C.price || 49;
  var CDN = 'https://cdn.shopify.com/s/files/1/0946/0786/8219/files/';

  var YECHI = 'יחי אדוננו מורנו ורבינו מלך המשיח לעולם ועד';
  var PRODUCTS = {
    kupa770: {
      dims: [[12.8, 12.9, 4.1], [16, 16.2, 5.1], [19.7, 19.9, 6.3], [25.8, 26.1, 8.3]],
      home: { dir: [0.5, 0.2, 0.84], tgt: [0, 4, 0], w: 205, h: 190 },
      // חריץ המטבעות (נמדד מהמודל), המטבע והזווית של אנימציית הסיום
      slot: { pos: [0, 73, 2.45], d: 32, t: 1.7, view: { dir: [0.3, 0.42, 0.86], tgt: [0, 80, 0], w: 176, h: 150 } },
      presets: [
        { id: 'full', text: '770 EASTERN PARKWAY N.Y.', prop: null },
        { id: '770', text: '770', prop: { he: '770 בלבד', en: '770 only' } },
        { id: 'yechi', text: YECHI, prop: { he: YECHI, en: YECHI } },
        { id: 'tzedaka', text: 'צדקה', prop: { he: 'צדקה', en: 'צדקה' } },
        { id: 'none', text: '', prop: { he: 'בלי טקסט', en: 'No text' } }
      ],
      fixed: { w: 120, h: 12 },
      locs: [
        { pos: [0, -58.5, 29.97], rotY: 0, w: 120, h: 12, dir: [0, 0.16, 1], tgt: [0, -40, 0], vw: 192, vh: 84 },
        { pos: [80.42, -58.5, 4], rotY: Math.PI / 2, w: 40, h: 10, dir: [1, 0.14, 0.22], tgt: [40, -59, 2], vw: 96, vh: 70 },
        { pos: [-80.42, -58.5, 4], rotY: -Math.PI / 2, w: 40, h: 10, dir: [-1, 0.14, 0.22], tgt: [-40, -59, 2], vw: 96, vh: 70 },
        { pos: [-44, 14, -22.02], rotY: Math.PI, w: 52, h: 26, dir: [-0.14, 0.1, -1], tgt: [-30, 8, 0], vw: 130, vh: 104 },
        { pos: [44, 14, -22.02], rotY: Math.PI, w: 52, h: 26, dir: [0.14, 0.1, -1], tgt: [30, 8, 0], vw: 130, vh: 104 }
      ]
    },
    mikdash: {
      dims: [[14.1, 15.7, 4.7], [17.6, 19.6, 5.9], [21.6, 24.1, 7.3], [26.4, 29.4, 8.8]],
      home: { dir: [0.5, 0.2, 0.84], tgt: [0, 0, 0], w: 225, h: 232 },
      slot: { pos: [0, 88, -16.7], d: 35, t: 3, view: { dir: [0.3, 0.62, 0.8], tgt: [0, 96, -8], w: 196, h: 158 } },
      presets: [
        { id: 'tzedaka', text: 'צדקה', prop: null },
        { id: 'none', text: '', prop: { he: 'בלי טקסט', en: 'No text' } }
      ],
      fixed: { w: 27.2, h: 14.6 },
      locs: [
        { pos: [0, -88.4, 28.56], rotY: 0, w: 158, h: 12.6, dir: [0, 0.16, 1], tgt: [0, -66, 0], vw: 214, vh: 98 },
        { pos: [86.06, -82.5, 0], rotY: Math.PI / 2, w: 46, h: 17, dir: [1, 0.14, 0.22], tgt: [44, -84, 0], vw: 104, vh: 84 },
        { pos: [-86.06, -82.5, 0], rotY: -Math.PI / 2, w: 46, h: 17, dir: [-1, 0.14, 0.22], tgt: [-44, -84, 0], vw: 104, vh: 84 },
        { pos: [-45, -22, -28.56], rotY: Math.PI, w: 56, h: 32, dir: [-0.14, 0.1, -1], tgt: [-28, -18, 0], vw: 150, vh: 124 },
        { pos: [45, -22, -28.56], rotY: Math.PI, w: 56, h: 32, dir: [0.14, 0.1, -1], tgt: [28, -18, 0], vw: 150, vh: 124 },
        { pos: [0, 28, 12.06], rotY: 0, w: 46, h: 50, rows: 4, dir: [0, 0.04, 1], tgt: [0, 24, 12], vw: 112, vh: 92 }
      ]
    }
  };
  var P = PRODUCTS[C.product];
  if (!P) return;

  // השמות בעברית הם המפתח שמרכז ההדפסה מזהה. אין לשנות אותם.
  var LOC_NAMES = RTL
    ? ['חזית הבסיס', 'צד ימין של הבסיס', 'צד שמאל של הבסיס', 'גב הקופה — מימין', 'גב הקופה — משמאל', 'חזית הקופה — מעל הדלת']
    : ['Front of the base', 'Right side of the base', 'Left side of the base', 'Back of the box — right side', 'Back of the box — left side', 'Front of the box — above the door'];
  var LOC_UI = RTL
    ? ['חזית הבסיס', 'צד ימין', 'צד שמאל', 'גב הקופה, מימין', 'גב הקופה, משמאל', 'מעל הדלת, עד הגג']
    : ['Front', 'Right side', 'Left side', 'Back, right side', 'Back, left side', 'Above the door'];
  var PAIR = { 1: 2, 2: 1, 3: 4, 4: 3 };

  function money(n) { return RTL ? n + ' ₪' : '₪' + n; }
  function plus(n) { return RTL ? '\u200e+' + n + '\u200e ₪' : '+₪' + n; }
  var T = RTL ? {
    cta: 'עיצוב אישי בתלת־ממד', ctaSub: 'כותבים, בוחרים איפה, ורואים את זה על הקופה. חריטה מ־' + money(PRICE), ctaEdit: 'עריכת העיצוב האישי',
    title: 'עיצוב אישי', close: 'סגירה', size: 'גודל', color: 'גוון', drawer: 'מגירה', ready: 'הקופה שלכם מוכנה', cm: 'ס״מ', dims: 'מידות המוצר', dimOrder: 'רוחב × גובה × עומק',
    base: 'חריטה על הבסיס', body: 'חריטה על גוף הקופה', own: 'כיתוב משלי', none: 'בלי כיתוב', included: 'כלול במחיר',
    ph: 'לדוגמה: משפחת כהן', label: 'מה לחרוט?', textSize: 'גודל האותיות', left: 'נשארו [n] תווים', rows: 'אפשר עד שתי שורות', rows4: 'עד ארבע שורות. משפט ארוך מתחלק לבד', pair: 'שני הצדדים נשמרים באותו גודל',
    add: 'הוספת כיתוב', clear: 'מחיקה', real: 'כמו במציאות', clr: 'הדגשת הכיתוב', yours: 'הכיתוב שלכם', drag: 'גוררים כדי לסובב, צובטים או גוללים כדי להתקרב',
    loading: 'טוען את הקופה', err3d: 'ההדמיה לא נטענה. אפשר לכתוב כאן כרגיל, או לרענן את העמוד.',
    box: 'קופה', eng: 'חריטה', parts2: 'בסיס וגוף', free: 'בלי תוספת', toCart: 'הוספה לסל', adding: 'מוסיף לסל',
    proof: 'לפני ההדפסה נשלח אליכם הדמיה לאישור. החריטה מוסיפה 2 עד 3 ימי עסקים.', one: 'כיתוב אחד', many: '[k] כיתובים',
    fail: 'לא הצלחנו להוסיף את החריטה לסל. נסו שוב, או כתבו לנו בוואטסאפ ונשלים את ההזמנה יחד.', soldout: 'השילוב הזה אזל כרגע'
  } : {
    cta: 'Personalize it in 3D', ctaSub: 'Type your text, choose where it goes and see it on the box. Engraving from ' + money(PRICE), ctaEdit: 'Edit your design',
    title: 'Personalize', close: 'Close', size: 'Size', color: 'Color', drawer: 'Drawer', ready: 'Your box is ready', cm: 'cm', dims: 'Product dimensions', dimOrder: 'width × height × depth',
    base: 'Engraving on the base', body: 'Engraving on the box', own: 'My own text', none: 'No text', included: 'Included',
    ph: 'For example: The Cohen Family', label: 'What should it say?', textSize: 'Letter size', left: '[n] characters left', rows: 'Up to two lines', rows4: 'Up to four lines. Long text wraps by itself', pair: 'Both sides keep the same letter size',
    add: 'Add text', clear: 'Clear', real: 'True to life', clr: 'Highlight the text', yours: 'Your text', drag: 'Drag to rotate, pinch or scroll to zoom',
    loading: 'Loading the box', err3d: 'The 3D view did not load. You can still type here, or refresh the page.',
    box: 'Box', eng: 'Engraving', parts2: 'base and box', free: 'No extra charge', toCart: 'Add to cart', adding: 'Adding',
    proof: 'We send you a preview to approve before printing. Engraving adds 2 to 3 business days.', one: '1 engraving', many: '[k] engravings',
    fail: 'We could not add the engraving to your cart. Please try again, or message us on WhatsApp and we will finish the order together.', soldout: 'This combination is sold out right now'
  };
  if (A) { T.proof = A.proof || ''; T.adding = A.busy; T.fail = A.fail; T.ready = A.ready; }
  var PROP_LOC = RTL ? 'כיתוב — ' : 'Engraving — ', PROP_SIZE = RTL ? 'גודל הכיתוב — ' : 'Text size — ', PROP_FRONT = RTL ? 'כיתוב בחזית' : 'Front inscription', PROP_DRAWER = RTL ? 'צבע המגירה' : 'Drawer color';

  var METALS = {
    gold: { c: 0xd9a441, m: 1, r: 0.36, sw: '#d0a04a', re: /זהב|gold/i },
    silver: { c: 0xc3c7cc, m: 1, r: 0.34, sw: '#bfc4ca', re: /כסף|silver/i },
    copper: { c: 0xc46a38, m: 1, r: 0.36, sw: '#b5623a', re: /נחושת|copper/i }
  };
  var DRAWERS = { brown: { c: 0x3a241b, sw: '#5a3a2b', n: RTL ? 'חום' : 'Brown' }, black: { c: 0x17181b, sw: '#17181b', n: RTL ? 'שחור' : 'Black' } };
  function baseColor() { return DRAWERS[S.drawer].c; }
  function metalOf(name) { for (var k in METALS) if (METALS[k].re.test(name || '')) return METALS[k]; return METALS.gold; }
  var SIZE_RE = [/קטן|small/i, /בינוני|medium/i, /גדול|large/i, /ענק|giant|huge|xl/i];
  function sizeIdx(n) { for (var i = 0; i < 4; i++) if (SIZE_RE[i].test(n || '')) return i; return -1; }

  /* ---------- וריאנטים ---------- */
  var V = C.variants; // [{id,o1,o2,o3,price,avail}]
  function isWith(v) { return !!v.o3 && /^(עם|with)(?!out)/i.test(v.o3.trim()); }
  function plain(v) { return !isWith(v); }
  function byId(id) { for (var i = 0; i < V.length; i++) if (String(V[i].id) === String(id)) return V[i]; return null; }
  function find(size, color, withEng) {
    for (var i = 0; i < V.length; i++) if (V[i].o1 === size && V[i].o2 === color && isWith(V[i]) === !!withEng) return V[i];
    return null;
  }
  var HAS_WITH = V.some(isWith);
  function uniq(key) { var o = []; V.forEach(function (v) { if (v[key] && o.indexOf(v[key]) < 0) o.push(v[key]); }); return o; }
  var SIZES = uniq('o1').sort(function (a, b) { return sizeIdx(a) - sizeIdx(b); }), COLORS = uniq('o2');

  function findForm() { return document.querySelector('product-form form[action*="/cart/add"], form[action*="/cart/add"][data-type="add-to-cart-form"]'); }
  function idInput() { var f = findForm(); return f ? f.querySelector('[name="id"]') : null; }
  function qty() { var f = findForm(), q = f && f.elements ? f.elements.namedItem('quantity') : null; q = q || document.querySelector('.product-form__quantity input[name="quantity"], input[name="quantity"]'); var n = q ? parseInt(q.value, 10) : 1; return n > 0 ? n : 1; }

  /* ---------- מצב ---------- */
  var S = { size: SIZES[0], color: COLORS[0], front: P.presets[0].id, texts: P.locs.map(function () { return ''; }), scale: P.locs.map(function () { return 100; }), active: 0, mode: 'real', drawer: 'brown' };
  if (A && A.state) ['size', 'color', 'front', 'texts', 'scale', 'drawer'].forEach(function (k) { if (A.state[k] != null) S[k] = A.state[k]; });
  function readPage() { var i = idInput(), v = i && byId(i.value); if (v) { S.size = v.o1; S.color = v.o2; } }
  function limit() { var v = find(S.size, S.color, false); return v ? v.max : 55; }
  function has(i) { return !!S.texts[i].trim() && (i !== 0 || S.front === 'own'); }
  function filled() { return P.locs.map(function (_, i) { return i; }).filter(has); }
  function rowsOf(i) { return P.locs[i].rows || 2; }
  // משטח גבוה (מעל הדלת): משפט בשורה אחת מתחלק לשורות שנותנות את האות הגדולה ביותר. אותה חלוקה נשלחת להזמנה
  function wrapped(i) {
    var t = S.texts[i].trim(), L = P.locs[i], words = t.split(/\s+/);
    if (!L.rows || /\n/.test(t) || words.length < 2) return t;
    var best = t, bestFs = 0;
    for (var max = 1; max <= t.length; max++) {
      var out = [''];
      words.forEach(function (w) { var c = out[out.length - 1]; if (c && (c + ' ' + w).length > max) out.push(w); else out[out.length - 1] = c ? c + ' ' + w : w; });
      if (out.length > L.rows) continue;
      var len = Math.max.apply(null, out.map(function (x) { return x.length; })), fs = Math.min(L.w / (len * 0.5), L.h / out.length * 0.8);
      if (fs > bestFs + 0.01) { bestFs = fs; best = out.join('\n'); }
    }
    return best;
  }
  function zones() { var f = filled(); return (f.some(function (i) { return i < 3; }) ? 1 : 0) + (f.some(function (i) { return i > 2; }) ? 1 : 0); }
  function preset() { for (var i = 0; i < P.presets.length; i++) if (P.presets[i].id === S.front) return P.presets[i]; return null; }
  function fixedText() { if (has(0)) return ''; var p = preset(); return p ? p.text : P.presets[0].text; }
  function props() {
    var o = {}, p = preset();
    filled().forEach(function (i) { o[PROP_LOC + LOC_NAMES[i]] = wrapped(i); o[PROP_SIZE + LOC_NAMES[i]] = S.scale[i] + '%'; });
    if (p && p.prop) o[PROP_FRONT] = RTL ? p.prop.he : p.prop.en;
    if (S.drawer !== 'brown' || Object.keys(o).length) o[PROP_DRAWER] = DRAWERS[S.drawer].n;
    return o;
  }

  function el(tag, cls, txt) { var n = document.createElement(tag); if (cls) n.className = cls; if (txt != null) n.textContent = txt; return n; }
  function btn(cls, txt) { var b = el('button', cls, txt); b.type = 'button'; return b; }

  /* ---------- עיצוב ---------- */
  function css() {
    if (document.getElementById('tks-css')) return;
    var s = el('style'); s.id = 'tks-css';
    s.textContent = [
      '.tkst-cta{display:block;width:100%;max-width:44rem;margin:0 auto 18px;padding:16px 18px;box-sizing:border-box;background:transparent;border:1px solid #e3b07c;border-radius:4px;color:#efe6d6;font:inherit;text-align:center;cursor:pointer;transition:background .2s ease}',
      '.tkst-cta:hover{background:rgba(184,115,51,.18)}',
      '.tkst-cta:focus-visible{outline:2px solid #e3b07c;outline-offset:3px}',
      '.tkst-cta b{display:block;font-size:19px;font-weight:600;color:#fbf6e9}',
      '.tkst-cta span{display:block;margin-top:4px;font-size:15px;line-height:1.45;color:#d9d0c2}',
      '.tkst-cta i{display:none;margin-top:8px;font-style:normal;font-size:15px;font-weight:600;color:#e3b07c}',
      '.tkst-cta.is-set i{display:block}.tkst-cta.is-set span{display:none}',
      '.tkst-pageerr{margin:0 auto 14px;max-width:44rem;color:#ffb9a8;font-size:15px;text-align:center}',
      '.tkst-dim{margin:0 auto 16px;text-align:center;font-size:15px;color:#d9d0c2}.tkst-dim b{color:#fbf6e9;font-weight:600}',
      // הודעת העוגיות וכפתור הוואטסאפ מחכים עד שהעורך נסגר, כדי שלא יסתירו את כפתור הסיום
      'html.tkst-open #shopify-pc__banner,html.tkst-open csm-cookie-consent,html.tkst-open #chat-bubble,html.tkst-open [class*=whatsapp i],html.tkst-open [id*=whatsapp i],html.tkst-open a[href*="wa.me"]{visibility:hidden !important;transform:translateY(300vh) !important}',
      /* חלון העורך */
      '.tkst{position:fixed;inset:0;z-index:2147483000;display:grid;grid-template-columns:minmax(380px,440px) minmax(0,1fr);background:#161c33;color:#efe6d6;font-family:inherit;font-size:16px;line-height:1.5;letter-spacing:normal;text-align:start}',
      // הגופן של האתר באנגלית דק מדי לטקסט קטן, נשאר רק בכותרת
      '.tkst[dir=ltr] .tkst__wrap *,.tkst[dir=ltr] .tkst__stage *,.tkst[dir=ltr] .tkst__head p{font-family:"Avenir Next",Avenir,"Segoe UI",Roboto,system-ui,sans-serif !important}',
      '.tkst *{box-sizing:border-box;letter-spacing:normal}',
      '.tkst button,.tkst textarea,.tkst input{font-family:inherit}',
      '.tkst button{cursor:pointer;color:inherit}',
      '.tkst button:focus-visible,.tkst input:focus-visible{outline:2px solid #e3b07c;outline-offset:2px}',
      '.tkst__panel{display:flex;flex-direction:column;min-height:0;min-width:0;border-inline-end:1px solid rgba(227,176,124,.28)}',
      '.tkst__head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:18px 24px 14px}',
      '.tkst__head h2{margin:0;font-size:26px;line-height:1.2;font-weight:600;color:#fbf6e9}',
      '.tkst__head p{margin:3px 0 0;font-size:15px;color:#c9c1b6}',
      '.tkst__x{flex:none;width:44px;height:44px;border:1px solid rgba(239,230,214,.35);border-radius:50%;background:transparent;display:grid;place-items:center;padding:0}',
      '.tkst__x:hover{background:rgba(239,230,214,.1)}',
      '.tkst__scroll{flex:1 1 auto;min-height:0;overflow-y:auto;overflow-x:hidden;padding:2px 24px 24px;scrollbar-width:thin;scrollbar-color:rgba(227,176,124,.45) transparent}',
      '.tkst__opt{display:grid;grid-template-columns:52px minmax(0,1fr);align-items:center;gap:10px;margin:0 0 10px}',
      '.tkst__opt>span{font-size:15px;color:#c9c1b6}',
      '.tkst__row{display:flex;flex-wrap:wrap;gap:8px}',
      '.tkst__pill{min-height:42px;padding:7px 14px;border:1px solid rgba(239,230,214,.3);border-radius:4px;background:transparent;font-size:16px;line-height:1.3;color:#efe6d6;display:inline-flex;align-items:center;gap:8px;text-align:start}',
      '.tkst__pill:hover{border-color:#e3b07c}',
      '.tkst__pill[aria-pressed=true]{border-color:#e3b07c;background:rgba(227,176,124,.18);color:#fff8ea;box-shadow:inset 0 0 0 1px #e3b07c}',
      '.tkst__pill i{width:18px;height:18px;border-radius:50%;flex:none;border:1px solid rgba(255,255,255,.35)}',
      '.tkst__dims{margin:0 0 18px;padding-inline-start:62px;font-size:15px;color:#c9c1b6}',
      '.tkst__grp{display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin:20px 0 4px;padding-bottom:8px;border-bottom:1px solid rgba(227,176,124,.4)}',
      '.tkst__grp h3{margin:0;font-size:18px;font-weight:600;color:#fbf6e9}',
      '.tkst__grp span{font-size:16px;color:#e3b07c;white-space:nowrap}',
      '.tkst__loc{border-bottom:1px solid rgba(239,230,214,.14)}',
      '.tkst__lochead{width:100%;min-height:54px;padding:10px 0;display:flex;align-items:center;gap:12px;background:transparent;border:0;text-align:start;font-size:17px;color:#efe6d6}',
      '.tkst__lochead b{flex:none;font-weight:500}',
      '.tkst__lochead em{flex:1 1 auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-style:normal;font-size:15px;color:#b4aca3;text-align:end}',
      '.tkst__loc.is-set .tkst__lochead em{color:#e3b07c}',
      '.tkst__loc.is-open .tkst__lochead b{color:#fff8ea;font-weight:600}',
      '.tkst__loc.is-open .tkst__lochead em{visibility:hidden}',
      '.tkst__lochead svg{flex:none;transition:transform .2s ease}',
      '.tkst__loc.is-open .tkst__lochead svg{transform:rotate(180deg)}',
      '.tkst__locbody{display:none;padding:2px 0 18px}',
      '.tkst__loc.is-open .tkst__locbody{display:block}',
      '.tkst__presets{display:flex;flex-direction:column;gap:8px;margin:0 0 14px}',
      '.tkst__presets .tkst__pill{width:100%;justify-content:space-between}',
      '.tkst__presets small{flex:none;font-size:14px;color:#c9c1b6}',
      '.tkst__own[hidden]{display:none}',
      '.tkst__ta{display:block;width:100%;height:76px;padding:11px 14px;resize:none;border:1px solid rgba(239,230,214,.5);border-radius:4px;background:#fbf6e9;color:#1c2138;font-size:18px;line-height:1.45;box-shadow:none}',
      '.tkst__ta::placeholder{color:#6d6a6b;opacity:1}',
      '.tkst__ta:focus{outline:2px solid #e3b07c;outline-offset:2px}',
      '.tkst__meta{display:flex;justify-content:space-between;gap:12px;margin:6px 0 14px;font-size:14px;color:#c9c1b6}',
      '.tkst__sz{display:block;font-size:15px;color:#efe6d6}',
      '.tkst__sz>span{display:flex;justify-content:space-between;margin-bottom:4px}',
      '.tkst__sz input{display:block;width:100%;height:32px;margin:0;accent-color:#d08e52;background:transparent;cursor:pointer}',
      '.tkst__sz.is-off{opacity:.45}',
      '.tkst__pair{margin:4px 0 0;font-size:14px;color:#c9c1b6}',
      '.tkst__proof{margin:20px 0 0;font-size:15px;color:#c9c1b6}',
      '.tkst__foot{padding:14px 24px calc(16px + env(safe-area-inset-bottom));border-top:1px solid rgba(227,176,124,.28);background:#1b2240}',
      '.tkst__sum{display:flex;justify-content:space-between;gap:12px;margin:0 0 10px;font-size:15px;color:#d9d0c2}',
      '.tkst__go{width:100%;min-height:54px;border:0;border-radius:4px;background:linear-gradient(135deg,#a9632a,#b9773c);font-size:19px;font-weight:600;color:#fff}',
      '.tkst .tkst__go{color:#fff}',
      '.tkst__go:hover{background:linear-gradient(135deg,#985723,#aa6a32)}',
      '.tkst .tkst__share{width:100%;min-height:48px;margin-top:8px;border:1px solid #e3b07c;border-radius:4px;background:none;font-size:17px;font-weight:600;color:#efe6d6}.tkst__share:disabled{opacity:.6}',
      '.tkst__go:disabled{opacity:.6;cursor:default}',
      '.tkst__err{margin:0 0 10px;font-size:15px;color:#ffb9a8}',
      '.tkst__err:empty{display:none}',
      '.tkst__stage{position:relative;min-width:0;min-height:0;background:radial-gradient(ellipse 75% 70% at 50% 42%,#4a5d8c 0%,#2b375c 52%,#1a2140 100%)}',
      '.tkst__cv{position:absolute;inset:0;width:100%;height:100%;display:block;touch-action:none;cursor:grab}',
      '.tkst__cv:active{cursor:grabbing}',
      '.tkst__load{position:absolute;inset:0;display:grid;place-items:center;padding:24px;text-align:center;font-size:17px;pointer-events:none}',
      '.tkst__view{position:absolute;bottom:22px;left:50%;transform:translateX(-50%);display:flex;background:rgba(22,28,51,.82);border:1px solid rgba(239,230,214,.25);border-radius:4px;padding:3px}',
      '.tkst__view button{min-height:40px;padding:6px 16px;border:0;border-radius:2px;background:transparent;font-size:15px;white-space:nowrap}',
      '.tkst__view button[aria-pressed=true]{background:#efe6d6;color:#1c2138}',
      '.tkst__drag{position:absolute;top:18px;left:50%;transform:translateX(-50%);margin:0;padding:7px 14px;border-radius:4px;background:rgba(22,28,51,.82);white-space:nowrap;font-size:15px;color:#efe6d6;pointer-events:none;transition:opacity .5s ease}',
      '@media (max-width:900px){',
      '.tkst{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(210px,38dvh) minmax(0,1fr)}',
      '.tkst__stage{grid-row:1}.tkst__panel{grid-row:2;border:0;display:contents}',
      '.tkst__head{position:absolute;z-index:2;top:0;inset-inline:0;padding:10px 12px 0;pointer-events:none}.tkst__head>div{visibility:hidden}.tkst__x{pointer-events:auto;background:rgba(22,28,51,.82)}',
      '.tkst__wrap{grid-row:2}',
      '.tkst__scroll{padding:14px 16px 20px}',
      '.tkst__foot{padding:10px 16px calc(12px + env(safe-area-inset-bottom))}',
      '.tkst__view{bottom:10px}.tkst__view button{min-height:38px;padding:5px 12px}',
      '.tkst__drag{display:none}',
      '.tkst[dir=ltr] .tkst__opt{grid-template-columns:minmax(0,1fr);gap:4px}.tkst[dir=ltr] .tkst__dims{padding:0}',
      '.tkst.is-typing{grid-template-rows:minmax(120px,46%) minmax(0,1fr)}.tkst.is-typing .tkst__foot,.tkst.is-typing .tkst__view{display:none}',
      '}',
      // סיום: הבמה על כל המסך והמטבע נופל לחריץ
      '.tkst.is-done{grid-template:minmax(0,1fr)/minmax(0,1fr)}.tkst.is-done .tkst__panel,.tkst.is-done .tkst__view,.tkst.is-done .tkst__drag{display:none}.tkst.is-done .tkst__stage{grid-area:1/1}',
      '.tkst__ready{position:absolute;inset-inline:0;top:calc(13% + env(safe-area-inset-top));margin:0;padding:0 20px;text-align:center;font-size:clamp(28px,4.4vw,44px);line-height:1.2;font-weight:600;color:#fff8ea;text-shadow:0 2px 18px rgba(15,19,38,.75);opacity:0;transform:translateY(-10px);transition:opacity .35s ease,transform .35s ease;pointer-events:none}',
      '.tkst__ready.is-on{opacity:1;transform:none}',
      '.tkst__wrap{display:flex;flex-direction:column;flex:1 1 auto;min-height:0;min-width:0}',
      '@media (prefers-reduced-motion:reduce){.tkst *{transition:none !important}}'
    ].join('\n');
    document.head.appendChild(s);
  }

  /* ---------- עמוד המוצר ---------- */
  var cta, ctaB, ctaI, pageDim, pageErr;
  function dimText(size) { var d = P.dims[sizeIdx(size)]; return d ? d.map(function (n) { return String(n); }).join(' × ') + ' ' + T.cm : ''; }
  function buildPage() {
    cta = btn('tkst-cta'); cta.dir = RTL ? 'rtl' : 'ltr';
    ctaB = el('b', null, T.cta); ctaI = el('i');
    cta.appendChild(ctaB); cta.appendChild(el('span', null, T.ctaSub)); cta.appendChild(ctaI);
    cta.addEventListener('click', openStudio);
    pageErr = el('p', 'tkst-pageerr'); pageErr.setAttribute('role', 'alert'); pageErr.hidden = true;
    pageDim = el('div', 'tkst-dim'); pageDim.dir = RTL ? 'rtl' : 'ltr';
  }
  function hideEngOption() { // אופציית "כיתוב" נבחרת אוטומטית לפי העיצוב, הלקוח לא צריך לראות אותה
    if (!HAS_WITH) return;
    var ins = document.querySelectorAll('input[type="radio"]');
    for (var i = 0; i < ins.length; i++) {
      var v = ins[i].value.trim();
      if (!/^(עם|בלי|with|without)$/i.test(v)) continue;
      var box = ins[i].closest('fieldset');
      if (box && box.style.display !== 'none') box.style.display = 'none';
    }
  }
  function placePage() { // התבנית מרנדרת מחדש את בורר הווריאנטים, לכן מחזירים את האלמנטים למקומם
    var f = findForm(); if (!f) return false;
    var host = f.closest('product-form') || f;
    if (!cta.isConnected) { host.parentNode.insertBefore(cta, host); host.parentNode.insertBefore(pageErr, host); }
    if (!pageDim.isConnected) {
      var sets = document.querySelectorAll('fieldset.product-form__input'), at = null;
      for (var i = 0; i < sets.length; i++) { var r = sets[i].querySelector('input[type="radio"]'); if (r && sizeIdx(r.value) >= 0) { at = sets[i]; break; } }
      if (at) at.parentNode.insertBefore(pageDim, at.nextSibling); else host.parentNode.insertBefore(pageDim, cta);
    }
    hideEngOption();
    var inp = idInput(), v = inp && byId(inp.value);
    if (v) {
      var key = v.o1;
      if (pageDim.dataset.k !== key) {
        pageDim.dataset.k = key; pageDim.textContent = T.dims + ': ';
        pageDim.appendChild(el('b', null, dimText(v.o1))); pageDim.appendChild(document.createTextNode(' (' + T.dimOrder + ')'));
      }
    }
    return true;
  }
  function paintCta() {
    if (!cta) return;
    var n = filled().length, z = zones(), p = preset(), blk = S.drawer !== 'brown', on = n > 0 || blk || !!(p && p.prop);
    cta.classList.toggle('is-set', on);
    ctaB.textContent = on ? T.ctaEdit : T.cta;
    ctaI.textContent = n ? (n === 1 ? T.one : T.many.replace('[k]', n)) + ', ' + plus(PRICE * z) : [p && p.prop ? LOC_UI[0] + ': ' + (p.text || T.none) : '', blk ? T.drawer + ': ' + DRAWERS[S.drawer].n : ''].filter(Boolean).join(', ');
  }
  function pushVariant() { // מעדכנים את בורר המוצר עצמו, כדי שהמחיר, הגלריה והכתובת יתחלפו
    [S.size, S.color].forEach(function (val) {
      var ins = document.querySelectorAll('fieldset input[type="radio"]');
      for (var i = 0; i < ins.length; i++) if (ins[i].value === val) { if (!ins[i].checked) ins[i].click(); return; }
    });
  }

  /* ---------- העורך ---------- */
  var ui = null, lastFocus = null;
  function openStudio() {
    css(); readPage();
    if (!ui) ui = buildStudio();
    lastFocus = document.activeElement;
    document.body.appendChild(ui.root);
    document.documentElement.style.overflow = 'hidden'; document.documentElement.classList.add('tkst-open');
    ui.err.textContent = ''; paint(); select(S.active, true);
    ui.x.focus();
    load3d();
    running = true; if (view) view.start();
  }
  // מקלדת בטלפון: העורך מצטמצם לשטח שנשאר גלוי, כדי שהקופה ושדה הכתיבה ייראו יחד
  function fit() {
    var v = window.visualViewport; if (!v || !ui || !ui.root.isConnected) return;
    var kb = innerWidth <= 900 && v.scale < 1.05 && window.innerHeight - v.height > 120, st = ui.root.style, was = ui.root.classList.contains('is-typing');
    st.top = kb ? v.offsetTop + 'px' : ''; st.bottom = kb ? 'auto' : ''; st.height = kb ? v.height + 'px' : '';
    ui.root.classList.toggle('is-typing', kb);
    if (kb && !was && S.active >= 0) requestAnimationFrame(function () { var t = ui.locs[S.active].ta; ui.scroll.scrollTop += t.getBoundingClientRect().top - ui.scroll.getBoundingClientRect().top - 12; });
  }
  if (window.visualViewport) { visualViewport.addEventListener('resize', fit); visualViewport.addEventListener('scroll', fit); }
  function closeStudio() {
    if (!ui || !ui.root.isConnected) return;
    running = false; ui.root.remove();
    document.documentElement.style.overflow = ''; document.documentElement.classList.remove('tkst-open');
    paintCta(); if (lastFocus && lastFocus.focus) lastFocus.focus();
    if (A) A.close();
  }
  function chevron() { var d = el('span'); d.innerHTML = '<svg width="14" height="9" viewBox="0 0 14 9" fill="none" stroke="#e3b07c" stroke-width="1.6" aria-hidden="true"><path d="M1 1.5l6 6 6-6"/></svg>'; return d.firstChild; }

  function buildStudio() {
    var u = { sizes: {}, colors: {}, drawers: {}, locs: [], presets: {} };
    var root = u.root = el('div', 'tkst'); root.dir = RTL ? 'rtl' : 'ltr';
    root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', T.title);
    var panel = el('div', 'tkst__panel');
    var head = el('div', 'tkst__head'), ht = el('div');
    ht.appendChild(el('h2', null, T.title)); ht.appendChild(el('p', null, C.title));
    u.x = btn('tkst__x'); u.x.setAttribute('aria-label', T.close);
    u.x.innerHTML = '<svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M2 2l12 12M14 2L2 14"/></svg>';
    u.x.addEventListener('click', closeStudio);
    head.appendChild(ht); head.appendChild(u.x); panel.appendChild(head);

    var wrap = el('div', 'tkst__wrap'), sc = u.scroll = el('div', 'tkst__scroll');
    if (A && A.edit) sc.appendChild(A.edit);
    function optRow(label, list, refs, make, pick) {
      var r = el('div', 'tkst__opt'), box = el('div', 'tkst__row'); r.appendChild(el('span', null, label));
      box.setAttribute('role', 'group'); box.setAttribute('aria-label', label);
      list.forEach(function (v) { var b = btn('tkst__pill'); make(b, v); b.addEventListener('click', function () { pick(v); pushVariant(); clampAll(); paint(); }); refs[v] = b; box.appendChild(b); });
      r.appendChild(box); sc.appendChild(r);
    }
    optRow(T.size, SIZES, u.sizes, function (b, v) { b.textContent = v; }, function (v) { S.size = v; });
    u.dims = el('p', 'tkst__dims'); sc.appendChild(u.dims);
    optRow(T.color, COLORS, u.colors, function (b, v) { var d = el('i'); d.style.background = metalOf(v).sw; b.appendChild(d); b.appendChild(document.createTextNode(v)); }, function (v) { S.color = v; });
    optRow(T.drawer, Object.keys(DRAWERS), u.drawers, function (b, v) { var d = el('i'); d.style.background = DRAWERS[v].sw; b.appendChild(d); b.appendChild(document.createTextNode(DRAWERS[v].n)); }, function (v) { S.drawer = v; });

    function group(title, idxs) {
      var g = el('div', 'tkst__grp'); g.appendChild(el('h3', null, title)); if (!A) g.appendChild(el('span', null, plus(PRICE))); sc.appendChild(g);
      idxs.forEach(function (i) { sc.appendChild(buildLoc(u, i)); });
    }
    group(T.base, [0, 1, 2]); group(T.body, P.locs.length > 5 ? [5, 3, 4] : [3, 4]);
    if (A && A.fields) sc.appendChild(A.fields);
    sc.appendChild(el('p', 'tkst__proof', T.proof));
    wrap.appendChild(sc);

    var foot = el('div', 'tkst__foot');
    u.err = el('p', 'tkst__err'); u.err.setAttribute('role', 'alert'); foot.appendChild(u.err);
    var sum = el('div', 'tkst__sum'); u.sumA = el('span'); u.sumB = el('span'); sum.appendChild(u.sumA); sum.appendChild(u.sumB); foot.appendChild(sum);
    u.go = btn('tkst__go'); u.go.addEventListener('click', addToCart); foot.appendChild(u.go);
    if (A && A.share) { // תמונות לאישור הלקוח, לפני ההדפסה
      u.share = btn('tkst__share', A.shareLabel); foot.appendChild(u.share);
      u.share.addEventListener('click', function () {
        var pics = view ? view.shots() : []; ui.err.textContent = '';
        if (!pics.length) { ui.err.textContent = T.loading; return; }
        A.share(design(), pics);
      });
    }
    wrap.appendChild(foot); panel.appendChild(wrap); root.appendChild(panel);

    var st = u.stage = el('div', 'tkst__stage');
    u.cv = el('canvas', 'tkst__cv'); u.cv.setAttribute('role', 'img'); u.cv.setAttribute('aria-label', C.title); st.appendChild(u.cv);
    u.load = el('div', 'tkst__load', T.loading); st.appendChild(u.load);
    u.drag = el('p', 'tkst__drag', T.drag); st.appendChild(u.drag);
    var vw = el('div', 'tkst__view'); u.mReal = btn('', T.real); u.mClear = btn('', T.clr);
    u.mReal.addEventListener('click', function () { S.mode = 'real'; paint(); }); u.mClear.addEventListener('click', function () { S.mode = 'clear'; paint(); });
    vw.appendChild(u.mReal); vw.appendChild(u.mClear); st.appendChild(vw);
    u.ready = el('p', 'tkst__ready'); u.ready.setAttribute('role', 'status'); st.appendChild(u.ready); root.appendChild(st);

    root.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.stopPropagation(); if (!busy) closeStudio(); }
      if (e.key === 'Tab') {
        var f = [].filter.call(root.querySelectorAll('button,textarea,input'), function (n) { return n.offsetParent && !n.disabled; });
        if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
    });
    return u;
  }

  function buildLoc(u, i) {
    var L = { i: i }, row = L.row = el('div', 'tkst__loc');
    var h = L.head = btn('tkst__lochead'); h.appendChild(el('b', null, LOC_UI[i])); L.val = el('em'); h.appendChild(L.val); h.appendChild(chevron());
    h.addEventListener('click', function () { select(S.active === i ? -1 : i); if (S.active === i && i && matchMedia('(min-width:901px)').matches) L.ta.focus(); });
    row.appendChild(h);
    var b = el('div', 'tkst__locbody');
    if (i === 0) {
      var ps = el('div', 'tkst__presets');
      P.presets.concat([{ id: 'own' }]).forEach(function (p) {
        var x = btn('tkst__pill'), own = p.id === 'own', t = el('span', null, own ? T.own : (p.text || T.none));
        if (!own && p.text) t.dir = 'auto';
        x.appendChild(t); if (!A) x.appendChild(el('small', null, own ? plus(PRICE) : T.included));
        x.addEventListener('click', function () { S.front = p.id; paint(); if (view) view.fly(0); if (own) L.ta.focus(); });
        u.presets[p.id] = x; ps.appendChild(x);
      });
      b.appendChild(ps);
    }
    var own = L.own = el('div', 'tkst__own');
    L.ta = el('textarea', 'tkst__ta'); L.ta.rows = 2; L.ta.placeholder = T.ph; L.ta.dir = 'auto'; L.ta.setAttribute('aria-label', T.label + ' ' + LOC_UI[i]);
    if (RTL) L.ta.style.textAlign = 'start';
    L.ta.addEventListener('input', function () {
      var v = L.ta.value.split(/\r?\n/).slice(0, rowsOf(i)).join('\n').slice(0, limit());
      if (v !== L.ta.value) L.ta.value = v;
      S.texts[i] = v; syncPair(i); paint();
    });
    own.appendChild(L.ta);
    var m = el('div', 'tkst__meta'); m.appendChild(el('span', null, rowsOf(i) > 2 ? T.rows4 : T.rows)); L.left = el('span'); m.appendChild(L.left); own.appendChild(m);
    var sz = L.sz = el('label', 'tkst__sz'), sh = el('span'); sh.appendChild(el('span', null, T.textSize)); L.pct = el('span'); sh.appendChild(L.pct); sz.appendChild(sh);
    L.rng = el('input'); L.rng.type = 'range'; L.rng.min = 50; L.rng.max = 100; L.rng.step = 5;
    L.rng.addEventListener('input', function () { S.scale[i] = +L.rng.value; syncPair(i); paint(); });
    sz.appendChild(L.rng); own.appendChild(sz);
    if (PAIR[i]) { L.pair = el('p', 'tkst__pair', T.pair); own.appendChild(L.pair); }
    b.appendChild(own); row.appendChild(b); u.locs[i] = L; return row;
  }
  function syncPair(i) { var p = PAIR[i]; if (p && has(i) && has(p)) S.scale[p] = S.scale[i]; }
  function clampAll() { var n = limit(); S.texts = S.texts.map(function (t) { return t.slice(0, n); }); }
  function select(i, quiet) {
    S.active = i;
    ui.locs.forEach(function (L) { L.row.classList.toggle('is-open', L.i === i); L.head.setAttribute('aria-expanded', L.i === i); });
    if (view) { view.redraw(); view.fly(i); }
    if (!quiet && i >= 0) { var r = ui.locs[i].row, s = ui.scroll, a = r.getBoundingClientRect(), b = s.getBoundingClientRect(); if (a.top < b.top || a.bottom > b.bottom) s.scrollTop += a.top - b.top - 8; }
  }
  function paint() {
    if (!ui) return;
    var k, n = limit(), z = zones(), v = find(S.size, S.color, false);
    for (k in ui.sizes) ui.sizes[k].setAttribute('aria-pressed', k === S.size);
    for (k in ui.colors) ui.colors[k].setAttribute('aria-pressed', k === S.color);
    for (k in ui.drawers) ui.drawers[k].setAttribute('aria-pressed', k === S.drawer);
    for (k in ui.presets) ui.presets[k].setAttribute('aria-pressed', k === S.front);
    ui.dims.textContent = dimText(S.size);
    ui.dims.title = T.dimOrder;
    ui.locs.forEach(function (L) {
      var i = L.i, t = S.texts[i], p = preset();
      if (L.ta.value !== t) L.ta.value = t;
      L.left.textContent = T.left.replace('[n]', n - t.length);
      L.rng.value = S.scale[i]; L.pct.textContent = S.scale[i] + '%'; L.sz.classList.toggle('is-off', !has(i));
      if (L.pair) L.pair.hidden = !(has(i) && has(PAIR[i]));
      L.row.classList.toggle('is-set', has(i));
      L.val.textContent = has(i) ? t.replace(/\n/g, ' / ') : (i === 0 ? (p ? p.text || T.none : T.own) : T.add);
      L.val.dir = 'auto';
      if (i === 0) L.own.hidden = S.front !== 'own';
    });
    ui.mReal.setAttribute('aria-pressed', S.mode === 'real'); ui.mClear.setAttribute('aria-pressed', S.mode === 'clear');
    var base = v ? v.price : 0, q = qty(), eng = z * PRICE;
    ui.sumA.textContent = T.box + ' ' + money(base) + (q > 1 ? ' × ' + q : '');
    ui.sumB.textContent = z ? T.eng + (z === 2 ? ' (' + T.parts2 + ')' : '') + ' ' + money(eng) + (q > 1 ? ' × ' + q : '') : '';
    var ok = v && v.avail; ui.go.disabled = !ok || busy;
    ui.go.textContent = busy ? T.adding : ok ? T.toCart + ', ' + money((base + eng) * q) : T.soldout;
    if (A) { ui.sumA.textContent = S.size + ', ' + S.color; ui.sumB.textContent = T.drawer + ': ' + DRAWERS[S.drawer].n; ui.go.textContent = busy ? A.busy : A.go; if (ui.share) ui.share.disabled = busy; }
    if (view) view.redraw();
    paintCta();
  }

  /* ---------- סל ---------- */
  var busy = false, pass = false;
  function cartUrl() { return ((window.routes && window.routes.cart_add_url) || '/cart/add') + '.js'; }
  // החלק הראשון הוא וריאנט "עם" אם יש כזה, וכל חלק נוסף הוא פריט תוספת. אם התוספת נכשלת לא ממשיכים בשקט.
  function addExtra() {
    var z = zones(), need = z - (HAS_WITH && z ? 1 : 0);
    if (need < 1) return Promise.resolve();
    var pr = {}, names = filled().map(function (i) { return LOC_UI[i] + ': ' + S.texts[i].trim().replace(/\n/g, ' / '); }).join(' | ');
    pr[RTL ? 'עבור' : 'For'] = C.title + ', ' + S.size + ', ' + S.color; pr[RTL ? 'הנוסח' : 'Text'] = names;
    return fetch(cartUrl(), { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ items: [{ id: C.addon, quantity: need * qty(), properties: pr }] }) })
      .then(function (r) { if (!r.ok) throw new Error('addon ' + r.status); });
  }
  function nativeSubmit() {
    var f = findForm(), inp = idInput(); if (!f || !inp) return;
    [].forEach.call(f.querySelectorAll('input[data-tkst]'), function (n) { n.remove(); });
    var o = props(), added = [];
    for (var k in o) { var h = el('input'); h.type = 'hidden'; h.name = 'properties[' + k + ']'; h.value = o[k]; h.setAttribute('data-tkst', '1'); f.appendChild(h); added.push(h); }
    var v = find(S.size, S.color, HAS_WITH && zones() > 0) || find(S.size, S.color, false), was = inp.value;
    if (v) inp.value = v.id;
    pass = true;
    if (f.requestSubmit) f.requestSubmit(); else f.submit();
    pass = false; inp.value = was;
    setTimeout(function () { added.forEach(function (h) { h.remove(); }); }, 2000);
  }
  // העיצוב כפי שהוא נשלח להדפסה: אותם מאפיינים של ההזמנה באתר, ועוד המצב המלא כדי לפתוח אותו שוב לעריכה
  function design() {
    return { product: C.product, size: S.size, color: S.color, props: props(), thumb: view ? view.shot() : '',
      state: { size: S.size, color: S.color, front: S.front, texts: S.texts.slice(), scale: S.scale.slice(), drawer: S.drawer } };
  }
  // עריכה חופשית: העיצוב כולו מתחלף בבת אחת. מחזיר את המקומות שהכיתוב בהם לא נכנס ונחתך
  if (A) A.editor = { design: design, apply: function (n) {
    ['size', 'color', 'front', 'drawer'].forEach(function (k) { S[k] = n[k]; }); S.scale = n.scale.slice();
    S.texts = n.texts.map(function (t, i) { return t.split(/\r?\n/).slice(0, rowsOf(i)).join('\n'); }); clampAll(); paint();
    if (view) view.fly(-1);
    return P.locs.map(function (_, i) { return i; }).filter(function (i) { return S.texts[i] !== n.texts[i]; }).map(function (i) { return LOC_UI[i]; });
  } };
  function runApp() {
    busy = true; paint(); ui.err.textContent = '';
    Promise.resolve().then(function () { return A.send(design()); }).then(function (res) { return Promise.resolve(finale()).then(function () { busy = false; running = false; A.done(res); }); })
      .catch(function (e) { busy = false; paint(); ui.err.textContent = (e && e.he) || T.fail; });
  }
  function run(onFail) {
    if (busy) return; if (A) return runApp(); busy = true; paint();
    addExtra().then(finale).then(function () { busy = false; paint(); closeStudio(); pageErr.hidden = true; nativeSubmit(); })
      .catch(function () { busy = false; paint(); onFail(); });
  }
  // המטבע נופל רק אחרי שהחריטה נכנסה לסל. בלי תלת־ממד, או כשהמכשיר מבקש פחות תנועה, ממשיכים ישר לסל
  function finale() {
    if (!view || !ui || !ui.root.isConnected) return;
    return new Promise(function (ok) {
      var root = ui.root, over = false, t = setTimeout(end, 5000);
      function end() { if (over) return; over = true; clearTimeout(t); root.removeEventListener('pointerdown', end); root.classList.remove('is-done'); ui.ready.classList.remove('is-on'); ui.ready.textContent = ''; view.stopCoin(); ok(); }
      if (!view.coin(function () { ui.ready.textContent = T.ready; ui.ready.classList.add('is-on'); }, end)) return end();
      root.classList.add('is-done'); root.addEventListener('pointerdown', end);
    });
  }
  function addToCart() { ui.err.textContent = ''; run(function () { ui.err.textContent = T.fail; }); }
  document.addEventListener('submit', function (e) {
    if (pass || e.target !== findForm()) return;
    if (!Object.keys(props()).length) return;
    e.preventDefault(); e.stopImmediatePropagation(); readPage(); clampAll();
    run(function () { pageErr.textContent = T.fail; pageErr.hidden = false; });
  }, true);

  /* ---------- תלת־ממד ---------- */
  var view = null, running = false, loading3d = false;
  var LIB = 'https://cdn.jsdelivr.net/npm/';
  var SRI = { 'three.min.js': 'vV17nr/rMaJqmeZkFUzXLpHdQ+ME5QHKdydaqqN+3Ga39RJlNrTatJxHwGV4ml2C', 'OrbitControls.js': 'I0DMsfimAPIqWT8lF+oA997gRgdUi3jhidoTq3fN0zmn35smXZukD01FLnsPRU9i', 'GLTFLoader.js': 'FassWWYNEPQsuRQm+59KIMcDetEc30bNyE9yfx16Ok8lvoowyH81LtrPmLWltJMh', 'meshopt_decoder.js': 'TPAgPZGr95tHrsYSbBpmW3nX83vGmHcwBVL5bjT4E5dMNBBWwMUk2jNciqZS6yT3' };
  function script(src) { return new Promise(function (ok, no) { var s = el('script'); s.crossOrigin = 'anonymous'; s.integrity = 'sha384-' + SRI[src.split('/').pop()]; s.src = src; s.onload = ok; s.onerror = no; document.head.appendChild(s); }); }
  function load3d() {
    if (view || loading3d) return; loading3d = true;
    var font = new FontFace('TikunCarve', 'url(' + (C.font || CDN + 'TaameyFrankCLM-Medium.ttf?v=1786257009') + ')').load().then(function (f) { document.fonts.add(f); if (view) view.redraw(); }).catch(function () {});
    [LIB + 'three@0.147.0/build/three.min.js', LIB + 'three@0.147.0/examples/js/controls/OrbitControls.js', LIB + 'three@0.147.0/examples/js/loaders/GLTFLoader.js', LIB + 'meshoptimizer@0.18.1/meshopt_decoder.js']
      .reduce(function (p, s) { return p.then(function () { return script(s); }); }, Promise.resolve())
      .then(function () { return font; }).then(init3d)
      .catch(function () { loading3d = false; ui.load.textContent = T.err3d; if (A && A.auto) A.auto(null, []); });
  }
  function init3d() {
    var THREE = window.THREE, cv = ui.cv, FOV = 30, reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
    var R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
    R.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); R.outputEncoding = THREE.sRGBEncoding; R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
    var scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV, 1, 5, 4000), ctl = new THREE.OrbitControls(cam, cv);
    ctl.enableDamping = true; ctl.dampingFactor = 0.08; ctl.enablePan = false; ctl.maxPolarAngle = Math.PI * 0.5; ctl.minDistance = 110; ctl.maxDistance = 1400; ctl.autoRotateSpeed = 1;
    // חדר תאורה מלאכותי: משטחים רחבים ורכים, כדי שהמתכת תיראה כמתכת ולא ככתם אור
    var env = new THREE.Scene(); env.background = new THREE.Color(0x2c3040);
    function softbox(x, y, z, w, h, i, hex) { var m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(hex).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); }
    softbox(0, 9, 2, 14, 10, 3.2, 0xffffff); softbox(-9, 3, 6, 6, 10, 3.4, 0xfff1dc); softbox(9, 2, 5, 5, 10, 2.1, 0xeaf0ff); softbox(0, 1, 11, 9, 5, 1.1, 0xfff6ea); softbox(-5, 4, -10, 7, 9, 2.8, 0xfff1dc); softbox(6, 3, -10, 6, 9, 2.2, 0xeaf0ff); softbox(0, -8, 0, 16, 16, 0.35, 0xc9b59b);
    var pm = new THREE.PMREMGenerator(R); scene.environment = pm.fromScene(env, 0.03).texture;
    var key = new THREE.DirectionalLight(0xfff3df, 0.9); scene.add(key); scene.add(key.target);

    function col(m, hex) { m.color.setHex(hex).convertSRGBToLinear(); }
    var metal = new THREE.MeshStandardMaterial({ flatShading: true, side: THREE.DoubleSide }), wood = new THREE.MeshStandardMaterial({ flatShading: true, metalness: 0, roughness: 0.62, envMapIntensity: 0.75, side: THREE.DoubleSide }), dark = new THREE.MeshBasicMaterial({ color: 0x0d0805, side: THREE.DoubleSide });
    col(wood, baseColor());
    var box = new THREE.Group(), ready3d = false; scene.add(box);
    var loader = new THREE.GLTFLoader(); loader.setMeshoptDecoder(window.MeshoptDecoder);
    loader.load(C.glb, function (g) {
      g.scene.traverse(function (o) { if (!o.isMesh) return; var n = o.name + '|' + (o.parent ? o.parent.name : ''); o.material = /Occluder/.test(n) ? dark : /BasePlinth|TopInner|WM/.test(n) ? wood : metal; });
      box.add(g.scene); ready3d = true; ui.load.style.display = 'none';
      if (A && A.auto) setTimeout(function () { redraw(); A.auto(design(), shots()); }, 0); // רק תמונות, בלי עריכה
    }, undefined, function () { ui.load.textContent = T.err3d; if (A && A.auto) A.auto(null, []); });

    // משטחי הכיתוב
    function decal(L, w, h) { var c = document.createElement('canvas'), m = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), q = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); q.position.set(L.pos[0], L.pos[1], L.pos[2]); q.rotation.y = L.rotY; q.visible = false; box.add(q); return { c: c, x: c.getContext('2d'), m: m, q: q, w: w, h: h, key: '' }; }
    var D = P.locs.map(function (L) { return decal(L, L.w, L.h); }), F = decal(P.locs[0], P.fixed.w, P.fixed.h);
    var rgb = function (h) { return [h >> 16 & 255, h >> 8 & 255, h & 255]; };
    function draw(d, text, surface, sc, mode, ghost) {
      var key = [text, surface, sc, mode, ghost].join('~'); if (d.key === key) return; d.key = key;
      var W = 2048, H = Math.round(W * d.h / d.w), x = d.x; d.c.width = W; d.c.height = H;
      var lines = text.split('\n').map(function (l) { return l.trim(); }).filter(Boolean);
      if (ghost) { x.strokeStyle = 'rgba(251,246,233,.85)'; x.lineWidth = W * 0.6 / d.w; x.setLineDash([W * 2.4 / d.w, W * 1.8 / d.w]); var e = x.lineWidth; x.strokeRect(e, e, W - 2 * e, H - 2 * e); lines = [T.yours]; }
      x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.direction = /[֐-׿]/.test(text || T.yours) ? 'rtl' : 'ltr';
      var lh = H / lines.length, s = rgb(surface);
      lines.forEach(function (ln, i) {
        var fs = lh * (ghost ? 0.5 : 0.96); x.font = fs + 'px TikunCarve, Georgia, serif';
        var b = x.measureText(ln), ih = b.actualBoundingBoxAscent + b.actualBoundingBoxDescent;
        fs *= Math.min(1, lh * (ghost ? (d.h > 40 ? 0.14 : 0.5) : lines.length > 1 ? 0.8 : 0.84) / ih, W * 0.95 / b.width) * (sc / 100); x.font = fs + 'px TikunCarve, Georgia, serif';
        b = x.measureText(ln); var y = lh * (i + 0.5) + (b.actualBoundingBoxAscent - b.actualBoundingBoxDescent) / 2, o = Math.max(1.5, fs * 0.028);
        function put(c, dx, dy) { x.fillStyle = c; x.fillText(ln, W / 2 + dx, y + dy); }
        if (ghost) return put('rgba(251,246,233,.9)', 0, 0);
        if (mode === 'clear') { put('rgba(0,0,0,.6)', 0, o); return put('#fff3d6', 0, 0); }
        put('rgba(' + s.map(function (v) { return Math.min(255, Math.round(v * 1.35 + (s[0] < 40 ? 105 : 55))); }) + ',.75)', 0, o);
        put('rgb(' + s.map(function (v) { return Math.round(v * (s[0] < 40 ? 0 : 0.26)); }) + ')', 0, 0);
      });
      if (d.m.map) d.m.map.dispose();
      var t = new THREE.CanvasTexture(d.c); t.encoding = THREE.sRGBEncoding; t.anisotropy = R.capabilities.getMaxAnisotropy(); d.m.map = t; d.m.needsUpdate = true;
    }
    function redraw() {
      var M = metalOf(S.color); col(metal, M.c); metal.metalness = M.m; metal.roughness = M.r; col(wood, baseColor());
      D.forEach(function (d, i) {
        var ghost = !has(i) && S.active === i && (i > 0 || S.front === 'own');
        d.q.visible = has(i) || ghost;
        if (d.q.visible) draw(d, has(i) ? wrapped(i) : '', i < 3 ? baseColor() : M.c, S.scale[i], S.mode, ghost);
      });
      var f = fixedText(); F.q.visible = !!f && !D[0].q.visible; if (F.q.visible) draw(F, f, baseColor(), 100, S.mode, false);
    }
    var anim = null, cur = null;
    function pose(i) {
      var L = typeof i === 'object' ? i : i >= 0 ? P.locs[i] : P.home, d = new THREE.Vector3(L.dir[0], L.dir[1], L.dir[2]).normalize(), k = 2 * Math.tan(FOV * Math.PI / 360), a = cam.aspect;
      var dist = Math.max((L.vh || L.h) / k, (L.vw || L.w) / (k * a)), t = new THREE.Vector3(L.tgt[0], L.tgt[1], L.tgt[2]);
      return { p: t.clone().addScaledVector(d, dist), t: t };
    }
    function fly(i) {
      cur = i; var to = pose(i); ctl.autoRotate = false;
      if (reduce) { cam.position.copy(to.p); ctl.target.copy(to.t); return; }
      // מסלול סביב הקופה ולא דרכה
      var s0 = new THREE.Spherical().setFromVector3(cam.position.clone().sub(ctl.target)), s1 = new THREE.Spherical().setFromVector3(to.p.clone().sub(to.t)), dt = s1.theta - s0.theta;
      dt = ((dt + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
      anim = { t0: performance.now(), s0: s0, s1: s1, dt: dt, g0: ctl.target.clone(), g1: to.t };
    }
    var down = null;
    cv.addEventListener('pointerdown', function (e) { anim = null; ctl.autoRotate = false; down = [e.clientX, e.clientY]; ui.drag.style.opacity = 0; });
    cv.addEventListener('wheel', function () { anim = null; }, { passive: true });
    cv.addEventListener('pointerup', function (e) { // לחיצה על אזור במודל פותחת אותו בעריכה
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
      var r = cv.getBoundingClientRect(), rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), cam);
      for (var i = 0; i < D.length; i++) { var m = D[i].q; m.updateMatrixWorld(); var h = []; m.raycast(rc, h); if (h.length) { select(i); return; } }
    });
    var W0 = 0, H0 = 0, on = false;
    function size() { var w = cv.clientWidth, h = cv.clientHeight; if (!w || !h || (w === W0 && h === H0)) return; W0 = w; H0 = h; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); if (cur !== null && !anim && !fin) { var q = pose(cur); cam.position.copy(q.p); ctl.target.copy(q.t); } }
    function tick() {
      if (!running) { on = false; return; }
      requestAnimationFrame(tick); size();
      if (anim) {
        var u = Math.min(1, (performance.now() - anim.t0) / 900), k = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
        var s = new THREE.Spherical(anim.s0.radius + (anim.s1.radius - anim.s0.radius) * k, anim.s0.phi + (anim.s1.phi - anim.s0.phi) * k, anim.s0.theta + anim.dt * k);
        ctl.target.lerpVectors(anim.g0, anim.g1, k); cam.position.setFromSpherical(s).add(ctl.target); if (u === 1) anim = null;
      }
      if (fin) stepCoin(); else ctl.update();
      key.position.copy(cam.position).add(new THREE.Vector3(-80, 160, 0)); R.render(scene, cam);
    }
    /* המטבע: עולה, מסתחרר, נופל, נוקש בשפת החריץ ונבלע. הקופה מגיבה במשקל, ומהחריץ יוצא אור */
    var fin = null, SL = P.slot, glow = new THREE.PointLight(0xffd28a, 0, 170, 1.2); glow.position.set(SL.pos[0], SL.pos[1] + 26, SL.pos[2]); scene.add(glow);
    var coin = null, sparks = null, N = 34;
    function makeCoin() {
      function face(bump) {
        var c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = 512;
        x.fillStyle = bump ? '#777' : '#fff'; x.fillRect(0, 0, 512, 512); x.translate(256, 256);
        var ink = bump ? '#fff' : '#8f8678'; x.strokeStyle = ink; x.fillStyle = ink;
        x.lineWidth = 16; x.beginPath(); x.arc(0, 0, 240, 0, 7); x.stroke();
        for (var i = 0; i < 48; i++) { x.beginPath(); x.arc(Math.cos(i * Math.PI / 24) * 212, Math.sin(i * Math.PI / 24) * 212, 6, 0, 7); x.fill(); }
        x.font = '150px TikunCarve, Georgia, serif'; x.textAlign = 'center'; x.direction = 'rtl'; x.fillText('צדקה', 0, 48);
        var t = new THREE.CanvasTexture(c); t.anisotropy = 8; if (!bump) t.encoding = THREE.sRGBEncoding; return t;
      }
      var rim = new THREE.MeshStandardMaterial({ metalness: 1, roughness: 0.3 }), cap = new THREE.MeshStandardMaterial({ metalness: 1, roughness: 0.26, map: face(false), bumpMap: face(true), bumpScale: 0.5 });
      var m = new THREE.Mesh(new THREE.CylinderGeometry(SL.d / 2, SL.d / 2, SL.t, 72), [rim, cap, cap]); m.geometry.rotateY(Math.PI / 2); m.geometry.rotateX(Math.PI / 2);
      coin = new THREE.Group(); coin.add(m); coin.rim = rim; coin.cap = cap; coin.visible = false; scene.add(coin);
      var dot = document.createElement('canvas'), y = dot.getContext('2d'), gr = y.createRadialGradient(32, 32, 0, 32, 32, 32); dot.width = dot.height = 64;
      gr.addColorStop(0, 'rgba(255,244,214,1)'); gr.addColorStop(0.35, 'rgba(255,205,120,.75)'); gr.addColorStop(1, 'rgba(255,180,80,0)'); y.fillStyle = gr; y.fillRect(0, 0, 64, 64);
      var geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
      sparks = new THREE.Points(geo, new THREE.PointsMaterial({ size: 13, map: (coin.dot = new THREE.CanvasTexture(dot)), transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, toneMapped: false })); sparks.frustumCulled = false; sparks.visible = false; scene.add(sparks);
      coin.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: coin.dot, transparent: true, depthWrite: false, depthTest: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, toneMapped: false })); coin.halo.scale.set(SL.d * 2.6, SL.d * 1.5, 1); coin.halo.position.set(SL.pos[0], SL.pos[1] + 4, SL.pos[2]); coin.halo.visible = false; scene.add(coin.halo);
    }
    var UP = 0.62, HIT = 1.5, HOP = 0.2, IN = HIT + HOP, GONE = IN + 0.26, END = 3.15;
    function stepCoin() {
      var t = (performance.now() - fin.t0) / 1000, q = pose(SL.view), k = Math.min(1, t / 0.95), x0 = SL.pos[0], rest = SL.pos[1] + SL.d / 2, z0 = SL.pos[2];
      k = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      var s1 = new THREE.Spherical().setFromVector3(q.p.clone().sub(q.t)), dt = ((s1.theta - fin.s0.theta + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
      ctl.target.lerpVectors(fin.g0, q.t, k);
      cam.position.setFromSpherical(new THREE.Spherical(fin.s0.radius + (s1.radius - fin.s0.radius) * k, fin.s0.phi + (s1.phi - fin.s0.phi) * k, fin.s0.theta + dt * k)).add(ctl.target);
      // מיקום המטבע
      var y, u, top = 62; coin.visible = t > 0.3 && t < GONE;
      if (t < HIT) {
        u = Math.max(0, (t - 0.3) / (HIT - 0.3)); var a = (UP - 0.3) / (HIT - 0.3);
        y = u < a ? top - 16 * Math.pow(1 - u / a, 2) : top * (1 - Math.pow((u - a) / (1 - a), 2));
        coin.rotation.set(-Math.PI * 6 * Math.pow(1 - u, 1.15), 0, 0); coin.scale.setScalar(Math.min(1, 0.2 + (t - 0.3) / 0.22));
      } else if (t < IN) { u = (t - HIT) / HOP; y = 5.5 * 4 * u * (1 - u); coin.rotation.set(0, 0, 0.22 * Math.sin(u * Math.PI)); coin.scale.setScalar(1); }
      else { u = (t - IN) / (GONE - IN); y = -(SL.d + 4) * u * u; coin.rotation.set(0, 0, 0); }
      coin.position.set(x0, rest + y, z0);
      // הקופה שוקעת קצת וחוזרת, נקישה קלה ואחריה הנחיתה
      var h = 0, e; if (t > HIT) { e = t - HIT; h -= 0.004 * Math.exp(-e * 16) * Math.cos(e * 60); } if (t > GONE) { e = t - GONE; h -= 0.022 * Math.exp(-e * 7.5) * Math.sin(e * 30); }
      box.scale.set(1 - h * 0.5, 1 + h, 1 - h * 0.5); box.position.y = -h * fin.floor;
      e = t - GONE; coin.halo.visible = e > 0; coin.halo.material.opacity = e > 0 ? 0.95 * Math.min(1, e / 0.07) * Math.exp(-e * 3.4) : 0;
      glow.intensity = e > 0 ? 1.5 * Math.min(1, e / 0.07) * Math.exp(-e * 2.6) : 0;
      sparks.visible = e > 0 && e < 1.4;
      if (sparks.visible) { var A = sparks.geometry.attributes.position; fin.v.forEach(function (v, i) { A.setXYZ(i, x0 + v[0] * 0.25 + v[0] * e, SL.pos[1] + 1 + v[1] * e - 62 * e * e, z0 + v[2] * e); }); A.needsUpdate = true; sparks.material.opacity = Math.max(0, 1 - e / 1.25); }
      cam.lookAt(ctl.target);
      if (e > 0.12 && !fin.said) { fin.said = true; fin.say(); if (navigator.vibrate) try { navigator.vibrate(18); } catch (_) {} }
      if (t > END) { var done = fin.done; done(); }
    }
    function startCoin(say, done) {
      if (reduce || !ready3d) return false;
      if (!coin) makeCoin();
      var silver = metalOf(S.color) === METALS.silver; [coin.rim, coin.cap].forEach(function (m) { col(m, silver ? 0xe0aa48 : 0xdfe3e8); }); // גוון שבולט על הקופה
      S.mode = 'real'; anim = null; ctl.autoRotate = false; var act = S.active; S.active = -1; redraw(); S.active = act;
      var v = []; for (var i = 0; i < N; i++) { var an = Math.random() * 6.283, sp = 8 + Math.random() * 30; v.push([Math.cos(an) * sp * 1.3, 42 + Math.random() * 52, Math.sin(an) * sp]); }
      fin = { t0: performance.now(), s0: new THREE.Spherical().setFromVector3(cam.position.clone().sub(ctl.target)), g0: ctl.target.clone(), floor: new THREE.Box3().setFromObject(box).min.y, v: v, say: say, done: done, said: false };
      return true;
    }
    function stopCoin() { fin = null; if (!coin) return; coin.visible = sparks.visible = coin.halo.visible = false; glow.intensity = 0; box.scale.set(1, 1, 1); box.position.y = 0; }
    // תמונה קטנה של העיצוב מזווית הפתיחה, לרשימת העיצובים
    function shot() {
      if (!ready3d) return '';
      var p0 = cam.position.clone(), t0 = ctl.target.clone(), a0 = cam.aspect, act = S.active, h = pose(-1), out = document.createElement('canvas'), x = out.getContext('2d'), k = 2 * Math.tan(FOV * Math.PI / 360);
      var Z = (A && A.shotSize) || 360; out.width = out.height = Z; S.active = -1; redraw(); S.active = act;
      var need = Math.max(P.home.w, P.home.h) / k, side = Math.min(cv.width, cv.height);
      cam.position.copy(h.t).addScaledVector(h.p.clone().sub(h.t).normalize(), need * cv.height / side); cam.lookAt(h.t); R.render(scene, cam);
      x.fillStyle = '#26325a'; x.fillRect(0, 0, Z, Z); x.drawImage(cv, (cv.width - side) / 2, (cv.height - side) / 2, side, side, 0, 0, Z, Z);
      cam.position.copy(p0); cam.aspect = a0; ctl.target.copy(t0); cam.lookAt(t0); redraw(); R.render(scene, cam);
      return out.toDataURL('image/jpeg', 0.82);
    }
    // תמונות גדולות ללקוח: הקופה כולה, תקריב לכל מקום שיש בו כיתוב, ותמונה אחת לכל הגב
    function isBack(i) { return i >= 0 && P.locs[i].dir[2] === -1; }
    function shots() {
      if (!ready3d || fin) return [];
      var Z = 1200, p0 = cam.position.clone(), t0 = ctl.target.clone(), a0 = cam.aspect, r0 = R.getPixelRatio(), act = S.active, mode = S.mode, out = [];
      var list = [-1].concat(filled()); if (!has(0) && fixedText()) list.splice(1, 0, 0);
      var back = list.filter(isBack); list = list.filter(function (i) { return !isBack(i) || i === back[0]; });
      S.active = -1; S.mode = 'real'; redraw(); R.setPixelRatio(1); R.setSize(Z, Z, false); cam.aspect = 1; cam.updateProjectionMatrix();
      list.forEach(function (i) {
        var all = isBack(i), q = pose(all ? { dir: [0, 0.08, -1], tgt: P.home.tgt, vw: P.home.vw, vh: P.home.vh, w: P.home.w, h: P.home.h } : i), c = document.createElement('canvas'), x = c.getContext('2d'); c.width = c.height = Z;
        cam.position.copy(q.p); cam.lookAt(q.t); key.position.copy(q.p).add(new THREE.Vector3(-80, 160, 0)); R.render(scene, cam);
        x.fillStyle = '#26325a'; x.fillRect(0, 0, Z, Z); x.drawImage(cv, 0, 0, Z, Z);
        out.push({ label: i < 0 ? C.title : all ? (RTL ? 'גב הקופה' : 'Back') : LOC_UI[i], text: i < 0 ? '' : all ? back.map(wrapped).join('\n') : has(i) ? wrapped(i) : fixedText(), url: c.toDataURL('image/jpeg', 0.88) });
      });
      S.active = act; S.mode = mode; R.setPixelRatio(r0); R.setSize(W0, H0, false); cam.aspect = a0; cam.updateProjectionMatrix();
      cam.position.copy(p0); ctl.target.copy(t0); cam.lookAt(t0); redraw(); R.render(scene, cam);
      return out;
    }
    view = { shot: shot, shots: shots, coin: startCoin, stopCoin: stopCoin, redraw: redraw, fly: fly, start: function () { if (!on) { on = true; tick(); } } };
    size(); cur = -1; var h0 = pose(-1); cam.position.copy(h0.p); ctl.target.copy(h0.t);
    redraw(); view.start(); if (S.active >= 0) setTimeout(function () { if (!down && S.active >= 0) fly(S.active); }, 900);
  }

  function start() {
    if (A) return openStudio();
    css(); buildPage(); readPage();
    if (placePage()) paintCta();
    setInterval(placePage, 400);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
