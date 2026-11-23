// Renders every sound effect and music track offline (inside Electron) and measures its level.
// Used by scripts/audio-levels.cjs (npm run audio:levels).
import { Audio } from '../src/renderer/audio';

const SR = 44100;
type Row = { name: string; peakDb: number; rmsDb: number; activeS: number; brightness: number };

const db = (x: number) => (x <= 1e-9 ? -120 : 20 * Math.log10(x));

function analyse(name: string, buf: AudioBuffer): Row {
  const a = buf.getChannelData(0), b = buf.numberOfChannels > 1 ? buf.getChannelData(1) : a;
  let peak = 0, sum = 0, n = 0, diffSum = 0, absSum = 0;
  // active region: samples within 50 dB of the peak (ignores the silent tail)
  for (let i = 0; i < a.length; i++) peak = Math.max(peak, Math.abs(a[i]), Math.abs(b[i]));
  const floor = peak * 0.00316; // -50 dB
  for (let i = 1; i < a.length; i++) {
    const m = (a[i] + b[i]) / 2;
    if (Math.abs(m) > floor) { sum += m * m; n++; }
    // high-frequency share: energy of the first difference vs the signal (rough "harshness")
    const d = m - (a[i - 1] + b[i - 1]) / 2;
    diffSum += d * d; absSum += m * m;
  }
  return { name, peakDb: +db(peak).toFixed(1), rmsDb: +db(Math.sqrt(sum / Math.max(1, n))).toFixed(1), activeS: +(n / SR).toFixed(2), brightness: +(Math.sqrt(diffSum / Math.max(1e-12, absSum))).toFixed(3) };
}

async function render(name: string, seconds: number, play: (a: Audio, setT: (t: number) => void) => void): Promise<Row> {
  let fakeT = 0;
  (window as any).AudioContext = class extends OfflineAudioContext { constructor() { super(2, Math.ceil(SR * seconds), SR); } };
  const a = new Audio();
  Object.defineProperty(a.ctx, 'currentTime', { get: () => fakeT });
  play(a, (t) => (fakeT = t));
  const timer = (a as any).timer;
  if (timer) clearInterval(timer);
  fakeT = 0;
  const buf = await (a.ctx as unknown as OfflineAudioContext).startRendering();
  return analyse(name, buf);
}

(window as any).runLevels = async () => {
  const rows: Row[] = [];
  const sfx: [string, number, (a: Audio) => void][] = [
    ['click', 0.5, (a) => a.click()],
    ['spinStart', 1, (a) => a.spinStart()],
    ['reelStop', 0.6, (a) => a.reelStop(0)],
    ['crownLand #1', 1.5, (a) => a.crownLand(1)],
    ['crownLand #8', 1.5, (a) => a.crownLand(8)],
    ['heartbeat', 1, (a) => a.heartbeat(1)],
    ['meterFill', 1, (a) => a.meterFill()],
    ['meterFull', 1.5, (a) => a.meterFull()],
    ['drumroll', 1.5, (a) => a.drumroll(1.1)],
    ['fanfare small', 2, (a) => a.fanfare(false)],
    ['fanfare big', 3, (a) => a.fanfare(true)],
    ['coinTick', 0.4, (a) => a.coinTick(0.5)],
    ['coins x8', 1.5, (a) => a.coins(8)],
    ['winSmall', 1.2, (a) => a.winSmall()],
    ['respinTick', 0.5, (a) => a.respinTick()],
    ['collect', 1, (a) => a.collect(3)],
    ['rumble', 2, (a) => a.rumble(1.8)],
    ['scroll', 1.2, (a) => a.scroll()],
    ['knight', 1.5, (a) => a.knight()],
    ['firework', 1.5, (a) => a.firework()],
    ['gasp', 0.8, (a) => a.gasp()],
    ['inactive', 0.8, (a) => a.inactive()],
  ];
  for (const [name, s, fn] of sfx) rows.push(await render(name, s, (a) => fn(a)));
  for (const track of ['base', 'hold', 'feast'] as const) {
    rows.push(await render('music ' + track, 20, (a, setT) => {
      a.playMusic(track);
      for (let t = 0; t < 19.6; t += 0.05) { setT(t); (a as any).schedule(); }
    }));
  }
  return rows;
};
(window as any).levelsReady = true;
