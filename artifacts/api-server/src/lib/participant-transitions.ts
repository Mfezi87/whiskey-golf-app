import { BadRequestError, ConflictError } from "./http-errors";

export type ParticipantStatus =
  | "invited"
  | "requested"
  | "joined"
  | "rejected"
  | "removed"
  | "left";

export const VALID_TRANSITIONS: Record<ParticipantStatus, ParticipantStatus[]> = {
  invited: ["joined", "rejected", "removed"],
  requested: ["joined", "rejected"],
  joined: ["left", "removed"],
  rejected: [],
  removed: [],
  left: [],
};

export function canTransition(current: ParticipantStatus, next: ParticipantStatus): boolean {
  return VALID_TRANSITIONS[current]?.includes(next) ?? false;
}

export function assertTransition(current: ParticipantStatus, next: ParticipantStatus): void {
  if (!canTransition(current, next)) {
    throw new BadRequestError(`Cannot transition participant from '${current}' to '${next}'`);
  }
}

/** Timestamp fields set when moving to a new status (service applies `now`). */
export function transitionTimestampFields(
  newStatus: ParticipantStatus,
  now: Date,
): Partial<Record<"joinedAt" | "respondedAt" | "removedAt", Date>> {
  if (newStatus === "joined") {
    return { joinedAt: now, respondedAt: now };
  }
  if (newStatus === "rejected" || newStatus === "left") {
    return { respondedAt: now };
  }
  if (newStatus === "removed") {
    return { removedAt: now };
  }
  return {};
}

/**
 * Guard used before creating a new participant row for a user.
 * Throws Conflict/BadRequest matching the service's ensureNoActiveParticipant rules.
 */
export function assertCanCreateParticipant(existingStatus: ParticipantStatus | null | undefined): void {
  if (!existingStatus) return;
  if (existingStatus === "joined") {
    throw new ConflictError("User is already a participant in this tournament");
  }
  if (existingStatus === "invited" || existingStatus === "requested") {
    throw new ConflictError(`User already has a pending ${existingStatus} record`);
  }
  if (existingStatus === "rejected" || existingStatus === "removed" || existingStatus === "left") {
    throw new BadRequestError(
      `Cannot re-enter: participant was previously ${existingStatus}. A new invitation is required.`,
    );
  }
}
