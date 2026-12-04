import puppeteer from 'puppeteer-core';
const [url, out, waitMs = '8000'] = process.argv.slice(2);
const b = await puppeteer.launch({ executablePath: '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required', '--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await b.newPage(); await p.setViewport({ width: 1280, height: 720 });
p.on('console', m => console.log('console:', m.text())); p.on('pageerror', e => console.log('pageerror:', e.message));
await p.goto(url); await new Promise(r => setTimeout(r, +waitMs));
const info = await p.evaluate(() => ({ ready: window.__ready, strings: window.__world?.strings.length, t: window.__now?.() }));
console.log(JSON.stringify(info)); await p.screenshot({ path: out }); await b.close();
