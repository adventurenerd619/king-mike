import { h, makeModal } from './dom';
import type { StatsBlock } from '../stats';
import { fmt } from '../scene/symbols';

const TABS = ['Overview', 'Royal Treasury', 'Boosts', 'Jackpots', 'Graphs'];
const COMBO_ORDER: [string, string][] = [
  ['none', 'No boosts'], ['castle', 'Castle Expansion'], ['decree', 'Royal Decree'], ['knight', "Knight's Charge"],
  ['castle+decree', 'Castle + Decree'], ['castle+knight', 'Castle + Knight'], ['decree+knight', 'Decree + Knight'], ['castle+decree+knight', "King's Feast"],
];

const stat = (k: string, v: string | number, cls = '') => h('div', { class: 'stat' }, h('span', {}, k), h('b', { class: cls }, String(v)));
const n = (x: number) => x.toLocaleString('en-US');
const date = (iso: string | null) => (iso ? new Date(iso).toLocaleString() : '—');
const dur = (ms: number) => {
  const s = Math.floor(ms / 1000);
  const hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60;
  return `${hh}h ${String(mm).padStart(2, '0')}m ${String(ss).padStart(2, '0')}s`;
};

export class StatsBook {
  modal = makeModal('statsBg', null);
  tab = 0;
  mode: 'session' | 'allTime' = 'session';
  left = h('div', { class: 'page left' });
  right = h('div', { class: 'page right' });
  tabs: HTMLButtonElement[] = [];
  modeBtns: HTMLButtonElement[] = [];
  constructor(private get: (mode: 'session' | 'allTime') => StatsBlock, private onReset: () => void, private click: () => void) {
    const tabsEl = h('div', { class: 'tabs' });
    TABS.forEach((t, i) => {
      const b = h('button', { class: 'tab', onclick: () => { this.click(); this.tab = i; this.render(); } }, t);
      this.tabs.push(b);
      tabsEl.append(b);
    });
    const toggle = h('div', { class: 'toggle' });
    (['session', 'allTime'] as const).forEach((m) => {
      const b = h('button', { class: 'btn small', onclick: () => { this.click(); this.mode = m; this.render(); } }, m === 'session' ? 'This Session' : 'All Time');
      this.modeBtns.push(b);
      toggle.append(b);
    });
    const x = this.modal.x;
    x.remove();
    const book = h('div', { class: 'book' }, tabsEl, toggle, x, this.left, this.right);
    x.className = 'btn red x';
    this.modal.modal.innerHTML = '';
    this.modal.modal.append(book);
  }
  open() { this.render(); this.modal.open(); }

  render() {
    this.tabs.forEach((b, i) => b.classList.toggle('on', i === this.tab));
    this.modeBtns.forEach((b, i) => b.classList.toggle('on', (i === 0) === (this.mode === 'session')));
    const s = this.get(this.mode);
    this.left.innerHTML = '';
    this.right.innerHTML = '';
    const L = this.left, R = this.right;
    const title = this.mode === 'session' ? 'This Session' : 'All Time';
    const resetBtn = h('button', { class: 'btn red small', onclick: () => this.onReset() }, 'Reset Stats');
    switch (this.tab) {
      case 0: {
        const net = s.won - s.wagered;
        L.append(h('h3', {}, `Overview — ${title}`),
          stat('Spins played', n(s.spins)),
          stat('Total wagered', fmt(s.wagered)),
          stat('Total won', fmt(s.won)),
          stat('Net result', (net >= 0 ? '+' : '') + fmt(net), net >= 0 ? 'pos' : 'neg'),
          stat('Actual RTP', s.wagered > 0 ? ((100 * s.won) / s.wagered).toFixed(2) + '%' : '—'),
          stat('Time played', dur(s.timeMs)),
        );
        R.append(h('h3', {}, 'The Treasury Ledger'),
          stat('Funds added', fmt(s.creditsAdded)),
          stat('Cash outs', n(s.cashOuts)),
          stat('Bonus buys purchased', `${n(s.buysStandard + s.buysRoyal)} (${n(s.buysStandard)} std / ${n(s.buysRoyal)} royal)`),
          stat('Spent on bonus buys', fmt(s.buySpent)),
          stat('Biggest single win', s.biggestWin ? `${fmt(s.biggestWin)} (${s.biggestWinX}x bet)` : '—'),
          stat('Longest winless streak', `${n(s.longestWinless)} spins`),
          stat('Best winning streak', `${n(s.bestWinStreak)} spins`),
          s.debugActions ? stat('Debug actions (excluded)', n(s.debugActions)) : '',
        );
        break;
      }
      case 1: {
        const trig = s.featNatural + s.featBought;
        L.append(h('h3', {}, `Royal Treasury — ${title}`),
          stat('Times triggered', n(trig)),
          stat('  · Natural', n(s.featNatural)),
          stat('  · Bought', n(s.featBought)),
          stat('Trigger frequency', s.featNatural ? `1 in ${(s.spins / s.featNatural).toFixed(1)} spins` : '—'),
          stat('Average feature win', trig ? fmt(s.featTotalWin / trig) : '—'),
          stat('Best feature win', fmt(s.featBest)),
          stat('Grids filled', n(s.gridsFilled)),
        );
        const tot = s.crowns.gold + s.crowns.blue + s.crowns.purple + s.crowns.red;
        R.append(h('h3', {}, 'Crowns Collected'),
          stat('Total Crowns', n(tot)),
          stat('Gold Crowns', n(s.crowns.gold)),
          stat('Blue Crowns', n(s.crowns.blue)),
          stat('Purple Crowns', n(s.crowns.purple)),
          stat('Red Crowns', n(s.crowns.red)),
        );
        break;
      }
      case 2: {
        L.append(h('h3', {}, `Royal Boosts — ${title}`),
          stat('Castle Expansion', n(s.boosts.castle)),
          stat('Royal Decree', n(s.boosts.decree)),
          stat("Knight's Charge", n(s.boosts.knight)),
          stat('From full meters', n(s.fromMeter)),
          stat('From Crowns', n(s.fromCrown)),
          stat('From bonus buys', n(s.fromBuy)),
          stat('Best Decree multiplier', s.bestDecree ? 'x' + s.bestDecree : '—'),
          stat('Best Knight collect', fmt(s.bestKnight)),
          stat('Meters filled (blue / purple / red)', `${s.metersFilled.blue} / ${s.metersFilled.purple} / ${s.metersFilled.red}`),
        );
        R.append(h('h3', {}, 'Combinations'), ...COMBO_ORDER.map(([k, l]) => stat(l, n(s.combos[k] || 0))));
        break;
      }
      case 3: {
        L.append(h('h3', {}, `Jackpots — ${title}`), ...(['MINI', 'MINOR', 'MAJOR', 'GRAND'] as const).flatMap((t) => {
          const j = s.jackpots[t];
          return [h('div', { style: { marginTop: '10px', fontWeight: 'bold', fontSize: '25px', color: '#8a4030' } }, t),
            stat('Wins', n(j.count)), stat('Biggest', j.biggest ? fmt(j.biggest) : '—'), stat('Last won', date(j.last))];
        }));
        const table = h('table', { class: 'hof' }, h('tr', {}, h('th', {}, '#'), h('th', {}, 'Win'), h('th', {}, 'Bet'), h('th', {}, 'Feature'), h('th', {}, 'Date')));
        s.hall.forEach((e, i) => table.append(h('tr', {}, h('td', {}, String(i + 1)), h('td', {}, `${fmt(e.amount)} (${e.x}x)`), h('td', {}, fmt(e.bet)), h('td', {}, e.feature), h('td', {}, new Date(e.date).toLocaleDateString()))));
        R.append(h('h3', {}, 'Hall of Fame'), s.hall.length ? table : h('p', { class: 'note' }, 'No wins recorded yet. Fortune awaits!'));
        break;
      }
      case 4: {
        const c1 = h('canvas', { width: 1300, height: 860 }) as HTMLCanvasElement;
        const c2 = h('canvas', { width: 1300, height: 860 }) as HTMLCanvasElement;
        L.append(h('h3', {}, 'Balance — last 500 spins'), c1);
        R.append(h('h3', {}, 'Win size distribution'), c2);
        requestAnimationFrame(() => { drawLine(c1, s.balance); drawBars(c2, s.winDist); });
        break;
      }
    }
    R.append(h('div', { class: 'foot' }, h('span', { class: 'note' }, 'Esc to close · LB / RB: page · LT / RT: session / all time'), resetBtn));
  }
}

function drawLine(c: HTMLCanvasElement, data: number[]) {
  const g = c.getContext('2d')!;
  const W = c.width, H = c.height, P = 90;
  g.clearRect(0, 0, W, H);
  g.font = 'bold 30px Georgia';
  g.fillStyle = '#3b1d0e';
  if (data.length < 2) { g.fillText('Spin a few times to see your royal fortunes plotted here.', 60, H / 2); return; }
  const min = Math.min(...data), max = Math.max(...data);
  const lo = min - (max - min) * 0.08 - 0.01, hi = max + (max - min) * 0.08 + 0.01;
  const X = (i: number) => P + (i / (data.length - 1)) * (W - P - 30);
  const Y = (v: number) => H - P + 10 - ((v - lo) / (hi - lo)) * (H - P - 40);
  g.strokeStyle = 'rgba(59,29,14,.25)'; g.lineWidth = 2;
  for (let i = 0; i <= 4; i++) {
    const v = lo + ((hi - lo) * i) / 4;
    g.beginPath(); g.moveTo(P, Y(v)); g.lineTo(W - 30, Y(v)); g.stroke();
    g.fillText(v >= 1000 ? Math.round(v).toLocaleString() : hi - lo < 20 ? v.toFixed(2) : v.toFixed(0), 6, Y(v) + 10);
  }
  const grad = g.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, 'rgba(179,18,46,.35)'); grad.addColorStop(1, 'rgba(179,18,46,0)');
  g.beginPath(); g.moveTo(X(0), Y(data[0]));
  data.forEach((v, i) => g.lineTo(X(i), Y(v)));
  g.lineTo(X(data.length - 1), H - P + 10); g.lineTo(X(0), H - P + 10); g.closePath();
  g.fillStyle = grad; g.fill();
  g.beginPath(); data.forEach((v, i) => (i ? g.lineTo(X(i), Y(v)) : g.moveTo(X(i), Y(v))));
  g.strokeStyle = '#8a4030'; g.lineWidth = 5; g.lineJoin = 'round'; g.stroke();
  g.fillStyle = '#3b1d0e';
  g.fillText(`${data.length} spins`, W / 2 - 60, H - 20);
}

function drawBars(c: HTMLCanvasElement, d: number[]) {
  const g = c.getContext('2d')!;
  const W = c.width, H = c.height, P = 100;
  g.clearRect(0, 0, W, H);
  const labels = ['No win', '<1x', '1-5x', '5-25x', '25-100x', '100x+'];
  const cols = ['#8a7a62', '#9fb7c9', '#a3bf8a', '#d8bb78', '#d09a74', '#8a4030'];
  const total = d.reduce((a, b) => a + b, 0) || 1;
  const max = Math.max(...d, 1);
  const bw = (W - P - 40) / d.length;
  g.font = 'bold 28px Georgia';
  d.forEach((v, i) => {
    const bh = (v / max) * (H - P - 80);
    const x = P + i * bw + 14, y = H - P - bh;
    g.fillStyle = cols[i];
    g.strokeStyle = '#3b1d0e'; g.lineWidth = 4;
    g.beginPath(); g.roundRect(x, y, bw - 28, bh, 10); g.fill(); g.stroke();
    g.fillStyle = '#3b1d0e';
    g.textAlign = 'center';
    g.fillText(labels[i], x + (bw - 28) / 2, H - P + 40);
    g.fillText(`${((100 * v) / total).toFixed(1)}%`, x + (bw - 28) / 2, y - 14);
  });
  g.textAlign = 'left';
}
