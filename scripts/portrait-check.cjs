// Phone-shaped Electron window: portrait layout, the Royal Court (waits for SPIN), the Boosts card,
// and rotating to landscape and back in the middle of a bonus. Saves screenshots.
// Usage: npm run build && npx electron scripts/portrait-check.cjs <outDir>
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { createSaveStore } = require('../app/saveStore.js');

const out = path.resolve(process.argv[2] || 'portrait-out');
fs.mkdirSync(out, { recursive: true });
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kingmike-portrait-'));
app.setPath('userData', dir);
const store = createSaveStore(dir);
ipcMain.handle('save:load', () => store.load());
ipcMain.handle('save:write', (_e, d) => store.write(d));
ipcMain.on('save:writeSync', (e, d) => { e.returnValue = store.write(d); });
ipcMain.handle('window:fullscreen', () => false);
ipcMain.handle('app:quit', () => {});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let fails = 0;
const check = (n, ok, d = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d ? '  — ' + d : ''}`); if (!ok) fails++; };

app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 412, height: 892, useContentSize: true, show: true, resizable: true,
    webPreferences: { preload: path.join(__dirname, '..', 'app', 'preload.js'), contextIsolation: true, backgroundThrottling: false } });
  await win.loadFile(path.join(__dirname, '..', 'app', 'renderer', 'index.html'));
  const js = (c) => win.webContents.executeJavaScript(c);
  const run = (c) => win.webContents.executeJavaScript('(()=>{' + c + ';return 0})()');
  const shot = async (n) => fs.writeFileSync(path.join(out, n + '.png'), (await win.webContents.capturePage()).toPNG());
  const until = async (cond, ms = 30000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await js(cond)) return true; await sleep(150); } return false; };
  const rotate = async (w, h) => { win.setContentSize(w, h); await sleep(700); };
  try {
    await until('!!(window.game && game.hud)');
    await sleep(1200);
    check('portrait layout on a phone-shaped screen', (await js('document.getElementById("stage").className')) === 'portrait');
    await shot('1-portrait-base');

    await run("game.force = {boosts:['castle','decree']}; game.spin()");
    check('Royal Court waits for SPIN', await until('game.inCourt && !!game.respinWaiter'), 'button: ' + (await js('game.hud.spinBtn.textContent')));
    await sleep(1500);
    check('still waiting after 1.5s (time to read)', await js('game.inCourt && !!game.respinWaiter'));
    await shot('2-royal-court-waiting');
    await js('game.onSpinButton(); 0');
    check('SPIN starts the bonus', await until('!game.inCourt'));

    check('first respin waits', await until('game.grid.visible && !!game.respinWaiter', 40000));
    check('Boosts card explains the active boosts', (await js('game.hud.fpHelp.textContent')).includes('5x6'), JSON.stringify(await js('game.hud.fpHelp.textContent')));
    await shot('3-bonus-portrait');

    // rotate to landscape in the middle of the bonus, then back
    await rotate(892, 412);
    check('switches to landscape mid-bonus', (await js('document.getElementById("stage").className')) === '' && (await js('L_w = game.app.renderer.width / game.app.renderer.resolution, true')));
    const gridInView = 'game.grid.board.x >= 0 && game.grid.board.x < 1920 && game.grid.board.y >= 0';
    check('bonus grid repositioned for landscape', await js(gridInView), `board at ${await js('Math.round(game.grid.board.x)')},${await js('Math.round(game.grid.board.y)')} scale ${await js('game.grid.board.scale.x.toFixed(2)')}`);
    await shot('4-bonus-rotated-landscape');
    await rotate(412, 892);
    check('back to portrait mid-bonus', (await js('document.getElementById("stage").className')) === 'portrait');
    await shot('5-bonus-back-to-portrait');

    // finish the bonus
    await run('window.__ar = setInterval(() => { if (game.respinWaiter) game.respinWaiter(); }, 300)');
    await until('!game.busy', 120000);
    check('bonus completes and returns to the base game', !(await js('game.busy')));
    await shot('6-after-bonus');
  } catch (e) { console.log('ERROR', e); fails++; }
  console.log(fails ? `\n${fails} FAILED` : '\nAll portrait checks passed');
  app.exit(fails ? 1 : 0);
});
