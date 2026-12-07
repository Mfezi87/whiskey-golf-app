import { describe, expect, it } from "vitest";
import { getCurrentTurnUserId } from "./draft-order";

const twoTeams = [
  { userId: 1, pickCount: 0 },
  { userId: 2, pickCount: 0 },
];

const threeTeams = [
  { userId: 10, pickCount: 0 },
  { userId: 20, pickCount: 0 },
  { userId: 30, pickCount: 0 },
];

describe("getCurrentTurnUserId — alternate", () => {
  it("gives first join-order team the opening pick", () => {
    expect(
      getCurrentTurnUserId({ draftType: "alternate", rosterSize: 4, teams: twoTeams }),
    ).toBe(1);
  });

  it("keeps the same order every round (1-2-1-2)", () => {
    const sequence: number[] = [];
    const teams = [
      { userId: 1, pickCount: 0 },
      { userId: 2, pickCount: 0 },
    ];
    for (let i = 0; i < 8; i++) {
      const next = getCurrentTurnUserId({ draftType: "alternate", rosterSize: 4, teams });
      expect(next).not.toBeNull();
      sequence.push(next!);
      const team = teams.find((t) => t.userId === next)!;
      team.pickCount += 1;
    }
    expect(sequence).toEqual([1, 2, 1, 2, 1, 2, 1, 2]);
  });

  it("breaks ties by join order when pick counts differ mid-round", () => {
    expect(
      getCurrentTurnUserId({
        draftType: "alternate",
        rosterSize: 4,
        teams: [
          { userId: 1, pickCount: 1 },
          { userId: 2, pickCount: 0 },
          { userId: 3, pickCount: 0 },
        ],
      }),
    ).toBe(2);
  });

  it("returns null when all roster slots are filled", () => {
    expect(
      getCurrentTurnUserId({
        draftType: "alternate",
        rosterSize: 2,
        teams: [
          { userId: 1, pickCount: 2 },
          { userId: 2, pickCount: 2 },
        ],
      }),
    ).toBeNull();
  });
});

describe("getCurrentTurnUserId — snake", () => {
  it("reverses order each round (1-2-2-1)", () => {
    const sequence: number[] = [];
    const teams = [
      { userId: 1, pickCount: 0 },
      { userId: 2, pickCount: 0 },
    ];
    for (let i = 0; i < 8; i++) {
      const next = getCurrentTurnUserId({ draftType: "snake", rosterSize: 4, teams });
      expect(next).not.toBeNull();
      sequence.push(next!);
      const team = teams.find((t) => t.userId === next)!;
      team.pickCount += 1;
    }
    expect(sequence).toEqual([1, 2, 2, 1, 1, 2, 2, 1]);
  });

  it("snakes across three teams (1-2-3-3-2-1)", () => {
    const sequence: number[] = [];
    const teams = threeTeams.map((t) => ({ ...t }));
    for (let i = 0; i < 6; i++) {
      const next = getCurrentTurnUserId({ draftType: "snake", rosterSize: 2, teams });
      expect(next).not.toBeNull();
      sequence.push(next!);
      const team = teams.find((t) => t.userId === next)!;
      team.pickCount += 1;
    }
    expect(sequence).toEqual([10, 20, 30, 30, 20, 10]);
  });

  it("returns null when draft is complete", () => {
    expect(
      getCurrentTurnUserId({
        draftType: "snake",
        rosterSize: 2,
        teams: [
          { userId: 1, pickCount: 2 },
          { userId: 2, pickCount: 2 },
        ],
      }),
    ).toBeNull();
  });

  it("returns null with no teams", () => {
    expect(getCurrentTurnUserId({ draftType: "snake", rosterSize: 4, teams: [] })).toBeNull();
  });
});
