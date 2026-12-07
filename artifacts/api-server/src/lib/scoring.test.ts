import { describe, expect, it } from "vitest";
import {
  DEFAULT_SCORING_CONFIG,
  computeReplacementScore,
  computeSlotScore,
  resolveScoringConfig,
} from "./scoring";

const positionPoints: Record<number, number> = {
  1: 30,
  2: 20,
  3: 15,
  10: 5,
};

describe("resolveScoringConfig", () => {
  it("uses defaults when config is missing", () => {
    expect(resolveScoringConfig(null)).toEqual(DEFAULT_SCORING_CONFIG);
  });

  it("parses string config values", () => {
    expect(
      resolveScoringConfig({
        birdiePoints: "2",
        eaglePoints: "4",
        bogeyPenalty: "1",
        missedCutPenalty: "8",
        captainMultiplier: "1.5",
      }),
    ).toEqual({
      birdiePoints: 2,
      eaglePoints: 4,
      bogeyPenalty: 1,
      missedCutPenalty: 8,
      captainMultiplier: 1.5,
    });
  });
});

describe("computeSlotScore", () => {
  it("applies captain multiplier to the full pre score", () => {
    const base = computeSlotScore({
      result: { finishPosition: 1, birdies: 2, eagles: 1, bogeys: 1, missedCut: false },
      isCaptain: false,
      positionPoints,
      config: DEFAULT_SCORING_CONFIG,
    });
    // 30 + 2*1 + 1*3 - 1*0.5 = 34.5
    expect(base.preMultiplierScore).toBe(34.5);
    expect(base.finalScore).toBe(34.5);

    const captain = computeSlotScore({
      result: { finishPosition: 1, birdies: 2, eagles: 1, bogeys: 1, missedCut: false },
      isCaptain: true,
      positionPoints,
      config: DEFAULT_SCORING_CONFIG,
    });
    expect(captain.preMultiplierScore).toBe(34.5);
    expect(captain.finalScore).toBe(69);
  });

  it("uses a custom captain multiplier", () => {
    const slot = computeSlotScore({
      result: { finishPosition: 2, birdies: 0, eagles: 0, bogeys: 0, missedCut: false },
      isCaptain: true,
      positionPoints,
      config: { ...DEFAULT_SCORING_CONFIG, captainMultiplier: 1.5 },
    });
    expect(slot.preMultiplierScore).toBe(20);
    expect(slot.finalScore).toBe(30);
  });

  it("on missed cut drops finish/play stats and applies MC penalty", () => {
    const slot = computeSlotScore({
      result: { finishPosition: 1, birdies: 5, eagles: 2, bogeys: 1, missedCut: true },
      isCaptain: false,
      positionPoints,
      config: DEFAULT_SCORING_CONFIG,
    });
    expect(slot.finishPoints).toBe(0);
    expect(slot.birdiePoints).toBe(0);
    expect(slot.eaglePoints).toBe(0);
    expect(slot.bogeyPenalty).toBe(0);
    expect(slot.missedCutPenalty).toBe(5);
    expect(slot.preMultiplierScore).toBe(-5);
    expect(slot.finalScore).toBe(-5);
  });

  it("respects pick.missedCut when result.missedCut is absent", () => {
    const slot = computeSlotScore({
      result: { finishPosition: 1, birdies: 3, eagles: null, bogeys: null },
      pickMissedCut: true,
      isCaptain: false,
      positionPoints,
      config: DEFAULT_SCORING_CONFIG,
    });
    expect(slot.missedCut).toBe(true);
    expect(slot.finishPoints).toBe(0);
    expect(slot.missedCutPenalty).toBe(5);
  });

  it("adds replacement score on top of MC penalty", () => {
    const slot = computeSlotScore({
      result: { finishPosition: 10, birdies: 1, eagles: 0, bogeys: 0, missedCut: true },
      isCaptain: false,
      replacementScore: "12",
      positionPoints,
      config: DEFAULT_SCORING_CONFIG,
    });
    // MC: -5 + replacement 12 = 7; finish/play ignored
    expect(slot.finishPoints).toBe(0);
    expect(slot.replacementScore).toBe(12);
    expect(slot.preMultiplierScore).toBe(7);
    expect(slot.finalScore).toBe(7);
  });

  it("applies captain multiplier after MC + replacement", () => {
    const slot = computeSlotScore({
      result: { finishPosition: null, birdies: null, eagles: null, bogeys: null, missedCut: true },
      isCaptain: true,
      replacementScore: 8,
      positionPoints,
      config: DEFAULT_SCORING_CONFIG,
    });
    expect(slot.preMultiplierScore).toBe(3); // -5 + 8
    expect(slot.finalScore).toBe(6);
  });

  it("ignores falsy replacement scores (legacy)", () => {
    const slot = computeSlotScore({
      result: { finishPosition: 3, birdies: null, eagles: null, bogeys: null, missedCut: false },
      isCaptain: false,
      replacementScore: 0,
      positionPoints,
      config: DEFAULT_SCORING_CONFIG,
    });
    expect(slot.replacementScore).toBe(0);
    expect(slot.finalScore).toBe(15);
  });

  it("scores zero when there is no result yet", () => {
    const slot = computeSlotScore({
      result: null,
      isCaptain: true,
      positionPoints,
      config: DEFAULT_SCORING_CONFIG,
    });
    expect(slot.finalScore).toBe(0);
  });
});

describe("computeReplacementScore", () => {
  it("sums finish and play stats without MC or captain", () => {
    const score = computeReplacementScore(
      { finishPosition: 10, birdies: 2, eagles: 1, bogeys: 2 },
      positionPoints,
      DEFAULT_SCORING_CONFIG,
    );
    // 5 + 2 + 3 - 1 = 9
    expect(score).toBe(9);
  });

  it("returns 0 when finish position has no points mapped", () => {
    expect(
      computeReplacementScore(
        { finishPosition: 99, birdies: null, eagles: null, bogeys: null },
        positionPoints,
        DEFAULT_SCORING_CONFIG,
      ),
    ).toBe(0);
  });
});
