// צילום מסך מהמכשיר, מוקטן ל-JPEG בבסיס 64. GitHub מחזיר קובץ עד 1MB בקריאה אחת.
const MAX_IMAGE = 900000;
export async function shrink(file) {
  const url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = no; r.readAsDataURL(file); });
  const img = new Image(); await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; });
  for (let edge = 2000; edge >= 500; edge *= 0.8) {
    const k = Math.min(1, edge / Math.max(img.naturalWidth, img.naturalHeight)), c = Object.assign(document.createElement('canvas'), { width: Math.round(img.naturalWidth * k), height: Math.round(img.naturalHeight * k) }), g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    const out = c.toDataURL('image/jpeg', 0.85).split(',')[1];
    if (out && out.length <= MAX_IMAGE) return out;
  }
  throw new Error('size');
}
