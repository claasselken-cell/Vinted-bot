// node src/render.mjs <ep> stills t1,t2,.. out.jpg | node src/render.mjs <ep> video out.mp4 [workers]
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path'; import { spawn, execFileSync } from 'child_process';
const { chromium } = createRequire('/')('playwright'); const root = path.resolve(import.meta.dirname, '..'); const [ep, mode, a, b] = process.argv.slice(2);
const types = { '.js': 'text/javascript', '.json': 'application/json', '.html': 'text/html', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(root) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', types[path.extname(f)] || 'application/octet-stream'); fs.createReadStream(f).pipe(r); }).listen(0);
const args = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'], url = `http://localhost:${srv.address().port}/src/page.html?ep=${ep}`;
async function open(scale = 1) { const br = await chromium.launch({ args }); const p = await br.newPage(); p.on('pageerror', e => console.log('ERR', e.message)); p.on('console', m => m.type() == 'error' && console.log(m.text())); await p.goto(url + '&s=' + scale); await p.waitForFunction('window.ready', null, { timeout: 60000 }); return [br, p]; }
const shot = async (p, f) => Buffer.from((await p.evaluate(f => window.frame(f), f)).split(',')[1], 'base64');
if (mode == 'stills') {
  const ts = a == 'shots' ? null : a.split(',').map(Number); const N = 3; const pages = await Promise.all(Array.from({ length: N }, () => open(.5))); const list = ts || await pages[0][1].evaluate(() => window.shotTimes); const dir = fs.mkdtempSync(path.join(root, 'build/st-')); let i = 0;
  await Promise.all(pages.map(async ([, p]) => { while (i < list.length) { const k = i++; fs.writeFileSync(`${dir}/${String(k).padStart(3, '0')}.jpg`, await shot(p, Math.round(list[k] * 30))); } }));
  const cols = Math.min(8, list.length), rows = Math.ceil(list.length / cols); execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', `${dir}/%03d.jpg`, '-vf', `scale=${list.length > 8 ? 250 : 400}:-1,tile=${cols}x${rows}`, '-frames:v', '1', b]); fs.rmSync(dir, { recursive: true }); for (const [br] of pages) await br.close();
} else {
  const N = 4, dur = JSON.parse(fs.readFileSync(`${root}/build/${ep}/timeline.json`)).dur, F = Math.ceil(dur * 30), t0 = Date.now(); let done = 0;
  await Promise.all(Array.from({ length: N }, async (_, w) => { const [br, p] = await open(1); const s = Math.floor(F * w / N), e = Math.floor(F * (w + 1) / N); const ff = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', '30', '-i', '-', '-c:v', 'libx264', '-preset', 'fast', '-threads', '1', '-crf', '20', '-pix_fmt', 'yuv420p', `${root}/build/${ep}/p${w}.mp4`], { stdio: ['pipe', 'inherit', 'inherit'] }); for (let f = s; f < e; f++) { if (!ff.stdin.write(await shot(p, f))) await new Promise(r => ff.stdin.once('drain', r)); if (++done % 150 == 0) console.log(`${done}/${F} ${((Date.now() - t0) / 1000) | 0}s`); } ff.stdin.end(); await new Promise(r => ff.on('close', r)); await br.close(); }));
  fs.writeFileSync(`${root}/build/${ep}/l.txt`, Array.from({ length: N }, (_, w) => `file p${w}.mp4`).join('\n'));
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-i', `${root}/build/${ep}/l.txt`, '-i', `${root}/build/${ep}/mix.wav`, '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-ar', '44100', '-shortest', '-movflags', '+faststart', a]); console.log('OK', a, ((Date.now() - t0) / 1000) | 0, 's');
}
srv.close();
