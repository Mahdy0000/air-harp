// Cold-load check against a deployed URL, with Chrome's fake webcam fed from a video file (y4m).
import puppeteer from 'puppeteer-core';
const [url, y4m, out] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new',
  args: ['--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${y4m}`, '--autoplay-policy=no-user-gesture-required', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(); await p.setViewport({ width: 1280, height: 720 });
const errs = []; p.on('pageerror', e => errs.push(e.message));
p.on('response', r => { if (r.status() >= 400) errs.push(r.status() + ' ' + r.url()); });
await p.goto(url, { waitUntil: 'networkidle2' });
console.log('secure context:', await p.evaluate(() => isSecureContext), 'url:', p.url());
await p.click('#cambtn'); await new Promise(r => setTimeout(r, 20000));
console.log(JSON.stringify(await p.evaluate(() => ({ status: document.getElementById('status').textContent, strings: window.__world.strings.length, note: document.getElementById('note').textContent, videoSize: document.getElementById('cam').videoWidth }))));
console.log('errors:', JSON.stringify(errs));
await p.screenshot({ path: out }); await b.close();
