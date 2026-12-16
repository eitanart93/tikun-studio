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
  return {
    /** מסרב למאגר ציבורי: בעיצובים יש שמות של לקוחות. */
    async check() {
      const info = await (await call(base)).json();
      if (!info.private) throw new GitHubError('המאגר ציבורי. העיצובים חייבים להישמר במאגר פרטי (Private).', 0);
    },
    /** ההזמנות הפתוחות מהאתר. null כש-TIKUN OS עוד לא כתב אותן. */
    async orders() {
      const res = await call(`${base}/contents/orders.json`, { }, [404]);
      if (res.status === 404) return null;
      const file = await res.json();
      const content = file.content || (await (await call(`${base}/git/blobs/${file.sha}`)).json()).content;
      const data = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(content.replace(/\s/g, '')), (c) => c.charCodeAt(0))));
      return Array.isArray(data.orders) ? data.orders : [];
    },
    /** שליחה חוזרת של אותו עיצוב לא יוצרת עותק: הקובץ כבר קיים. */
    async push({ thumb, sent, error, ...design }) {
      const url = `${base}/contents/designs/${design.id}.json`;
      const body = JSON.stringify({ message: `design ${design.id.slice(0, 8)}`, content: toBase64(`${JSON.stringify(design, null, 1)}\n`) });
      for (let attempt = 0; attempt < 4; attempt += 1) {
        const res = await call(url, { method: 'PUT', body }, [409, 422]);
        if (res.ok) return;
        if (res.status === 422 && (await call(url, {}, [404])).ok) return;
      }
      throw new GitHubError('השליחה לא הושלמה. נסו שוב בעוד רגע.', 409);
    },
  };
}
