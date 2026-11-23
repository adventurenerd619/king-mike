// Drives menus with simulated controller presses (via game.onPad) and checks the cursor + page switching.
// Usage: npm run build && npx electron scripts/test-controller-ui.cjs <screenshotDir>
const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const { createSaveStore } = require('../app/saveStore.js');

const out = path.resolve(process.argv[2] || 'controller-out');
fs.mkdirSync(out, { recursive: true });
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kingmike-pad-'));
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
const P = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, VIEW: 8, START: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };

app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 1600, height: 900, useContentSize: true, show: true,
    webPreferences: { preload: path.join(__dirname, '..', 'app', 'preload.js'), contextIsolation: true, backgroundThrottling: false } });
  await win.loadFile(path.join(__dirname, '..', 'app', 'renderer', 'index.html'));
  const js = (c) => win.webContents.executeJavaScript(c);
  const pad = async (b, wait = 120) => { await js(`game.onPad(${b}); 0`); await sleep(wait); };
  const shot = async (n) => fs.writeFileSync(path.join(out, n + '.png'), (await win.webContents.capturePage()).toPNG());
  const cursor = () => js("game.padCursor ? (game.padCursor.textContent.trim() || game.padCursor.tagName) + '|' + game.padCursor.classList.contains('pad-focus') : 'none'");
  try {
    for (let i = 0; i < 60 && !(await js('!!(window.game && game.hud)')); i++) await sleep(100);
    await sleep(800);

    // auto-spin menu
    await pad(P.X, 200);
    check('X opens auto-spin with the cursor on the first option', (await cursor()) === '10|true', await cursor());
    await pad(P.DOWN); await pad(P.DOWN);
    check('D-pad moves the highlighted option', (await cursor()) === '50|true', await cursor());
    await shot('1-auto-menu-cursor');
    await pad(P.B);

    // add funds: no keyboard, quick options reachable
    await js('game.openCredits(); 0'); await sleep(300);
    check('Add Funds does not focus the amount box (no on-screen keyboard)', !(await js("document.activeElement === game.hud.creditInput")));
    await pad(P.DOWN, 150);
    check('cursor starts on the first quick option', (await cursor()).startsWith('+$100'), await cursor());
    await pad(P.DOWN); await pad(P.DOWN); await pad(P.DOWN);
    check('moving onto the amount box highlights it without focusing it', (await cursor()) === 'INPUT|true' && !(await js('document.activeElement === game.hud.creditInput')), await cursor());
    await shot('2-add-funds-cursor');
    await pad(P.A);
    check('A on the amount box focuses it (opens the keyboard on devices)', await js('document.activeElement === game.hud.creditInput'));
    await pad(P.B);

    // stats: LB / RB pages, LT / RT session / all time
    await pad(P.VIEW, 300);
    const t0 = await js('game.book.tab');
    await pad(P.RB); await pad(P.RB);
    check('RB moves forward through Stats pages', (await js('game.book.tab')) === (t0 + 2) % 5, `tab ${await js('game.book.tab')}`);
    await pad(P.LB);
    check('LB moves back', (await js('game.book.tab')) === (t0 + 1) % 5);
    for (let i = 0; i < 4; i++) await pad(P.RB);
    check('pages wrap around', (await js('game.book.tab')) === t0);
    const m0 = await js('game.book.mode');
    await pad(P.RT);
    check('RT switches This Session / All Time', (await js('game.book.mode')) !== m0);
    await pad(P.RB);
    check('active tab gets the cursor', (await cursor()).endsWith('|true'), await cursor());
    await shot('3-stats-page');
    await pad(P.B);

    // rules / paytable (Start menu)
    await pad(P.START, 300);
    const p0 = await js('game.paytable.tab');
    await pad(P.RB);
    check('RB changes Rules page', (await js('game.paytable.tab')) === (p0 + 1) % 4);
    await pad(P.LB); await pad(P.LB);
    check('LB wraps backwards', (await js('game.paytable.tab')) === (p0 + 3) % 4);
    await shot('4-rules-page');
    await pad(P.B);
    check('menus closed again', !(await js('game.anyModalOpen()')));
  } catch (e) { console.log('ERROR', e); fails++; }
  console.log(fails ? `\n${fails} FAILED` : '\nAll controller UI checks passed');
  app.exit(fails ? 1 : 0);
});
