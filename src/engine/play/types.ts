import type { LevelId, PlayerId } from '../types';
import type { PredictionRecord } from './table';

/** An event card for one round (Play spec Section 6), or a quiet week. */
export interface PlayEvent {
  /** Card id within its episode's deck, or 'QUIET'. */
  id: string;
  level: LevelId;
  round: number;
  /** Set when a card the spec allows only under some condition fell back to a quiet week (Paperwork Week). */
  fallback?: string;
}

/** Bank after every finished round, in seat order of the record. */
/** G1: one line of a round's money ledger. */
export type LedgerKey = 'income' | 'rule' | 'peek' | 'inheritance' | 'gift' | 'prize' | 'hours' | 'pay' | 'cover' | 'gym' | 'loss' | 'plan' | 'training' | 'judge' | 'donation' | 'comeback' | 'call' | 'living' | 'interest' | 'levy' | 'mistake' | 'other';
export interface LedgerLine {
  k: LedgerKey;
  n: number;
}
/** G1, V5 N1: a contestant's score in parts (running totals): the bank it counts, and Second Chance points. */
export interface ScoreParts {
  bank: number;
  bonus: number;
}

/** V15 (D-265): one chat line in a Play room: who, what, and the episode and round it was sent in. */
export interface ChatLine {
  id: number;
  from: PlayerId;
  text: string;
  level: LevelId;
  round: number;
  /** V16 (D-268): the sender's own id for the line, so a retry is not counted twice. Only the sender's view has it. */
  cid?: string;
}

/** H1 (D-194): one call. `lie`: the called claim was false (CAUGHT); otherwise CALLED WRONG. */
export interface CallRecord {
  level: LevelId;
  round: number;
  caller: PlayerId;
  target: PlayerId;
  lie: boolean;
  /** V12 (D-248): the stake, only when confidence stakes are on (otherwise PLAY.CALL_STAKE). */
  stake?: number;
}

export interface BankRecord {
  /** G1: the round's money, line by line; sums exactly to the bank change since the previous record. */
  ledger?: Record<PlayerId, LedgerLine[]>;
  /** G1: the score parts after the round (each a running total), to show the score change line by line. */
  parts?: Record<PlayerId, ScoreParts>;
  /** G1: the score parts before the first round of the game (only on the first record). */
  partsStart?: Record<PlayerId, ScoreParts>;
  level: LevelId;
  round: number;
  /** Money earned this round (W). */
  W: Record<PlayerId, number>;
  banks: Record<PlayerId, number>;
  /** Debt stress points taken this round. */
  stress: Record<PlayerId, number>;
  /** Public ranks after the round (Play spec 4.3: ranks are shown, never exact scores). */
  ranks: Record<PlayerId, number>;
}

export interface TrailItem {
  level: LevelId;
  round: number;
  step: string;
  d: unknown;
}

export interface PlayState {
  banks: Record<PlayerId, number>;
  /** Total debt stress points so far (public: they follow from public banks). */
  debtStress: Record<PlayerId, number>;
  /** V5 N1: score points that are not coins (only the Second Chance's points now; there are no guesses). */
  guessPoints: Record<PlayerId, number>;
  /** V5 N1: each human's choices in order (level, round, step, decision), for "You played like...". */
  trail?: Record<PlayerId, TrailItem[]>;
  /** Meritocrat effort so far (Section 4.3: Episode 2 effort plus Episode 4 training, in effort units). Public. */
  effort?: Record<PlayerId, number>;
  /** D-155, LIFE only: the game state at the current episode's start (JSON), for the near-miss replay. Never in a view. */
  episodeSnap?: string;
  /** R4, LIFE only: every contestant's first unpaid fair-tax answer, given before birth in Episode 1. */
  fairFirst?: Record<PlayerId, number>;
  /** v1 Section 6.3, LIFE only: the comeback card, once per life. */
  comeback?: { pid: PlayerId };
  /** H1 (D-194): every call so far (public). */
  calls?: CallRecord[];
  /** V15 (D-265): every chat line of a Play room (public to the whole table). */
  chat?: ChatLine[];
  /** V11 (D-242): every human's prediction, one per episode (private to its maker until the summary; pays nothing). */
  predictions?: PredictionRecord[];
  /** G1: the current round's money lines, set by the episode just before the round finishes. */
  pendingLedger?: Record<PlayerId, LedgerLine[]>;
  /** G1: bank changes made between rounds (the Second Chance), carried into the next round's ledger. */
  pendingExtra?: Record<PlayerId, LedgerLine[]>;
  /** The current round's event (cleared at the start of each episode). */
  event: PlayEvent | null;
  /** Every event drawn, in order. */
  events: PlayEvent[];
  bankHistory: BankRecord[];
  /** Banks when each episode started. */
  episodeStart: Partial<Record<LevelId, Record<PlayerId, number>>>;
  /** v2 Section 3.5: each bot's honesty trait for this life (private; never in a view). */
  honesty: Record<PlayerId, number>;
  /**
   * v2 Section 3.5: each bot's belief that the episode's hidden fact is true of each other contestant
   * (Episode 3: P(high risk)). Reset when an episode starts. Private; the view shows only the average.
   */
  belief: Record<PlayerId, Record<PlayerId, number>>;
  /**
   * D-141: the beliefs behind `belief` and `belief2`. Each bot keeps, for every other contestant, a table
   * over that contestant's two hidden cards (HIGH+Worrier, HIGH+Calm, LOW+Worrier, LOW+Calm), independent
   * across contestants because every card is dealt independently.
   */
  joint: Record<PlayerId, Record<PlayerId, number[]>>;
  /** D-128: each bot's belief that each other contestant holds the second hidden trait (Episode 3: Worrier). Private. */
  belief2: Record<PlayerId, Record<PlayerId, number>>;
  /** Every claim decision of the life, silence included (private: `lieGain` and `truth` reveal types). */
  claimLog: ClaimRecord[];
  /**
   * Simulator only (D-130, contested decisions): at each bar vote, each member's belief that each other
   * applicant is high risk (a human member's is the audience poll). Private: beliefs are never in a view.
   */
  barReads: Array<{ level: LevelId; round: number; member: PlayerId; target: PlayerId; belief: number }>;
}

/** One claim decision (v2 Section 3), kept for the simulator's S-a and S-b and for the near miss. */
export interface ClaimRecord {
  pid: PlayerId;
  level: LevelId;
  round: number;
  topic: string;
  /** What the contestant said ('SILENT' for no claim) and the truth. */
  said: string;
  truth: string;
  lied: boolean;
  /** Bots only: coins the lie would gain over the best honest option, before its credibility cost. */
  lieGain: number | null;
}

/**
 * V11 (D-245): the turning point. A single change to your own decisions (the same alternatives as the near miss)
 * that changes who finished first or the policy that won. `first` and `policy` are the replay's results.
 */
export interface TurningPoint {
  kind: NearMiss['kind'];
  round: number;
  from: unknown;
  to: unknown;
  gain: number;
  first: PlayerId[];
  firstBefore: PlayerId[];
  /** The policy key the replay ended with, when it differs (see nearMiss.policyKey). */
  policy: string | null;
  policyBefore: string;
}

/** v2 Section 6.1: the one change to your own decisions that would have left you richest. */
export interface NearMiss {
  kind: 'CLAIM' | 'CHOICE' | 'BAR' | 'REGIME' | 'TRAIN' | 'HIRE' | 'POLICY' | 'VOTE' | 'PEEK' | 'EFFORT' | 'TAX' | 'PRIZE' | 'AMEND' | 'DONATE';
  round: number;
  /** The decision you made and the one that would have paid more (CHOICE: {buy, gym}; BAR: target or null). */
  from: unknown;
  to: unknown;
  /** Coins more in your final bank. */
  gain: number;
}

export interface PlayView {
  /** v1 Section 6.3: the comeback card's taker and choice, public on air. */
  comeback?: { pid: PlayerId } | null;
  /** H1 (D-194): every call so far, public (it is TV). */
  calls?: CallRecord[];
  /** V15 (D-265): a room's chat (public to the table), and how many lines the viewer may still send now. Rooms only. */
  chat?: ChatLine[];
  chatLeft?: number;
  /** V11 (D-242): the viewer's own predictions. */
  predictions?: PredictionRecord[];
  /** Public (it is TV): every bank, debt stress, the bank history and every event. */
  banks: Record<PlayerId, number>;
  debtStress: Record<PlayerId, number>;
  bankHistory: BankRecord[];
  event: PlayEvent | null;
  events: PlayEvent[];
  /**
   * Rank only (1 = leading; ties share a rank). Exact scores stay hidden until cards are public. Null before
   * the episode's first result: with equal banks, ranks would only show each mission's scale (D-105).
   */
  ranks: Record<PlayerId, number> | null;
  /** D-180: rounded gaps to the nearest score above and below the viewer; null once scores are public. */
  gaps?: { above: number | null; below: number | null } | null;
  /**
   * V5 N1: the viewer's own score (there are no missions): the bank it counts (in a life, the bank since the
   * end of Episode 1 while LIFE_BANK_FROM is EP1_END), Second Chance points, and the total.
   */
  score: { total: number; bank: number; bonus: number } | null;
  /** V5 N1: the viewer's own choices so far (for "You played like..."), and their first fair-tax answer. */
  trail: TrailItem[];
  fairFirst: number | null;
  /**
   * v2 Section 3.2: the audience poll on READ screens, the average over the other bots of their belief that
   * each contestant's hidden fact is true (Episode 3: high risk). Null when the episode has no poll now.
   */
  poll: Record<PlayerId, number> | null;
  /** D-145: where the poll is shown at this difficulty (ALWAYS on Easy, NORMAL, NEVER on Hard: then `poll` is null). */
  pollMode: 'ALWAYS' | 'NORMAL' | 'NEVER';
  /** v2 Section 3.4: every contestant's public honesty record (claims checked so far, how many were true). */
  record: Record<PlayerId, { made: number; kept: number }>;
  /** V13 (D-254): solo play: the human's record from the previous game on this device, when bots remember it. */
  remembered?: Record<PlayerId, { made: number; kept: number }>;
  /** V14 (D-258): rooms: each human's predictions this room session (marked, right). */
  guesses?: Record<PlayerId, { guessed: number; right: number }>;
  /** Final scores of everyone, once every card is public. */
  finalScores: Record<PlayerId, number> | null;
  startingBank: number;
  /** The living cost taken from every bank after each round (E5: shown on the results). */
  livingCost: number;
  /** Episode 3: the numbers in force now (Play overrides plus this round's event), all public. */
  l3?: { loss: number; gymCost: number; gymFactor: number; pLow: number; pHigh: number; riskMult: number; riskCap: number; premiumMult: number; mandateExtra: number; loading: number; priceLoss: number; pBar: number; baseIncome: number; livingCost: number };
}
