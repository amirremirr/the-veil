// V17 (D-277): every number a Play string states that comes from a game setting, filled in from that setting.
// `t()` adds these to every `play.*` string (a call site's own vars win), so a string writes {careFull} instead of
// typing 80. tests/engine/play-numbers.test.ts fails if a setting's number is typed into Play's text again.
// Presentation only: nothing here changes a rule.
import { PLAY } from '../../engine/play/params';
import { L1, L2, L3, L4 } from '../../engine/params';
import { PLAYABLE_EPISODES } from '../../engine/play/rules';

/** The optional challenge "Floor 50" (challenges.ts): every bank above this at the end of every episode. */
export const FLOOR_CHALLENGE = 50;

const pc = (x: number) => `${Math.round(x * 100)}%`;
const num = (x: number) => String(Math.round(x * 100) / 100);

const spreeLoss = PLAY.L4_EVENTS.SPREE.JUDGE_LOSS;

export const SETTING_VARS: Record<string, string> = {
  // Episode 1
  floor: num(L1.FLOOR),
  gapCap: num(L1.RANGE_CAP),
  boom: num(PLAY.L1_EVENTS.BOOM.INCOME_MULT),
  crash: num(PLAY.L1_EVENTS.CRASH.INCOME_MULT),
  inherit: num(PLAY.L1_EVENTS.INHERITANCE.INHERITANCE),
  lottery: num(PLAY.L1_EVENTS.LOTTERY.TOP_CARD),
  peekCost: num(PLAY.PEEK_COST),
  // Episode 2
  baseIncome: num(L2.BASE_INCOME),
  effortCost: num(L2.EFFORT_COST),
  lucky: num(PLAY.L2_EVENTS.LUCKY.LUCK_MULT),
  overtime: num(PLAY.L2_EVENTS.OVERTIME.TALENT_MULT),
  burnout: num(PLAY.L2_EVENTS.BURNOUT.EFFORT_COST),
  viral: num(PLAY.L2_EVENTS.VIRAL.VIRAL),
  prize: num(PLAY.HUSTLE_PRIZE),
  // Episode 3
  stormMult: num(PLAY.L3_EVENTS.STORM.RISK_MULT),
  stormCap: pc(PLAY.L3_EVENTS.STORM.RISK_CAP),
  priceCut: pc(1 - PLAY.L3_EVENTS.PRICE_WAR.PREMIUM_MULT),
  riskShare: pc(L3.P_HIGH_SHARE),
  worryShare: pc(PLAY.WORRIER_SHARE),
  // Episode 4
  passT: pc(L4.PASS_IF_SKILLED),
  passU: pc(L4.PASS_IF_UNSKILLED),
  judgeBase: num(PLAY.L4.JUDGE_BASE),
  judgeGain: num(PLAY.L4.JUDGE_GAIN),
  judgeLoss: num(PLAY.L4.JUDGE_LOSS),
  careFull: num(L4.CHAOS_COST),
  careCut: num(L4.CHAOS_COST_SUBSIDIZED),
  wageSimple: num(L4.WAGE_SIMPLE),
  wageComplex: num(L4.WAGE_GREEDY),
  spreeLoss: num(spreeLoss),
  spreeLine: pc(spreeLoss / (PLAY.L4.JUDGE_GAIN + spreeLoss)),
  recession: num(PLAY.L4_EVENTS.RECESSION.WAGE_GREEDY),
  grant: num(PLAY.L4_EVENTS.GRANT.COST_CUT),
  update: num(PLAY.L4_EVENTS.UPDATE.UPDATE_WEIGHT),
  updateWeight: num(L4.UPDATE_WEIGHT),
  party: num(PLAY.L4_EVENTS.PARTY.FLEX_BONUS),
  mistake: num(PLAY.L4.MISTAKE_COST),
  // Episode 5
  donationMax: num(PLAY.L5.DONATION_MAX),
  lobbyMax: num(PLAY.L5_EVENTS.LOBBYIST.DONATION_MAX),
  // Whole life
  episodes: String(PLAYABLE_EPISODES.length),
  secondChance: num(PLAY.SECOND_CHANCE_COINS),
  worrierRate: pc(PLAY.WORRIER_DEBT_RATE),
  floorChallenge: num(FLOOR_CHALLENGE),
  callStake: num(PLAY.CALL_STAKE),
  callPayout: num(PLAY.CALL_PAYOUT),
  // V21 (D-300): the call stakes a player can pick, what a caught lie pays per staked coin, and when bots call in a life.
  callStakeMin: num(PLAY.CALL_STAKES_ON ? Math.min(...Object.values(PLAY.CALL_STAKES)) : PLAY.CALL_STAKE),
  callStakeMax: num(PLAY.CALL_STAKES_ON ? Math.max(...Object.values(PLAY.CALL_STAKES)) : PLAY.CALL_STAKE),
  callRatio: num(PLAY.CALL_PAYOUT / PLAY.CALL_STAKE),
  callBotsFrom: num(PLAY.CALL_BOTS_LIFE_FROM),
};
