// Simulated walks: zigzag through bush with GPS noise. Fixes are fed faster than real time via a fake geolocation + fake clock.
const { chromium } = require('playwright');
const fs = require('fs'), http = require('http');
const OUT = process.argv[2];
const srv = http.createServer((q, r) => { const f = q.url.split('?')[0].replace(/^\/$/, '/index.html'), t = { html: 'text/html', js: 'text/javascript', png: 'image/png', webmanifest: 'application/manifest+json' }; try { const d = fs.readFileSync(require('path').join(__dirname, '..') + f); r.setHeader('content-type', t[f.split('.').pop()] || 'text/plain'); r.end(d) } catch { r.statusCode = 404; r.end() } }).listen(8123);
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 400, height: 860 }, deviceScaleFactor: 1 });
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.addInitScript(() => {
    let off = 0; const real = Date.now.bind(Date); Date.now = () => real() + off; window.__adv = ms => { off += ms };
    window.__buzz = []; navigator.vibrate = v => { window.__buzz.push(v); return true };
    Object.defineProperty(navigator, 'geolocation', { value: { watchPosition: (s, f) => { window.__s = s; window.__f = f; return 1 }, clearWatch: () => { window.__s = null } } });
    // tiny seeded noise
    let sd = 7; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    window.__g = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(6.2832 * rnd());
    const LA = 44.695, LO = -63.705, k = 6371008.8 * Math.PI / 180;
    window.__feed = (x, y, ac) => { __adv(1000); if (!window.__s) return false; __s({ coords: { latitude: LA + y / k, longitude: LO + x / (k * Math.cos(LA * Math.PI / 180)), accuracy: ac } }); return true };
  });
  await p.goto('http://localhost:8123/');
  await p.screenshot({ path: OUT + '/pace_idle.png', fullPage: true });
  const walk = (noise, zig, jump) => p.evaluate(([noise, zig, jump]) => {
    let wx = 0, wy = 0; const n = () => { wx = .9 * wx + noise * .44 * __g(); wy = .9 * wy + noise * .44 * __g(); return [wx, wy] };
    for (let i = 0; i < 12; i++) { const [a, c] = n(); __feed(a, c, 6) }
    let s = 0, x = 0, y = 0, path = 0, t = 0;
    while (window.__s && t < 900) {
      const a = 0.6 + zig * Math.sin(t / 9); x += Math.cos(a) * 1.0; y += Math.sin(a) * 1.0; path += 1.0; t++;
      const [e, f] = n(); if (jump && t === 40) __feed(x + 90, y + 90, 12); else __feed(x + e, y + f, 7);
    }
    return { true: Math.hypot(x, y), path, t };
  }, [noise, zig, jump]);
  const errsM = [];
  for (const [noise, zig, jump, g] of [[0, 0, false, 'Flat'], [3, 1.0, false, 'Bush'], [3, 1.2, true, 'Bush'], [4, 0.9, false, 'Bush']]) {
    await p.click(`[data-g=${g}]`); await p.click('#go');
    const r = await walk(noise, zig, jump); errsM.push(r.true);
    ok(await p.isVisible('#enter'), `${g} noise ${noise} zig ${zig} jump ${jump}: alert at true ${r.true.toFixed(1)} m, path walked ${r.path} m`);
    ok(Math.abs(r.true - 100) < 12, '  alert within 12 m of 100 m');
    if (jump) await p.screenshot({ path: OUT + '/pace_done.png' });
    const steps = Math.round(r.path / 1.5); await p.fill('#steps', String(steps)); await p.click('#save');
  }
  ok((await p.evaluate(() => window.__buzz.filter(Array.isArray).length)) === 4, 'vibrated once per finish');
  // mid-walk picture, taps must not cancel, hold must
  await p.click('#go');
  await p.evaluate(() => { for (let i = 0; i < 6; i++) __feed(0, 0, 5); let x = 0, y = 0; for (let t = 0; t < 75; t++) { const a = 0.9 + 1.1 * Math.sin(t / 8); x += Math.cos(a); y += Math.sin(a); __feed(x, y, 6) } });
  await p.screenshot({ path: OUT + '/pace_walk.png' });
  await p.click('#go'); ok((await p.textContent('#go')) === 'Hold to cancel', 'a tap does not cancel the walk');
  const bx = await p.locator('#go').boundingBox(); await p.mouse.move(bx.x + 50, bx.y + 20); await p.mouse.down(); await p.waitForTimeout(1200); await p.mouse.up();
  ok((await p.textContent('#say')).includes('Cancelled'), 'holding cancels');
  await p.waitForTimeout(100);
  if ((await p.textContent('#go')) !== 'Start') { ok(false, 'hold release restarted the walk'); await p.click('#go'); }
  // by hand, delete, undo, reload, planner
  await p.click('[data-g=Trail]'); await p.click('#hand'); await p.fill('#steps', '66'); await p.click('#save');
  await p.fill('#cm', '2.5'); console.log('planner:', await p.textContent('#plan'));
  const n0 = await p.locator('.walk').count(); await p.locator('[data-del]').first().click(); await p.click('#undo button');
  ok((await p.locator('.walk').count()) === n0, 'delete then undo keeps all walks');
  await p.reload(); ok((await p.locator('.walk').count()) === n0, 'walks survive a reload');
  await p.screenshot({ path: OUT + '/pace_full.png', fullPage: true });
  // blocked location
  await p.click('#go'); await p.evaluate(() => __f({ code: 1 })); ok((await p.textContent('#say')).includes('blocked'), 'explains blocked location');
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll at 400 px');
  await p.emulateMedia({ colorScheme: 'dark' }); await p.screenshot({ path: OUT + '/pace_dark.png' });
  await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForTimeout(300); await ctx.setOffline(true); srv.closeAllConnections(); srv.close();
  await p.reload(); ok(await p.isVisible('#go') && (await p.locator('.walk').count()) === n0, 'opens with no signal, walks still there'); await ctx.setOffline(false);
  ok(errs.length === 0, 'no page errors ' + errs.join(' | '));
  await b.close();
})().catch(e => { console.error(e); process.exit(1) });
