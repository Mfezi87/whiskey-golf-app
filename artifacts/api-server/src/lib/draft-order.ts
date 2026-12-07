/** Pure draft-turn helpers. Teams must be ordered by join/insertion order. */

export type DraftType = "snake" | "alternate";

export type DraftTeamTurnInput = {
  userId: number;
  pickCount: number;
};

/**
 * Whose turn it is during an open draft.
 * Returns null when the draft is complete (all roster slots filled) or there are no teams.
 */
export function getCurrentTurnUserId(input: {
  draftType: DraftType;
  rosterSize: number;
  teams: DraftTeamTurnInput[];
}): number | null {
  const { draftType, rosterSize, teams } = input;
  if (teams.length === 0) return null;

  const totalPicksMade = teams.reduce((sum, t) => sum + t.pickCount, 0);
  const maxPossiblePicks = teams.length * rosterSize;
  if (totalPicksMade >= maxPossiblePicks) return null;

  if (draftType === "snake") {
    const n = teams.length;
    const round = Math.floor(totalPicksMade / n);
    const posInRound = totalPicksMade % n;
    const idx = round % 2 === 0 ? posInRound : n - 1 - posInRound;
    return teams[idx]?.userId ?? null;
  }

  // Alternate: team with fewest picks goes next; tie broken by join order
  const minPicks = Math.min(...teams.map((t) => t.pickCount));
  const nextTeam = teams.find((t) => t.pickCount === minPicks);
  return nextTeam?.userId ?? null;
}
