/**
 * Idempotent demo seed for local tryouts.
 *
 * Demo logins (password for all): demo1234
 *   commissioner / Demo Commissioner
 *   alice        / Alice Fairway
 *   bob          / Bob Bunker
 *   carol        / Carol Chip
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import bcrypt from "bcryptjs";
import { eq, inArray } from "drizzle-orm";
import { loadWorkspaceEnv } from "./load-env.js";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
loadWorkspaceEnv(repoRoot);

const {
  db,
  pool,
  usersTable,
  tournamentsTable,
  tournamentConfigsTable,
  tournamentPositionPointsTable,
  tournamentParticipantsTable,
  tournamentGolfersTable,
  fantasyTeamsTable,
  fantasyTeamPicksTable,
  golferResultsTable,
} = await import("@workspace/db");

const DEMO_PASSWORD = "demo1234";
const DEMO_USERNAMES = ["commissioner", "alice", "bob", "carol"] as const;

type Region = "US" | "EU" | "ROW";

interface SeedGolfer {
  golferName: string;
  nationality: string;
  region: Region;
  avgOdds: string;
  worldRanking: number;
  marketRank: number;
  salary: number;
  outsideTop30: boolean;
}

interface RosterPick {
  name: string;
  captain?: boolean;
}

interface SeedRoster {
  userId: number;
  picks: RosterPick[];
  score?: string;
  winner?: boolean;
}

const DRAFT_GOLFERS: SeedGolfer[] = [
  { golferName: "Scottie Scheffler", nationality: "USA", region: "US", avgOdds: "6.5", worldRanking: 1, marketRank: 1, salary: 28, outsideTop30: false },
  { golferName: "Rory McIlroy", nationality: "NIR", region: "EU", avgOdds: "8.0", worldRanking: 2, marketRank: 2, salary: 26, outsideTop30: false },
  { golferName: "Jon Rahm", nationality: "ESP", region: "EU", avgOdds: "11.0", worldRanking: 3, marketRank: 3, salary: 24, outsideTop30: false },
  { golferName: "Xander Schauffele", nationality: "USA", region: "US", avgOdds: "12.0", worldRanking: 4, marketRank: 4, salary: 22, outsideTop30: false },
  { golferName: "Collin Morikawa", nationality: "USA", region: "US", avgOdds: "15.0", worldRanking: 5, marketRank: 5, salary: 20, outsideTop30: false },
  { golferName: "Viktor Hovland", nationality: "NOR", region: "EU", avgOdds: "18.0", worldRanking: 6, marketRank: 6, salary: 18, outsideTop30: false },
  { golferName: "Hideki Matsuyama", nationality: "JPN", region: "ROW", avgOdds: "22.0", worldRanking: 8, marketRank: 7, salary: 16, outsideTop30: false },
  { golferName: "Patrick Cantlay", nationality: "USA", region: "US", avgOdds: "25.0", worldRanking: 9, marketRank: 8, salary: 15, outsideTop30: false },
  { golferName: "Tommy Fleetwood", nationality: "ENG", region: "EU", avgOdds: "28.0", worldRanking: 10, marketRank: 9, salary: 14, outsideTop30: false },
  { golferName: "Min Woo Lee", nationality: "AUS", region: "ROW", avgOdds: "35.0", worldRanking: 18, marketRank: 10, salary: 12, outsideTop30: false },
  { golferName: "Tony Finau", nationality: "USA", region: "US", avgOdds: "40.0", worldRanking: 22, marketRank: 11, salary: 11, outsideTop30: false },
  { golferName: "Shane Lowry", nationality: "IRL", region: "EU", avgOdds: "45.0", worldRanking: 25, marketRank: 12, salary: 10, outsideTop30: false },
  { golferName: "Adam Scott", nationality: "AUS", region: "ROW", avgOdds: "55.0", worldRanking: 35, marketRank: 13, salary: 8, outsideTop30: true },
  { golferName: "Sahith Theegala", nationality: "USA", region: "US", avgOdds: "60.0", worldRanking: 28, marketRank: 14, salary: 8, outsideTop30: false },
  { golferName: "Robert MacIntyre", nationality: "SCO", region: "EU", avgOdds: "65.0", worldRanking: 32, marketRank: 15, salary: 7, outsideTop30: true },
  { golferName: "Si Woo Kim", nationality: "KOR", region: "ROW", avgOdds: "70.0", worldRanking: 40, marketRank: 16, salary: 6, outsideTop30: true },
  { golferName: "Max Homa", nationality: "USA", region: "US", avgOdds: "80.0", worldRanking: 45, marketRank: 17, salary: 5, outsideTop30: true },
  { golferName: "Matt Fitzpatrick", nationality: "ENG", region: "EU", avgOdds: "85.0", worldRanking: 20, marketRank: 18, salary: 9, outsideTop30: false },
  { golferName: "Corey Conners", nationality: "CAN", region: "ROW", avgOdds: "90.0", worldRanking: 38, marketRank: 19, salary: 5, outsideTop30: true },
  { golferName: "Keegan Bradley", nationality: "USA", region: "US", avgOdds: "100.0", worldRanking: 50, marketRank: 20, salary: 4, outsideTop30: true },
];

function generatePositionPoints(scoringPlaces: number, firstPlacePoints: number): { position: number; points: number }[] {
  if (scoringPlaces <= 1) return [{ position: 1, points: firstPlacePoints }];
  const pts: { position: number; points: number }[] = [];
  for (let i = 1; i <= scoringPlaces; i++) {
    const fraction = (i - 1) / (scoringPlaces - 1);
    const points = Math.round(firstPlacePoints * Math.pow(1 - fraction, 1.5) * 10) / 10;
    pts.push({ position: i, points: Math.max(points, 1) });
  }
  return pts;
}

async function upsertUsers(passwordHash: string) {
  const profiles: { username: string; displayName: string }[] = [
    { username: "commissioner", displayName: "Demo Commissioner" },
    { username: "alice", displayName: "Alice Fairway" },
    { username: "bob", displayName: "Bob Bunker" },
    { username: "carol", displayName: "Carol Chip" },
  ];

  const byUsername = new Map<string, typeof usersTable.$inferSelect>();
  for (const profile of profiles) {
    const [existing] = await db.select().from(usersTable).where(eq(usersTable.username, profile.username));
    if (existing) {
      const [updated] = await db
        .update(usersTable)
        .set({ displayName: profile.displayName, passwordHash })
        .where(eq(usersTable.id, existing.id))
        .returning();
      byUsername.set(profile.username, updated);
    } else {
      const [created] = await db
        .insert(usersTable)
        .values({ username: profile.username, displayName: profile.displayName, passwordHash })
        .returning();
      byUsername.set(profile.username, created);
    }
  }
  return byUsername;
}

async function clearTournament(tournamentId: number) {
  const teams = await db.select().from(fantasyTeamsTable).where(eq(fantasyTeamsTable.tournamentId, tournamentId));
  const teamIds = teams.map((t) => t.id);
  if (teamIds.length > 0) {
    await db.delete(fantasyTeamPicksTable).where(inArray(fantasyTeamPicksTable.fantasyTeamId, teamIds));
  }
  await db.delete(golferResultsTable).where(eq(golferResultsTable.tournamentId, tournamentId));
  await db.delete(fantasyTeamsTable).where(eq(fantasyTeamsTable.tournamentId, tournamentId));
  await db.delete(tournamentGolfersTable).where(eq(tournamentGolfersTable.tournamentId, tournamentId));
  await db.delete(tournamentParticipantsTable).where(eq(tournamentParticipantsTable.tournamentId, tournamentId));
  await db.delete(tournamentPositionPointsTable).where(eq(tournamentPositionPointsTable.tournamentId, tournamentId));
  await db.delete(tournamentConfigsTable).where(eq(tournamentConfigsTable.tournamentId, tournamentId));
  await db.delete(tournamentsTable).where(eq(tournamentsTable.id, tournamentId));
}

async function findTournamentByName(name: string) {
  const [row] = await db.select().from(tournamentsTable).where(eq(tournamentsTable.name, name));
  return row ?? null;
}

async function seedJoinedPlayers(tournamentId: number, userIds: number[], invitedByUserId: number) {
  const now = new Date();
  for (const userId of userIds) {
    await db.insert(tournamentParticipantsTable).values({
      tournamentId,
      userId,
      status: "joined",
      invitedByUserId,
      joinedAt: now,
      respondedAt: now,
    });
    await db.insert(fantasyTeamsTable).values({ tournamentId, userId });
  }
}

async function insertGolfers(tournamentId: number, golfers: SeedGolfer[]) {
  return db
    .insert(tournamentGolfersTable)
    .values(
      golfers.map((g) => ({
        tournamentId,
        golferName: g.golferName,
        nationality: g.nationality,
        region: g.region,
        avgOdds: g.avgOdds,
        worldRanking: g.worldRanking,
        marketRank: g.marketRank,
        salary: g.salary,
        outsideTop30: g.outsideTop30,
        eligibleForReplacement: true,
      })),
    )
    .returning();
}

async function insertConfig(tournamentId: number, draftType: "snake" | "alternate") {
  await db.insert(tournamentConfigsTable).values({
    tournamentId,
    draftType,
    salaryCap: 100,
    rosterSize: 4,
    captainMultiplier: "2",
    birdiePoints: "1",
    eaglePoints: "3",
    bogeyPenalty: "0.5",
    missedCutPenalty: "5",
    requireAmerican: true,
    requireEuropean: true,
    requireRow: true,
    requireOutsideTop30: true,
    scoringPlaces: 50,
    firstPlacePoints: 50,
  });

  const pts = generatePositionPoints(50, 50);
  await db.insert(tournamentPositionPointsTable).values(
    pts.map((p) => ({ tournamentId, position: p.position, points: String(p.points) })),
  );
}

async function seedDraftTournament(users: Map<string, typeof usersTable.$inferSelect>) {
  const name = "Demo Masters Draft";
  const existing = await findTournamentByName(name);
  if (existing) await clearTournament(existing.id);

  const commissioner = users.get("commissioner")!;
  const alice = users.get("alice")!;
  const bob = users.get("bob")!;
  const carol = users.get("carol")!;

  const [tournament] = await db
    .insert(tournamentsTable)
    .values({
      name,
      courseName: "Augusta National",
      startDate: "2026-04-09",
      endDate: "2026-04-12",
      status: "draft",
      notes: "Seeded demo tournament with a partly finished snake draft.",
      commissionerUserId: commissioner.id,
      visibility: "public",
      joinMode: "open_join",
    })
    .returning();

  await insertConfig(tournament.id, "snake");
  await seedJoinedPlayers(tournament.id, [commissioner.id, alice.id, bob.id, carol.id], commissioner.id);
  const golfers = await insertGolfers(tournament.id, DRAFT_GOLFERS);

  const teams = await db.select().from(fantasyTeamsTable).where(eq(fantasyTeamsTable.tournamentId, tournament.id));
  const teamByUser = new Map(teams.map((t) => [t.userId, t]));
  const golferByName = new Map(golfers.map((g) => [g.golferName, g]));

  // Snake: C→A→B→Ca then reverse Ca→B… Six picks made; next turn is Alice.
  const partialPicks: { userId: number; golferName: string; slot: number; isCaptain: boolean }[] = [
    { userId: commissioner.id, golferName: "Scottie Scheffler", slot: 1, isCaptain: true },
    { userId: alice.id, golferName: "Rory McIlroy", slot: 1, isCaptain: true },
    { userId: bob.id, golferName: "Jon Rahm", slot: 1, isCaptain: true },
    { userId: carol.id, golferName: "Xander Schauffele", slot: 1, isCaptain: true },
    { userId: carol.id, golferName: "Hideki Matsuyama", slot: 2, isCaptain: false },
    { userId: bob.id, golferName: "Adam Scott", slot: 2, isCaptain: false },
  ];

  for (const pick of partialPicks) {
    const team = teamByUser.get(pick.userId)!;
    const golfer = golferByName.get(pick.golferName)!;
    await db.insert(fantasyTeamPicksTable).values({
      fantasyTeamId: team.id,
      golferPoolId: golfer.id,
      slotNumber: pick.slot,
      isCaptain: pick.isCaptain,
      missedCut: false,
    });
  }

  return tournament.id;
}

async function applyRosters(
  tournamentId: number,
  golferByName: Map<string, typeof tournamentGolfersTable.$inferSelect>,
  teamByUser: Map<number, typeof fantasyTeamsTable.$inferSelect>,
  rosters: SeedRoster[],
) {
  for (const roster of rosters) {
    const team = teamByUser.get(roster.userId)!;
    let slot = 1;
    for (const pick of roster.picks) {
      const golfer = golferByName.get(pick.name);
      if (!golfer) throw new Error(`Missing golfer ${pick.name} for tournament ${tournamentId}`);
      await db.insert(fantasyTeamPicksTable).values({
        fantasyTeamId: team.id,
        golferPoolId: golfer.id,
        slotNumber: slot++,
        isCaptain: Boolean(pick.captain),
        missedCut: false,
      });
    }
    const patch: { totalSalary: number; totalScore?: string; isWinner?: boolean } = {
      totalSalary: roster.picks.reduce((sum, p) => sum + (golferByName.get(p.name)?.salary ?? 0), 0),
    };
    if (roster.score !== undefined) {
      patch.totalScore = roster.score;
      patch.isWinner = Boolean(roster.winner);
    }
    await db.update(fantasyTeamsTable).set(patch).where(eq(fantasyTeamsTable.id, team.id));
  }
}

/** Live tournament with valid locked rosters so Results entry can be tried immediately. */
async function seedLiveTournament(users: Map<string, typeof usersTable.$inferSelect>) {
  const name = "Demo Live Cup";
  const existing = await findTournamentByName(name);
  if (existing) await clearTournament(existing.id);

  const commissioner = users.get("commissioner")!;
  const alice = users.get("alice")!;
  const bob = users.get("bob")!;
  const carol = users.get("carol")!;

  const [tournament] = await db
    .insert(tournamentsTable)
    .values({
      name,
      courseName: "TPC Sawgrass",
      startDate: "2026-03-12",
      endDate: "2026-03-15",
      status: "live",
      notes: "Locked demo tournament — enter results as the commissioner.",
      commissionerUserId: commissioner.id,
      visibility: "public",
      joinMode: "open_join",
    })
    .returning();

  await insertConfig(tournament.id, "alternate");
  await seedJoinedPlayers(tournament.id, [commissioner.id, alice.id, bob.id, carol.id], commissioner.id);
  const golfers = await insertGolfers(tournament.id, DRAFT_GOLFERS);
  const golferByName = new Map(golfers.map((g) => [g.golferName, g]));
  const teams = await db.select().from(fantasyTeamsTable).where(eq(fantasyTeamsTable.tournamentId, tournament.id));
  const teamByUser = new Map(teams.map((t) => [t.userId, t]));

  // Each roster: US + EU + ROW + outside-top-30, under salary cap.
  const rosters: SeedRoster[] = [
    {
      userId: commissioner.id,
      picks: [
        { name: "Scottie Scheffler", captain: true }, // US
        { name: "Tommy Fleetwood" }, // EU
        { name: "Min Woo Lee" }, // ROW
        { name: "Keegan Bradley" }, // outside top 30
      ],
    },
    {
      userId: alice.id,
      picks: [
        { name: "Rory McIlroy", captain: true }, // EU
        { name: "Xander Schauffele" }, // US
        { name: "Hideki Matsuyama" }, // ROW
        { name: "Adam Scott" }, // outside top 30 / ROW
      ],
    },
    {
      userId: bob.id,
      picks: [
        { name: "Jon Rahm", captain: true }, // EU
        { name: "Collin Morikawa" }, // US
        { name: "Si Woo Kim" }, // ROW + outside
        { name: "Max Homa" }, // US + outside
      ],
    },
    {
      userId: carol.id,
      picks: [
        { name: "Viktor Hovland", captain: true }, // EU
        { name: "Tony Finau" }, // US
        { name: "Corey Conners" }, // ROW + outside
        { name: "Robert MacIntyre" }, // EU + outside
      ],
    },
  ];

  await applyRosters(tournament.id, golferByName, teamByUser, rosters);
  return tournament.id;
}

async function seedCompletedTournament(users: Map<string, typeof usersTable.$inferSelect>) {
  const name = "Demo Open Classic";
  const existing = await findTournamentByName(name);
  if (existing) await clearTournament(existing.id);

  const commissioner = users.get("commissioner")!;
  const alice = users.get("alice")!;
  const bob = users.get("bob")!;
  const carol = users.get("carol")!;

  const [tournament] = await db
    .insert(tournamentsTable)
    .values({
      name,
      courseName: "Pebble Beach",
      startDate: "2025-06-12",
      endDate: "2025-06-15",
      status: "completed",
      notes: "Completed demo event so the leaderboard has standings.",
      commissionerUserId: commissioner.id,
      visibility: "public",
      joinMode: "open_join",
      winnerId: alice.id,
      completedAt: new Date("2025-06-16T18:00:00Z"),
    })
    .returning();

  await insertConfig(tournament.id, "alternate");
  await seedJoinedPlayers(tournament.id, [commissioner.id, alice.id, bob.id, carol.id], commissioner.id);
  const golfers = await insertGolfers(tournament.id, DRAFT_GOLFERS.slice(0, 16));
  const golferByName = new Map(golfers.map((g) => [g.golferName, g]));

  const teams = await db.select().from(fantasyTeamsTable).where(eq(fantasyTeamsTable.tournamentId, tournament.id));
  const teamByUser = new Map(teams.map((t) => [t.userId, t]));

  const rosters: SeedRoster[] = [
    {
      userId: commissioner.id,
      picks: [
        { name: "Scottie Scheffler", captain: true },
        { name: "Tommy Fleetwood" },
        { name: "Min Woo Lee" },
        { name: "Tony Finau" },
      ],
      score: "72.5",
    },
    {
      userId: alice.id,
      picks: [
        { name: "Rory McIlroy", captain: true },
        { name: "Collin Morikawa" },
        { name: "Shane Lowry" },
        { name: "Patrick Cantlay" },
      ],
      score: "88.0",
      winner: true,
    },
    {
      userId: bob.id,
      picks: [
        { name: "Jon Rahm", captain: true },
        { name: "Xander Schauffele" },
        { name: "Viktor Hovland" },
        { name: "Hideki Matsuyama" },
      ],
      score: "61.0",
    },
    {
      userId: carol.id,
      picks: [
        { name: "Adam Scott", captain: true },
        { name: "Sahith Theegala" },
        { name: "Robert MacIntyre" },
        { name: "Si Woo Kim" },
      ],
      score: "40.0",
    },
  ];

  await applyRosters(tournament.id, golferByName, teamByUser, rosters);

  const resultRows = [
    { name: "Rory McIlroy", finish: 1, birdies: 18, eagles: 2, bogeys: 4 },
    { name: "Scottie Scheffler", finish: 2, birdies: 16, eagles: 1, bogeys: 5 },
    { name: "Jon Rahm", finish: 5, birdies: 14, eagles: 1, bogeys: 6 },
    { name: "Adam Scott", finish: 20, birdies: 10, eagles: 0, bogeys: 8 },
  ];
  for (const row of resultRows) {
    const golfer = golferByName.get(row.name);
    if (!golfer) continue;
    await db.insert(golferResultsTable).values({
      tournamentId: tournament.id,
      golferPoolId: golfer.id,
      finishPosition: row.finish,
      birdies: row.birdies,
      eagles: row.eagles,
      bogeys: row.bogeys,
      missedCut: false,
    });
  }

  return tournament.id;
}

async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL is required. Copy .env.example to .env first.");
  }

  console.log("Seeding demo data…");
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const users = await upsertUsers(passwordHash);

  const draftId = await seedDraftTournament(users);
  const liveId = await seedLiveTournament(users);
  const completedId = await seedCompletedTournament(users);

  console.log("Demo seed complete.");
  console.log("");
  console.log("Logins (password for all accounts):", DEMO_PASSWORD);
  for (const username of DEMO_USERNAMES) {
    const user = users.get(username)!;
    console.log(`  ${username.padEnd(14)} ${user.displayName}`);
  }
  console.log("");
  console.log(`Draft tournament id:     ${draftId}  (Demo Masters Draft — partly done)`);
  console.log(`Live tournament id:      ${liveId}  (Demo Live Cup — ready for results)`);
  console.log(`Completed tournament id: ${completedId}  (Demo Open Classic — leaderboard)`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
