import { describe, expect, it } from "vitest";
import { BadRequestError, ConflictError } from "./http-errors";
import {
  VALID_TRANSITIONS,
  assertCanCreateParticipant,
  assertTransition,
  canTransition,
  transitionTimestampFields,
  type ParticipantStatus,
} from "./participant-transitions";

const ALL_STATUSES: ParticipantStatus[] = [
  "invited",
  "requested",
  "joined",
  "rejected",
  "removed",
  "left",
];

describe("participant transition table", () => {
  it("allows the documented happy-path edges", () => {
    expect(canTransition("invited", "joined")).toBe(true);
    expect(canTransition("invited", "rejected")).toBe(true);
    expect(canTransition("invited", "removed")).toBe(true);
    expect(canTransition("requested", "joined")).toBe(true);
    expect(canTransition("requested", "rejected")).toBe(true);
    expect(canTransition("joined", "left")).toBe(true);
    expect(canTransition("joined", "removed")).toBe(true);
  });

  it("rejects terminal and illegal transitions", () => {
    for (const status of ["rejected", "removed", "left"] as ParticipantStatus[]) {
      for (const next of ALL_STATUSES) {
        expect(canTransition(status, next)).toBe(false);
      }
    }
    expect(canTransition("joined", "invited")).toBe(false);
    expect(canTransition("joined", "requested")).toBe(false);
    expect(canTransition("requested", "removed")).toBe(false);
    expect(canTransition("invited", "left")).toBe(false);
  });

  it("exposes the same matrix as VALID_TRANSITIONS", () => {
    for (const current of ALL_STATUSES) {
      for (const next of ALL_STATUSES) {
        expect(canTransition(current, next)).toBe(VALID_TRANSITIONS[current].includes(next));
      }
    }
  });
});

describe("assertTransition", () => {
  it("throws BadRequestError for illegal transitions", () => {
    expect(() => assertTransition("joined", "invited")).toThrow(BadRequestError);
    expect(() => assertTransition("joined", "invited")).toThrow(
      /Cannot transition participant from 'joined' to 'invited'/,
    );
  });

  it("does not throw for legal transitions", () => {
    expect(() => assertTransition("invited", "joined")).not.toThrow();
    expect(() => assertTransition("requested", "rejected")).not.toThrow();
    expect(() => assertTransition("joined", "removed")).not.toThrow();
  });
});

describe("transitionTimestampFields", () => {
  const now = new Date("2026-04-01T12:00:00.000Z");

  it("sets joinedAt and respondedAt when joining", () => {
    expect(transitionTimestampFields("joined", now)).toEqual({
      joinedAt: now,
      respondedAt: now,
    });
  });

  it("sets respondedAt for rejected and left", () => {
    expect(transitionTimestampFields("rejected", now)).toEqual({ respondedAt: now });
    expect(transitionTimestampFields("left", now)).toEqual({ respondedAt: now });
  });

  it("sets removedAt when removed", () => {
    expect(transitionTimestampFields("removed", now)).toEqual({ removedAt: now });
  });

  it("returns empty updates for statuses that do not set timestamps via this helper", () => {
    expect(transitionTimestampFields("invited", now)).toEqual({});
    expect(transitionTimestampFields("requested", now)).toEqual({});
  });
});

describe("assertCanCreateParticipant", () => {
  it("allows create when no existing row", () => {
    expect(() => assertCanCreateParticipant(null)).not.toThrow();
    expect(() => assertCanCreateParticipant(undefined)).not.toThrow();
  });

  it("conflicts on joined or pending rows", () => {
    expect(() => assertCanCreateParticipant("joined")).toThrow(ConflictError);
    expect(() => assertCanCreateParticipant("invited")).toThrow(ConflictError);
    expect(() => assertCanCreateParticipant("requested")).toThrow(ConflictError);
  });

  it("blocks re-entry from terminal statuses", () => {
    for (const status of ["rejected", "removed", "left"] as ParticipantStatus[]) {
      expect(() => assertCanCreateParticipant(status)).toThrow(BadRequestError);
      expect(() => assertCanCreateParticipant(status)).toThrow(/Cannot re-enter/);
    }
  });
});
