/* New Year Wish 2027: Cloudflare Worker
 * Serves the static site from /public and, for the home page only:
 *  - makes the share-preview tags absolute (WhatsApp/Facebook need full URLs)
 *  - puts the sender's name in the preview title when the link has ?n=Name
 *  - answers /sitemap.xml for the current domain
 * Everything else (the animations) runs in the visitor's browser. */

/* Same order as the MSG list in public/index.html (link parameter w=0,1,2...) */
const MSG = [
  {
    "text": "May {Y} bring you good health, endless happiness and big success. Have a wonderful year!",
    "share": "🎆 {n} sent you a New Year {Y} surprise! 🎁 Tap to open:"
  },
  {
    "text": "May every day of {Y} be full of love, laughter and sweet moments with the people you love.",
    "share": "🎆 {n} sent you a New Year {Y} surprise! 🎁 Tap to open:"
  },
  {
    "text": "Naya saal aap ke liye dher saari khushiyan, achi sehat aur kamyabi laaye. Happy New Year {Y}!",
    "share": "🎆 {n} ne aap ke liye New Year {Y} ka surprise bheja hai! 🎁 Kholne ke liye yahan tap karein:"
  },
  {
    "text": "نیا سال آپ کے لیے ڈھیر ساری خوشیاں، اچھی صحت اور کامیابیاں لائے۔ آپ کو نیا سال {Y} مبارک ہو!",
    "share": "🎆 {n} نے آپ کے لیے نئے سال {Y} کا سرپرائز بھیجا ہے! 🎁 کھولنے کے لیے یہاں ٹیپ کریں:"
  },
  {
    "text": "नया साल आपके लिए ढेर सारी खुशियाँ, अच्छी सेहत और सफलता लाए। आपको नया साल {Y} मुबारक हो!",
    "share": "🎆 {n} ने आपके लिए नए साल {Y} का सरप्राइज़ भेजा है! 🎁 खोलने के लिए यहाँ टैप करें:"
  },
  {
    "text": "Que el {Y} te traiga salud, amor y mucho éxito. ¡Feliz Año Nuevo!",
    "share": "🎆 ¡{n} te envió una sorpresa de Año Nuevo {Y}! 🎁 Toca para abrir:"
  },
  {
    "text": "كل عام وأنت بخير! أتمنى أن يحمل لك عام {Y} السعادة والصحة والنجاح.",
    "share": "🎆 {n} أرسل لك مفاجأة العام الجديد {Y}! 🎁 اضغط لفتحها:"
  },
  {
    "text": "নতুন বছর {Y} আপনার জীবনে নিয়ে আসুক অনেক সুখ, সুস্বাস্থ্য আর সাফল্য। শুভ নববর্ষ!",
    "share": "🎆 {n} আপনার জন্য নতুন বছর {Y} এর একটি সারপ্রাইজ পাঠিয়েছে! 🎁 খুলতে এখানে ট্যাপ করুন:"
  },
  {
    "text": "নতুন বছর {Y}-এর প্রতিটি দিন ভরে উঠুক ভালোবাসা, হাসি আর প্রিয় মানুষের সঙ্গে সুন্দর মুহূর্তে।",
    "share": "🎆 {n} আপনার জন্য নতুন বছর {Y} এর একটি সারপ্রাইজ পাঠিয়েছে! 🎁 খুলতে এখানে ট্যাপ করুন:"
  },
  {
    "text": "বন্ধু, নতুন বছর {Y} হোক আমাদের আড্ডা, হাসি আর স্বপ্ন পূরণের বছর। শুভ নববর্ষ!",
    "share": "🎆 {n} তোর জন্য নতুন বছর {Y} এর একটা সারপ্রাইজ পাঠিয়েছে! 🎁 খুলতে এখানে ট্যাপ কর:"
  },
  {
    "text": "Naya saal {Y} aapke liye khushiyan, achhi sehat aur bahut saari success lekar aaye. Happy New Year!",
    "share": "🎆 {n} ne aapke liye New Year {Y} ka surprise bheja hai! 🎁 Kholne ke liye tap karein:"
  }
];

const YEAR = 2027;

function cleanName(s) {
  s = String(s || '').replace(/[\u0000-\u001f<>"'`\\{}]/g, '').replace(/\s+/g, ' ').trim();
  return Array.from(s).slice(0, 32).join('');
}
function fill(t, name) { return t.replace(/\{Y\}/g, YEAR).replace(/\{n\}/g, () => name); }

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/sitemap.xml') {
      const o = url.origin, d = new Date().toISOString().slice(0, 10);
      const urls = ['/', '/about', '/privacy'].map((p) => `<url><loc>${o}${p}</loc><lastmod>${d}</lastmod></url>`).join('');
      return new Response(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`,
        { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
    }

    if (url.pathname !== '/') return env.ASSETS.fetch(request);

    const asset = await env.ASSETS.fetch(new Request(url.origin + '/', { headers: request.headers }));
    if (!asset.ok) return asset;

    const name = cleanName(url.searchParams.get('n'));
    const wi = parseInt(url.searchParams.get('w'), 10);
    const m = MSG[wi >= 0 && wi < MSG.length ? wi : 0];
    const personal = name.length > 0;

    let title = null, desc = null;
    if (personal) {
      title = fill(m.share, name).replace(/\s*[:：]\s*$/, '');
      desc = fill(m.text, name);
    }
    const set = (attr) => ({
      element(el) {
        if (attr === 'image') el.setAttribute('content', url.origin + '/og-image.jpg');
        else if (attr === 'url') el.setAttribute('content', url.origin + '/');
        else if (attr === 'title' && title) el.setAttribute('content', title);
        else if (attr === 'desc' && desc) el.setAttribute('content', desc);
      },
    });

    let rw = new HTMLRewriter()
      .on('link[rel="canonical"]', { element(el) { el.setAttribute('href', url.origin + '/'); } })
      .on('meta[property="og:image"]', set('image'))
      .on('meta[property="og:url"]', set('url'))
      .on('meta[property="og:title"]', set('title'))
      .on('meta[property="og:description"]', set('desc'))
      .on('meta[name="description"]', set('desc'));
    if (personal) {
      /* personal links are not separate pages: keep them out of search results */
      rw = rw.on('head', { element(el) { el.append('<meta name="robots" content="noindex,follow">', { html: true }); } })
        .on('title', { element(el) { el.setInnerContent(title); } });
    }

    const res = rw.transform(asset);
    const out = new Response(res.body, res);
    out.headers.set('cache-control', 'public, max-age=300');
    return out;
  },
};
