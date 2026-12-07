/** Pure scoring helpers used by results routes. Behavior matches legacy inline math. */

export type ScoringPointConfig = {
  birdiePoints: number;
  eaglePoints: number;
  bogeyPenalty: number;
  missedCutPenalty: number;
  captainMultiplier: number;
};

export const DEFAULT_SCORING_CONFIG: ScoringPointConfig = {
  birdiePoints: 1,
  eaglePoints: 3,
  bogeyPenalty: 0.5,
  missedCutPenalty: 5,
  captainMultiplier: 2,
};

export type GolferResultLike = {
  finishPosition?: number | null;
  birdies?: number | null;
  eagles?: number | null;
  bogeys?: number | null;
  missedCut?: boolean | null;
} | null | undefined;

export type SlotScoreBreakdown = {
  finishPoints: number;
  birdiePoints: number;
  eaglePoints: number;
  bogeyPenalty: number;
  missedCutPenalty: number;
  replacementScore: number;
  missedCut: boolean;
  preMultiplierScore: number;
  finalScore: number;
};

export function resolveScoringConfig(config?: {
  birdiePoints?: string | number | null;
  eaglePoints?: string | number | null;
  bogeyPenalty?: string | number | null;
  missedCutPenalty?: string | number | null;
  captainMultiplier?: string | number | null;
} | null): ScoringPointConfig {
  return {
    birdiePoints: Number(config?.birdiePoints ?? DEFAULT_SCORING_CONFIG.birdiePoints),
    eaglePoints: Number(config?.eaglePoints ?? DEFAULT_SCORING_CONFIG.eaglePoints),
    bogeyPenalty: Number(config?.bogeyPenalty ?? DEFAULT_SCORING_CONFIG.bogeyPenalty),
    missedCutPenalty: Number(config?.missedCutPenalty ?? DEFAULT_SCORING_CONFIG.missedCutPenalty),
    captainMultiplier: Number(config?.captainMultiplier ?? DEFAULT_SCORING_CONFIG.captainMultiplier),
  };
}

/** Replacement score from finish + play stats (no MC / captain). */
export function computeReplacementScore(
  result: {
    finishPosition?: number | null;
    birdies?: number | null;
    eagles?: number | null;
    bogeys?: number | null;
  },
  positionPoints: Record<number, number>,
  config: Pick<ScoringPointConfig, "birdiePoints" | "eaglePoints" | "bogeyPenalty">,
): number {
  let repScore = 0;
  if (result.finishPosition && positionPoints[result.finishPosition]) {
    repScore += positionPoints[result.finishPosition];
  }
  if (result.birdies) repScore += result.birdies * config.birdiePoints;
  if (result.eagles) repScore += result.eagles * config.eaglePoints;
  if (result.bogeys) repScore -= result.bogeys * config.bogeyPenalty;
  return repScore;
}

/**
 * Slot score for one draft pick.
 * MC drops finish/play stats and applies missed-cut penalty; replacement score still adds in;
 * captain multiplies the full pre score.
 */
export function computeSlotScore(input: {
  result: GolferResultLike;
  pickMissedCut?: boolean | null;
  isCaptain: boolean;
  /** Stored replacement score; falsy values (null/undefined/0/"") are ignored, matching legacy. */
  replacementScore?: string | number | null;
  positionPoints: Record<number, number>;
  config: ScoringPointConfig;
}): SlotScoreBreakdown {
  const { result, isCaptain, positionPoints, config } = input;

  let finishPoints = 0;
  let birdieBonus = 0;
  let eagleBonus = 0;
  let bogeyPen = 0;
  let mcPen = 0;
  let repScore = 0;

  const isMissedCut = result?.missedCut ?? input.pickMissedCut ?? false;

  if (result && !isMissedCut) {
    if (result.finishPosition && positionPoints[result.finishPosition]) {
      finishPoints = positionPoints[result.finishPosition];
    }
    if (result.birdies) birdieBonus = result.birdies * config.birdiePoints;
    if (result.eagles) eagleBonus = result.eagles * config.eaglePoints;
    if (result.bogeys) bogeyPen = result.bogeys * config.bogeyPenalty;
  }
  if (isMissedCut) mcPen = config.missedCutPenalty;
  if (input.replacementScore) repScore = Number(input.replacementScore);

  const pre = finishPoints + birdieBonus + eagleBonus - bogeyPen - mcPen + repScore;
  const final = isCaptain ? pre * config.captainMultiplier : pre;

  return {
    finishPoints,
    birdiePoints: birdieBonus,
    eaglePoints: eagleBonus,
    bogeyPenalty: bogeyPen,
    missedCutPenalty: mcPen,
    replacementScore: repScore,
    missedCut: isMissedCut,
    preMultiplierScore: pre,
    finalScore: final,
  };
}
