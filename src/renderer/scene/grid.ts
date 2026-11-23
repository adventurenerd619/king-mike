import { Container, Graphics, Sprite, Text } from 'pixi.js';
import { SymbolView, CELL_W, CELL_H, textStyle, fmtShort } from './symbols';
import { L } from '../layout';
import { TEX } from '../art/textures';
import { tween, wait, ease, every } from '../tween';
import type { FeatureCell, FeatureResult, FeatureStep } from '../../engine/game';
import { REELS, EXPANDED_ROWS } from '../../config/math';
import type { Effects } from './effects';
import type { Audio } from '../audio';


interface Cell { slot: Graphics; view: SymbolView; spinner: Sprite; cell: FeatureCell | null }

/** The Royal Treasury hold & spin grid (always 5x6 internally; top 3 rows hidden unless expanded). */
export class Grid extends Container {
  cells: Cell[] = [];
  walls: Sprite[] = [];
  frame3 = new Sprite(TEX.frame3);
  frame6 = new Sprite(TEX.frame6);
  board = new Container();
  rows = 3;
  bet = 1;
  spinning = false;
  private spinT = 0;
  constructor(private fx: Effects, private audio: Audio) {
    super();
    this.frame6.visible = false;
    this.addChild(this.frame3, this.frame6, this.board);
    for (let r = 0; r < EXPANDED_ROWS; r++) for (let c = 0; c < REELS; c++) {
      const slot = new Graphics().roundRect(6, 6, CELL_W - 12, CELL_H - 12, 16).fill({ color: 0x141b1c, alpha: 0.75 }).stroke({ color: 0x9a7740, width: 3, alpha: 0.7 });
      slot.position.set(c * CELL_W, r * CELL_H);
      const spinner = new Sprite(TEX.crown_gold);
      spinner.anchor.set(0.5);
      spinner.scale.set(0.3);
      spinner.alpha = 0;
      spinner.position.set(c * CELL_W + CELL_W / 2, r * CELL_H + CELL_H / 2);
      const view = new SymbolView();
      view.position.set(c * CELL_W + CELL_W / 2, r * CELL_H + CELL_H / 2);
      view.visible = false;
      this.board.addChild(slot, spinner, view);
      this.cells.push({ slot, view, spinner, cell: null });
    }
    // castle walls covering the extra rows (rise during expansion)
    const wallLayer = new Container();
    const wallMask = new Graphics().rect(0, 0, CELL_W * REELS, CELL_H * 3).fill(0xffffff);
    this.board.addChild(wallMask, wallLayer);
    wallLayer.mask = wallMask;
    for (let c = 0; c < REELS; c++) {
      const w = new Sprite(TEX.wall);
      w.position.set(c * CELL_W, 0);
      w.visible = false;
      this.walls.push(w);
      wallLayer.addChild(w);
    }
    this.visible = false;
  }

  private layout3() {
    this.board.scale.set(1);
    this.board.position.set(L.reelX, L.reelY - 3 * CELL_H);
    this.frame3.position.set(L.reelX - 40, L.reelY - 40);
    this.frame3.visible = true; this.frame3.alpha = 1;
    this.frame6.visible = false;
    for (let i = 0; i < 15; i++) { this.cells[i].slot.visible = false; this.cells[i].view.visible = false; this.cells[i].spinner.visible = false; }
  }

  setup(f: FeatureResult, bet: number) {
    this.bet = bet;
    this.rows = 3;
    for (const c of this.cells) { c.cell = null; c.view.visible = false; c.slot.visible = true; c.spinner.visible = true; c.spinner.alpha = 0; c.view.scale.set(1); c.view.alpha = 1; }
    for (const w of this.walls) w.visible = false;
    this.layout3();
    const off = f.rows === 6 ? 0 : 15; // feature positions for a 3-row grid map to internal rows 3..5
    for (const it of f.initial) {
      const idx = it.pos + off;
      this.place(idx, { ...it.cell });
    }
    this.visible = true;
    this.posOffset = off;
  }
  posOffset = 15;

  place(idx: number, cell: FeatureCell) {
    const c = this.cells[idx];
    c.cell = cell;
    c.view.visible = true;
    c.view.setFeatureCell(cell, this.bet);
    c.spinner.alpha = 0;
  }

  cellCenter(pos: number) {
    const idx = pos + this.posOffset;
    const col = idx % REELS, row = Math.floor(idx / REELS);
    const s = this.board.scale.x;
    return { x: this.board.x + (col * CELL_W + CELL_W / 2) * s, y: this.board.y + (row * CELL_H + CELL_H / 2) * s };
  }
  view(pos: number) { return this.cells[pos + this.posOffset].view; }

  async expand() {
    // walls rise into the new rows, the grid zooms out, then the walls crumble away
    this.audio.rumble(1.8);
    for (let i = 0; i < 15; i++) { this.cells[i].slot.visible = true; this.cells[i].spinner.visible = true; }
    const { s, x: SIX_X, y: SIX_Y } = L.six;
    this.frame6.scale.set(s);
    this.frame6.position.set(SIX_X - 40 * s, SIX_Y - 40 * s);
    this.frame6.visible = true;
    this.frame6.alpha = 0;
    tween(this.frame3, { alpha: 0 }, 600);
    tween(this.frame6, { alpha: 1 }, 600);
    await tween(this.board, { 'scale.x': s, 'scale.y': s, x: SIX_X, y: SIX_Y }, 900, ease.inOutQuad);
    this.frame3.visible = false;
    this.walls.forEach((w, i) => { w.visible = true; w.y = 3 * CELL_H; w.alpha = 1; });
    await Promise.all(this.walls.map((w, i) => tween(w, { y: 0 }, 700, ease.outBack, i * 120)));
    for (let i = 0; i < 8; i++) this.fx.sparkleBurst(SIX_X + Math.random() * CELL_W * REELS * s, SIX_Y + 3 * CELL_H * s, 0xd9c9a0, 6, 0.8);
    await wait(500);
    this.audio.reelStop(0);
    await Promise.all(this.walls.map((w, i) => tween(w, { alpha: 0 }, 500, ease.linear, i * 80)));
    for (const w of this.walls) w.visible = false;
    this.rows = 6;
  }

  /** Animate one respin step. */
  async playStep(step: FeatureStep, turbo: boolean, landedSoFar: { n: number }) {
    const firstRow = this.rows === 6 ? 0 : 3;
    const empties: number[] = [];
    for (let i = firstRow * REELS; i < 30; i++) if (!this.cells[i].cell) empties.push(i);
    this.spinning = true;
    this.spinT = 0;
    const spinMs = turbo ? 350 : 800;
    const stopped = new Set<number>();
    const stopSpinner = every((dt) => {
      if (!this.spinning) return false;
      this.spinT += dt;
      for (const i of empties) {
        const c = this.cells[i];
        if (c.cell || stopped.has(i)) continue;
        c.spinner.alpha = 0.35;
        const ph = (this.spinT * 0.02 + i * 0.7) % 1;
        c.spinner.y = Math.floor(i / REELS) * CELL_H + CELL_H / 2 + (ph - 0.5) * CELL_H * 0.7;
        if (Math.random() < 0.08) c.spinner.texture = TEX[['crown_gold', 'crown_gold', 'crown_blue', 'crown_purple', 'crown_red'][Math.floor(Math.random() * 5)]];
      }
    });
    void stopSpinner;
    await wait(spinMs);
    // land in order, column by column
    const landMap = new Map<number, FeatureCell>();
    for (const l of step.landings) landMap.set(l.pos + this.posOffset, l.cell);
    const knightIdx = step.knight ? step.knight.pos + this.posOffset : -1;
    const order = [...empties].sort((a, b) => (a % REELS) - (b % REELS) || a - b);
    for (const i of order) {
      const c = this.cells[i];
      stopped.add(i);
      c.spinner.alpha = 0;
      const cell = landMap.get(i);
      if (cell) {
        landedSoFar.n++;
        this.audio.crownLand(landedSoFar.n);
        this.place(i, { ...cell });
        c.view.scale.set(1.5);
        tween(c.view.scale, { x: 1, y: 1 }, 350, ease.outBack);
        const p = this.cellCenter(i - this.posOffset);
        this.fx.sparkleBurst(p.x, p.y, 0xe8d2a0, 14);
        await wait(turbo ? 60 : 160);
      } else if (i === knightIdx) {
        // knight handled below
      } else {
        await wait(turbo ? 6 : 18);
      }
    }
    this.spinning = false;
    if (step.knight) await this.knightEvent(step, turbo);
  }

  private async knightEvent(step: FeatureStep, turbo: boolean) {
    const k = step.knight!;
    const idx = k.pos + this.posOffset;
    const c = this.cells[idx];
    this.audio.knight();
    const kp = this.cellCenter(k.pos);
    const knightCell: FeatureCell = { kind: 'knight', color: 'red', value: k.type === 'collect' ? 0 : 0 };
    this.place(idx, knightCell);
    c.view.valueText.text = k.type === 'collect' ? 'COLLECT' : `+${fmtShort(Math.round(k.amount * this.bet * 100) / 100)}`;
    c.view.valueText.style.fontSize = 26;
    c.view.scale.set(0.2);
    await tween(c.view.scale, { x: 1.15, y: 1.15 }, 400, ease.outBack);
    this.fx.sparkleBurst(kp.x, kp.y, 0xb46a52, 24, 0.9);
    await wait(turbo ? 150 : 400);
    if (k.type === 'upgrade') {
      // charge: the bonus flies to every crown
      await Promise.all(k.affected.map(async (pos, n) => {
        await wait(n * (turbo ? 20 : 60));
        await this.fx.fly(kp, this.cellCenter(pos), 0xb46a52, turbo ? 250 : 450);
        const v = this.cells[pos + this.posOffset];
        if (v.cell) {
          v.cell.value += k.amount;
          v.view.setFeatureCell(v.cell, this.bet);
          v.view.scale.set(1.3);
          tween(v.view.scale, { x: 1, y: 1 }, 300, ease.outBack);
        }
      }));
      this.audio.coins(4);
      await tween(c.view, { alpha: 0 }, 300);
      c.view.visible = false; c.view.alpha = 1; c.cell = null;
    } else {
      // collect: crown values fly into the knight, who stays
      let sum = 0;
      for (const pos of k.affected) {
        const v = this.cells[pos + this.posOffset];
        await this.fx.fly(this.cellCenter(pos), kp, 0xcfae6c, turbo ? 140 : 260);
        sum += v.cell ? v.cell.value : 0;
        this.audio.collect(sum);
        c.view.valueText.text = fmtShort(Math.round(sum * this.bet * 100) / 100);
        c.view.valueText.style.fontSize = 30;
      }
      c.cell = { kind: 'knight', color: 'red', value: k.amount };
      c.view.setFeatureCell(c.cell, this.bet);
      await tween(c.view.scale, { x: 1, y: 1 }, 300, ease.outBack);
    }
  }

  /** Multiply displayed values by the decree. */
  async applyDecree(mult: number) {
    for (const c of this.cells) {
      if (!c.cell || c.cell.jackpot || !c.view.visible) continue;
      const credits = Math.round(c.cell.value * this.bet * mult * 100) / 100;
      c.view.valueText.text = fmtShort(credits);
      c.view.valueText.style.fill = '#b9a8c9';
      c.view.scale.set(1.25);
      tween(c.view.scale, { x: 1, y: 1 }, 400, ease.outBack);
      await wait(40);
    }
  }

  /** Re-position the grid for a new screen layout (also mid-bonus, after rotating the phone). */
  relayout() {
    if (this.rows === 6) {
      const { s, x, y } = L.six;
      this.board.scale.set(s);
      this.board.position.set(x, y);
      this.frame6.scale.set(s);
      this.frame6.position.set(x - 40 * s, y - 40 * s);
    } else {
      this.board.scale.set(1);
      this.board.position.set(L.reelX, L.reelY - 3 * CELL_H);
      this.frame3.position.set(L.reelX - 40, L.reelY - 40);
    }
  }

  hide() {
    this.visible = false;
    this.layout3();
  }

  badgeText(t: string) {
    const tx = new Text({ text: t, style: textStyle(54) });
    tx.anchor.set(0.5);
    return tx;
  }
}
