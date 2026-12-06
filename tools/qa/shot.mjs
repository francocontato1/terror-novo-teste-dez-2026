// QA: abre o jogo (build em dist/ servido por `vite preview`), inicia um novo jogo e tira capturas.
// Uso: node tools/qa/shot.mjs <url> <saida_dir> [json com poses: [{name,x,y,z,yaw,pitch,light,wait}]] [--mobile]
// Requer `npm run build && npx vite preview --port 4173` rodando em outro processo.
import { chromium, devices } from 'playwright';
import fs from 'node:fs';
const [url = 'http://localhost:4173/terror-novo-teste-dez-2026/', out = 'shots', posesArg = '[]'] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const mobile = process.argv.includes('--mobile');
const poses = JSON.parse(fs.existsSync(posesArg) ? fs.readFileSync(posesArg, 'utf8') : posesArg);
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext(mobile ? { ...devices['iPhone 13 landscape'] } : { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
const t0 = Date.now();
await page.goto(url, { waitUntil: 'load' });
await page.waitForSelector('[data-a=new]', { timeout: 90000 });
console.log('título em', Date.now() - t0, 'ms');
await page.waitForTimeout(2500);
await page.screenshot({ path: `${out}/00_title.png` });
await page.click('[data-a=new]');
await page.waitForFunction(() => (window).__game?.started, null, { timeout: 180000 });
console.log('jogo carregado em', Date.now() - t0, 'ms');
await page.waitForTimeout(4000);
await page.screenshot({ path: `${out}/01_start.png` });
for (const p of poses) {
  await page.evaluate((p) => {
    const g = window.__game;
    if (p.flags) Object.assign(g.flags, p.flags);
    let y = p.y;
    if (y === undefined) { const h = g.ph.ray(p.x, 120, p.z, 0, -1, 0, 300); y = h ? 120 - h.toi + 0.05 : 0; }
    g.player.teleport(p.x, y, p.z, p.yaw ?? 0, p.pitch ?? 0);
    if (p.light !== undefined) g.player.setLight(!!p.light);
    if (p.eval) (0, eval)(p.eval);
  }, p);
  await page.waitForTimeout(p.wait ?? 1500);
  await page.screenshot({ path: `${out}/${p.name}.png` });
}
const fps = await page.evaluate(async () => {
  let n = 0; const t = performance.now();
  await new Promise((r) => { const f = () => { n++; if (performance.now() - t < 3000) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); });
  return n / ((performance.now() - t) / 1000);
});
console.log('fps (swiftshader, sem GPU — só referência relativa):', fps.toFixed(1));
fs.writeFileSync(`${out}/console.txt`, errors.join('\n'));
console.log(errors.length, 'erros/avisos no console (ver console.txt)');
await browser.close();
