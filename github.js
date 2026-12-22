// כל עיצוב הוא קובץ אחד, designs/<id>.json, במאגר פרטי. TIKUN OS קורא משם.
const API = 'https://api.github.com';
export class GitHubError extends Error { constructor(message, status) { super(message); this.he = message; this.status = status; } }

const toBase64 = (text) => {
  let bin = '';
  for (const b of new TextEncoder().encode(text)) bin += String.fromCharCode(b);
  return btoa(bin);
};

export function createClient({ owner, repo, token }, fetchFn = (...a) => fetch(...a)) {
  const base = `${API}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
  async function call(url, init = {}, allow = []) {
    const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 20000);
    let res;
    try {
      res = await fetchFn(url, { ...init, cache: 'no-store', signal: ctl.signal, headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}`, 'X-GitHub-Api-Version': '2022-11-28' } });
    } catch { throw new GitHubError('אין חיבור. העיצוב שמור במכשיר ויישלח כשיהיה.', 0); } finally { clearTimeout(timer); }
    if (res.ok || allow.includes(res.status)) return res;
    throw new GitHubError({
      401: 'המפתח של GitHub לא תקין או שפג תוקפו. צרו מפתח חדש והזינו אותו בהגדרות החיבור.',
      403: 'למפתח אין הרשאת כתיבה למאגר (Contents: Read and write).',
      404: 'המאגר לא נמצא, או שלמפתח אין גישה אליו.',
    }[res.status] ?? `GitHub החזיר שגיאה ${res.status}.`, res.status);
  }
  async function read(url) {
    const res = await call(url, {}, [404]);
    if (res.status === 404) return null;
    const file = await res.json();
    const content = file.content || (await (await call(`${base}/git/blobs/${file.sha}`)).json()).content;
    return { sha: file.sha, data: JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(content.replace(/\s/g, '')), (c) => c.charCodeAt(0)))) };
  }
  // שליחה חוזרת לא יוצרת עותק: הקובץ כבר קיים
  async function create(path, message, data) {
    const url = `${base}/contents/${path}`, body = JSON.stringify({ message, content: toBase64(`${JSON.stringify(data, null, 1)}\n`) });
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const res = await call(url, { method: 'PUT', body }, [409, 422]);
      if (res.ok) return;
      if (res.status === 422 && (await call(url, {}, [404])).ok) return;
    }
    throw new GitHubError('השליחה לא הושלמה. נסו שוב בעוד רגע.', 409);
  }
  return {
    /** מסרב למאגר ציבורי: בעיצובים יש שמות של לקוחות. */
    async check() {
      const info = await (await call(base)).json();
      if (!info.private) throw new GitHubError('המאגר ציבורי. העיצובים חייבים להישמר במאגר פרטי (Private).', 0);
    },
    /** ההזמנות הפתוחות מהאתר. null כש-TIKUN OS עוד לא כתב אותן. */
    async orders() {
      const file = await read(`${base}/contents/orders.json`);
      return file && { ...file.data, orders: Array.isArray(file.data.orders) ? file.data.orders : [] };
    },
    /** מוצרי החנות והלקוחות. */
    async lists() {
      const [c, p] = await Promise.all(['catalog', 'customers'].map((n) => read(`${base}/contents/${n}.json`)));
      return { products: c?.data.products, customers: p?.data.customers, print: c?.data.boxes ? { boxes: c.data.boxes, printers: c.data.printers, direct: c.data.direct || [] } : undefined };
    },
    pushOrder: (order) => create(`intake/${order.id}.json`, `order ${order.id.slice(0, 8)}`, order),
    push: ({ thumb, sent, error, hold, ...design }) => create(`designs/${design.id}.json`, `design ${design.id.slice(0, 8)}`, design),
    pushBrief: (brief) => create(`briefs/${brief.id}.json`, `brief ${brief.id.slice(0, 8)}`, brief),
    /** חשבוניות: צילום, קובץ או החלטה על ספק. המחשב מוחק אותם אחרי שקלט. */
    pushReceipt: (r) => create(`receipts/${r.id}.json`, 'receipt', r),
    invoices: async () => (await read(`${base}/contents/invoices.json`))?.data || null,
    /** בקשה ל-Raspberry Pi: לקרוא את המדפסות, או להשהות, להמשיך ולעצור. */
    control: (c) => create(`control/${c.id}.json`, 'control', c),
    printers: async () => (await read(`${base}/contents/printers.json`))?.data || null,
    /** בקשה למחשב על קופה שנשלחה: קובצי STL, פתיחה בסלייסר או הדפסה ישירה. */
    ask: (a) => create(`asks/${a.id}.json`, 'ask', a),
    done: (id) => read(`${base}/contents/done/${id}.json`),
    /** קובץ שהמחשב העלה, כפי שהוא (עד 100MB). */
    async file(path) {
      const res = await call(`${base}/contents/${path.split('/').map(encodeURIComponent).join('/')}`);
      const info = await res.json();
      const raw = await call(`${base}/git/blobs/${info.sha}`);
      const { content } = await raw.json();
      return { sha: info.sha, bytes: Uint8Array.from(atob(content.replace(/\s/g, '')), (c) => c.charCodeAt(0)) };
    },
    /** מוחק קובץ שנקרא, כדי ששמות לקוחות לא יישארו במאגר. */
    async drop(path, sha) {
      for (let i = 0; i < 5; i += 1) {
        const res = await call(`${base}/contents/${path.split('/').map(encodeURIComponent).join('/')}`, { method: 'DELETE', body: JSON.stringify({ message: 'read', sha }) }, [404, 409]);
        if (res.status !== 409) return;
        await new Promise((ok) => setTimeout(ok, 400 * (i + 1)));
      }
    },
    answer: (id) => read(`${base}/contents/answers/${id}.json`),
    /** המחשב התחיל לקרוא את התיאור. null כל עוד לא. */
    progress: async (id) => (await read(`${base}/contents/progress/${id}.json`))?.data || null,
    // המחשב כותב באותו רגע, ו-GitHub דוחה אחד מהם. מנסים שוב, כדי ששמות לא יישארו במאגר
    async dropAnswer(id, sha) {
      for (let i = 0; i < 5; i += 1) {
        const res = await call(`${base}/contents/answers/${id}.json`, { method: 'DELETE', body: JSON.stringify({ message: `read ${id.slice(0, 8)}`, sha }) }, [404, 409]);
        if (res.status !== 409) return;
        await new Promise((ok) => setTimeout(ok, 400 * (i + 1)));
      }
    },
  };
}
