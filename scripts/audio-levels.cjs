// Prints the measured level of every sound effect and music track (rendered offline).
// Usage: npx electron scripts/audio-levels.cjs
const { app, BrowserWindow } = require('electron');
const path = require('path');
const fs = require('fs');
const os = require('os');
const esbuild = require('esbuild');

app.whenReady().then(async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kingmike-audio-'));
  try {
    await esbuild.build({ entryPoints: [path.join(__dirname, 'audio-levels-entry.ts')], bundle: true, format: 'iife', platform: 'browser', outfile: path.join(tmp, 'a.js'), logLevel: 'error' });
    fs.writeFileSync(path.join(tmp, 'index.html'), '<!doctype html><meta charset="utf-8"><script src="a.js"></script>');
    const win = new BrowserWindow({ show: false, webPreferences: { offscreen: true } });
    await win.loadFile(path.join(tmp, 'index.html'));
    const rows = await win.webContents.executeJavaScript('runLevels()');
    console.log('sound'.padEnd(16), 'peak dB'.padStart(8), 'RMS dB'.padStart(8), 'active s'.padStart(9), 'bright'.padStart(7));
    for (const r of rows) console.log(r.name.padEnd(16), String(r.peakDb).padStart(8), String(r.rmsDb).padStart(8), String(r.activeS).padStart(9), String(r.brightness).padStart(7));
  } catch (e) { console.error(e); process.exitCode = 1; }
  fs.rmSync(tmp, { recursive: true, force: true });
  app.exit(process.exitCode || 0);
});
