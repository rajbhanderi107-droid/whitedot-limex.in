// Draws a short vertical teaching video for each case study:
// public/social/reels/<index>-<slug>.mp4 (1080x1920, about 20 s, H.264 + silent
// AAC so Instagram Reels and Facebook accept it). Seven scenes cross-fade: the
// question; limestone; the LIMEX compound; the blend (pellets drawn in the
// product's own ratio); the product (its real 3D model, turning); the machine;
// and how to ask for a sample. Every claim is one the site already makes.
//
//   npm run social:reels            only the case studies with no video yet
//   npm run social:reels -- --all   redo every one
//   npm run social:reels -- bobbin  just the named slugs
//
// Same data and same rules as the still posts (scripts/render-social-posts.mjs):
// everything shown comes from products.json and specs.json, and the blend is
// always shown whole. Needs ffmpeg on the PATH.
// Set CHROME_PATH to use an installed Chrome instead of Playwright's download.
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, resolve, sep } from 'node:path';
import { chromium } from 'playwright';
import sharp from 'sharp';

const pub = resolve('public'), outDir = resolve(pub, 'social/reels');
const PHONE = ['+91', '98798 11180'];
const FPS = 24, SECONDS = 6, FRAMES = FPS * SECONDS, VIEW = 1400, BOX = 660, STAGE_TOP = 560, STAGE = 780;
const json = (f) => JSON.parse(readFileSync(resolve(pub, 'case-study/data', f), 'utf8')).products;
const specs = json('specs.json');
const short = (s) => String(s || '').replace(/ ?Homo-Polymer/g, '').trim();
const posts = json('products.json')
  .filter((p) => p.status === 'live')
  .map((p) => {
    const f = specs[p.id] || {};
    const parts = short(f.mixRatio).split(/\s*\+\s*/).map((x) => {
      const m = /^(\d{1,3})%\s+(.+)$/.exec(x);
      if (!m) return null;
      const isLimex = /^LIMEX/i.test(m[2]);
      return { pct: Number(m[1]), label: isLimex ? 'LIMEX' : m[2].replace(/^balance$/i, 'Other materials'), grade: isLimex ? m[2].replace(/^LIMEX\s*/i, '') : '' };
    });
    const whole = parts.length >= 2 && parts.every(Boolean) && parts.reduce((t, x) => t + x.pct, 0) === 100;
    return /^\d{1,2}% LIMEX/.test(f.mixRatio || '') && whole && f.moulding && f.application
      ? { n: p.index, slug: p.slug, name: p.name, parts, proc: f.moulding, use: f.application }
      : null;
  })
  .filter(Boolean);

const args = process.argv.slice(2), all = args.includes('--all'), named = args.filter((a) => !a.startsWith('--'));
mkdirSync(outDir, { recursive: true });
const have = new Set(readdirSync(outDir));
const todo = posts.filter((p) => (named.length ? named.includes(p.slug) : all || !have.has(`${p.n}-${p.slug}.mp4`)));
console.log(`[social:reels] ${posts.length} case studies qualify, ${todo.length} to draw`);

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
const tbm = uri(resolve(pub, 'assets/tbm-logo.png')), limex = uri(resolve(pub, 'assets/limex-wordmark.png'));
const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

/** One full turn of the product as transparent PNG frames in `dir`; returns the box that holds it in every frame. */
async function turn(slug, dir) {
  const pg = await b.newPage({ viewport: { width: VIEW, height: VIEW }, deviceScaleFactor: 1 });
  await pg.route(/googletagmanager|google-analytics|fonts\.g/, (r) => r.abort());
  await pg.goto(`${base}/case-study/product.html?p=${slug}`, { waitUntil: 'domcontentloaded' });
  const mv = pg.locator('model-viewer').first(); await mv.waitFor({ state: 'attached', timeout: 20000 });
  await mv.evaluate((el) => new Promise((d, f) => { el.removeAttribute('auto-rotate'); if (el.loaded) return d(); el.addEventListener('load', () => d(), { once: true }); setTimeout(() => f(new Error('timeout')), 60000); }));
  await pg.addStyleTag({ content: `html,body{background:transparent!important;animation:none!important}body *{visibility:hidden!important}model-viewer{visibility:visible!important;background:transparent!important;opacity:1!important}` });
  const start = await mv.evaluate(async (el) => {
    const [t, p] = (el.getAttribute('camera-orbit') || '0deg 76deg').split(/\s+/);
    el.setAttribute('max-camera-orbit', 'auto auto 400%'); el.setAttribute('interaction-prompt', 'none'); el.setAttribute('shadow-intensity', '0');
    el.setAttribute('camera-orbit', `${t} ${p} 150%`); await el.updateComplete; el.jumpCameraToGoal?.();
    return { t: parseFloat(t) || 0, p };
  });
  await pg.waitForTimeout(1500);
  const clip = await mv.evaluate((el, V) => { el.scrollIntoView({ block: 'center', inline: 'center' }); const r = el.getBoundingClientRect(); const x = Math.max(0, r.x), y = Math.max(0, r.y); return { x, y, width: Math.floor(Math.min(r.width, V - x)), height: Math.floor(Math.min(r.height, V - y)) }; }, VIEW);
  if (clip.width < 50 || clip.height < 50) throw new Error('3D viewer has no size on the page');
  let x0 = VIEW, y0 = VIEW, x1 = 0, y1 = 0;
  for (let i = 0; i < FRAMES; i++) {
    await mv.evaluate(async (el, o) => { el.setAttribute('camera-orbit', `${o.t}deg ${o.p} 150%`); await el.updateComplete; el.jumpCameraToGoal?.(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); }, { t: start.t + (i * 360) / FRAMES, p: start.p });
    const png = await pg.screenshot({ omitBackground: true, type: 'png', clip });
    writeFileSync(join(dir, `${String(i).padStart(3, '0')}.png`), png);
    if (i % 2 === 0) {
      const { info } = await sharp(png).trim().toBuffer({ resolveWithObject: true });
      const l = -info.trimOffsetLeft, t = -info.trimOffsetTop;
      x0 = Math.min(x0, l); y0 = Math.min(y0, t); x1 = Math.max(x1, l + info.width); y1 = Math.max(y1, t + info.height);
    }
  }
  await pg.close();
  const pad = 12; x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(clip.width, x1 + pad); y1 = Math.min(clip.height, y1 + pad);
  if (x1 - x0 < 40 || y1 - y0 < 40) throw new Error('model did not render');
  return { x: x0, y: y0, w: (x1 - x0) & ~1, h: (y1 - y0) & ~1 };
}

const CSS = `*{box-sizing:border-box;margin:0;padding:0}
body{width:1080px;height:1920px;font-family:Inter,sans-serif;position:relative;overflow:hidden;background:#f7f6f2;color:#2f3231}
body.dark{background:#3a3d3c;color:#fff}
.blob{position:absolute;border-radius:50%;background:#e9e7e1}
.top{position:absolute;top:150px;left:72px;right:72px;display:flex;justify-content:space-between;align-items:center}
.brand{display:flex;align-items:center;gap:14px;font-size:30px;font-weight:600;letter-spacing:-.3px}.brand svg{width:54px;height:54px}
.auth{font-size:15px;letter-spacing:4px;font-weight:600;color:#6b706e;border-bottom:1px solid #b9bcb8;padding-bottom:8px}
.dark .auth{color:#c3c7c4;border-color:#6b706e}
.stage{position:absolute;left:${(1080 - STAGE) / 2}px;top:${STAGE_TOP}px;width:${STAGE}px;height:${STAGE}px;border-radius:50%;background:radial-gradient(circle at 40% 35%,#fbfaf8 0%,#e6e3dc 70%,#d9d6ce 100%)}
.step{position:absolute;left:72px;top:296px;font-size:16px;letter-spacing:4px;font-weight:600;color:#8a8f8c}
.cap{position:absolute;left:72px;right:72px;top:1384px}
.cap small{display:block;font-size:17px;letter-spacing:4px;font-weight:600;color:#8a8f8c;margin-bottom:14px}
.cap h2{font-size:64px;line-height:1.05;font-weight:300;letter-spacing:-2.5px}.cap h2 b{font-weight:700}.cap h2 .l{color:#3f8f63;font-weight:700}.cap h2 i{font-style:normal;color:#a9aeab;margin:0 6px}
.cap p{font-size:30px;line-height:1.3;color:#5f6562;margin-top:16px}
.bar{display:flex;height:12px;border-radius:999px;overflow:hidden;background:#dcdad4;margin-top:26px}
.bar div{height:100%}.bar .l{background:#3f8f63}.bar .o{background:#c4c7c2}
.big{position:absolute;left:72px;right:72px;top:620px;font-size:112px;line-height:1.02;font-weight:300;letter-spacing:-5px}.big b{font-weight:700;display:block;margin-top:36px}
.rule{position:absolute;left:72px;top:560px;width:64px;height:3px;background:currentColor}
.end{position:absolute;left:72px;right:72px;top:980px;letter-spacing:0}
.end small{display:block;font-size:30px;color:#c3c7c4}.end .ph{font-size:92px;font-weight:300;letter-spacing:-3px;margin-top:10px;white-space:nowrap}.end .ph b{font-weight:600}
.end .web{font-size:38px;font-weight:500;margin-top:26px}
.artbox{position:absolute;left:${(1080 - STAGE) / 2 + 60}px;top:${STAGE_TOP + 60}px;width:${STAGE - 120}px;height:${STAGE - 120}px}.art{width:100%;height:100%;font-family:Inter,sans-serif}
.sub{position:absolute;left:72px;top:1130px;font-size:34px;color:#6b706e}
.mat{position:absolute;left:72px;bottom:400px;display:flex;align-items:center;gap:22px}.mat img{height:28px;filter:brightness(0) invert(1);opacity:.85}.mat img.l{height:32px}.mat span{font-size:15px;letter-spacing:3px;color:#aeb3b0}`;
const page = (cls, body) => `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}</style></head><body class="${cls}">
<div class="top"><div class="brand">${logo}White Dot</div><div class="auth">AUTHORIZED LIMEX PARTNER</div></div>${body}</body></html>`;
const blobs = '<div class="blob" style="width:380px;height:380px;right:-220px;top:240px"></div><div class="blob" style="width:280px;height:280px;left:-140px;top:1240px;opacity:.7"></div>';
const withProduct = (n, cap) => page('', `${blobs}<div class="step">CASE STUDY ${n}</div><div class="stage"></div><div class="cap">${cap}</div>`);

// Drawings for the teaching scenes, sized to sit on the round stage.
const SVG = (inner) => `<svg class="art" viewBox="0 0 600 600">${inner}</svg>`;
const rock = SVG(`<defs><linearGradient id="r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e9e6df"/><stop offset="1" stop-color="#b9b5ab"/></linearGradient></defs>
<path d="M120 380 L170 230 L290 160 L420 200 L490 320 L450 430 L300 470 L170 450 Z" fill="url(#r)" stroke="#8f8b82" stroke-width="3"/>
<path d="M170 230 L260 300 L290 160 M260 300 L420 200 M260 300 L300 470 M260 300 L120 380 M420 200 L380 330 L490 320 M380 330 L300 470 M380 330 L450 430" fill="none" stroke="#8f8b82" stroke-width="2" opacity=".55"/>
<text x="300" y="545" text-anchor="middle" font-size="30" letter-spacing="5" font-weight="600" fill="#6b706e">LIMESTONE · CaCO₃</text>`);
const pellets = (cols) => { let out = '', k = 0;
  for (let y = 0; y < 7; y++) for (let x = 0; x < 9; x++) {
    const cx = 120 + x * 45 + (y % 2) * 22, cy = 150 + y * 42, dx = cx - 300, dy = cy - 280;
    if (dx * dx + dy * dy > 205 * 205) continue;
    out += `<ellipse cx="${cx}" cy="${cy}" rx="17" ry="13" transform="rotate(${(k * 37) % 180} ${cx} ${cy})" fill="${cols(k++)}" stroke="rgba(60,64,62,.25)" stroke-width="1.5"/>`;
  }
  return { out, n: k }; };
const compound = SVG(`${pellets(() => '#f4f2ec').out}<text x="300" y="545" text-anchor="middle" font-size="30" letter-spacing="5" font-weight="600" fill="#6b706e">LIMEX PELLETS</text>`);
const mix = (pct) => { const n = pellets(() => '').n, green = new Set();
  for (let i = 0; i < Math.round((n * pct) / 100); i++) green.add(Math.floor((i * n) / Math.round((n * pct) / 100)));
  return SVG(`${pellets((k) => (green.has(k) ? '#3f8f63' : '#c4c7c2')).out}`); };
const lesson = (step, art, title, line) => page('', `${blobs}<div class="step">${step}</div><div class="stage"></div><div class="artbox">${art}</div><div class="cap">${title}<p>${line}</p></div>`);

/** The teaching scenes, in order: [seconds on screen, html, product shown?]. */
const scenes = (p) => {
  const lim = p.parts.find((x) => x.label === 'LIMEX'), other = p.parts.filter((x) => x.label !== 'LIMEX');
  const blend = p.parts.map((x, k) => `${k ? '<i>+</i>' : ''}<span class="${x.label === 'LIMEX' ? 'l' : ''}"><b>${x.pct}%</b></span> ${x.label}`).join('');
  return [
    [2.8, page('', `${blobs}<div class="rule"></div><div class="big">Can a plastic part be made<b>with less plastic?</b></div><div class="sub">A 20-second lesson on LIMEX</div>`), false],
    [3.4, lesson('STEP 1 · THE RAW MATERIAL', rock, '<h2>It starts with <b>limestone.</b></h2>', 'LIMEX is based on calcium carbonate, the main mineral in limestone.'), false],
    [3.4, lesson('STEP 2 · THE COMPOUND', compound, '<h2>TBM, Japan turns it into <b>LIMEX.</b></h2>', 'A limestone-based compound, supplied as pellets.'), false],
    [3.6, lesson('STEP 3 · THE BLEND', mix(lim.pct), `<h2>${blend}</h2><div class="bar">${p.parts.map((x) => `<div class="${x.label === 'LIMEX' ? 'l' : 'o'}" style="width:${x.pct}%"></div>`).join('')}</div>`, `LIMEX pellets are blended with ${other.map((x) => x.label === 'PP' ? 'polypropylene (PP)' : x.label.toLowerCase()).join(' and ')} before moulding.`), false],
    [3.4, page('', `${blobs}<div class="step">STEP 4 · THE PRODUCT · CASE STUDY ${p.n}</div><div class="stage"></div><div class="cap"><h2><b>${p.name}</b></h2><p>${p.use}. Made with the blend above.</p></div>`), true],
    [3.2, page('', `${blobs}<div class="step">STEP 5 · THE MACHINE</div><div class="stage"></div><div class="cap"><h2>Less plastic. <b>Same machine.</b></h2><p>${p.proc} on a standard line. Up to 80% LIMEX in selected grades, confirmed by trial.</p></div>`), true],
    [2.8, page('dark', `<div class="rule"></div><div class="big">Try it on<b>your product.</b></div><div class="end"><small>Grade selection, samples and trial support</small><div class="ph">${PHONE[0]} <b>${PHONE[1]}</b></div><div class="web">whitedotindia.in</div></div>
<div class="mat"><span>MATERIAL BY</span><img src="${tbm}"><img class="l" src="${limex}"></div>`), false],
  ];
};
const FADE = 0.4;

const failed = [];
for (const p of todo) {
  const dir = mkdtempSync(join(tmpdir(), 'wd-reel-'));
  try {
    const box = await turn(p.slug, dir);
    const sc = scenes(p), c = await b.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
    for (const [k, [, html]] of sc.entries()) { await c.setContent(html, { waitUntil: 'load' }); await c.waitForTimeout(250); await c.screenshot({ type: 'png', path: join(dir, `s${k}.png`) }); }
    await c.close();
    // Cross-fade the scene stills, then lay the turning product over the product scenes.
    const inputs = sc.flatMap(([d], k) => ['-loop', '1', '-framerate', String(FPS), '-t', String(d), '-i', join(dir, `s${k}.png`)]);
    let at = 0, chain = '', last = '[0:v]';
    const starts = [0];
    for (let k = 1; k < sc.length; k++) {
      at += sc[k - 1][0] - FADE; starts.push(at);
      chain += `${last}[${k}:v]xfade=transition=fade:duration=${FADE}:offset=${at.toFixed(2)}[x${k}];`; last = `[x${k}]`;
    }
    const first = sc.findIndex((x) => x[2]), lastP = sc.length - 1 - [...sc].reverse().findIndex((x) => x[2]);
    const total = at + sc[sc.length - 1][0], show = starts[first], hide = starts[lastP + 1];
    const cy = STAGE_TOP + STAGE / 2, P = sc.length;
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...inputs,
      '-stream_loop', '-1', '-framerate', String(FPS), '-i', join(dir, '%03d.png'), '-f', 'lavfi', '-i', 'anullsrc=r=44100:cl=stereo',
      '-filter_complex', `${chain}[${P}:v]crop=${box.w}:${box.h}:${box.x}:${box.y},scale=${BOX}:${BOX}:force_original_aspect_ratio=decrease,format=rgba,fade=in:st=${show.toFixed(2)}:d=${FADE}:alpha=1,fade=out:st=${hide.toFixed(2)}:d=${FADE}:alpha=1[p];${last}[p]overlay=(W-w)/2:${cy}-h/2:enable='between(t,${show.toFixed(2)},${(hide + FADE).toFixed(2)})',format=yuv420p[v]`,
      '-map', '[v]', '-map', `${P + 1}:a`, '-t', total.toFixed(2), '-r', String(FPS), '-c:v', 'libx264', '-preset', 'slow', '-crf', '21', '-c:a', 'aac', '-b:a', '64k', '-movflags', '+faststart',
      resolve(outDir, `${p.n}-${p.slug}.mp4`)]);
    console.log('  ✓', p.n, p.slug);
  } catch (e) { failed.push(p.slug); console.warn('  ✗', p.slug, e.message); }
  finally { rmSync(dir, { recursive: true, force: true }); }
}
await b.close(); srv.close();
if (failed.length) { console.warn('[social:reels] not drawn:', failed.join(', ')); process.exitCode = 1; }
