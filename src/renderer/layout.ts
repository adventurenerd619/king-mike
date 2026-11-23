/**
 * Screen layouts. The game is designed on a fixed stage that is scaled to fit the window:
 *   landscape 1920x1080 (desktop, Steam Deck, phones held sideways)
 *   portrait  1080 x 1920..2400 (phones held upright; the height follows the phone's shape)
 * Everything that is positioned in stage coordinates reads it from here.
 */
import { CELL_W, CELL_H } from './scene/symbols';

export type Orientation = 'landscape' | 'portrait';
type Pt = { x: number; y: number };

export interface Layout {
  orientation: Orientation;
  w: number; h: number;
  /** centre for overlays (titles, celebrations) */
  cx: number; cy: number;
  /** top-left of the 5x3 reel window */
  reelX: number; reelY: number;
  /** expanded 5x6 grid: top-left and scale */
  six: { x: number; y: number; s: number };
  mascot: { x: number; y: number; s: number };
  /** background hall: scale and x offset (the art is 1920x1080) */
  bg: { s: number; x: number; y: number };
  /** where crown values fly to during collection (TREASURY card) */
  totalPos: Pt;
  meters: Record<'blue' | 'purple' | 'red', Pt>;
  /** x positions of the three Royal Court shields */
  courtX: number[];
  /** portrait: DOM positions (stage px) of the meters row and the top side panel */
  metersTop?: number;
  panelTop?: number;
  panelLeft?: number;
}

const REELS_W = CELL_W * 5, ROWS3_H = CELL_H * 3, ROWS6_H = CELL_H * 6;

export const LANDSCAPE: Layout = {
  orientation: 'landscape', w: 1920, h: 1080, cx: 960, cy: 470,
  reelX: 500, reelY: 250,
  six: { s: 0.68, x: 960 - (REELS_W * 0.68) / 2, y: 140 },
  mascot: { x: 55, y: 392, s: 0.86 },
  bg: { s: 1, x: 0, y: 0 },
  totalPos: { x: 1690, y: 470 },
  meters: { blue: { x: 661, y: 163 }, purple: { x: 960, y: 163 }, red: { x: 1259, y: 163 } },
  courtX: [600, 960, 1320],
  metersTop: 134,
  panelTop: 250,
};

/** Portrait control bar height (stage px); CSS #stage.portrait #hud uses the same value. */
export const PORTRAIT_HUD_H = 460;

/**
 * Portrait, from the top: jackpots, then King Mike with Buy Bonus and the info board,
 * then the bonus meters and the reels just above the control bar at the bottom.
 */
function portrait(h: number): Layout {
  const reelY = h - PORTRAIT_HUD_H - 40 - 40 - ROWS3_H; // reel frame ends 40px above the control bar
  const metersTop = reelY - 40 - 82;
  const topStart = 236; // below the jackpot plaques
  // King Mike grows into the space taller phones have (0.8x to 0.95x); Buy Bonus + info board sit beside him
  const ms = Math.max(0.8, Math.min(0.95, (metersTop - 24 - topStart - 30) / 520)), mh = 520 * ms;
  const mascotY = topStart + Math.max(0, (metersTop - 24 - topStart - mh) / 2);
  const panelLeft = Math.round(22 + 400 * ms + 8);
  const panelTop = Math.round(mascotY + Math.max(20, (mh - 250) / 2));
  // expanded 5x6 grid in the bonus: bottom-aligned with the reels, as big as fits below King Mike
  const sixS = Math.max(0.6, Math.min(0.85, (reelY + ROWS3_H - (mascotY + mh + 50)) / ROWS6_H));
  const cardW = (1080 - 20 - panelLeft - 24) / 3;
  return {
    orientation: 'portrait', w: 1080, h,
    cx: 540, cy: Math.round(h * 0.42),
    reelX: (1080 - REELS_W) / 2, reelY,
    six: { s: sixS, x: 540 - (REELS_W * sixS) / 2, y: reelY + ROWS3_H - ROWS6_H * sixS },
    mascot: { x: 22, y: mascotY, s: ms },
    bg: { s: h / 1080, x: 540 - 960 * (h / 1080), y: 0 },
    totalPos: { x: panelLeft + cardW + 12 + cardW / 2, y: panelTop + 90 },
    meters: { blue: { x: 200, y: metersTop + 27 }, purple: { x: 540, y: metersTop + 27 }, red: { x: 880, y: metersTop + 27 } },
    courtX: [215, 540, 865],
    metersTop, panelTop, panelLeft,
  };
}

/** The active layout (mutated in place so importers always see the current one). */
export const L: Layout = { ...LANDSCAPE };

/** Portrait stage height for a viewport: follows the phone's shape (16:9 up to 20:9). */
export function portraitHeight(vw: number, vh: number) {
  return Math.max(1920, Math.min(2400, Math.round((1080 * vh) / vw)));
}

export function setLayout(o: Orientation, vw = 1080, vh = 1920) {
  Object.assign(L, o === 'portrait' ? portrait(portraitHeight(vw, vh)) : LANDSCAPE);
}

/** Which layout suits a viewport: portrait when it's clearly taller than wide. */
export function preferredOrientation(w: number, h: number): Orientation {
  return h > w * 1.1 ? 'portrait' : 'landscape';
}
