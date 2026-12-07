import type { Request, RequestHandler } from "express";
import { ForbiddenError, UnauthorizedError } from "../lib/http-errors";
import {
  assertCommissioner,
  getParticipantForUser,
  getTournamentOrThrow,
  type TournamentRow,
} from "../services/tournament-access-service";

/** Ensure the request has a logged-in session user. Returns the user id. */
export function requireAuth(req: Request): number {
  const userId = req.session.userId;
  if (!userId) {
    throw new UnauthorizedError("Must be logged in");
  }
  return userId;
}

/** Express middleware variant of requireAuth. */
export const requireAuthMiddleware: RequestHandler = (req, _res, next) => {
  try {
    requireAuth(req);
    next();
  } catch (err) {
    next(err);
  }
};

/** Require login and that the user is the tournament commissioner. */
export async function requireCommissioner(
  req: Request,
  tournamentId: number,
): Promise<{ userId: number; tournament: TournamentRow }> {
  const userId = requireAuth(req);
  const tournament = await getTournamentOrThrow(tournamentId);
  assertCommissioner(tournament, userId);
  return { userId, tournament };
}

/** Require login and a joined participant record (or commissioner). */
export async function requireJoinedParticipant(
  req: Request,
  tournamentId: number,
): Promise<{ userId: number; tournament: TournamentRow }> {
  const userId = requireAuth(req);
  const tournament = await getTournamentOrThrow(tournamentId);
  if (tournament.commissionerUserId === userId) {
    return { userId, tournament };
  }
  const participant = await getParticipantForUser(tournamentId, userId);
  if (!participant || participant.status !== "joined") {
    throw new ForbiddenError("You must be a joined participant to perform this action");
  }
  return { userId, tournament };
}
