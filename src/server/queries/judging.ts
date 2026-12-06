import type { EventStatus } from "@/domain/rubric";

/** One of the judge's assigned teams, for the list page. */
export type JudgeTeamDto = {
  teamId: string;
  name: string;
  tableNumber: string | null;
  submitted: boolean;
};

export type JudgeAssignmentsDto = {
  eventId: string;
  eventName: string;
  status: EventStatus;
  /** True while the event is JUDGING (src/domain/judging.ts). */
  canEdit: boolean;
  /** Only this judge's assigned teams, by name. */
  teams: JudgeTeamDto[];
};

export type ScoringFormDto = {
  eventId: string;
  eventName: string;
  status: EventStatus;
  canEdit: boolean;
  scaleMin: number;
  scaleMax: number;
  team: {
    id: string;
    name: string;
    tableNumber: string | null;
    description: string | null;
  };
  /** In the order the organizer entered them. */
  criteria: { id: string; name: string; weight: number }[];
  /** This judge's saved scores, by criterion ID. Never another judge's. */
  scores: Record<string, number>;
  comment: string | null;
  submittedAt: Date | null;
};

/** Stub for the [RED] commit (#57). */
export async function getJudgeAssignments(
  eventId: unknown,
): Promise<JudgeAssignmentsDto> {
  void eventId;
  return {
    eventId: "",
    eventName: "",
    status: "DRAFT",
    canEdit: false,
    teams: [],
  };
}

/** Stub for the [RED] commit (#57). */
export async function getScoringForm(
  eventId: unknown,
  teamId: unknown,
): Promise<ScoringFormDto> {
  void eventId;
  void teamId;
  return {
    eventId: "",
    eventName: "",
    status: "DRAFT",
    canEdit: false,
    scaleMin: 0,
    scaleMax: 0,
    team: { id: "", name: "", tableNumber: null, description: null },
    criteria: [],
    scores: {},
    comment: null,
    submittedAt: null,
  };
}
