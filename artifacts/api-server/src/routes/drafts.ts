import { Router, type IRouter } from "express";
import { db, tournamentsTable, tournamentGolfersTable, fantasyTeamsTable, fantasyTeamPicksTable, tournamentConfigsTable, usersTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import {
  GetDraftStateParams,
  MakeDraftPickParams,
  MakeDraftPickBody,
  RemoveDraftPickParams,
  RemoveDraftPickBody,
  SetCaptainParams,
  SetCaptainBody,
  LockDraftParams,
  JoinTournamentParams,
} from "@workspace/api-zod";
import { BadRequestError, ForbiddenError } from "../lib/http-errors";
import { asyncHandler } from "../middlewares/error-handler";
import { requireAuth, requireCommissioner } from "../middlewares/require-auth";

const router: IRouter = Router();

function parseId(raw: string | string[]): number {
  return parseInt(Array.isArray(raw) ? raw[0] : raw, 10);
}

type FantasyTeamRow = typeof fantasyTeamsTable.$inferSelect;

/** Team owner or commissioner (manage mode) may modify a team's roster. */
function assertCanManageTeam(
  tournament: typeof tournamentsTable.$inferSelect,
  team: FantasyTeamRow,
  userId: number,
): { isOwner: boolean; isCommissioner: boolean } {
  const isOwner = team.userId === userId;
  const isCommissioner = tournament.commissionerUserId === userId;
  if (!isOwner && !isCommissioner) {
    throw new ForbiddenError("You can only modify your own team");
  }
  return { isOwner, isCommissioner };
}

async function buildDraftState(tournamentId: number) {
  const [tournament] = await db.select().from(tournamentsTable).where(eq(tournamentsTable.id, tournamentId));
  if (!tournament) return null;

  const [config] = await db.select().from(tournamentConfigsTable).where(eq(tournamentConfigsTable.tournamentId, tournamentId));

  const teams = await db.select({ team: fantasyTeamsTable, user: usersTable })
    .from(fantasyTeamsTable)
    .innerJoin(usersTable, eq(fantasyTeamsTable.userId, usersTable.id))
    .where(eq(fantasyTeamsTable.tournamentId, tournamentId));

  const allGolfers = await db.select().from(tournamentGolfersTable).where(eq(tournamentGolfersTable.tournamentId, tournamentId)).orderBy(tournamentGolfersTable.marketRank);

  const teamsWithPicks = await Promise.all(teams.map(async ({ team, user }) => {
    const picks = await db.select({ pick: fantasyTeamPicksTable, golfer: tournamentGolfersTable })
      .from(fantasyTeamPicksTable)
      .innerJoin(tournamentGolfersTable, eq(fantasyTeamPicksTable.golferPoolId, tournamentGolfersTable.id))
      .where(eq(fantasyTeamPicksTable.fantasyTeamId, team.id))
      .orderBy(fantasyTeamPicksTable.slotNumber);

    const formattedPicks = await Promise.all(picks.map(async ({ pick, golfer }) => {
      let replacementGolferName: string | null = null;
      if (pick.replacementGolferPoolId) {
        const [repGolfer] = await db.select().from(tournamentGolfersTable).where(eq(tournamentGolfersTable.id, pick.replacementGolferPoolId));
        replacementGolferName = repGolfer?.golferName ?? null;
      }
      return {
        id: pick.id,
        fantasyTeamId: pick.fantasyTeamId,
        golferPoolId: pick.golferPoolId,
        golferName: golfer.golferName,
        region: golfer.region as "EU" | "US" | "ROW",
        salary: golfer.salary ?? null,
        slotNumber: pick.slotNumber,
        isCaptain: pick.isCaptain,
        missedCut: pick.missedCut,
        replacementGolferPoolId: pick.replacementGolferPoolId ?? null,
        replacementGolferName,
        slotScorePreMultiplier: pick.slotScorePreMultiplier ? Number(pick.slotScorePreMultiplier) : null,
        slotScorePostMultiplier: pick.slotScorePostMultiplier ? Number(pick.slotScorePostMultiplier) : null,
        isWinner: team.isWinner,
      };
    }));

    const totalSalary = formattedPicks.reduce((sum, p) => sum + (p.salary ?? 0), 0);

    return {
      id: team.id,
      tournamentId: team.tournamentId,
      userId: team.userId,
      userName: user.username,
      userDisplayName: user.displayName,
      totalSalary,
      totalScore: team.totalScore ? Number(team.totalScore) : null,
      isWinner: team.isWinner,
      picks: formattedPicks,
    };
  }));

  // Determine whose turn it is
  const pickedGolferIds = new Set(teamsWithPicks.flatMap(t => t.picks.map(p => p.golferPoolId)));
  const availableGolfers = allGolfers.filter(g => !pickedGolferIds.has(g.id)).map(g => ({
    id: g.id, tournamentId: g.tournamentId, golferName: g.golferName, nationality: g.nationality,
    region: g.region as "EU" | "US" | "ROW",
    avgOdds: g.avgOdds ? Number(g.avgOdds) : null,
    worldRanking: g.worldRanking, marketRank: g.marketRank, salary: g.salary,
    outsideTop30: g.outsideTop30, eligibleForReplacement: g.eligibleForReplacement,
  }));

  let currentTurnUserId: number | null = null;
  if (tournament.status === "draft" && teamsWithPicks.length > 0) {
    const rosterSize = config?.rosterSize ?? 4;
    const draftType = config?.draftType ?? "alternate";
    const totalPicksMade = teamsWithPicks.reduce((sum, t) => sum + t.picks.length, 0);
    const maxPossiblePicks = teamsWithPicks.length * rosterSize;

    if (totalPicksMade < maxPossiblePicks) {
      if (draftType === "snake") {
        // Snake: round-robin, reverses each round
        // Teams ordered by insertion (join) time
        const n = teamsWithPicks.length;
        const round = Math.floor(totalPicksMade / n);
        const posInRound = totalPicksMade % n;
        const idx = round % 2 === 0 ? posInRound : n - 1 - posInRound;
        currentTurnUserId = teamsWithPicks[idx]?.userId ?? null;
      } else {
        // Alternate: team with fewest picks goes next; tie broken by join order
        const minPicks = Math.min(...teamsWithPicks.map(t => t.picks.length));
        const nextTeam = teamsWithPicks.find(t => t.picks.length === minPicks);
        currentTurnUserId = nextTeam?.userId ?? null;
      }
    }
  }

  // Validate each team
  const validations: { teamId: number | null; type: string; message: string; valid: boolean }[] = [];
  for (const team of teamsWithPicks) {
    const picks = team.picks;
    const rosterSize = config?.rosterSize ?? 4;

    if (picks.length < rosterSize) {
      validations.push({ teamId: team.id, type: "roster_incomplete", message: `${team.userDisplayName} needs ${rosterSize - picks.length} more pick(s)`, valid: false });
    }
    if (config?.requireAmerican && !picks.some(p => p.region === "US")) {
      validations.push({ teamId: team.id, type: "missing_american", message: `${team.userDisplayName} must include at least 1 American golfer`, valid: false });
    }
    if (config?.requireEuropean && !picks.some(p => p.region === "EU")) {
      validations.push({ teamId: team.id, type: "missing_european", message: `${team.userDisplayName} must include at least 1 European golfer`, valid: false });
    }
    if (config?.requireRow && !picks.some(p => p.region === "ROW")) {
      validations.push({ teamId: team.id, type: "missing_row", message: `${team.userDisplayName} must include at least 1 Rest of World golfer`, valid: false });
    }
    if (config?.requireOutsideTop30 && !picks.some(p => {
      const g = allGolfers.find(ag => ag.id === p.golferPoolId);
      return g?.outsideTop30;
    })) {
      validations.push({ teamId: team.id, type: "missing_outside_top30", message: `${team.userDisplayName} must include at least 1 golfer outside top 30`, valid: false });
    }
    const captains = picks.filter(p => p.isCaptain);
    if (captains.length === 0) {
      validations.push({ teamId: team.id, type: "no_captain", message: `${team.userDisplayName} has no captain selected`, valid: false });
    } else if (captains.length > 1) {
      validations.push({ teamId: team.id, type: "too_many_captains", message: `${team.userDisplayName} has more than 1 captain`, valid: false });
    }
    const totalSalary = picks.reduce((sum, p) => sum + (p.salary ?? 0), 0);
    if (config && totalSalary > config.salaryCap) {
      validations.push({ teamId: team.id, type: "salary_exceeded", message: `${team.userDisplayName} exceeds salary cap (${totalSalary}/${config.salaryCap})`, valid: false });
    }
  }

  // Check for duplicate picks across teams
  const allPickIds = teamsWithPicks.flatMap(t => t.picks.map(p => p.golferPoolId));
  const seen = new Set<number>();
  for (const pid of allPickIds) {
    if (seen.has(pid)) {
      const g = allGolfers.find(ag => ag.id === pid);
      validations.push({ teamId: null, type: "duplicate_pick", message: `${g?.golferName ?? "A golfer"} is on multiple teams`, valid: false });
    }
    seen.add(pid);
  }

  const currentTurnTeam = teamsWithPicks.find(t => t.userId === currentTurnUserId);
  const isLocked = tournament.status !== "draft";

  return {
    tournamentId,
    status: tournament.status as "draft" | "live" | "completed",
    isLocked,
    currentTurnUserId,
    currentTurnUserName: currentTurnTeam?.userDisplayName ?? null,
    teams: teamsWithPicks,
    availableGolfers,
    validation: validations,
  };
}

router.get("/tournaments/:id/draft/state", async (req, res): Promise<void> => {
  const params = GetDraftStateParams.safeParse({ id: parseId(req.params.id) });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const state = await buildDraftState(params.data.id);
  if (!state) { res.status(404).json({ error: "Tournament not found" }); return; }
  res.json(state);
});

router.post("/tournaments/:id/draft/pick", asyncHandler(async (req, res): Promise<void> => {
  const params = MakeDraftPickParams.safeParse({ id: parseId(req.params.id) });
  if (!params.success) throw new BadRequestError(params.error.message);
  const body = MakeDraftPickBody.safeParse(req.body);
  if (!body.success) throw new BadRequestError(body.error.message);

  const userId = requireAuth(req);

  const [tournament] = await db.select().from(tournamentsTable).where(eq(tournamentsTable.id, params.data.id));
  if (!tournament || tournament.status !== "draft") {
    throw new BadRequestError("Tournament is not in draft state");
  }

  const [team] = await db.select().from(fantasyTeamsTable).where(eq(fantasyTeamsTable.id, body.data.teamId));
  if (!team || team.tournamentId !== params.data.id) {
    throw new BadRequestError("Team not found");
  }

  const { isOwner, isCommissioner } = assertCanManageTeam(tournament, team, userId);

  const draftState = await buildDraftState(params.data.id);
  if (!draftState) throw new BadRequestError("Tournament not found");
  if (draftState.currentTurnUserId == null) {
    throw new BadRequestError("Draft has no remaining picks");
  }
  if (team.userId !== draftState.currentTurnUserId) {
    throw new ForbiddenError(
      isCommissioner && !isOwner
        ? "In manage mode you can only pick for the team whose turn it is"
        : "It is not your turn to pick",
    );
  }
  if (!isCommissioner && userId !== draftState.currentTurnUserId) {
    throw new ForbiddenError("It is not your turn to pick");
  }

  // Verify golfer exists in pool
  const [golfer] = await db.select().from(tournamentGolfersTable)
    .where(and(eq(tournamentGolfersTable.id, body.data.golferPoolId), eq(tournamentGolfersTable.tournamentId, params.data.id)));
  if (!golfer) throw new BadRequestError("Golfer not found in tournament pool");

  // Check not already picked
  const existingTeams = await db.select().from(fantasyTeamsTable).where(eq(fantasyTeamsTable.tournamentId, params.data.id));
  for (const t of existingTeams) {
    const [existingPick] = await db.select().from(fantasyTeamPicksTable)
      .where(and(eq(fantasyTeamPicksTable.fantasyTeamId, t.id), eq(fantasyTeamPicksTable.golferPoolId, body.data.golferPoolId)));
    if (existingPick) {
      throw new BadRequestError(`${golfer.golferName} is already picked`);
    }
  }

  const existingPicks = await db.select({ pick: fantasyTeamPicksTable, golfer: tournamentGolfersTable })
    .from(fantasyTeamPicksTable)
    .innerJoin(tournamentGolfersTable, eq(fantasyTeamPicksTable.golferPoolId, tournamentGolfersTable.id))
    .where(eq(fantasyTeamPicksTable.fantasyTeamId, body.data.teamId));
  const [config] = await db.select().from(tournamentConfigsTable).where(eq(tournamentConfigsTable.tournamentId, params.data.id));
  if (existingPicks.length >= (config?.rosterSize ?? 4)) {
    throw new BadRequestError("Team roster is full");
  }

  // Enforce salary cap
  if (config && golfer.salary != null) {
    const currentSalary = existingPicks.reduce((sum, { golfer: g }) => sum + (g.salary ?? 0), 0);
    if (currentSalary + golfer.salary > config.salaryCap) {
      throw new BadRequestError(`Adding ${golfer.golferName} ($${golfer.salary}M) would exceed the salary cap of $${config.salaryCap}M (current: $${currentSalary}M)`);
    }
  }

  await db.insert(fantasyTeamPicksTable).values({
    fantasyTeamId: body.data.teamId,
    golferPoolId: body.data.golferPoolId,
    slotNumber: existingPicks.length + 1,
    isCaptain: false,
    missedCut: false,
  });

  const state = await buildDraftState(params.data.id);
  res.json(state);
}));

router.post("/tournaments/:id/draft/remove-pick", asyncHandler(async (req, res): Promise<void> => {
  const params = RemoveDraftPickParams.safeParse({ id: parseId(req.params.id) });
  if (!params.success) throw new BadRequestError(params.error.message);
  const body = RemoveDraftPickBody.safeParse(req.body);
  if (!body.success) throw new BadRequestError(body.error.message);

  const userId = requireAuth(req);

  const [tournament] = await db.select().from(tournamentsTable).where(eq(tournamentsTable.id, params.data.id));
  if (!tournament || tournament.status !== "draft") {
    throw new BadRequestError("Tournament is not in draft state");
  }

  const [pick] = await db.select().from(fantasyTeamPicksTable).where(eq(fantasyTeamPicksTable.id, body.data.pickId));
  if (!pick) throw new BadRequestError("Pick not found");

  const [team] = await db.select().from(fantasyTeamsTable).where(eq(fantasyTeamsTable.id, pick.fantasyTeamId));
  if (!team || team.tournamentId !== params.data.id) {
    throw new BadRequestError("Pick does not belong to this tournament");
  }

  assertCanManageTeam(tournament, team, userId);

  await db.delete(fantasyTeamPicksTable).where(eq(fantasyTeamPicksTable.id, body.data.pickId));
  const state = await buildDraftState(params.data.id);
  res.json(state);
}));

router.post("/tournaments/:id/draft/set-captain", asyncHandler(async (req, res): Promise<void> => {
  const params = SetCaptainParams.safeParse({ id: parseId(req.params.id) });
  if (!params.success) throw new BadRequestError(params.error.message);
  const body = SetCaptainBody.safeParse(req.body);
  if (!body.success) throw new BadRequestError(body.error.message);

  const userId = requireAuth(req);

  const [tournament] = await db.select().from(tournamentsTable).where(eq(tournamentsTable.id, params.data.id));
  if (!tournament || tournament.status !== "draft") {
    throw new BadRequestError("Tournament is not in draft state");
  }

  const [team] = await db.select().from(fantasyTeamsTable).where(eq(fantasyTeamsTable.id, body.data.teamId));
  if (!team || team.tournamentId !== params.data.id) {
    throw new BadRequestError("Team not found");
  }

  assertCanManageTeam(tournament, team, userId);

  const [targetPick] = await db.select().from(fantasyTeamPicksTable)
    .where(and(eq(fantasyTeamPicksTable.id, body.data.pickId), eq(fantasyTeamPicksTable.fantasyTeamId, body.data.teamId)));
  if (!targetPick) throw new BadRequestError("Pick not found on this team");

  // Clear all captains on this team first
  const teamPicks = await db.select().from(fantasyTeamPicksTable).where(eq(fantasyTeamPicksTable.fantasyTeamId, body.data.teamId));
  for (const pick of teamPicks) {
    await db.update(fantasyTeamPicksTable).set({ isCaptain: false }).where(eq(fantasyTeamPicksTable.id, pick.id));
  }
  // Set the new captain
  await db.update(fantasyTeamPicksTable).set({ isCaptain: true }).where(eq(fantasyTeamPicksTable.id, body.data.pickId));

  const state = await buildDraftState(params.data.id);
  res.json(state);
}));

async function handleDraftJoin(req: import("express").Request, res: import("express").Response): Promise<void> {
  const params = JoinTournamentParams.safeParse({ id: parseId(req.params.id) });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const userId = requireAuth(req);

  const [tournament] = await db.select().from(tournamentsTable).where(eq(tournamentsTable.id, params.data.id));
  if (!tournament) { res.status(404).json({ error: "Tournament not found" }); return; }
  if (!["draft", "pending"].includes(tournament.status)) {
    res.status(400).json({ error: "Can only join tournaments in draft status" });
    return;
  }

  // Check if user already has a team in this tournament
  const [existing] = await db.select().from(fantasyTeamsTable)
    .where(and(eq(fantasyTeamsTable.tournamentId, params.data.id), eq(fantasyTeamsTable.userId, userId)));
  if (existing) {
    res.status(400).json({ error: "You have already joined this tournament" });
    return;
  }

  await db.insert(fantasyTeamsTable).values({ tournamentId: params.data.id, userId });

  const state = await buildDraftState(params.data.id);
  res.json(state);
}

router.post("/tournaments/:id/draft/join", asyncHandler(handleDraftJoin));

router.post("/tournaments/:id/draft/lock", asyncHandler(async (req, res): Promise<void> => {
  const params = LockDraftParams.safeParse({ id: parseId(req.params.id) });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  await requireCommissioner(req, params.data.id);

  const state = await buildDraftState(params.data.id);
  if (!state) { res.status(404).json({ error: "Tournament not found" }); return; }

  // Only lock if no validation errors
  const invalidMessages = state.validation.filter(v => !v.valid);
  if (invalidMessages.length > 0) {
    res.status(400).json({ error: `Cannot lock draft: ${invalidMessages.map(v => v.message).join("; ")}` });
    return;
  }

  const [tournament] = await db.update(tournamentsTable)
    .set({ status: "live" })
    .where(eq(tournamentsTable.id, params.data.id))
    .returning();

  res.json({
    id: tournament.id,
    name: tournament.name,
    courseName: tournament.courseName ?? null,
    startDate: tournament.startDate,
    endDate: tournament.endDate,
    status: tournament.status,
    notes: tournament.notes ?? null,
    winnerId: tournament.winnerId ?? null,
    createdAt: tournament.createdAt.toISOString(),
    completedAt: tournament.completedAt ? tournament.completedAt.toISOString() : null,
  });
}));

export default router;
