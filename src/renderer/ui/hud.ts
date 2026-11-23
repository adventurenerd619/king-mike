import { h, makeModal } from './dom';
import { ADD_CREDIT_OPTIONS, ADD_CREDIT_MAX, BONUS_BUY } from '../../config/math';

/** Builds all static DOM UI and returns references. */
export function buildHud(root: HTMLElement) {
  // jackpots
  const jpVals: Record<string, HTMLElement> = {};
  const jpEls: Record<string, HTMLElement> = {};
  const jackpots = h('div', { id: 'jackpots' });
  for (const t of ['MINI', 'MINOR', 'MAJOR', 'GRAND']) {
    const v = h('div', { class: 'val' }, '0.00');
    const el = h('div', { class: `jp ${t}${t === 'GRAND' ? ' grand' : ''}` }, h('div', { class: 'name' }, t), v);
    jpVals[t] = v; jpEls[t] = el;
    jackpots.append(el);
  }

  // meters
  const meters = h('div', { id: 'meters' });
  const meterEls: Record<string, { root: HTMLElement; fill: HTMLElement; pct: HTMLElement; name: HTMLElement }> = {};
  for (const [c, name] of [['blue', 'CASTLE'], ['purple', 'DECREE'], ['red', 'KNIGHT']]) {
    const fill = h('div', { class: 'fill' });
    const pct = h('span', { class: 'pct' }, '0%');
    const nm = h('span', {}, name);
    const r = h('div', { class: `meter ${c}`, title: `${name} meter — fills from ${c} Crowns and ${c}-glowing winning symbols` }, fill, h('div', { class: 'label' }, nm, pct));
    meterEls[c] = { root: r, fill, pct, name: nm };
    meters.append(r);
  }
  const meterHint = h('div', { id: 'meterHint', class: 'passive' }, 'Fill a meter to guarantee its boost in the next Royal Treasury · meters are kept per bet level');

  // side panel
  const buyBtn = h('button', { id: 'buyBtn' }, 'BUY', h('br'), 'BONUS', h('small', {}, 'Royal Treasury'));
  const infoCard = h('div', { class: 'card', style: { width: '360px' } },
    h('h3', {}, 'Royal Treasury'),
    h('div', { class: 'row' }, h('span', { class: 'dot gold' }), '3+ Crowns trigger Hold & Spin'),
    h('div', { class: 'row' }, h('span', { class: 'dot gold' }), 'All Gold: a random boost, guaranteed'),
    h('div', { class: 'row' }, h('span', { class: 'dot blue' }), 'Blue: Castle Expansion'),
    h('div', { class: 'row' }, h('span', { class: 'dot purple' }), 'Purple: Royal Decree'),
    h('div', { class: 'row' }, h('span', { class: 'dot red' }), "Red: Knight's Charge"),
    h('div', { class: 'row', style: { justifyContent: 'center', fontWeight: 'bold', color: '#8a4030' } }, "All three = KING'S FEAST!"),
    h('div', { style: { fontSize: '15px', textAlign: 'center', marginTop: '6px', fontStyle: 'italic' } }, 'A full meter guarantees its boost on your next Royal Treasury. Meters are kept per bet level.'),
  );
  const sidePanel = h('div', { id: 'sidePanel' }, buyBtn, infoCard);

  // feature panel
  const fpRespins = h('div', { class: 'big' }, '3');
  const fpPrompt = h('div', { class: 'respinPrompt' }, 'Press SPIN');
  const fpHelp = h('div', { class: 'boostHelp' }, '');
  const pips = h('div', { class: 'pips' }, h('div', { class: 'pip on' }), h('div', { class: 'pip on' }), h('div', { class: 'pip on' }));
  const fpTotal = h('div', { class: 'total' }, '0.00');
  const fpMult = h('div', { class: 'center', style: { fontSize: '30px', fontWeight: 'bold', color: '#5e4e70', display: 'none' } }, '');
  const chips: Record<string, HTMLElement> = {
    castle: h('div', { class: 'bchip castle' }, 'CASTLE'),
    decree: h('div', { class: 'bchip decree' }, 'DECREE'),
    knight: h('div', { class: 'bchip knight' }, 'KNIGHT'),
  };
  const featurePanel = h('div', { id: 'featurePanel' },
    h('div', { class: 'card' }, h('h3', {}, 'RESPINS'), fpRespins, pips, fpPrompt),
    h('div', { class: 'card' }, h('h3', {}, 'TREASURY'), fpTotal, fpMult),
    h('div', { class: 'card' }, h('h3', {}, 'BOOSTS'), h('div', { class: 'boostRow' }, chips.castle, chips.decree, chips.knight), fpHelp),
  );

  // HUD
  const btnMenu = h('button', { class: 'btn small' }, 'Rules');
  const btnStats = h('button', { class: 'btn small' }, 'Stats');
  const btnSettings = h('button', { class: 'btn small' }, 'Settings');
  const btnFull = h('button', { class: 'btn small', title: 'F11' }, 'Fullscreen');
  const btnDenom = h('button', { class: 'btn small', title: 'Change denomination (value of one credit)' }, 'Denom 1¢');
  const btnMoney = h('button', { class: 'btn small', title: 'Show amounts in credits or dollars' }, 'Show: \$');
  const balCap = h('div', { class: 'cap' }, 'BALANCE');
  const btnAdd = h('button', { class: 'btn green' }, '+ ADD FUNDS');
  const btnCash = h('button', { class: 'btn red' }, 'CASH OUT');
  const balance = h('div', { class: 'num' }, '0.00');
  const win = h('div', { class: 'num' }, '');
  const bet = h('div', { class: 'num' }, '0.20');
  const betMinus = h('button', { class: 'btn' }, '−');
  const betPlus = h('button', { class: 'btn' }, '+');
  const spinBtn = h('button', { id: 'spinBtn' }, 'SPIN');
  const btnAuto = h('button', { class: 'btn' }, 'AUTO');
  const btnTurbo = h('button', { class: 'btn' }, 'TURBO');
  const hud = h('div', { id: 'hud' },
    h('div', { class: 'hud-col btns' }, h('div', { class: 'rowb' }, btnMenu, btnStats), h('div', { class: 'rowb' }, btnSettings, btnFull), h('div', { class: 'rowb' }, btnDenom, btnMoney)),
    h('div', { class: 'hud-col cash' }, btnAdd, btnCash),
    h('div', { class: 'box', id: 'balanceBox' }, balCap, balance),
    h('div', { class: 'box', id: 'betBox' }, betMinus, h('div', {}, h('div', { class: 'cap' }, 'BET'), bet), betPlus),
    h('div', { class: 'box', id: 'winBox' }, h('div', { class: 'cap' }, 'WIN'), win),
    spinBtn,
    h('div', { class: 'hud-col right' }, btnAuto, btnTurbo),
  );
  const autoMenu = h('div', { id: 'autoMenu', class: 'card' }, h('h3', {}, 'Auto-spin'));
  const autoOpts: HTMLButtonElement[] = [];
  for (const n of ['10', '25', '50', '100', 'Until feature']) {
    const b = h('button', { class: 'btn small', 'data-n': n === 'Until feature' ? '-1' : n }, n);
    autoOpts.push(b); autoMenu.append(b);
  }

  const denomMenu = h('div', { id: 'denomMenu', class: 'card' }, h('h3', {}, 'Denomination'), h('div', { class: 'note', style: { marginBottom: '6px' } }, 'Value of one credit. Bets are 20–1,000 credits per spin.'));
  const denomGrid = h('div', { class: 'denomGrid' });
  denomMenu.append(denomGrid);

  // modals
  const credits = makeModal('creditsBg', 'Royal Treasury Vault');
  const creditBtns = ADD_CREDIT_OPTIONS.map((n) => h('button', { class: 'btn gold', 'data-n': String(n) }, `+${n}`));
  const creditInput = h('input', { type: 'text', inputmode: 'decimal', placeholder: 'Any amount, e.g. 250', maxlength: '8', class: 'amountInput' }) as HTMLInputElement;
  const creditAddBtn = h('button', { class: 'btn green' }, 'Add');
  const creditHint = h('div', { class: 'note', style: { minHeight: '24px' } }, `Enter any amount up to $${ADD_CREDIT_MAX.toLocaleString('en-US')} per add.`);
  credits.body.append(h('p', { class: 'center' }, 'The King is feeling generous! Add free play money to your purse.'), h('div', { class: 'opts' }, ...creditBtns),
    h('div', { class: 'customAmount' }, h('span', { class: 'cur' }, '$'), creditInput, creditAddBtn), creditHint, h('p', { class: 'note' }, 'Play money only. It is free, fictional and has no cash value.'));

  const buy = makeModal('buyBg', 'Buy the Royal Treasury');
  const mkOpt = (royal: boolean) => {
    const cost = h('div', { class: 'cost' }, '');
    const btn = h('button', { class: royal ? 'btn red' : 'btn gold' }, 'BUY');
    const el = h('div', { class: `buyopt${royal ? ' royal' : ''}` },
      h('h3', {}, royal ? 'Royal Buy' : 'Standard Buy'),
      h('div', { class: 'note' }, `${royal ? BONUS_BUY.royalCost : BONUS_BUY.standardCost}x bet`),
      cost,
      h('div', { class: 'desc' }, royal ? "Guaranteed KING'S FEAST with 8–11 Crowns: all three boosts active — 5x6 grid, Knight's Charge and a Royal Decree multiplier." : 'Start the Royal Treasury now with 4–7 Crowns. Boosts are granted by the Crowns as normal.'),
      btn);
    return { el, cost, btn };
  };
  const buyStd = mkOpt(false), buyRoyal = mkOpt(true);
  const buyNote = h('p', { class: 'note' }, '');
  buy.body.append(h('div', { class: 'buyopts' }, buyStd.el, buyRoyal.el), buyNote);

  const settings = makeModal('settingsBg', 'Royal Settings');
  const sliders: Record<string, { input: HTMLInputElement; v: HTMLElement }> = {};
  for (const [k, l] of [['master', 'Master'], ['music', 'Music'], ['sfx', 'Sound FX']]) {
    const input = h('input', { type: 'range', min: '0', max: '100' }) as HTMLInputElement;
    const v = h('span', { class: 'v' }, '');
    sliders[k] = { input, v };
    settings.body.append(h('div', { class: 'set-row' }, h('label', {}, l), input, v));
  }
  const muteBtn = h('button', { class: 'btn' }, 'Mute');
  const quitBtn = h('button', { class: 'btn red' }, 'Quit Game');
  const controllersInfo = h('div', { class: 'note', style: { marginTop: '6px', whiteSpace: 'pre-line' } }, '');
  settings.body.append(h('div', { class: 'opts' }, muteBtn, quitBtn), controllersInfo, h('p', { class: 'note' }, 'Your progress is saved automatically.'));

  const ledger = makeModal('ledgerBg', 'The Royal Ledger');
  const ledgerBody = h('div', { class: 'ledger' });
  const btnFullStats = h('button', { class: 'btn' }, 'View Full Stats');
  const btnNewSession = h('button', { class: 'btn gold' }, 'New Session (100)');
  const btnContinue = h('button', { class: 'btn green' }, 'Continue Playing');
  ledger.body.append(ledgerBody, h('div', { class: 'opts' }, btnFullStats, btnNewSession, btnContinue));

  const confirm = makeModal('confirmBg', 'Are you sure?');
  const confirmText = h('p', { class: 'center' }, '');
  const confirmYes = h('button', { class: 'btn red' }, 'Yes');
  const confirmNo = h('button', { class: 'btn' }, 'Cancel');
  confirm.body.append(confirmText, h('div', { class: 'opts' }, confirmYes, confirmNo));

  const toast = h('div', { id: 'toast' });
  const debug = h('div', { id: 'debug' });

  root.append(jackpots, meters, meterHint, sidePanel, featurePanel, hud, autoMenu, denomMenu, toast, debug,
    credits.bg, buy.bg, settings.bg, ledger.bg, confirm.bg);

  return {
    jpVals, jpEls, meters, meterEls, meterHint, sidePanel, buyBtn, featurePanel, fpRespins, fpPrompt, fpHelp, pips, fpTotal, fpMult, chips,
    btnMenu, btnStats, btnSettings, btnFull, btnDenom, btnMoney, balCap, denomMenu, denomGrid, btnAdd, btnCash, balance, win, bet, betMinus, betPlus, spinBtn, btnAuto, btnTurbo,
    autoMenu, autoOpts, credits, creditBtns, creditInput, creditAddBtn, creditHint, buy, buyStd, buyRoyal, buyNote, settings, sliders, muteBtn, quitBtn, controllersInfo,
    ledger, ledgerBody, btnFullStats, btnNewSession, btnContinue, confirm, confirmText, confirmYes, confirmNo, toast, debug,
  };
}
export type Hud = ReturnType<typeof buildHud>;
