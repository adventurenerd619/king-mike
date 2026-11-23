/**
 * KING MIKE - MATH CONFIGURATION
 * ------------------------------------------------------------
 * Every number that affects game outcomes lives in this file:
 * paytable, reel strips, symbol weights, Crown values, boost
 * chances, meter fill rates, jackpot seeds and bonus buy prices.
 *
 * After editing, run `npm run sim` to measure RTP.
 * All "x bet" values are multiples of the total bet per spin.
 */

// ---------- Symbols ----------
export const SYM = {
  KING: 0,
  QUEEN: 1,
  KNIGHT: 2,
  DRAGON: 3,
  JESTER: 4,
  A: 5,
  K: 6,
  Q: 7,
  J: 8,
  TEN: 9,
  WILD: 10,
  CROWN: 11,
} as const;

export const SYMBOL_NAMES = [
  'King Mike', 'Queen', 'Knight', 'Dragon', 'Jester',
  'A', 'K', 'Q', 'J', '10', 'Golden Scepter', 'Crown',
];

export const SYMBOL_CODES = ['KM', 'QU', 'KN', 'DR', 'JE', 'A', 'K', 'Q', 'J', 'T', 'W', 'C'];

export const PAYING_SYMBOLS = 10; // symbols 0..9 pay via ways

// ---------- Bets ----------
/** Bet ladder in dollars at the 1¢ denomination (used by the simulator). */
export const BET_LEVELS = [0.2, 0.4, 0.6, 1, 2, 3, 5, 10];
/** Bet ladder in credits per spin; the dollar bet = credits x denomination. */
export const BET_CREDITS = [20, 40, 60, 100, 200, 300, 500, 1000];
/** Denominations: dollar value of one credit. RTP is identical at every denomination. */
export const DENOMINATIONS = [0.01, 0.02, 0.05, 0.1, 0.25, 0.5, 1];
export const DEFAULT_DENOM_INDEX = 0;
/** Wallet amounts (starting balance, add-credit options) are in dollars. */
export const DEFAULT_BET_INDEX = 0;
export const STARTING_CREDITS = 100;
export const ADD_CREDIT_OPTIONS = [100, 500, 1000];
/** Largest amount (dollars) that can be added in one go; custom amounts must be 0.01 to this. */
export const ADD_CREDIT_MAX = 1000;

// ---------- Grid ----------
export const REELS = 5;
export const ROWS = 3;
export const EXPANDED_ROWS = 6;

/**
 * Paytable for 243 ways, in x bet PER WAY.
 * Index = number of consecutive reels from the left (3, 4, 5).
 */
export const PAYTABLE: Record<number, [number, number, number]> = {
  [SYM.KING]: [1.5, 4.5, 15],
  [SYM.QUEEN]: [1.2, 3, 10],
  [SYM.KNIGHT]: [1, 2.5, 8],
  [SYM.DRAGON]: [0.8, 2, 6],
  [SYM.JESTER]: [0.6, 1.5, 5],
  [SYM.A]: [0.2, 0.75, 2.5],
  [SYM.K]: [0.2, 0.75, 2.5],
  [SYM.Q]: [0.15, 0.6, 2],
  [SYM.J]: [0.15, 0.5, 1.75],
  [SYM.TEN]: [0.15, 0.5, 1.5],
};

/**
 * Reel strip composition. Each row is one reel, each number is how many
 * of that symbol appear on the strip (order: KM QU KN DR JE A K Q J T W C).
 * Strips are built deterministically from these counts with STRIP_SEED
 * (Crowns spaced so at most one Crown shows per reel; Wilds never stack).
 * Run `npm run strips` to print the resulting strips.
 * Wilds are only allowed on reels 2-5.
 */
export const REEL_SYMBOL_COUNTS: number[][] = [
  //KM QU KN DR JE  A  K  Q  J  T  W  C
  [3, 4, 5, 6, 7, 7, 7, 8, 9, 8, 0, 3],
  [3, 4, 5, 6, 7, 7, 7, 8, 9, 8, 2, 2],
  [3, 4, 5, 6, 7, 7, 7, 8, 9, 8, 2, 3],
  [3, 4, 5, 6, 7, 7, 7, 8, 9, 8, 2, 2],
  [3, 4, 5, 6, 7, 7, 7, 8, 9, 8, 2, 2],
];
export const STRIP_SEED = 1337;

// ---------- Crowns ----------
export type CrownColor = 'gold' | 'blue' | 'purple' | 'red';
export type JackpotTier = 'MINI' | 'MINOR' | 'MAJOR' | 'GRAND';
export const JACKPOT_TIERS: JackpotTier[] = ['MINI', 'MINOR', 'MAJOR', 'GRAND'];

/** Color of each Crown that lands (base game and bonus-buy triggers). */
export const CROWN_COLOR_WEIGHTS: Record<CrownColor, number> = {
  gold: 70,
  blue: 10,
  purple: 10,
  red: 10,
};

/** Crown value distribution. value = x bet, or a jackpot label. */
export interface CrownValueEntry { value: number; jackpot?: JackpotTier; weight: number }
export const CROWN_VALUES: CrownValueEntry[] = [
  { value: 1, weight: 380 },
  { value: 2, weight: 270 },
  { value: 3, weight: 140 },
  { value: 4, weight: 75 },
  { value: 5, weight: 55 },
  { value: 8, weight: 30 },
  { value: 10, weight: 18 },
  { value: 15, weight: 9 },
  { value: 20, weight: 5 },
  { value: 25, weight: 3 },
  { value: 50, weight: 1 },
  { value: 0, jackpot: 'MINI', weight: 11 },
  { value: 0, jackpot: 'MINOR', weight: 4 },
  { value: 0, jackpot: 'MAJOR', weight: 0.5 },
];

// ---------- Royal Treasury (Hold & Spin) ----------
export const FEATURE = {
  triggerCount: 3,
  respins: 3,
  /** chance each empty cell lands a Crown on each respin */
  crownLandChance3: 0.0277,
  /** same, when Castle Expansion makes the grid 5x6 */
  crownLandChance6: 0.0248,
  /** final stretch: once this few positions are empty, each empty position uses this land chance instead */
  nearFull3: { emptiesAtMost: 3, landChance: 0.085 },
  nearFull6: { emptiesAtMost: 4, landChance: 0.085 },
};

// ---------- Boosts ----------
export type BoostKey = 'castle' | 'decree' | 'knight';
export const BOOST_KEYS: BoostKey[] = ['castle', 'decree', 'knight'];
export const BOOST_COLOR: Record<BoostKey, CrownColor> = { castle: 'blue', decree: 'purple', knight: 'red' };
export const COLOR_BOOST: Partial<Record<CrownColor, BoostKey>> = { blue: 'castle', purple: 'decree', red: 'knight' };
export const BOOST_NAMES: Record<BoostKey, string> = {
  castle: 'Castle Expansion',
  decree: 'Royal Decree',
  knight: "Knight's Charge",
};

export const BOOSTS = {
  /** if the trigger has no colored Crowns, a Gold Crown guarantees one random boost (a full meter's boost doesn't replace it) */
  goldGuaranteesBoost: true,
  /** each Gold Crown in a trigger also gives this chance to activate one extra random inactive boost */
  goldCrownBoostChance: 0.12,
  /** Royal Decree multiplier weights */
  decreeMultipliers: [
    { mult: 2, weight: 78 },
    { mult: 3, weight: 16 },
    { mult: 5, weight: 5 },
    { mult: 10, weight: 1 },
  ],
  /** Knight's Charge: chance per respin that a Knight lands in a random empty cell */
  knightChancePerRespin: 0.13,
  /** Knight action weights */
  knightUpgradeWeight: 65,
  knightCollectWeight: 35,
  /** value (x bet) added to every locked Crown by an upgrading Knight */
  knightUpgradeValues: [
    { value: 1, weight: 50 },
    { value: 2, weight: 30 },
    { value: 3, weight: 14 },
    { value: 5, weight: 6 },
  ],
};

// ---------- Bonus meters ----------
export const METERS = {
  max: 100,
  /** base fill when a colored Crown lands in base play */
  crownFill: 0.85,
  /** base fill when a color-glowing symbol is part of a win */
  glowFill: 0.45,
  /** chance any paying symbol gets a random color glow */
  glowChance: 0.035,
  /** fill multiplier by current level: big early jumps, slower "almost there" */
  fillCurve: [
    { below: 40, factor: 1.6 },
    { below: 75, factor: 1.0 },
    { below: 101, factor: 0.55 },
  ],
};

// ---------- Jackpots ----------
/** seeds in x bet */
export const JACKPOT_SEEDS: Record<JackpotTier, number> = { MINI: 10, MINOR: 25, MAJOR: 100, GRAND: 1000 };
/** share of each bet (in x bet) added to each jackpot pool */
export const JACKPOT_CONTRIB: Record<JackpotTier, number> = { MINI: 0.002, MINOR: 0.0015, MAJOR: 0.001, GRAND: 0.0008 };
/** cosmetic idle creep (x bet per second) while the game is open, capped (x bet above seed). Not part of RTP. */
export const JACKPOT_IDLE_CREEP: Record<JackpotTier, number> = { MINI: 0.0004, MINOR: 0.0006, MAJOR: 0.001, GRAND: 0.004 };
export const JACKPOT_IDLE_CAP: Record<JackpotTier, number> = { MINI: 1, MINOR: 3, MAJOR: 10, GRAND: 60 };

// ---------- Bonus Buy ----------
export const BONUS_BUY = {
  standardCost: 75, // x bet
  royalCost: 200, // x bet (all three boosts - King's Feast)
  /** number of trigger Crowns for a Standard Buy (placed anywhere on the 5x3 grid) */
  crownCountWeights: [
    { count: 4, weight: 52 },
    { count: 5, weight: 32 },
    { count: 6, weight: 12 },
    { count: 7, weight: 4 },
  ],
  /** number of trigger Crowns for a Royal Buy */
  royalCrownCountWeights: [
    { count: 8, weight: 36 },
    { count: 9, weight: 35 },
    { count: 10, weight: 21 },
    { count: 11, weight: 8 },
  ],
};

// ---------- Win tiers (x bet) ----------
export const WIN_TIERS = { big: 10, mega: 25, royal: 50 };
