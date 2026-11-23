import 'pixi.js/unsafe-eval';
import { Application, Container, Sprite } from 'pixi.js';
import { loadTextures, TEX } from './art/textures';
import { Audio } from './audio';
import { initTweens, wait, every, clock, tween, ease } from './tween';
import { loadSave, writeSave, loadStatus, type SaveData } from './save';
import { newStats, recordResult, type StatsBlock } from './stats';
import { Background } from './scene/background';
import { Reels } from './scene/reels';
import { L, setLayout, preferredOrientation, portraitHeight, type Orientation } from './layout';
import { Mascot } from './scene/mascot';
import { Effects } from './scene/effects';
import { Overlays } from './scene/overlays';
import { Grid } from './scene/grid';
import { fmt, GLOW_TINT, money, denomLabel } from './scene/symbols';
import { buildHud, type Hud } from './ui/hud';
import { StatsBook } from './ui/statsBook';
import { Paytable } from './ui/paytable';
import { h } from './ui/dom';
import * as platform from './platform';
import { GamepadInput, PAD } from './gamepad';
import {
  BET_CREDITS, DENOMINATIONS, ADD_CREDIT_MAX, JACKPOT_TIERS, JACKPOT_IDLE_CREEP, JACKPOT_IDLE_CAP, METERS, STARTING_CREDITS, WIN_TIERS, SYM,
  REELS, ROWS, BOOST_KEYS, type BoostKey, type JackpotTier,
} from '../config/math';
import {
  playSpin, playBonusBuy, jackpotValue, metersFor, bonusBuyCost, type SpinResult, type ForceOptions, type FeatureCell,
} from '../engine/game';
import { makeGameRng } from '../engine/rng';

const r2 = (x: number) => Math.round(x * 100) / 100;

class Game {
  app!: Application;
  save!: SaveData;
  audio = new Audio();
  rng = makeGameRng();
  hud!: Hud;
  bg!: Background;
  reels!: Reels;
  mascot!: Mascot;
  fx!: Effects;
  overlays!: Overlays;
  grid!: Grid;
  book!: StatsBook;
  paytable!: Paytable;
  busy = false;
  inFeature = false;
  autoLeft = 0;
  autoUntilFeature = false;
  force: ForceOptions | null = null;
  jpShown: Record<string, number> = { MINI: 0, MINOR: 0, MAJOR: 0, GRAND: 0 };
  heartbeatOn = false;
  confirmAction: (() => void) | null = null;

  get bet() { return r2(BET_CREDITS[this.save.betIndex] * DENOMINATIONS[this.save.settings.denomIndex]); }
  lastWin: number | null = null;
  /** Part of the current spin's win already credited to the saved balance but not yet revealed on screen. */
  pendingWin = 0;
  /** Player asked to speed up the rest of the current feature (click or Space). */
  fast = false;
  /** Balance as the player should currently see it (the real balance minus wins still being presented). */
  displayBalance() { return r2(this.save.balance - this.pendingWin); }
  get turbo() { return this.save.settings.turbo; }

  async boot() {
    const stage = document.getElementById('stage')!;
    // pick portrait/landscape before anything is built
    setLayout(preferredOrientation(window.innerWidth, window.innerHeight), window.innerWidth, window.innerHeight);
    this.applyStageSize();
    this.fit();
    window.addEventListener('resize', () => this.fit());
    this.save = await loadSave();
    Object.assign(this.audio.settings, this.save.settings);
    this.audio.apply();

    this.app = new Application();
    await this.app.init({ width: L.w, height: L.h, background: '#1a1612', antialias: true, autoDensity: true, resolution: this.renderRes() });
    document.getElementById('pixi')!.appendChild(this.app.canvas);
    initTweens(this.app.ticker);
    const fill = document.getElementById('loadFill')!;
    await loadTextures((p) => (fill.style.width = `${Math.round(p * 100)}%`));

    this.buildScene();
    this.hud = buildHud(document.getElementById('ui')!);
    this.book = new StatsBook((m) => this.save[m], () => this.askResetStats(), () => this.audio.click());
    this.paytable = new Paytable(() => this.bet, () => this.audio.click());
    document.getElementById('ui')!.append(this.book.modal.bg, this.paytable.modal.bg);
    this.wireUi();
    this.buildDebug();
    const ui = document.getElementById('ui')!;
    this.overlays.onDim = (on) => ui.classList.toggle('dimmed', on);
    this.refreshAll();
    this.applyDisplay();

    this.app.ticker.add((t) => this.tick(t.deltaMS));
    this.pad = new GamepadInput((b) => this.onPad(b), () => this.toast('Controller connected — A: spin · B: back · X: auto · Y: bonus buy · D-pad: bet · LB/RB: denomination · Start: rules · View: stats', 6000));
    this.app.ticker.add(() => this.pad.poll(performance.now()));
    platform.onBackButton(() => this.onBack());
    platform.onPauseResume(
      () => { writeSave(this.save, true); if (platform.isNative) this.audio.ctx.suspend(); },
      () => { if (platform.isNative && this.audioStarted) this.audio.resume(); },
    );
    if (!platform.canToggleFullscreen()) this.hud.btnFull.style.display = 'none';
    document.body.dataset.platform = platform.platformName;
    setInterval(() => this.secondTick(), 1000);
    window.addEventListener('beforeunload', () => writeSave(this.save, true));

    const loading = document.getElementById('loading')!;
    loading.style.opacity = '0';
    setTimeout(() => loading.remove(), 700);
    if (loadStatus === 'recovered') setTimeout(() => this.toast('Your save file was damaged, so it was restored from the most recent backup.', 7000), 900);
    if (loadStatus === 'reset') setTimeout(() => this.toast('Your save file could not be read and no backup was usable. A copy was kept, and a new game has started.', 9000), 900);
    const startAudio = () => {
      this.audio.resume();
      this.audioStarted = true;
      this.audio.playMusic('base');
      window.removeEventListener('pointerdown', startAudio);
      window.removeEventListener('keydown', startAudio);
    };
    window.addEventListener('pointerdown', startAudio);
    window.addEventListener('keydown', startAudio);
    void stage;
  }

  renderRes() {
    const s = Math.min(window.innerWidth / L.w, window.innerHeight / L.h);
    return Math.max(0.5, Math.min(2, s * (window.devicePixelRatio || 1)));
  }
  fit() {
    const stage = document.getElementById('stage')!;
    const W = window.innerWidth, H = window.innerHeight;
    // the screen was turned (or resized to a different shape): switch layout right away, even mid-bonus
    const want = preferredOrientation(W, H);
    const wantH = want === 'portrait' ? portraitHeight(W, H) : L.h;
    if ((want !== L.orientation || wantH !== L.h) && this.app?.renderer && this.reels) this.applyLayout(want);
    const s = Math.min(W / L.w, H / L.h);
    stage.style.transform = `translate(${(W - L.w * s) / 2}px, ${(H - L.h * s) / 2}px) scale(${s})`;
    if (this.app?.renderer) this.app.renderer.resize(L.w, L.h, this.renderRes());
  }

  frame!: Sprite;
  /** Size the DOM stage for the active layout (CSS switches the UI via the .portrait class). */
  applyStageSize() {
    const stage = document.getElementById('stage')!;
    stage.style.width = L.w + 'px';
    stage.style.height = L.h + 'px';
    stage.classList.toggle('portrait', L.orientation === 'portrait');
    stage.style.setProperty('--p-meters', (L.metersTop ?? 0) + 'px');
    stage.style.setProperty('--p-panel', (L.panelTop ?? 0) + 'px');
    stage.style.setProperty('--p-panel-left', (L.panelLeft ?? 360) + 'px');
  }
  /** Re-position the Pixi scene for the active layout. */
  relayoutScene() {
    this.bg.relayout();
    this.reels.relayout();
    this.frame.position.set(L.reelX - 40, L.reelY - 40);
    this.mascot.position.set(L.mascot.x, L.mascot.y);
    this.mascot.scale.set(L.mascot.s);
    this.overlays.relayout();
    this.grid.relayout();
  }
  applyLayout(o: Orientation) {
    setLayout(o, window.innerWidth, window.innerHeight);
    this.applyStageSize();
    this.relayoutScene();
    this.fit();
  }

  buildScene() {
    const st = this.app.stage;
    this.bg = new Background();
    this.reels = new Reels(() => this.bet);
    const frame = new Sprite(TEX.frame3);
    this.frame = frame;
    this.mascot = new Mascot();
    this.mascot.eventMode = 'static';
    this.mascot.cursor = 'pointer';
    this.mascot.on('pointerdown', () => { this.mascot.poke(); this.mascot.cheer(900); this.audio.coins(2); });
    this.fx = new Effects(this.app.renderer);
    this.grid = new Grid(this.fx, this.audio);
    this.overlays = new Overlays(this.fx, this.audio, this.mascot);
    const reelLayer = new Container();
    reelLayer.addChild(frame, this.reels);
    (this as any).reelLayer = reelLayer;
    st.addChild(this.bg, reelLayer, this.grid, this.mascot, this.overlays, this.fx);
    // overlays should sit above fx text-wise but fx (coins) above dim: put fx above overlays' dim but keep overlay text readable
    st.setChildIndex(this.fx, st.children.length - 1);
    this.relayoutScene();
  }

  tick(dt: number) {
    this.bg.update(dt);
    this.reels.update(dt);
    this.mascot.update(dt);
    this.fx.tick(dt);
    this.overlays.update(dt);
    // jackpot display easing
    if (!this.inFeature) {
      for (const t of JACKPOT_TIERS) {
        const target = jackpotValue(this.save.math, t, this.bet);
        const cur = this.jpShown[t];
        const nv = Math.abs(target - cur) < 0.005 ? target : cur + (target - cur) * Math.min(1, dt / 250);
        if (nv !== cur) { this.jpShown[t] = nv; this.hud.jpVals[t].textContent = fmt(nv); }
      }
    }
  }

  secondTick() {
    if (document.visibilityState === 'visible') {
      this.save.session.timeMs += 1000;
      this.save.allTime.timeMs += 1000;
    }
    if (!this.inFeature) {
      for (const t of JACKPOT_TIERS) {
        if (this.save.math.jackpotExtra[t] < JACKPOT_IDLE_CAP[t]) this.save.math.jackpotExtra[t] += JACKPOT_IDLE_CREEP[t];
      }
    }
    writeSave(this.save);
  }

  // ================= UI wiring =================
  wireUi() {
    const u = this.hud;
    const click = (el: HTMLElement, fn: () => void) => el.addEventListener('click', () => { this.audio.resume(); this.audio.click(); fn(); });
    // SPIN has no button click of its own: the spin start ping is its sound
    u.spinBtn.addEventListener('click', () => { this.audio.resume(); this.onSpinButton(); });
    click(u.betMinus, () => this.changeBet(-1));
    click(u.betPlus, () => this.changeBet(1));
    click(u.btnTurbo, () => { this.save.settings.turbo = !this.save.settings.turbo; this.refreshAll(); writeSave(this.save); });
    click(u.btnAuto, () => {
      if (this.autoLeft || this.autoUntilFeature) { this.stopAuto(); return; }
      u.autoMenu.style.display = u.autoMenu.style.display === 'flex' ? 'none' : 'flex';
    });
    for (const b of u.autoOpts) click(b, () => {
      const n = Number(b.dataset.n);
      u.autoMenu.style.display = 'none';
      if (n < 0) { this.autoUntilFeature = true; this.autoLeft = 0; } else { this.autoLeft = n; this.autoUntilFeature = false; }
      this.refreshAll();
      if (!this.busy) this.spin();
    });
    click(u.btnAdd, () => { if (!this.busy) this.openCredits(); });
    click(u.creditAddBtn, () => this.addCustomCredits());
    u.creditInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); this.audio.click(); this.addCustomCredits(); } });
    u.creditInput.addEventListener('input', () => this.updateCreditHint());
    for (const b of u.creditBtns) click(b, () => this.addCredits(Number(b.dataset.n), false));
    click(u.btnCash, () => this.cashOut());
    click(u.buyBtn, () => this.openBuy());
    click(u.buyStd.btn, () => this.buyBonus('standard'));
    click(u.buyRoyal.btn, () => this.buyBonus('royal'));
    click(u.btnStats, () => this.book.open());
    click(u.btnMenu, () => this.paytable.open());
    click(u.btnSettings, () => this.openSettings());
    click(u.btnFull, () => this.toggleFullscreen());
    for (const b of this.spinLockedControls()) b.addEventListener('click', () => this.busyHint());
    click(u.btnMoney, () => {
      if (this.busy) return;
      this.save.settings.moneyMode = this.save.settings.moneyMode === 'credits' ? 'dollars' : 'credits';
      this.save.settings.moneyModeChosen = true;
      this.applyDisplay();
      writeSave(this.save);
    });
    click(u.btnDenom, () => {
      if (this.busy) return;
      this.buildDenomMenu();
      u.autoMenu.style.display = 'none';
      u.denomMenu.style.display = u.denomMenu.style.display === 'flex' ? 'none' : 'flex';
    });
    for (const k of ['master', 'music', 'sfx'] as const) {
      u.sliders[k].input.addEventListener('input', () => {
        const v = Number(u.sliders[k].input.value) / 100;
        this.save.settings[k] = v;
        this.audio.settings[k] = v;
        this.audio.apply();
        u.sliders[k].v.textContent = Math.round(v * 100) + '%';
        writeSave(this.save);
      });
    }
    click(u.muteBtn, () => { this.save.settings.muted = !this.save.settings.muted; this.audio.settings.muted = this.save.settings.muted; this.audio.apply(); this.openSettings(); writeSave(this.save); });
    click(u.quitBtn, () => { writeSave(this.save, true); platform.quitApp(); });
    click(u.btnFullStats, () => { u.ledger.close(); this.book.mode = 'session'; this.book.open(); });
    click(u.btnNewSession, () => this.newSession());
    click(u.btnContinue, () => u.ledger.close());
    click(u.confirmYes, () => { u.confirm.close(); const a = this.confirmAction; this.confirmAction = null; a?.(); });
    click(u.confirmNo, () => u.confirm.close());

    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey && (e.key === 'd' || e.key === 'D')) { e.preventDefault(); this.toggleDebug(); return; }
      if (e.key === 'Escape') { this.closeTopModal(); return; }
      if (e.key === 'F11' && !(window as any).kingMike) { e.preventDefault(); this.toggleFullscreen(); return; }
      if (e.code === 'Space') {
        e.preventDefault();
        if (e.repeat) return;
        if (this.anyModalOpen()) return;
        this.audio.resume();
        this.onSpinButton();
      }
    });
    window.addEventListener('pointerdown', (e) => {
      this.setPadCursor(null);
      this.mascot.poke();
      // a click on the game area during the feature fast-forwards it (buttons and panels keep their own behavior)
      const t = e.target as HTMLElement;
      if (this.respinWaiter && t && t.tagName === 'CANVAS') { this.respinWaiter(); return; }
      if (this.inFeature && t && t.tagName === 'CANVAS') this.fastForward();
    });
  }

  modals() { return [this.book.modal, this.paytable.modal, this.hud.credits, this.hud.buy, this.hud.settings, this.hud.ledger, this.hud.confirm]; }
  anyModalOpen() { return this.modals().some((m) => m.isOpen()); }
  closeTopModal() {
    const open = this.modals().filter((m) => m.isOpen());
    if (open.length) open[open.length - 1].close();
    this.hud.autoMenu.style.display = 'none';
    this.hud.denomMenu.style.display = 'none';
  }

  toast(msg: string, ms = 2200) {
    const t = this.hud.toast;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout((t as any)._h);
    (t as any)._h = setTimeout(() => t.classList.remove('show'), ms);
  }

  toggleFullscreen() { platform.toggleFullscreen(); }

  // ================= Controller & Android back button =================
  pad!: GamepadInput;
  audioStarted = false;

  /** Buttons inside the top open modal / menu, for D-pad navigation (close buttons last). */
  private focusables(): HTMLElement[] {
    const open = this.modals().filter((m) => m.isOpen());
    let root: HTMLElement | null = open.length ? open[open.length - 1].bg : null;
    if (!root && this.hud.autoMenu.style.display === 'flex') root = this.hud.autoMenu;
    if (!root && this.hud.denomMenu.style.display === 'flex') root = this.hud.denomMenu;
    if (!root) return [];
    const all = Array.from(root.querySelectorAll<HTMLElement>('button:not([disabled]), input')).filter((el) => el.offsetParent !== null);
    const isClose = (el: HTMLElement) => el.classList.contains('x');
    return [...all.filter((el) => !isClose(el)), ...all.filter(isClose)];
  }
  /** The controller cursor: a highlighted element in the open menu (not necessarily DOM-focused). */
  padCursor: HTMLElement | null = null;
  /** Move the controller cursor to an element and highlight it clearly. */
  setPadCursor(el: HTMLElement | null) {
    if (this.padCursor && this.padCursor !== el) this.padCursor.classList.remove('pad-focus');
    this.padCursor = el;
    if (!el) return;
    el.classList.add('pad-focus');
    // focus buttons (keyboard users get the same target) but never text inputs: focusing an input
    // would pop up the on-screen keyboard; that only happens when the player presses A on it
    if (el.tagName === 'BUTTON') el.focus({ preventScroll: true });
    else if (document.activeElement instanceof HTMLElement && document.activeElement !== el) document.activeElement.blur();
    el.scrollIntoView({ block: 'nearest' });
  }
  private moveFocus(dir: 1 | -1) {
    const list = this.focusables();
    if (!list.length) return;
    const cur = this.padCursor && list.includes(this.padCursor) ? this.padCursor : null;
    const i = cur ? list.indexOf(cur) : -1;
    this.setPadCursor(list[(i + dir + list.length) % list.length]);
  }
  /** LB / RB flip pages in the Rules and Stats books; LT / RT switch Stats between session and all time. */
  private padPage(b: number): boolean {
    const dir = b === PAD.RB ? 1 : b === PAD.LB ? -1 : 0;
    if (this.book.modal.isOpen()) {
      if (dir) {
        this.book.tab = (this.book.tab + dir + this.book.tabs.length) % this.book.tabs.length;
        this.book.render();
        this.audio.click();
        this.setPadCursor(this.book.tabs[this.book.tab]);
        return true;
      }
      if (b === PAD.LT || b === PAD.RT) {
        this.book.mode = this.book.mode === 'session' ? 'allTime' : 'session';
        this.book.render();
        this.audio.click();
        return true;
      }
    }
    if (this.paytable.modal.isOpen() && dir) {
      const n = this.paytable.tabBtns.length;
      this.paytable.tab = (this.paytable.tab + dir + n) % n;
      this.paytable.render();
      this.audio.click();
      this.setPadCursor(this.paytable.tabBtns[this.paytable.tab]);
      return true;
    }
    return false;
  }

  onPad(b: number) {
    this.audio.resume();
    if (!this.audioStarted) { this.audioStarted = true; this.audio.playMusic('base'); }
    this.mascot.poke();
    const inMenu = this.focusables().length > 0;
    if (inMenu) {
      if (b === PAD.B) { this.closeTopModal(); return; }
      if (this.padPage(b)) return;
      if (b === PAD.A) {
        const el = this.padCursor && this.focusables().includes(this.padCursor) ? this.padCursor : null;
        if (el && el.tagName === 'BUTTON') el.click();
        else if (el && el.tagName === 'INPUT') el.focus(); // opens the on-screen keyboard where available
        else this.moveFocus(1);
        return;
      }
      if (b === PAD.DOWN || b === PAD.RIGHT) { this.moveFocus(1); return; }
      if (b === PAD.UP || b === PAD.LEFT) { this.moveFocus(-1); return; }
      return;
    }
    switch (b) {
      case PAD.A: this.onSpinButton(); break;
      case PAD.B: if (this.busy) this.overlays.skipCurrent(); break;
      case PAD.X: this.hud.btnAuto.click(); setTimeout(() => this.moveFocus(1), 30); break;
      case PAD.Y: if (!this.busy) { this.openBuy(); setTimeout(() => this.moveFocus(1), 30); } break;
      case PAD.LEFT: this.changeBet(-1); break;
      case PAD.RIGHT: this.changeBet(1); break;
      case PAD.LB: if (!this.busy) this.setDenom(Math.max(0, this.save.settings.denomIndex - 1)); break;
      case PAD.RB: if (!this.busy) this.setDenom(Math.min(DENOMINATIONS.length - 1, this.save.settings.denomIndex + 1)); break;
      case PAD.LT: if (!this.busy) this.hud.btnMoney.click(); break;
      case PAD.RT: this.hud.btnTurbo.click(); break;
      case PAD.START: this.paytable.open(); setTimeout(() => this.moveFocus(1), 30); break;
      case PAD.VIEW: this.book.open(); setTimeout(() => this.moveFocus(1), 30); break;
    }
  }

  /** Android back button: close panels, skip celebrations, or ask before leaving. */
  onBack() {
    if (this.anyModalOpen() || this.hud.autoMenu.style.display === 'flex' || this.hud.denomMenu.style.display === 'flex') { this.closeTopModal(); return; }
    if (this.hud.debug.style.display === 'block') { this.toggleDebug(); return; }
    if (this.busy) { this.overlays.skipCurrent(); this.fastForward(); return; }
    this.hud.confirmText.textContent = 'Leave the castle? Your progress is saved.';
    this.confirmAction = () => { writeSave(this.save, true); platform.quitApp(); };
    this.hud.confirm.open();
  }

  /** Controls that can't be used mid-spin (bet, funds, cash out, denomination, money view, bonus buy). */
  spinLockedControls(): HTMLElement[] {
    const u = this.hud;
    return [u.betMinus, u.betPlus, u.btnAdd, u.btnCash, u.btnDenom, u.btnMoney, u.buyBtn];
  }
  private lastBusyHint = 0;
  /** A gentle note when one of those controls is pressed mid-spin. */
  busyHint() {
    if (!this.busy || performance.now() - this.lastBusyHint < 2000) return;
    this.lastBusyHint = performance.now();
    this.toast(this.inFeature ? 'Available after the Royal Treasury' : 'Available when the reels stop', 1500);
  }

  /** Apply the money view (credits/dollars) and denomination to every display. */
  applyDisplay() {
    money.mode = this.save.settings.moneyMode;
    money.denom = DENOMINATIONS[this.save.settings.denomIndex];
    const u = this.hud;
    u.btnDenom.textContent = `Denom ${denomLabel(money.denom)}`;
    u.btnMoney.textContent = money.mode === 'credits' ? 'Show in $' : 'Show Credits';
    u.balCap.textContent = money.mode === 'credits' ? 'CREDITS' : 'BALANCE';
    for (const b of u.creditBtns) { const n = Number(b.dataset.n); b.textContent = money.mode === 'dollars' ? '+$' + n.toLocaleString('en-US') : '+' + fmt(n); }
    u.btnNewSession.textContent = `New Session (${fmt(STARTING_CREDITS)})`;
    for (const t of JACKPOT_TIERS) { this.jpShown[t] = jackpotValue(this.save.math, t, this.bet); u.jpVals[t].textContent = fmt(this.jpShown[t]); }
    this.reels.refreshLabels();
    this.setWin(this.lastWin);
    this.refreshAll();
  }

  buildDenomMenu() {
    const g = this.hud.denomGrid;
    g.innerHTML = '';
    DENOMINATIONS.forEach((d, i) => {
      const lo = BET_CREDITS[0] * d, hi = BET_CREDITS[BET_CREDITS.length - 1] * d;
      const b = h('button', { class: 'btn small' + (i === this.save.settings.denomIndex ? ' on' : '') },
        h('div', { style: { fontSize: '24px' } }, denomLabel(d)),
        h('div', { style: { fontSize: '14px', opacity: '0.9', fontVariant: 'normal', letterSpacing: '0', whiteSpace: 'nowrap' } }, `$${lo.toFixed(2)}–$${hi >= 100 ? hi.toFixed(0) : hi.toFixed(2)}`));
      b.addEventListener('click', () => { this.audio.click(); this.setDenom(i); });
      g.append(b);
    });
  }

  setDenom(i: number) {
    if (this.busy) return;
    this.hud.denomMenu.style.display = 'none';
    if (i === this.save.settings.denomIndex) return;
    this.save.settings.denomIndex = i;
    this.applyDisplay();
    const d = DENOMINATIONS[i];
    this.toast(`Denomination ${denomLabel(d)}: ${BET_CREDITS[0]}–${BET_CREDITS[BET_CREDITS.length - 1]} credits per spin ($${(BET_CREDITS[0] * d).toFixed(2)}–$${(BET_CREDITS[BET_CREDITS.length - 1] * d).toFixed(2)})`, 3200);
    writeSave(this.save);
  }

  refreshAll() {
    const u = this.hud;
    u.balance.textContent = fmt(this.displayBalance());
    u.bet.textContent = fmt(this.bet);
    u.btnTurbo.classList.toggle('on', this.turbo);
    clock.speed = this.fast ? 3.2 : this.turbo ? 1.6 : 1;
    const auto = this.autoLeft > 0 || this.autoUntilFeature;
    u.btnAuto.classList.toggle('on', auto);
    u.btnAuto.textContent = auto ? 'STOP AUTO' : 'AUTO';
    u.spinBtn.classList.toggle('stop', auto);
    u.spinBtn.innerHTML = auto ? `STOP<div class="ac">${this.autoUntilFeature ? '∞' : this.autoLeft}</div>` : 'SPIN';
    // These controls keep their normal look while the reels spin (no gray flash every spin): their handlers
    // simply ignore presses while busy. They only fade gently during the longer Royal Treasury bonus.
    u.betMinus.disabled = this.save.betIndex === 0;
    u.betPlus.disabled = this.save.betIndex === BET_CREDITS.length - 1;
    for (const b of this.spinLockedControls()) b.classList.toggle('waiting', this.busy);
    this.refreshMeters();
  }

  refreshMeters(levels = metersFor(this.save.math, this.bet)) {
    for (const c of ['blue', 'purple', 'red'] as const) this.setMeter(c, levels[c]);
  }
  setMeter(c: 'blue' | 'purple' | 'red', level: number, bump = false) {
    const m = this.hud.meterEls[c];
    const full = level >= METERS.max;
    // Display only (the meter maths is unchanged): the bar is drawn on a front-loaded curve so every
    // gain moves it visibly, e.g. 10% real progress shows as ~28%, 50% as ~68%. It never looks full
    // until the meter really is full.
    const p = Math.max(0, Math.min(1, level / METERS.max));
    const shown = full ? 100 : Math.min(96, Math.pow(p, 0.55) * 100);
    m.fill.style.width = shown + '%';
    m.fill.style.opacity = shown > 0 ? '1' : '0';
    m.pct.textContent = full ? 'READY!' : shown >= 85 ? 'ALMOST!' : '';
    m.root.classList.toggle('full', full);
    m.root.classList.toggle('almost', !full && shown >= 85);
    if (bump) { m.root.classList.remove('bump'); void m.root.offsetWidth; m.root.classList.add('bump'); }
  }

  changeBet(d: number) {
    if (this.busy) return;
    const i = Math.max(0, Math.min(BET_CREDITS.length - 1, this.save.betIndex + d));
    if (i === this.save.betIndex) return;
    this.save.betIndex = i;
    this.reels.refreshLabels();
    this.refreshAll();
    writeSave(this.save);
  }

  setWin(amount: number | null) { this.lastWin = amount; this.hud.win.textContent = amount === null || amount <= 0 ? '' : fmt(amount); }
  /** Count the WIN box (and the balance, by the same amount) up from `from` to `to`. */
  async countWin(from: number, to: number, ms: number) {
    await every((_d, el) => {
      const p = Math.min(1, el / ms);
      const v = from + (to - from) * p;
      this.setWin(v);
      this.showBalancePlus(v - from);
      return p < 1;
    }, ms + 20);
    this.setWin(to);
  }
  /** Count only the balance up by `amount` over `ms` (WIN box untouched). */
  async countBalance(amount: number, ms: number) {
    await every((_d, el) => { const p = Math.min(1, el / ms); this.showBalancePlus(amount * (1 - Math.pow(1 - p, 2))); return p < 1; }, ms + 20);
  }
  setBalance() { this.hud.balance.textContent = fmt(this.displayBalance()); }
  /** Show the balance as if `extra` of the pending win had already landed (used while a win counts up). */
  showBalancePlus(extra: number) { this.hud.balance.textContent = fmt(r2(this.displayBalance() + extra)); }
  /** The win has finished presenting: release it into the displayed balance. */
  revealWin(amount: number) { this.pendingWin = r2(Math.max(0, this.pendingWin - amount)); this.setBalance(); }

  // ================= Wallet =================
  openCredits() {
    const u = this.hud;
    u.creditInput.value = '';
    this.updateCreditHint();
    u.credits.open();
  }

  /** Parse the custom amount (dollars). Returns the amount, or an error message. */
  parseCustomAmount(): number | string {
    const raw = this.hud.creditInput.value.trim().replace(/[$,\s]/g, '');
    if (!raw) return 'Enter an amount first.';
    if (!/^\d+(\.\d{1,2})?$/.test(raw)) return 'Use a number like 250 or 99.50.';
    const n = Number(raw);
    if (n <= 0) return 'The amount must be more than zero.';
    if (n > ADD_CREDIT_MAX) return `You can add at most $${ADD_CREDIT_MAX.toLocaleString('en-US')} at a time.`;
    return n;
  }

  updateCreditHint() {
    const u = this.hud;
    const v = this.parseCustomAmount();
    const limit = `Enter any amount up to $${ADD_CREDIT_MAX.toLocaleString('en-US')} per add.`;
    if (typeof v === 'number') {
      u.creditHint.textContent = money.mode === 'credits' ? `Adds ${fmt(v)} credits at ${denomLabel(money.denom)} per credit.` : limit;
      u.creditHint.style.color = '';
    } else if (u.creditInput.value.trim()) {
      u.creditHint.textContent = v;
      u.creditHint.style.color = '#8a3a2e';
    } else {
      u.creditHint.textContent = limit;
      u.creditHint.style.color = '';
    }
    u.creditAddBtn.disabled = typeof v !== 'number';
  }

  addCustomCredits() {
    if (this.busy) return;
    const v = this.parseCustomAmount();
    if (typeof v !== 'number') { this.updateCreditHint(); this.hud.creditInput.focus(); return; }
    this.addCredits(v, false);
  }

  addCredits(n: number, debug: boolean) {
    this.save.balance = r2(this.save.balance + n);
    if (!debug) { this.save.session.creditsAdded += n; this.save.allTime.creditsAdded += n; }
    else { this.save.session.debugActions++; this.save.allTime.debugActions++; }
    this.hud.credits.close();
    this.setBalance();
    this.audio.coins(8);
    this.fx.coinFountain(L.cx, L.h - 100, 30);
    this.mascot.cheer(1200);
    this.toast(`+${fmt(n)}${money.mode === 'credits' ? ' credits' : ''} added to your purse!`);
    writeSave(this.save);
  }

  cashOut() {
    if (this.busy) return;
    this.stopAuto();
    this.save.session.cashOuts++;
    this.save.allTime.cashOuts++;
    const s = this.save.session;
    const feats = s.featNatural + s.featBought;
    const row = (k: string, v: string) => h('div', { class: 'stat' }, h('span', {}, k), h('b', {}, v));
    this.hud.ledgerBody.innerHTML = '';
    this.hud.ledgerBody.append(
      h('p', { class: 'center' }, 'Hear ye! The royal scribes have tallied your session:'),
      row('Starting balance', fmt(s.startCredits)),
      row('Funds added', fmt(s.creditsAdded)),
      row('Total won', fmt(s.won)),
      row('Biggest win', s.biggestWin ? `${fmt(s.biggestWin)} (${s.biggestWinX}x)` : '—'),
      row('Spins played', s.spins.toLocaleString()),
      row('Features triggered', feats.toLocaleString()),
      row('Cashing out with', fmt(this.save.balance)),
    );
    this.hud.ledger.open();
    this.audio.fanfare(false);
    writeSave(this.save, true);
  }

  newSession() {
    this.save.balance = STARTING_CREDITS;
    this.save.session = newStats(STARTING_CREDITS);
    this.save.sessionStart = new Date().toISOString();
    this.hud.ledger.close();
    this.setWin(null);
    this.refreshAll();
    this.toast(`A new session begins with ${fmt(STARTING_CREDITS)}${money.mode === 'credits' ? ' credits' : ''} in your purse.`);
    writeSave(this.save, true);
  }

  askResetStats() {
    this.hud.confirmText.textContent = 'Reset all statistics (session and all-time)? Your balance, meters and jackpots are kept.';
    this.confirmAction = () => {
      this.save.session = newStats(this.save.balance);
      this.save.allTime = newStats(this.save.balance);
      writeSave(this.save, true);
      this.book.render();
      this.toast('The Royal Archives have been cleared.');
    };
    this.hud.confirm.open();
  }

  openSettings() {
    const u = this.hud;
    for (const k of ['master', 'music', 'sfx'] as const) {
      u.sliders[k].input.value = String(Math.round(this.save.settings[k] * 100));
      u.sliders[k].v.textContent = Math.round(this.save.settings[k] * 100) + '%';
    }
    u.muteBtn.textContent = this.save.settings.muted ? 'Unmute' : 'Mute';
    u.muteBtn.classList.toggle('on', this.save.settings.muted);
    const pads = this.pad ? this.pad.list() : [];
    u.controllersInfo.textContent = pads.length
      ? 'Controllers detected:\n' + pads.map((p) => `#${p.index + 1}: ${p.id.replace(/\s*\(.*?\)\s*/g, ' ').trim()}${p.mapping === 'standard' ? '' : ' (non-standard layout)'}`).join('\n')
      : 'No controller detected. Press any button on your controller, then reopen Settings.';
    u.settings.open();
  }

  openBuy() {
    if (this.busy) return;
    const u = this.hud;
    for (const [type, opt] of [['standard', u.buyStd], ['royal', u.buyRoyal]] as const) {
      const cost = bonusBuyCost(this.bet, type);
      opt.cost.textContent = fmt(cost);
      const ok = this.save.balance >= cost;
      opt.el.classList.toggle('disabled', !ok);
      opt.btn.disabled = !ok;
      opt.btn.textContent = ok ? `BUY FOR ${fmt(cost)}` : 'Not enough funds';
    }
    u.buyNote.textContent = `Current bet ${fmt(this.bet)} · Balance ${fmt(this.save.balance)} · Change your bet to change the price.`;
    u.buy.open();
  }

  // ================= Spinning =================
  onSpinButton() {
    if (this.respinWaiter) { this.respinWaiter(); return; }
    if (this.autoLeft > 0 || this.autoUntilFeature) { this.stopAuto(); if (this.busy) this.overlays.skipCurrent(); return; }
    if (this.busy) { this.overlays.skipCurrent(); this.fastForward(); return; }
    this.hud.autoMenu.style.display = 'none';
    this.spin();
  }
  /** Fill the Boosts card with what each active boost does, so it's clear during the bonus. */
  describeBoosts(b: Record<BoostKey, boolean>, decreeMult?: number) {
    const help: Record<BoostKey, string> = {
      castle: 'Grid is 5x6: fill it for the GRAND',
      decree: decreeMult ? `Every Crown pays x${decreeMult} at the end` : 'Multiplies every Crown at the end',
      knight: 'Knights add value to Crowns or collect them',
    };
    const lines = BOOST_KEYS.filter((k) => b[k]).map((k) => help[k]);
    this.hud.fpHelp.textContent = lines.length ? lines.join('\n') : '';
  }

  /** Set while a Royal Treasury respin is waiting for the player to press SPIN. */
  respinWaiter: (() => void) | null = null;
  /** Wait for SPIN / Space / A / a tap on the game before the next respin. */
  waitForRespin(label = 'RESPIN'): Promise<void> {
    const u = this.hud;
    u.spinBtn.classList.add('respin');
    u.spinBtn.innerHTML = label;
    u.fpPrompt.classList.add('show');
    u.fpPrompt.textContent = 'Press SPIN';
    return new Promise((resolve) => {
      this.respinWaiter = () => {
        this.respinWaiter = null;
        u.spinBtn.classList.remove('respin');
        u.spinBtn.innerHTML = 'SPIN';
        u.fpPrompt.classList.remove('show');
        this.audio.click();
        resolve();
      };
    });
  }
  /** Speed through the Royal Court shield reveal only; the respins and collection always play at normal speed. */
  inCourt = false;
  fastForward() {
    if (!this.inCourt || this.fast) return;
    this.fast = true;
    clock.speed = 3.2;
  }
  stopAuto() { this.autoLeft = 0; this.autoUntilFeature = false; this.refreshAll(); }

  async spin() {
    if (this.busy) return;
    const bet = this.bet;
    if (this.save.balance < bet - 1e-9) {
      this.stopAuto();
      this.toast('Not enough funds. The King can top you up!');
      this.openCredits();
      return;
    }
    this.busy = true;
    this.refreshAll();
    this.audio.spinStart();
    this.mascot.poke();
    this.save.balance = r2(this.save.balance - bet);
    this.setBalance();
    this.setWin(null);
    const force = this.force;
    this.force = null;
    this.updateDebugArmed();
    const res = playSpin(this.save.math, this.save.betIndex, bet, this.rng, { detail: true, force: force ?? undefined });
    await this.presentSpin(res);
  }

  /**
   * Settle a spin the moment its outcome is decided: credit the full win, record stats and
   * save to disk before any animation plays. If the game closes mid-presentation, nothing is lost.
   */
  commitResult(res: SpinResult) {
    this.save.balance = r2(this.save.balance + res.totalWin);
    this.pendingWin = res.totalWin;
    if (res.debug) {
      this.save.session.debugActions++;
      this.save.allTime.debugActions++;
    } else {
      recordResult(this.save.session, res, this.save.balance);
      recordResult(this.save.allTime, res, this.save.balance);
    }
    writeSave(this.save, true);
  }

  async presentSpin(res: SpinResult) {
    this.commitResult(res);
    const bet = res.bet;
    let crowns = 0;
    this.heartbeatOn = false;
    await this.reels.spin(res, this.turbo, (i) => {
      this.audio.reelStop(i);
      for (let y = 0; y < ROWS; y++) {
        if (res.grid[i][y] === SYM.CROWN) {
          crowns++;
          this.audio.crownLand(crowns);
          const p = this.reels.cellCenter(i, y);
          const c = res.crowns[i][y]!;
          this.fx.sparkleBurst(p.x, p.y, GLOW_TINT[c.color], 16, 0.8);
          const v = this.reels.view(i, y);
          v.scale.set(1.3);
          tween(v.scale, { x: 1, y: 1 }, 300, ease.outBack);
        }
      }
    }, () => {
      if (this.heartbeatOn) return;
      this.heartbeatOn = true;
      this.mascot.react('gasp', 600);
      let next = 0, rate = 650;
      every((dt) => {
        if (!this.heartbeatOn) return false;
        next -= dt;
        if (next <= 0) { this.audio.heartbeat(1); rate = Math.max(320, rate - 40); next = rate; }
      });
    });
    this.heartbeatOn = false;

    // near miss
    if (res.crownCount === 2) { this.mascot.gasp(); this.audio.gasp(); }

    // meter gains
    const meterAnim = this.animateMeters(res);

    if (res.lineWin > 0) {
      const cells = res.wins.flatMap((w) => w.cells);
      this.reels.highlight(cells);
      const x = res.lineWin / bet;
      if (x >= WIN_TIERS.big && !res.feature) {
        this.setWin(res.lineWin);
        await this.overlays.bigWin(res.lineWin, bet, (shown) => this.showBalancePlus(shown));
      } else {
        this.mascot.cheer(x >= 3 ? 1800 : 1000);
        if (x >= 3) this.audio.coins(8); else this.audio.winSmall();
        if (x >= 5) this.fx.coinFountain(L.cx, L.reelY + 510, 25);
        await this.countWin(0, res.lineWin, this.turbo ? 300 : Math.min(1500, 400 + x * 120));
      }
      this.revealWin(res.lineWin);
    }
    await meterAnim;

    if (res.feature) {
      if (res.lineWin > 0) await wait(500);
      await this.playFeature(res);
    }
    this.finishSpin(res);
  }

  async animateMeters(res: SpinResult) {
    const gains = res.meterGains;
    if (!gains.length) {
      if (!res.feature) this.refreshMeters();
      return;
    }
    await wait(150);
    await Promise.all(gains.map(async (g, i) => {
      await wait(i * 120);
      const from = this.reels.cellCenter(g.reel, g.row);
      this.fx.sparkleBurst(from.x, from.y, GLOW_TINT[g.color], 8, 0.6);
      await this.fx.fly(from, L.meters[g.color], GLOW_TINT[g.color], 700);
      if (!this.inFeature) this.setMeter(g.color, g.level, true);
      this.fx.sparkleBurst(L.meters[g.color].x, L.meters[g.color].y, GLOW_TINT[g.color], 14, 0.7);
      this.audio.meterFill();
      if (g.filled) {
        this.audio.meterFull();
        this.mascot.cheer(1500);
        this.toast(`${g.color === 'blue' ? 'Castle Expansion' : g.color === 'purple' ? 'Royal Decree' : "Knight's Charge"} meter is FULL! Guaranteed on your next Royal Treasury.`, 3200);
      }
    }));
  }

  finishSpin(res: SpinResult) {
    // the win was already credited and recorded in commitResult(); just reveal the final balance
    this.pendingWin = 0;
    this.busy = false;
    this.setBalance();
    if (res.totalWin > 0) this.setWin(res.totalWin);
    this.busy = false;
    const hadFeature = !!res.feature;
    if (this.autoUntilFeature && hadFeature) this.autoUntilFeature = false;
    if (this.autoLeft > 0) this.autoLeft--;
    this.refreshAll();
    writeSave(this.save);
    if ((this.autoLeft > 0 || this.autoUntilFeature) && !this.anyModalOpen()) {
      setTimeout(() => {
        if (this.autoLeft > 0 || this.autoUntilFeature) {
          if (this.save.balance < this.bet) { this.stopAuto(); this.toast('Auto-spin stopped: not enough funds.'); return; }
          this.spin();
        }
      }, res.totalWin > 0 ? (this.turbo ? 500 : 900) : (this.turbo ? 120 : 300));
    }
  }

  // ================= Bonus buy =================
  async buyBonus(type: 'standard' | 'royal', debug = false) {
    if (this.busy) return;
    const bet = this.bet;
    const cost = bonusBuyCost(bet, type);
    if (this.save.balance < cost - 1e-9) { this.toast('Not enough funds for that.'); return; }
    this.hud.buy.close();
    this.stopAuto();
    this.busy = true;
    this.refreshAll();
    this.save.balance = r2(this.save.balance - cost);
    this.setBalance();
    this.setWin(null);
    this.audio.fanfare(type === 'royal');
    this.mascot.wink();
    const res = playBonusBuy(this.save.math, this.save.betIndex, bet, this.rng, type, debug);
    this.audio.spinStart();
    await this.presentSpin(res);
  }

  // ================= Royal Treasury =================
  async playFeature(res: SpinResult) {
    const f = res.feature!;
    const bet = res.bet;
    // turbo setting, or the player fast-forwarding mid-feature
    const tb = () => this.turbo || this.fast;
    this.inFeature = true;
    document.getElementById('ui')!.classList.add('in-feature');
    // celebrate the trigger
    const crownCells: [number, number][] = [];
    for (let r = 0; r < REELS; r++) for (let y = 0; y < ROWS; y++) if (res.grid[r][y] === SYM.CROWN) crownCells.push([r, y]);
    this.reels.highlight(crownCells);
    this.mascot.wink(2500);
    this.audio.fanfare(true);
    for (const [r, y] of crownCells) { const p = this.reels.cellCenter(r, y); this.fx.sparkleBurst(p.x, p.y, 0xcfae6c, 20, 1); }
    await this.overlays.banner('ROYAL TREASURY!', f.bought ? (f.bought === 'royal' ? 'Royal Buy — the King\'s Feast awaits' : 'Bonus Buy') : `${crownCells.length} Crowns!`, '#e9d6a6', tb() ? 900 : 1500);
    this.audio.playMusic('hold');
    this.inCourt = true;
    await this.overlays.courtReveal(f.boosts, f.sources, tb(), () => this.waitForRespin('START'));
    // fast-forward covers the shield reveal only
    this.inCourt = false;
    this.fast = false;
    clock.speed = this.turbo ? 1.6 : 1;
    const feast = f.boosts.castle && f.boosts.decree && f.boosts.knight;
    if (feast) { this.audio.playMusic('feast'); await this.overlays.feastIntro(); }

    // switch to the grid
    const u = this.hud;
    u.sidePanel.style.display = 'none';
    u.meters.style.visibility = 'hidden';
    u.meterHint.style.visibility = 'hidden';
    u.featurePanel.style.display = 'flex';
    for (const b of BOOST_KEYS) u.chips[b].classList.toggle('on', f.boosts[b]);
    this.describeBoosts(f.boosts);
    u.fpMult.style.display = 'none';
    this.setRespins(3);
    (this as any).reelLayer.visible = false;
    this.reels.clearHighlight();
    this.grid.setup(f, bet);
    const shownTotal = () => {
      let t = 0;
      for (const c of this.grid.cells) if (c.cell && !c.cell.jackpot && c.view.visible) t += c.cell.value * bet;
      u.fpTotal.textContent = fmt(r2(t));
    };
    shownTotal();
    if (f.boosts.castle) { this.mascot.cheer(1500); await this.grid.expand(); }
    if (f.boosts.decree) {
      await this.overlays.decreeReveal(f.decreeMult);
      u.fpMult.textContent = `Royal Decree x${f.decreeMult}`;
      this.describeBoosts(f.boosts, f.decreeMult);
      u.fpMult.style.display = 'block';
    }
    await wait(300);

    // respins
    const landed = { n: f.initial.length };
    for (const step of f.steps) {
      await this.waitForRespin();
      this.setRespins(step.respinsBefore - 1);
      this.audio.respinTick();
      await this.grid.playStep(step, tb(), landed);
      shownTotal();
      if (step.landings.length || step.knight) {
        this.setRespins(step.respinsAfter);
        if (step.landings.length >= 3) this.mascot.cheer(1000);
      }
      await wait(tb() ? 150 : 350);
    }
    this.setRespins(0);
    await wait(400);

    if (f.gridFull) {
      this.mascot.dance(3000);
      await this.overlays.banner('GRID FILLED!', 'The GRAND jackpot is yours!', '#d8bb78', 1800);
    }
    if (f.boosts.decree) {
      this.audio.fanfare(false);
      await this.grid.applyDecree(f.decreeMult);
      await wait(400);
    }

    // King Mike collects every crown
    this.mascot.cheer(4000);
    let total = 0;
    u.fpTotal.textContent = fmt(0);
    let i = 0;
    for (const e of f.collect) {
      const v = this.grid.view(e.pos);
      tween(v.scale, { x: 1.3, y: 1.3 }, 120).then(() => tween(v.scale, { x: 1, y: 1 }, 200));
      await this.fx.fly(this.grid.cellCenter(e.pos), L.totalPos, e.jackpot ? 0xc48a62 : 0xcfae6c, tb() ? 180 : 320, TEX.coin, 0.8);
      v.alpha = 0.45;
      this.audio.collect(i++);
      if (e.jackpot) {
        await this.overlays.jackpot(e.jackpot, e.credits);
      }
      total = r2(total + e.credits);
      u.fpTotal.textContent = fmt(total);
      this.fx.sparkleBurst(L.totalPos.x, L.totalPos.y, 0xcfae6c, 6, 0.6);
    }
    const grand = f.jackpots.find((j) => j.tier === 'GRAND' && f.gridFull);
    if (f.gridFull && grand) {
      await this.overlays.jackpot('GRAND', grand.amount);
      total = r2(total + grand.amount);
      u.fpTotal.textContent = fmt(total);
    }
    this.setWin(r2(res.lineWin + f.totalWin));
    await wait(tb() ? 200 : 500);
    if (f.totalWin / bet >= WIN_TIERS.big) await this.overlays.bigWin(f.totalWin, bet, (shown) => this.showBalancePlus(shown));
    else await Promise.all([
      this.overlays.featureSummary(f.totalWin, feast ? "THE FEAST IS OVER" : 'ROYAL TREASURY COMPLETE'),
      this.countBalance(f.totalWin, 1400),
    ]);
    this.revealWin(f.totalWin);

    // back to base game
    this.grid.hide();
    (this as any).reelLayer.visible = true;
    this.reels.setGrid(res);
    this.reels.clearHighlight();
    this.overlays.endFeast();
    this.audio.playMusic('base');
    u.featurePanel.style.display = 'none';
    u.sidePanel.style.display = 'flex';
    u.meters.style.visibility = 'visible';
    u.meterHint.style.visibility = 'visible';
    this.inFeature = false;
    document.getElementById('ui')!.classList.remove('in-feature');
    this.fast = false;
    clock.speed = this.turbo ? 1.6 : 1;
    this.refreshMeters();
    for (const t of JACKPOT_TIERS) {
      if (f.jackpots.some((j) => j.tier === t)) { this.hud.jpEls[t].classList.remove('flash'); void this.hud.jpEls[t].offsetWidth; this.hud.jpEls[t].classList.add('flash'); }
    }
  }

  setRespins(n: number) {
    this.hud.fpRespins.textContent = String(n);
    Array.from(this.hud.pips.children).forEach((p, i) => p.classList.toggle('on', i < n));
  }

  // ================= Debug panel =================
  debugButtons: { el: HTMLButtonElement; key: string }[] = [];
  buildDebug() {
    const d = this.hud.debug;
    d.innerHTML = '';
    d.append(h('h4', {}, 'DEBUG (Ctrl+D) — excluded from stats'));
    const grid = h('div', { class: 'grid' });
    const arm = (label: string, key: string, f: ForceOptions) => {
      const b = h('button', {}, label) as HTMLButtonElement;
      b.addEventListener('click', () => {
        this.force = this.force && (this.force as any)._key === key ? null : Object.assign({ ...f }, { _key: key });
        this.updateDebugArmed();
        if (this.force) this.toast(`Debug: next spin forced — ${label}`);
      });
      this.debugButtons.push({ el: b, key });
      grid.append(b);
    };
    const act = (label: string, fn: () => void) => grid.append(h('button', { onclick: fn }, label));
    grid.append(h('div', { class: 'sep' }, 'Force next spin:'));
    arm('Crown trigger', 'trig', { trigger: true });
    arm('No boosts', 'none', { boosts: [] });
    arm('Castle only', 'c', { boosts: ['castle'] });
    arm('Decree only', 'd', { boosts: ['decree'] });
    arm('Knight only', 'k', { boosts: ['knight'] });
    arm('Castle + Decree', 'cd', { boosts: ['castle', 'decree'] });
    arm('Castle + Knight', 'ck', { boosts: ['castle', 'knight'] });
    arm('Decree + Knight', 'dk', { boosts: ['decree', 'knight'] });
    arm("KING'S FEAST", 'cdk', { boosts: ['castle', 'decree', 'knight'] });
    arm('MINI jackpot', 'jm', { trigger: true, jackpot: 'MINI' });
    arm('MINOR jackpot', 'jn', { trigger: true, jackpot: 'MINOR' });
    arm('MAJOR jackpot', 'jj', { trigger: true, jackpot: 'MAJOR' });
    arm('GRAND (fill grid)', 'jg', { trigger: true, jackpot: 'GRAND' });
    grid.append(h('div', { class: 'sep' }, 'Actions:'));
    act('Fill all meters', () => { const m = metersFor(this.save.math, this.bet); m.blue = m.purple = m.red = METERS.max; this.refreshMeters(); this.save.session.debugActions++; this.save.allTime.debugActions++; writeSave(this.save); });
    act('Empty meters', () => { const m = metersFor(this.save.math, this.bet); m.blue = m.purple = m.red = 0; this.refreshMeters(); writeSave(this.save); });
    act('+$1,000', () => this.addCredits(1000, true));
    act('+$10,000', () => this.addCredits(10000, true));
    act('Spin now', () => { this.audio.resume(); this.spin(); });
    act('Close', () => this.toggleDebug());
    d.append(grid);
  }
  updateDebugArmed() {
    const key = (this.force as any)?._key;
    for (const b of this.debugButtons) b.el.classList.toggle('armed', b.key === key);
  }
  /** Debug tools are only available in dev runs, the browser dev server, or an .exe launched with --debug. */
  get debugAllowed() { return platform.debugAllowed; }
  toggleDebug() {
    if (!this.debugAllowed) return;
    const d = this.hud.debug;
    d.style.display = d.style.display === 'block' ? 'none' : 'block';
  }
}

void (null as unknown as FeatureCell);
void (null as unknown as StatsBlock);
void (null as unknown as BoostKey);
void (null as unknown as JackpotTier);

const game = new Game();
(window as any).game = game;
game.boot().catch((e) => {
  console.error(e);
  const l = document.getElementById('loading');
  if (l) l.querySelector('.load-sub')!.textContent = 'Error: ' + (e?.message || e);
});
