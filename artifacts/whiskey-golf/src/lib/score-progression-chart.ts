export type ScoreProgressionPoint = {
  userId: number;
  displayName: string;
  tournamentId: number;
  tournamentName: string;
  score: number;
  cumulativeScore: number;
};

export type ScoreProgressionPlayerSeries = {
  userId: number;
  displayName: string;
  /** Stable chart dataKey / ChartConfig key */
  key: string;
  /** CSS color using design-system chart tokens */
  color: string;
};

export type ScoreProgressionChartModel = {
  chartData: Record<string, string | number | null>[];
  players: ScoreProgressionPlayerSeries[];
};

const CHART_COLORS = [
  "hsl(var(--chart-1))",
  "hsl(var(--chart-2))",
  "hsl(var(--chart-3))",
  "hsl(var(--chart-4))",
  "hsl(var(--chart-5))",
] as const;

/**
 * Turn flat `/leaderboard/score-progression` rows into a multi-series line chart
 * keyed by tournament order. Cumulative scores carry forward across tournaments
 * a player skipped so rivalry standings stay continuous.
 */
export function buildScoreProgressionChart(
  entries: ScoreProgressionPoint[],
): ScoreProgressionChartModel {
  if (entries.length === 0) {
    return { chartData: [], players: [] };
  }

  const tournamentOrder: { id: number; name: string }[] = [];
  const seenTournaments = new Set<number>();
  for (const entry of entries) {
    if (!seenTournaments.has(entry.tournamentId)) {
      seenTournaments.add(entry.tournamentId);
      tournamentOrder.push({ id: entry.tournamentId, name: entry.tournamentName });
    }
  }

  const playersById = new Map<number, ScoreProgressionPlayerSeries>();
  for (const entry of entries) {
    if (!playersById.has(entry.userId)) {
      const index = playersById.size;
      playersById.set(entry.userId, {
        userId: entry.userId,
        displayName: entry.displayName,
        key: `player_${entry.userId}`,
        color: CHART_COLORS[index % CHART_COLORS.length],
      });
    }
  }
  const players = [...playersById.values()];

  const cumulativeByUserTournament = new Map<string, number>();
  for (const entry of entries) {
    cumulativeByUserTournament.set(
      `${entry.userId}:${entry.tournamentId}`,
      entry.cumulativeScore,
    );
  }

  const chartData = tournamentOrder.map((tournament) => {
    const row: Record<string, string | number | null> = {
      tournament: tournament.name,
      tournamentId: tournament.id,
    };

    for (const player of players) {
      let carried: number | null = null;
      for (const prior of tournamentOrder) {
        const value = cumulativeByUserTournament.get(`${player.userId}:${prior.id}`);
        if (value != null) carried = value;
        if (prior.id === tournament.id) break;
      }
      row[player.key] = carried;
    }

    return row;
  });

  return { chartData, players };
}
