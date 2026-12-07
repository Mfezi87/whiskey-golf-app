export type Tab = "golfers" | "draft" | "results" | "scores" | "participants" | "settings";

export type ResultEditEntry = { finishPosition?: string; birdies?: string; eagles?: string; bogeys?: string; missedCut?: boolean; dirty?: boolean };
export type ResultRepEntry = { replacementGolferPoolId?: string; finishPosition?: string; birdies?: string; eagles?: string; bogeys?: string; dirty?: boolean };

export interface ResultRow {
  golferPoolId: number;
  golferName: string;
  finishPosition?: number | null;
  birdies?: number | null;
  eagles?: number | null;
  bogeys?: number | null;
  missedCut: boolean;
}

export type DraftPick = {
  id: number;
  fantasyTeamId: number;
  golferPoolId: number;
  golferName: string;
  region: string;
  salary: number | null;
  isCaptain: boolean;
  slotNumber: number;
};

export type DraftTeam = {
  id: number;
  userId: number;
  userName: string;
  userDisplayName: string;
  totalSalary: number;
  isWinner: boolean;
  picks: DraftPick[];
};

export type DraftStateShape = {
  tournamentId: number;
  status: string;
  isLocked: boolean;
  currentTurnUserId: number | null;
  currentTurnUserName: string | null;
  teams: DraftTeam[];
  availableGolfers: { id: number; golferName: string; salary: number | null; region: string }[];
  validation: { teamId: number | null; type: string; message: string; valid: boolean }[];
};

export type GolferRow = {
  id: number;
  golferName: string;
  nationality?: string | null;
  region?: string | null;
  worldRanking?: number | null;
  salary: number;
  isCaptainEligible?: boolean;
};

export type TournamentConfigShape = {
  id: number;
  tournamentId: number;
  draftType: "alternate" | "snake";
  salaryCap: number;
  rosterSize: number;
  captainMultiplier: number;
  birdiePoints: number;
  eaglePoints: number;
  bogeyPenalty: number;
  missedCutPenalty: number;
  replacementTopRankLockout: number;
  requireAmerican: boolean;
  requireEuropean: boolean;
  requireRow: boolean;
  requireOutsideTop30: boolean;
  salaryMin: number;
  salaryMax: number;
  scoringPlaces: number;
  firstPlacePoints: number;
};

export type TournamentShape = {
  id: number;
  name: string;
  courseName?: string | null;
  startDate: string;
  endDate: string;
  status: string;
  notes?: string | null;
  winnerId?: number | null;
  commissionerUserId?: number | null;
  visibility?: string;
  joinMode?: string;
};
