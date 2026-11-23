import { h, makeModal, svgUrl } from './dom';
import * as A from '../art/svg';
import { PAYTABLE, SYMBOL_NAMES, BONUS_BUY, JACKPOT_SEEDS, BOOSTS, WIN_TIERS } from '../../config/math';
import { fmt } from '../scene/symbols';

const IMG = [A.kingSymbol(), A.queenSymbol(), A.knightSymbol(), A.dragonSymbol(), A.jesterSymbol(),
  A.letterSymbol('A', '#f0c2a6', '#a8533c'), A.letterSymbol('K', '#dbe7ee', '#6a8ba2'), A.letterSymbol('Q', '#dde6be', '#6e8a4e'),
  A.letterSymbol('J', '#c37bff', '#43364f'), A.letterSymbol('10', '#f6e4b4', '#b48a44')].map(svgUrl);

export class Paytable {
  modal = makeModal('payBg', 'Royal Rules & Paytable');
  tab = 0;
  content = h('div', { class: 'pt-scroll' });
  tabBtns: HTMLButtonElement[] = [];
  constructor(private getBet: () => number, private click: () => void) {
    const tabs = h('div', { class: 'pt-tabs' });
    ['Paytable', 'Royal Treasury', 'Boosts & Meters', 'Rules'].forEach((t, i) => {
      const b = h('button', { class: 'btn small', onclick: () => { this.click(); this.tab = i; this.render(); } }, t);
      this.tabBtns.push(b); tabs.append(b);
    });
    this.modal.body.append(tabs, h('div', { class: 'note', style: { marginTop: '-6px', marginBottom: '10px' } }, 'Controller: LB / RB to change page'), this.content);
  }
  open() { this.render(); this.modal.open(); }
  render() {
    this.tabBtns.forEach((b, i) => b.classList.toggle('on', i === this.tab));
    const bet = this.getBet();
    const c = this.content;
    c.innerHTML = '';
    if (this.tab === 0) {
      c.append(h('p', { class: 'center' }, `Pays shown for your current bet of ${fmt(bet)}, per way. 243 ways: matching symbols on adjacent reels from the leftmost reel.`));
      const grid = h('div', { class: 'pt-grid' });
      for (let s = 0; s < 10; s++) {
        const p = PAYTABLE[s];
        grid.append(h('div', { class: 'pt-item' }, h('img', { src: IMG[s] }), h('div', {}, h('b', {}, SYMBOL_NAMES[s])),
          h('div', {}, `5× ${fmt(p[2] * bet)}`), h('div', {}, `4× ${fmt(p[1] * bet)}`), h('div', {}, `3× ${fmt(p[0] * bet)}`)));
      }
      c.append(grid);
      c.append(h('div', { style: { display: 'flex', gap: '30px', marginTop: '20px', alignItems: 'center' } },
        h('img', { src: svgUrl(A.wildSymbol()), style: { width: '130px' } }),
        h('div', {}, h('h3', {}, 'Golden Scepter — WILD'), 'Appears on reels 2–5 and substitutes for every symbol except Crowns.'),
        h('img', { src: svgUrl(A.crownSymbol('gold')), style: { width: '130px' } }),
        h('div', {}, h('h3', {}, 'Crown — BONUS'), '3 or more Crowns anywhere trigger the Royal Treasury. Each Crown shows a prize value or a MINI / MINOR / MAJOR jackpot.'),
      ));
    } else if (this.tab === 1) {
      c.append(
        h('h3', {}, 'Royal Treasury — Hold & Spin'),
        h('p', {}, 'Land 3 or more Crowns in a single spin. All Crowns lock in place and you receive 3 respins: press SPIN to play each one. Only Crowns (and Knights, with Knight\'s Charge) can land. Every new Crown locks and resets the respins to 3.'),
        h('p', {}, 'The feature ends when the respins run out or the grid is full. King Mike then collects every Crown value. Fill every position to win the GRAND jackpot! In the final stretch, when only a few positions are left empty (3 on the 5x3 grid, 4 on the 5x6 grid), Crowns land on them more often.'),
        h('h3', {}, 'Crown Colors'),
        h('div', { style: { display: 'flex', gap: '20px' } }, ...(['gold', 'blue', 'purple', 'red'] as const).map((col) =>
          h('div', { class: 'pt-item', style: { flex: '1' } }, h('img', { src: svgUrl(A.crownSymbol(col)) }), h('div', {}, h('b', {}, col.toUpperCase())),
            h('div', {}, { gold: 'If no colored Crown is in the trigger, Gold Crowns guarantee one random boost; each Gold Crown also has a chance at an extra boost', blue: 'Grants Castle Expansion', purple: 'Grants Royal Decree', red: "Grants Knight's Charge" }[col])))),
        h('h3', {}, 'Progressive Jackpots'),
        h('p', {}, `MINI starts at ${JACKPOT_SEEDS.MINI}x bet, MINOR ${JACKPOT_SEEDS.MINOR}x, MAJOR ${JACKPOT_SEEDS.MAJOR}x and GRAND ${JACKPOT_SEEDS.GRAND}x. Jackpots grow with every bet and reset to their seed when won. MINI, MINOR and MAJOR are won by Crowns showing that label; GRAND is won by filling the whole grid.`),
        h('h3', {}, 'Bonus Buy'),
        h('p', {}, `Standard Buy (${BONUS_BUY.standardCost}x bet): start the Royal Treasury right away with 4–7 Crowns; boosts are granted by the Crowns as normal. Royal Buy (${BONUS_BUY.royalCost}x bet): start a guaranteed King's Feast with all three boosts and 8–11 Crowns. Bought features do not use or reset your bonus meters.`),
      );
    } else if (this.tab === 2) {
      c.append(
        h('h3', {}, 'Castle Expansion (Blue)'),
        h('p', {}, 'The castle walls rise and the grid grows from 5×3 to 5×6 — twice the room for Crowns. Filling all 30 positions awards the GRAND.'),
        h('h3', {}, 'Royal Decree (Purple)'),
        h('p', {}, `A royal scroll unrolls to reveal a multiplier of ${BOOSTS.decreeMultipliers.map((m) => 'x' + m.mult).join(', ')} (x10 is rare). It multiplies every Crown value collected at the end. Jackpots are not multiplied.`),
        h('h3', {}, "Knight's Charge (Red)"),
        h('p', {}, 'Knights can gallop onto the grid during respins. A Knight either adds a bonus value to every locked Crown, or collects all Crown values onto himself and stays on the grid. A Knight landing also resets the respins.'),
        h('h3', {}, "King's Feast"),
        h('p', {}, 'When all three boosts are active: a 5×6 grid, charging Knights and a Decree multiplier — the King\'s grandest banquet!'),
        h('h3', {}, 'Bonus Meters'),
        h('p', {}, 'Colored Crowns that land, and paying symbols that glow blue, purple or red when they are part of a win, add to the matching meter above the reels. A full meter guarantees its boost on your next Royal Treasury and then resets. Meter progress is saved separately for each bet level.'),
      );
    } else {
      c.append(
        h('h3', {}, 'How to Play'),
        h('p', {}, 'Choose your bet with − and +, then press SPIN or the Space bar. Wins pay left to right on 243 ways. Only the highest win per symbol is paid. Wins on different symbols are added.'),
        h('h3', {}, 'Denomination & Display'),
        h('p', {}, 'The denomination is the dollar value of one credit (1¢ to $1). Bets are 20 to 1,000 credits per spin, so a higher denomination means bigger bets in dollars. Use "Show in $" / "Show Credits" to switch every amount between credits and dollars. Payouts, the RTP and the odds are the same at every denomination. Bonus meters are kept separately for each bet amount.'),
        h('h3', {}, 'Win Celebrations'),
        h('p', {}, `Big Win at ${WIN_TIERS.big}x bet, Mega Win at ${WIN_TIERS.mega}x and ROYAL WIN at ${WIN_TIERS.royal}x and above. Click to skip celebrations.`),
        h('h3', {}, 'Controls'),
        h('p', {}, 'Space: spin / skip · F11: fullscreen · Esc: close panels · Ctrl+D: debug panel. Auto-spin and Turbo are on the right of the control bar.'),
        h('h3', {}, 'Play Money'),
        h('p', {}, 'King Mike is a free game for entertainment. All money in the game is play money: it is fictional and has no cash value. Nothing can be purchased or won for real. The theoretical return to player is about 95%.'),
      );
    }
  }
}
