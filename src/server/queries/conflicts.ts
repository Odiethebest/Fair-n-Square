import type { ConflictSource } from "@/domain/conflicts";
import type { EventStatus } from "@/domain/rubric";

/**
 * The judge's conflicts page: every team of the event, so a judge can
 * declare a conflict before assignment (#45, Q1). Only each team's ID and
 * name, never its description, table number, or demo URL; and only this
 * judge's own conflicts.
 */
export type JudgeConflictsDto = {
  eventId: string;
  eventName: string;
  status: EventStatus;
  /** True while the event is DRAFT or JUDGING (src/domain/conflicts.ts). */
  canEdit: boolean;
  /** Every team of the event, by name. */
  teams: { teamId: string; name: string; conflict: ConflictSource | null }[];
};

/**
 * The organizer's conflicts page. Judges appear by number in the order they
 * joined, as on the assignments page; their membership ID is there only as
 * the form's value. Clerk user IDs never leave the server.
 */
export type ConflictsPageDto = {
  id: string;
  name: string;
  status: EventStatus;
  canEdit: boolean;
  judges: { id: string; number: number; isYou: boolean }[];
  /** In the order the teams were added. */
  teams: { id: string; name: string }[];
  /** By judge number, then in team order. */
  conflicts: {
    judgeId: string;
    judgeNumber: number;
    teamId: string;
    teamName: string;
    declaredBy: ConflictSource;
  }[];
};

/** RED stub (#45): replaced in GREEN. */
export async function getJudgeConflicts(
  eventId: unknown,
): Promise<JudgeConflictsDto> {
  void eventId;
  return {
    eventId: "",
    eventName: "",
    status: "DRAFT",
    canEdit: false,
    teams: [],
  };
}

/** RED stub (#45): replaced in GREEN. */
export async function getConflictsPage(
  eventId: unknown,
): Promise<ConflictsPageDto> {
  void eventId;
  return {
    id: "",
    name: "",
    status: "DRAFT",
    canEdit: false,
    judges: [],
    teams: [],
    conflicts: [],
  };
}
