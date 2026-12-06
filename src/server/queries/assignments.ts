import type { EventStatus } from "@/domain/rubric";

/**
 * A judge as the organizer's assignments page shows them. There are no
 * names (no User table), so judges are numbered in the order they joined.
 */
export type AssignmentJudgeDto = {
  /** 1 for the judge who joined first. */
  number: number;
  /** True for the signed-in organizer's own judge membership. */
  isYou: boolean;
};

export type AssignmentsPageDto = {
  id: string;
  name: string;
  status: EventStatus;
  judgesPerTeam: number;
  /** True while the event is DRAFT or JUDGING (src/domain/assignment.ts). */
  canAssign: boolean;
  /** Every judge of the event, by number, with how many teams they have. */
  judges: (AssignmentJudgeDto & { load: number })[];
  /** In the order the teams were added; each team's judges by number. */
  teams: {
    id: string;
    name: string;
    judges: (AssignmentJudgeDto & { submitted: boolean })[];
  }[];
};

// RED stub (#43): replaced in the GREEN commit.
export async function getAssignmentsPage(
  eventId: unknown,
): Promise<AssignmentsPageDto> {
  void eventId;
  return {
    id: "",
    name: "",
    status: "DRAFT",
    judgesPerTeam: 0,
    canAssign: false,
    judges: [],
    teams: [],
  };
}
