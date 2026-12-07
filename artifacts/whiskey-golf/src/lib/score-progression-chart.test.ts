import { describe, expect, it } from "vitest";
import { buildScoreProgressionChart } from "./score-progression-chart";

describe("buildScoreProgressionChart", () => {
  it("returns empty model for empty input", () => {
    expect(buildScoreProgressionChart([])).toEqual({ chartData: [], players: [] });
  });

  it("builds per-player series with tournament-ordered cumulative points", () => {
    const model = buildScoreProgressionChart([
      {
        userId: 1,
        displayName: "Alice",
        tournamentId: 10,
        tournamentName: "Masters",
        score: 40,
        cumulativeScore: 40,
      },
      {
        userId: 2,
        displayName: "Bob",
        tournamentId: 10,
        tournamentName: "Masters",
        score: 30,
        cumulativeScore: 30,
      },
      {
        userId: 1,
        displayName: "Alice",
        tournamentId: 11,
        tournamentName: "Open",
        score: 20,
        cumulativeScore: 60,
      },
      {
        userId: 2,
        displayName: "Bob",
        tournamentId: 11,
        tournamentName: "Open",
        score: 35,
        cumulativeScore: 65,
      },
    ]);

    expect(model.players).toEqual([
      {
        userId: 1,
        displayName: "Alice",
        key: "player_1",
        color: "hsl(var(--chart-1))",
      },
      {
        userId: 2,
        displayName: "Bob",
        key: "player_2",
        color: "hsl(var(--chart-2))",
      },
    ]);

    expect(model.chartData).toEqual([
      {
        tournament: "Masters",
        tournamentId: 10,
        player_1: 40,
        player_2: 30,
      },
      {
        tournament: "Open",
        tournamentId: 11,
        player_1: 60,
        player_2: 65,
      },
    ]);
  });

  it("carries cumulative scores forward when a player skips a tournament", () => {
    const model = buildScoreProgressionChart([
      {
        userId: 1,
        displayName: "Alice",
        tournamentId: 10,
        tournamentName: "Masters",
        score: 40,
        cumulativeScore: 40,
      },
      {
        userId: 2,
        displayName: "Bob",
        tournamentId: 10,
        tournamentName: "Masters",
        score: 30,
        cumulativeScore: 30,
      },
      {
        userId: 2,
        displayName: "Bob",
        tournamentId: 11,
        tournamentName: "Open",
        score: 35,
        cumulativeScore: 65,
      },
      {
        userId: 1,
        displayName: "Alice",
        tournamentId: 12,
        tournamentName: "PGA",
        score: 25,
        cumulativeScore: 65,
      },
      {
        userId: 2,
        displayName: "Bob",
        tournamentId: 12,
        tournamentName: "PGA",
        score: 10,
        cumulativeScore: 75,
      },
    ]);

    expect(model.chartData).toEqual([
      {
        tournament: "Masters",
        tournamentId: 10,
        player_1: 40,
        player_2: 30,
      },
      {
        tournament: "Open",
        tournamentId: 11,
        player_1: 40,
        player_2: 65,
      },
      {
        tournament: "PGA",
        tournamentId: 12,
        player_1: 65,
        player_2: 75,
      },
    ]);
  });

  it("keeps late joiners null until their first tournament", () => {
    const model = buildScoreProgressionChart([
      {
        userId: 1,
        displayName: "Alice",
        tournamentId: 10,
        tournamentName: "Masters",
        score: 40,
        cumulativeScore: 40,
      },
      {
        userId: 2,
        displayName: "Bob",
        tournamentId: 11,
        tournamentName: "Open",
        score: 35,
        cumulativeScore: 35,
      },
      {
        userId: 1,
        displayName: "Alice",
        tournamentId: 11,
        tournamentName: "Open",
        score: 20,
        cumulativeScore: 60,
      },
    ]);

    expect(model.chartData[0]).toMatchObject({
      tournament: "Masters",
      player_1: 40,
      player_2: null,
    });
    expect(model.chartData[1]).toMatchObject({
      tournament: "Open",
      player_1: 60,
      player_2: 35,
    });
  });
});
