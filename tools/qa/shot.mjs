// QA: abre o jogo (build em dist/ servido por `vite preview`), inicia um novo jogo e tira capturas.
// Uso: node tools/qa/shot.mjs <url> <saida_dir> [json com poses] [--mobile]
// Pose: { name, x?, y?, z?, pt?: 'ponto', look?: 'ponto' | [x,y,z], dy?, yaw?, pitch?, light?, flags?, eval?, wait? }
//   pt/look usam g.level.points (docs: cabeçalho de src/world/level.ts). Sem y, o chão é achado por raio.
// Requer `npm run build && npx vite preview --port 4173` rodando em outro processo.
import { chromium, devices } from 'playwright';
import fs from 'node:fs';
const [url = 'http://localhost:4173/terror-novo-teste-dez-2026/', out = 'shots', posesArg = '[]'] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const mobile = process.argv.includes('--mobile');
const poses = JSON.parse(fs.existsSync(posesArg) ? fs.readFileSync(posesArg, 'utf8') : posesArg);
fs.mkdirSync(out, { recursive: true });
// navegador: o do Playwright instalado; se a versão baixada não bater, use QA_CHROME=<caminho do executável>
const executablePath = process.env.QA_CHROME || undefined;
const browser = await chromium.launch({ executablePath, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext(mobile ? { ...devices['iPhone 13 landscape'] } : { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errors.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
page.on('requestfailed', (r) => errors.push(`[requestfailed] ${r.url()} ${r.failure()?.errorText ?? ''}`));
page.on('response', (r) => { if (r.status() >= 400) errors.push(`[http ${r.status()}] ${r.url()}`); });
const report = [];
const t0 = Date.now();
await page.goto(url, { waitUntil: 'load' });
await page.waitForSelector('[data-a=new]', { timeout: 90000 });
report.push(`título em ${Date.now() - t0} ms`);
await page.waitForTimeout(2500);
// aviso de tela cheia do iPhone (só aparece no modo --mobile): fecha para não cobrir as capturas
await page.locator('button[aria-label="Fechar aviso"]').click({ timeout: 1500 }).catch(() => {});
await page.screenshot({ path: `${out}/00_title.png` });
const t1 = Date.now();
await page.click('[data-a=new]');
await page.waitForFunction(() => (window).__game?.started, null, { timeout: 180000 });
report.push(`jogo carregado em ${Date.now() - t0} ms (${Date.now() - t1} ms depois do clique)`);
await page.waitForTimeout(3000);
await page.screenshot({ path: `${out}/01_car.png` });
// pula a cena do carro (Enter = 'skip'; só vale depois de 1 s de jogo) e espera o fade sair
// sem GPU a trava do ponteiro pode entrar e sair sozinha e pausar o jogo: despausa enquanto espera
await page.waitForFunction(() => { const g = window.__game; if (g.paused) g.resume(); return g.t > 1.6; }, null, { timeout: 90000, polling: 500 });
await page.keyboard.down('Enter'); await page.waitForTimeout(500); await page.keyboard.up('Enter');
await page.waitForFunction(() => window.__game.rc.post.black.value < 0.05 && !window.__game.player.frozen, null, { timeout: 120000 }).catch(() => report.push('AVISO: a cena do carro não terminou'));
await page.waitForTimeout(1500);
await page.screenshot({ path: `${out}/02_start.png` });
const info = async () => page.evaluate(() => {
  const g = window.__game; const r = g.rc.renderer;
  const i = r.info; const m = performance.memory;
  return { backend: g.rc.backend, quality: g.rc.quality, draws: i.render?.drawCalls ?? i.render?.calls, tris: i.render?.triangles, geo: i.memory?.geometries, tex: i.memory?.textures, heapMB: m ? Math.round(m.usedJSHeapSize / 1048576) : undefined, lights: (() => { let n = 0; g.scene.traverse((o) => { if (o.isLight && o.visible && o.intensity > 0 && !o.isAmbientLight && !o.isHemisphereLight) n++; }); return n; })() };
});
report.push('início: ' + JSON.stringify(await info()));
for (const p of poses) {
  const err = await page.evaluate((p) => {
    const g = window.__game;
    const P = g.level.points;
    if (p.flags) Object.assign(g.flags, p.flags);
    if (g.paused) g.resume();
    g.player.setFrozen?.(false); g.player.lookLocked = false; g.inputBlocked = false;
    let x = p.x, y = p.y, z = p.z;
    if (p.pt) { const q = P[p.pt]; if (!q) return 'ponto inexistente: ' + p.pt; x = q.x + (p.dx ?? 0); z = q.z + (p.dz ?? 0); if (y === undefined && !p.ray) y = q.y; }
    // (raio levemente fora do eixo: o heightfield do Rapier às vezes não acerta raios exatamente verticais em linhas da grade)
    if (y === undefined) { const h = g.ph.ray(x + 0.013, 120, z + 0.017, 0.0001, -1, 0.0001, 300); y = h ? 120 - h.toi + 0.05 : 0; }
    y += p.dy ?? 0;
    let yaw = p.yaw ?? 0, pitch = p.pitch ?? 0;
    if (p.look) {
      const L = typeof p.look === 'string' ? P[p.look] : { x: p.look[0], y: p.look[1], z: p.look[2] };
      if (!L) return 'look inexistente: ' + p.look;
      const ly = L.y + (p.lookDy ?? 0);
      const dx = L.x - x, dz = L.z - z, dy = ly - (y + 1.62);
      yaw = Math.atan2(-dx, -dz); pitch = Math.atan2(dy, Math.hypot(dx, dz));
    }
    g.player.teleport(x, y, z, yaw, pitch);
    if (p.light !== undefined) { if (p.light) g.player.hasFlashlight = true; g.player.setLight(!!p.light); }
    if (p.eval) (0, eval)(p.eval);
    return null;
  }, p);
  if (err) { report.push(`${p.name}: ERRO ${err}`); continue; }
  await page.waitForTimeout(p.wait ?? 1800);
  try { await page.screenshot({ path: `${out}/${p.name}.png`, timeout: 120000 }); } catch (e) { report.push(`${p.name}: captura falhou (${e.message.split('\n')[0]})`); continue; }
  report.push(`${p.name}: ${JSON.stringify(await info())}`);
}
const fps = await page.evaluate(async () => {
  let n = 0; const t = performance.now();
  await new Promise((r) => { const f = () => { n++; if (performance.now() - t < 3000) requestAnimationFrame(f); else r(); }; requestAnimationFrame(f); });
  return n / ((performance.now() - t) / 1000);
});
report.push(`fps (swiftshader, sem GPU — só referência relativa): ${fps.toFixed(1)}`);
fs.writeFileSync(`${out}/console.txt`, errors.join('\n'));
fs.writeFileSync(`${out}/report.txt`, report.join('\n'));
console.log(report.join('\n'));
console.log(errors.length, 'erros/avisos no console (ver console.txt)');
await browser.close();
