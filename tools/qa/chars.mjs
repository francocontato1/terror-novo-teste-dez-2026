// QA de personagens: como tools/qa/shot.mjs, mas cada pose é um trecho JS (string) que pode usar __qa.aim(...)
import { chromium } from 'playwright';
import fs from 'node:fs';
const [url, out, posesFile] = process.argv.slice(2);
const poses = JSON.parse(fs.readFileSync(posesFile, 'utf8'));
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.QA_CHROME, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { const t = m.text(); if (m.type() === 'error' || m.type() === 'warning' || /actors|personag|hands|mãos/i.test(t)) errors.push(`[${m.type()}] ${t}`); });
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
page.on('response', (r) => { if (r.status() >= 400) errors.push(`[http ${r.status()}] ${r.url()}`); });
await page.goto(url, { waitUntil: 'load' });
await page.waitForSelector('[data-a=new]', { timeout: 90000 });
await page.waitForTimeout(2000);
await page.click('[data-a=new]');
await page.waitForFunction(() => window.__game?.started, null, { timeout: 180000 });
await page.waitForFunction(() => { const g = window.__game; if (g.paused) g.resume(); return g.t > 1.6; }, null, { timeout: 90000, polling: 500 });
await page.keyboard.down('Enter'); await page.waitForTimeout(500); await page.keyboard.up('Enter');
await page.waitForFunction(() => window.__game.rc.post.black.value < 0.05 && !window.__game.player.frozen, null, { timeout: 120000 }).catch(() => {});
await page.waitForTimeout(1500);
await page.evaluate(() => {
  const g = window.__game;
  window.__qa = {
    // câmera a `dist` m do alvo (objeto + offset vertical ty), azimute az (rad), altura do olho eye acima do pé
    aim(obj, { dist = 2, az = 0, ty = 0.5, eye = 1.62, feetY, tx = 0, tz = 0 } = {}) {
      obj.updateMatrixWorld(true);
      const t = obj.getWorldPosition(g.player.pos.clone()); t.y += ty; t.x += tx; t.z += tz;
      const x = t.x + Math.sin(az) * dist, z = t.z + Math.cos(az) * dist;
      let y = feetY;
      if (y === undefined) { const h = g.ph.ray(x + 0.013, t.y + 1.5, z + 0.017, 0.0001, -1, 0.0001, 30); y = h ? t.y + 1.5 - h.toi + 0.02 : t.y - ty; }
      g.player.eyeOverride = eye;
      const dx = t.x - x, dz = t.z - z, dy = t.y - (y + eye);
      g.player.teleport(x, y, z, Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz)));
      return [x, y, z].map((n) => n.toFixed(2)).join(',');
    },
  };
});
for (const p of poses) {
  let res;
  try {
    res = await page.evaluate((code) => { const g = window.__game; if (g.paused) g.resume(); g.player.setFrozen?.(false); g.player.lookLocked = false; g.inputBlocked = false; return String((0, eval)(code)); }, p.code);
  } catch (e) { res = 'ERRO ' + e.message.split('\n')[0]; }
  await page.waitForTimeout(p.wait ?? 2000);
  if (p.after) res += ' | ' + await page.evaluate((code) => String((0, eval)(code)), p.after).catch((e) => 'ERRO ' + e.message);
  await page.screenshot({ path: `${out}/${p.name}.png`, timeout: 120000 }).catch((e) => { res += ' shot-fail'; });
  console.log(p.name, res);
}
fs.writeFileSync(`${out}/console.txt`, errors.join('\n'));
console.log(errors.filter((e) => !/GPU stall|No available adapters|WebGPU is not available/.test(e)).join('\n'));
await browser.close();
