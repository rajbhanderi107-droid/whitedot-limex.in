// Draws the weekly social post image for each case study:
// public/social/<index>-<slug>.jpg (1080x1350, JPEG so Instagram accepts it),
// plus public/social/stories/<index>-<slug>.jpg, the same card padded to 1080x1920.
//
//   npm run social:render            only the case studies with no image yet
//   npm run social:render -- --all   redo every one
//   npm run social:render -- bobbin  just the named slugs
//
// Everything on the card comes from products.json and specs.json. A case study
// is skipped when its blend has no stated LIMEX percentage, because the card's
// headline number would have nothing verified to show.
// Set CHROME_PATH to use an installed Chrome instead of Playwright's download.
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';
import { chromium } from 'playwright';
import sharp from 'sharp';

const pub = resolve('public'), outDir = resolve(pub, 'social');
const PHONE = ['+91', '98798 11180'];
const json = (f) => JSON.parse(readFileSync(resolve(pub, 'case-study/data', f), 'utf8')).products;
const specs = json('specs.json');
const short = (s) => String(s || '').replace(/ ?Homo-Polymer/g, '').trim();
export const posts = json('products.json')
  .filter((p) => p.status === 'live')
  .map((p) => {
    const f = specs[p.id] || {};
    const pct = /^(\d{1,2})% LIMEX/.exec(f.mixRatio || '');
    // "40% LIMEX PE78-02M + 60% PP" -> [{pct:40,label:'LIMEX',grade:'PE78-02M'},{pct:60,label:'PP',grade:''}]
    const parts = short(f.mixRatio).split(/\s*\+\s*/).map((x) => {
      const m = /^(\d{1,3})%\s+(.+)$/.exec(x);
      if (!m) return null;
      const isLimex = /^LIMEX/i.test(m[2]);
      const label = isLimex ? 'LIMEX' : m[2].replace(/^balance$/i, 'Other materials');
      return { pct: Number(m[1]), label, grade: isLimex ? m[2].replace(/^LIMEX\s*/i, '') : '' };
    });
    const whole = parts.length >= 2 && parts.every(Boolean) && parts.reduce((t, x) => t + x.pct, 0) === 100;
    // The process is shown only when the site records it; the card never guesses one.
    return pct && whole && f.application
      ? { n: p.index, slug: p.slug, name: p.name, parts, proc: f.moulding || '', use: f.application }
      : null;
  })
  .filter(Boolean);

const args = process.argv.slice(2), all = args.includes('--all'), named = args.filter((a) => !a.startsWith('--'));
mkdirSync(outDir, { recursive: true });
const have = new Set(readdirSync(outDir));
const todo = posts.filter((p) => (named.length ? named.includes(p.slug) : all || !have.has(`${p.n}-${p.slug}.jpg`)));
console.log(`[social:render] ${posts.length} case studies qualify, ${todo.length} to draw`);

const T = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml' };
const srv = createServer((q, r) => {
  const p = resolve(pub, '.' + decodeURIComponent(new URL(q.url, 'http://x').pathname));
  let body = null;
  if (p.startsWith(pub + sep)) { try { body = readFileSync(p); } catch { body = null; } }
  if (!body) return r.writeHead(404).end();
  r.writeHead(200, { 'content-type': T[extname(p)] || 'application/octet-stream' }); r.end(body);
});
await new Promise((d) => srv.listen(0, '127.0.0.1', d));
const base = `http://127.0.0.1:${srv.address().port}`;
const uri = (f) => 'data:image/png;base64,' + readFileSync(f).toString('base64');
const logo = readFileSync(resolve(pub, 'assets/whitedot-logo-enhanced.svg'), 'utf8').replace(/<\?xml[^>]*>/, '');
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

/** The product's 3D model as a transparent PNG, taken from its real case-study page. */
async function shotOf(slug) {
    const pg = await b.newPage({ viewport: { width: 1400, height: 1400 }, deviceScaleFactor: 2 });
  await pg.route(/googletagmanager|google-analytics|fonts\.g/, r => r.abort());
  await pg.goto(`${base}/case-study/product.html?p=${slug}`, { waitUntil: 'domcontentloaded' });
  const mv = pg.locator('model-viewer').first(); await mv.waitFor({ state: 'attached', timeout: 20000 });
  await mv.evaluate(el => new Promise((d, f) => { el.removeAttribute('auto-rotate'); if (el.loaded) return d(); el.addEventListener('load', () => d(), { once: true }); setTimeout(() => f(new Error('timeout')), 60000); }));
  await pg.addStyleTag({ content: `html,body{background:transparent!important;animation:none!important}body *{visibility:hidden!important}model-viewer{visibility:visible!important;background:transparent!important;opacity:1!important}` });
  await mv.evaluate(async el => { const [t, p] = (el.getAttribute('camera-orbit') || '0deg 76deg').split(/\s+/); el.setAttribute('max-camera-orbit', 'auto auto 400%'); el.setAttribute('camera-orbit', `${t} ${p} 150%`); el.setAttribute('shadow-intensity', '0'); await el.updateComplete; el.jumpCameraToGoal?.(); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); });
  await pg.waitForTimeout(1500);
  const box = await mv.evaluate(el => { el.scrollIntoView({ block: 'center' }); const r = el.getBoundingClientRect(); return { x: Math.max(0, r.x), y: Math.max(0, r.y), width: Math.min(r.width, 1400 - Math.max(0, r.x)), height: Math.min(r.height, 1400 - Math.max(0, r.y)) }; });
  const s = await sharp(await pg.screenshot({ omitBackground: true, type: 'png', clip: box })).trim().png().toBuffer(); await pg.close(); return s;
}

// The four "Why additive masterbatch" facts. Each is a claim the site already makes
// (src/god-wd/god-wd-data.ts, LimexDetail.tsx), in the same qualified wording.
const ic = (d) => `<svg viewBox="0 0 34 34"><circle cx="17" cy="17" r="16" fill="none" stroke="#3f8f63" stroke-width="1.5"/><path d="${d}" fill="none" stroke="#3f8f63" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const facts = (p) => [
  [ic('M10 22l4-8 4 5 3-4 3 7z'), 'Limestone-based', 'Calcium carbonate based additive masterbatch'],
  [ic('M10 17h14M19 12l5 5-5 5'), 'Uses your existing line', `Processes like plastic once blended${p.parts.some((x) => x.label === 'PP') ? ' with PP' : ''}`],
  [ic('M11 23V17M17 23V11M23 23v-9'), 'Up to 80% loading', 'In selected grades, confirmed by trial'],
  [ic('M11 17.5l4 4 8-9'), 'Backed by data', 'Material data to support EPR claims'],
];
/** The same card on a 1080x1920 story canvas: padded, never cropped, so Instagram shows all of it. */
export const story = async (card) => {
  const top = await sharp({ create: { width: 1080, height: 285, channels: 3, background: '#f7f6f2' } }).png().toBuffer();
  return sharp({ create: { width: 1080, height: 1920, channels: 3, background: '#3a3d3c' } })
    .composite([{ input: top, top: 0, left: 0 }, { input: await sharp(card).resize(1080, 1350).toBuffer(), top: 285, left: 0 }])
    .jpeg({ quality: 90, mozjpeg: true }).toBuffer();
};
mkdirSync(resolve(outDir, 'stories'), { recursive: true });
const failed = [];
for (const p of todo) {
  try {
    const img = 'data:image/png;base64,' + (await shotOf(p.slug)).toString('base64');
    const L = p.parts.find((x) => x.label === 'LIMEX'), rest = p.parts.filter((x) => x !== L);
    const html = `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0;padding:0}
body{width:1080px;height:1350px;font-family:Inter,sans-serif;position:relative;overflow:hidden;color:#1f2321;
 background:radial-gradient(900px 700px at 78% 30%,#ffffff 0%,#f3f1ec 55%,#e9e6df 100%)}
.d{font-family:"Inter Display",Inter}
.grain{position:absolute;inset:0;opacity:.35;background-image:radial-gradient(rgba(0,0,0,.05) 1px,transparent 1px);background-size:6px 6px}
.top{position:absolute;top:56px;left:72px;right:72px;display:flex;justify-content:space-between;align-items:center}
.brand{display:flex;align-items:center;gap:14px;font-size:27px;font-weight:600;letter-spacing:-.3px}.brand svg{width:46px;height:46px}
.pill{font-size:15px;letter-spacing:3.5px;font-weight:600;color:#2f6f4e;background:rgba(63,143,99,.1);border:1px solid rgba(63,143,99,.25);padding:11px 20px;border-radius:999px}
.ring{position:absolute;left:520px;top:150px;width:520px;height:520px;border-radius:50%;border:1px solid rgba(47,111,78,.16)}
.ring.b{left:560px;top:190px;width:440px;height:440px;background:radial-gradient(circle at 45% 35%,#fff 0%,#f1efe9 75%);border-color:rgba(0,0,0,.04);box-shadow:0 40px 80px -30px rgba(40,44,42,.25)}
.prod{position:absolute;left:560px;top:190px;width:440px;height:440px;display:flex;align-items:center;justify-content:center}
.prod img{max-width:360px;max-height:350px;filter:drop-shadow(0 34px 30px rgba(30,34,32,.28))}
.floor{position:absolute;left:640px;top:600px;width:280px;height:34px;border-radius:50%;background:radial-gradient(closest-side,rgba(30,34,32,.18),transparent)}
.eyebrow{font-size:15px;letter-spacing:4px;font-weight:600;color:#8a8f8c}
.head{position:absolute;left:72px;top:176px;width:470px}
.head h1{font-size:76px;line-height:1;font-weight:700;letter-spacing:-3px;margin:18px 0 18px;color:#1f2321}
.head p{font-size:24px;line-height:1.35;color:#5b615e}
.big{margin-top:44px}
.big .num{font-size:180px;font-weight:200;letter-spacing:-10px;line-height:.85;color:#2f7d55}
.big .num sup{font-size:70px;letter-spacing:0;font-weight:300;vertical-align:top;position:relative;top:16px;margin-left:6px}
.big .lab{font-size:26px;font-weight:700;letter-spacing:.2px;margin-top:14px}
.big .sub{font-size:19px;color:#6b706e;margin-top:6px}
.blend{position:absolute;left:72px;right:72px;top:740px}
.bar{display:flex;height:16px;border-radius:999px;overflow:hidden;background:#dcd9d2;margin:16px 0 14px}
.bar .l{background:linear-gradient(90deg,#2f7d55,#4fa776)}.bar .o{background:#c9ccc6}
.legend{display:flex;gap:34px;font-size:20px;color:#3a3f3c}.legend i{display:inline-block;width:12px;height:12px;border-radius:50%;margin-right:10px;vertical-align:1px}
.cards{position:absolute;left:72px;right:72px;top:880px;display:grid;grid-template-columns:repeat(3,1fr);gap:18px}
.card{background:rgba(255,255,255,.75);border:1px solid rgba(0,0,0,.06);border-radius:22px;padding:24px 24px 22px;box-shadow:0 12px 30px -18px rgba(30,34,32,.25)}
.card small{display:block;font-size:13px;letter-spacing:3px;color:#8a8f8c;font-weight:600;margin-bottom:10px}
.card b{display:block;font-size:22px;font-weight:600;line-height:1.25;color:#1f2321}
.why{position:absolute;left:72px;right:72px;top:1040px;display:flex;gap:30px;font-size:19px;color:#3f4441}
.why span{display:flex;align-items:center;gap:10px}.why svg{width:24px;height:24px;flex:none}
.cta{position:absolute;left:0;right:0;bottom:0;height:200px;background:#1f2321;color:#fff;display:flex;align-items:center;justify-content:space-between;padding:0 72px}
.cta small{display:block;font-size:19px;color:#a9b0ac;margin-bottom:8px}.cta .ph{font-size:52px;font-weight:300;letter-spacing:-1px}.cta .ph b{font-weight:600}
.btn{background:#3f8f63;color:#fff;font-weight:600;font-size:23px;padding:20px 34px;border-radius:999px}
</style></head><body><div class="grain"></div>
<div class="top"><div class="brand">${logo}White Dot</div><div class="pill">CASE STUDY ${p.n}</div></div>
<div class="ring"></div><div class="ring b"></div><div class="floor"></div><div class="prod"><img src="${img}"></div>
<div class="head"><div class="eyebrow">LESS PLASTIC · SAME MACHINE</div><h1 class="d"${p.name.length > 14 ? ' style="font-size:62px;letter-spacing:-2.4px"' : ''}>${p.name}</h1><p>${p.use}</p>
<div class="big"><div class="num d">${L.pct}<sup>%</sup></div><div class="lab">Additive Masterbatch</div><div class="sub">replaces part of the polymer</div></div></div>
<div class="blend"><div class="eyebrow">MATERIAL BLEND</div>
<div class="bar">${p.parts.map((x) => `<div class="${x === L ? 'l' : 'o'}" style="width:${x.pct}%"></div>`).join('')}</div>
<div class="legend">${p.parts.map((x) => `<span><i style="background:${x === L ? '#3f8f63' : '#b9bdb7'}"></i><b>${x.pct}%</b> ${x === L ? 'Additive Masterbatch' : x.label === 'PP' ? 'PP homo-polymer' : x.label}</span>`).join('')}</div></div>
<div class="cards"><div class="card">${p.proc ? `<small>PROCESS</small><b>${p.proc}</b>` : `<small>BASE POLYMER</small><b>${p.parts.filter((x) => x !== L).map((x) => (x.label === 'PP' ? 'PP homo-polymer' : x.label)).join(' + ')}</b>`}</div><div class="card"><small>GRADE</small><b>${L.grade || 'Additive Masterbatch'}</b></div><div class="card"><small>MACHINE</small><b>Your existing line</b></div></div>
<div class="why">${['Limestone based', 'Lower polymer use', 'Samples for trial'].map((t) => `<span>${ic('M11 17.5l4 4 8-9')}${t}</span>`).join('')}</div>
<div class="cta"><div><small>Samples and trial support · whitedotindia.in</small><div class="ph d">${PHONE[0]} <b>${PHONE[1]}</b></div></div><span class="btn">Request a sample</span></div>
</body></html>`;
    const c = await b.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
    await c.setContent(html, { waitUntil: 'load' }); await c.waitForTimeout(400);
    const png = await c.screenshot({ type: 'png' }); await c.close();
    writeFileSync(resolve(outDir, `${p.n}-${p.slug}.jpg`), await sharp(png).jpeg({ quality: 90, mozjpeg: true }).toBuffer());
    writeFileSync(resolve(outDir, 'stories', `${p.n}-${p.slug}.jpg`), await story(png));
    console.log('  ✓', p.n, p.slug);
  } catch (e) { failed.push(p.slug); console.warn('  ✗', p.slug, e.message); }
}
await b.close(); srv.close();
if (failed.length) { console.warn('[social:render] not drawn:', failed.join(', ')); process.exitCode = 1; }
