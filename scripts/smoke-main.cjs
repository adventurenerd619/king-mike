// Automated smoke test: launches the built game in Electron (with a temporary save folder),
// drives it through spins, a forced King's Feast and the main panels, and saves screenshots.
// Usage: npx electron scripts/smoke-main.cjs <outDir>
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');

const out = path.resolve(process.argv[2] || 'smoke-out');
fs.mkdirSync(out, { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kingmike-smoke-'));
app.setPath('userData', tmp);
const SAVE = path.join(tmp, 'kingmike-save.json');
ipcMain.handle('save:load', () => (fs.existsSync(SAVE) ? fs.readFileSync(SAVE, 'utf-8') : null));
ipcMain.handle('save:write', (_e, d) => { fs.writeFileSync(SAVE, d); return true; });
ipcMain.on('save:writeSync', (e, d) => { fs.writeFileSync(SAVE, d); e.returnValue = true; });
ipcMain.handle('window:fullscreen', () => false);
ipcMain.handle('app:quit', () => app.quit());

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = (...a) => { console.log(...a); fs.appendFileSync(path.join(out, 'log.txt'), a.join(' ') + '\n'); };

app.whenReady().then(async () => {
  const win = new BrowserWindow({
    width: 1600, height: 900, useContentSize: true, show: true,
    webPreferences: { preload: path.join(__dirname, '..', 'app', 'preload.js'), contextIsolation: true, backgroundThrottling: false, additionalArguments: ['--km-dev'] },
  });
  win.webContents.on('console-message', (_e, level, msg) => { if (level >= 2) log('[console]', msg); });
  await win.loadFile(path.join(__dirname, '..', 'app', 'renderer', 'index.html'));
  const js = (code) => win.webContents.executeJavaScript(code);
  const run = (code) => win.webContents.executeJavaScript('(()=>{' + code + ';return 0})()');
  const shot = async (name) => { const img = await win.webContents.capturePage(); fs.writeFileSync(path.join(out, name + '.png'), img.toPNG()); log('shot', name); };
  const waitIdle = async (max = 120000) => { const t0 = Date.now(); while (Date.now() - t0 < max) { if (!(await js('game.busy'))) return true; await sleep(500); } return false; };
  try {
    await sleep(3500);
    await shot('01-base');
    // respins wait for the player: the harness presses SPIN for them unless a test turns this off
    await js("window.__autoRespin = true; setInterval(() => { if (window.__autoRespin && game.respinWaiter) game.respinWaiter(); }, 400); 0");
    if (process.env.SMOKE_QUICK) {
      await js("game.reelLayer.visible=false; game.mascot.visible=false; document.getElementById('ui').style.display='none'");
      await sleep(400);
      await shot('00-background');
      app.quit();
      return;
    }
    log('fps', await js('game.app.ticker.FPS.toFixed(1)'));
    await js('game.spin()');
    await sleep(1200);
    await shot('02-spinning');
    await waitIdle();
    await shot('03-after-spin');
    // a run of normal spins in turbo
    await js('game.save.settings.turbo = true; game.refreshAll()');
    for (let i = 0; i < 12; i++) { await js('game.spin()'); await waitIdle(); }
    await shot('04-after-12-spins');
    log('balance', await js('game.save.balance'), 'spins', await js('game.save.session.spins'));
    // forced King's Feast
    await run("game.force = {boosts:['castle','decree','knight']}; game.spin()");
    const seq = ['05', '06', '07', '08', '09', '10', '11', '12', '13', '14'];
    for (const s of seq) { await sleep(2600); await shot(s + '-feast'); if (!(await js('game.busy'))) break; }
    log('feast done', await waitIdle(180000));
    await shot('15-after-feast');
    // fast-forward: press Space (spin button) once the grid is showing
    await run("game.save.settings.turbo=false; game.refreshAll(); game.force = {boosts:['castle','decree','knight']}; game.spin()");
    for (let i = 0; i < 120 && !(await js('game.inCourt')); i++) await sleep(100);
    const tFF = Date.now();
    await js('game.onSpinButton()');
    log('fast-forward during Royal Court engaged:', await js('game.fast'));
    await js('window.__autoRespin = false');
    for (let i = 0; i < 80 && !(await js('!!game.respinWaiter')); i++) await sleep(250);
    const r0 = await js('game.hud.fpRespins.textContent');
    await sleep(2500);
    log('respin waits for the player:', await js('!!game.respinWaiter'), 'respins still', r0, '->', await js('game.hud.fpRespins.textContent'), 'button:', await js('game.hud.spinBtn.textContent'));
    await shot('15a-waiting-for-respin');
    await js('game.onSpinButton()');
    log('SPIN started the respin:', !(await js('!!game.respinWaiter')));
    await js('window.__autoRespin = true');
    log('after the shields: fast-forward off =', !(await js('game.fast')), '(respins run at normal speed)');
    await js('game.onSpinButton()');
    log('Space during respins does not fast-forward:', !(await js('game.fast')));
    await sleep(600); await shot('15b-respins-normal-speed');
    await waitIdle(180000);
    log('feature finished', ((Date.now() - tFF) / 1000).toFixed(1), 's after the court press');
    log('balance shown matches real', (await js('game.hud.balance.textContent')), 'real', await js('game.save.balance'));
    // forced GRAND
    await run("game.save.settings.turbo=false; game.refreshAll(); game.force = {trigger:true, jackpot:'GRAND', boosts:['knight']}; game.spin()");
    for (let i = 0; i < 40; i++) { await sleep(1500); if (await js('game.overlays.layer.children.length > 0 && game.inFeature && game.grid.rows>0 && document.querySelector(\'#featurePanel\').style.display===\'flex\'')) { } if (!(await js('game.busy'))) break; if (i === 12 || i === 20) await shot('16-grand-' + i); }
    await waitIdle(180000);
    await shot('17-after-grand');
    // panels
    await js("game.book.mode='session'; game.book.tab=0; game.book.open()"); await sleep(600); await shot('20-stats-overview');
    await js("game.book.tab=1; game.book.render()"); await sleep(300); await shot('21-stats-treasury');
    await js("game.book.tab=2; game.book.render()"); await sleep(300); await shot('22-stats-boosts');
    await js("game.book.tab=3; game.book.render()"); await sleep(300); await shot('23-stats-jackpots');
    await js("game.book.tab=4; game.book.render()"); await sleep(600); await shot('24-stats-graphs');
    await js("game.book.modal.close(); game.openBuy()"); await sleep(600); await shot('25-buy');
    await js("game.hud.buy.close(); game.paytable.open()"); await sleep(600); await shot('26-paytable');
    await js("game.paytable.tab=2; game.paytable.render()"); await sleep(300); await shot('27-paytable-boosts');
    await js("game.paytable.modal.close(); game.hud.credits.open()"); await sleep(500); await shot('28-credits');
    await js("game.hud.credits.close(); game.openSettings()"); await sleep(500); await shot('29-settings');
    await js("game.hud.settings.close(); game.toggleDebug()"); await sleep(400); await shot('30-debug');
    await js("game.toggleDebug(); game.cashOut()"); await sleep(600); await shot('31-ledger');
    await js("game.hud.ledger.close(); game.save.math.meters[game.save.betIndex] = {blue: 85, purple: 100, red: 40}; game.refreshMeters()"); await sleep(600); await shot('32-meters');
    // custom add-credit amounts
    log('default view', await js('game.save.settings.moneyMode'), 'balance', await js('game.hud.balance.textContent'));
    await js("game.openCredits()"); await sleep(300);
    const tryAmt = async (v) => { await js(`game.hud.creditInput.value=${JSON.stringify(v)}; game.updateCreditHint()`); return js('game.hud.creditHint.textContent + " | add enabled: " + !game.hud.creditAddBtn.disabled'); };
    for (const v of ['369', '1000', '1000.01', '1500', '-5', 'abc', '12.345', '$250']) log('amount', JSON.stringify(v), '->', await tryAmt(v));
    await tryAmt('369'); await shot('35-custom-credits');
    const before = await js('game.save.balance');
    await js('game.addCustomCredits()'); await sleep(300);
    log('added 369: balance', before, '->', await js('game.save.balance'), 'session creditsAdded', await js('game.save.session.creditsAdded'));
    // denomination + money view
    await js("game.hud.btnDenom.click()"); await sleep(500); await shot('40-denom-menu');
    await js("game.setDenom(4)"); await sleep(400); await shot('41-denom-25c-credits');
    log('25c bet $', await js('game.bet'), 'shown', await js('game.hud.bet.textContent'), 'balance shown', await js('game.hud.balance.textContent'));
    await js("game.hud.btnMoney.click()"); await sleep(400); await shot('42-dollars-view');
    log('dollars view bet', await js('game.hud.bet.textContent'), 'balance', await js('game.hud.balance.textContent'), 'grand', await js("game.hud.jpVals.GRAND.textContent"));
    await js('game.spin()'); await waitIdle(); await shot('43-dollars-after-spin');
    await js("game.setDenom(0); game.hud.btnMoney.click()"); await sleep(300);
    log('back to 1c credits bet', await js('game.hud.bet.textContent'));
    // royal buy
    await run("game.addCredits(1000, true); game.buyBonus('royal')");
    await sleep(9000); await shot('33-royal-buy');
    await waitIdle(180000);
    await shot('34-after-royal-buy');
    const save = JSON.parse(fs.readFileSync(SAVE, 'utf-8'));
    log('save ok: balance', save.balance, 'allTime spins', save.allTime.spins, 'features', save.allTime.featNatural + save.allTime.featBought, 'debugActions', save.allTime.debugActions);
  } catch (e) {
    log('ERROR', e && e.stack || e);
  }
  app.quit();
});
