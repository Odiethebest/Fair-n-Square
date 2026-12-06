import type { EventStatus } from "@/domain/rubric";
import type { TeamResults } from "@/domain/team-results";

/** The team page: the caller's own team, and results once released. */
export type TeamPageDto = {
  eventId: string;
  eventName: string;
  status: EventStatus;
  team: {
    id: string;
    name: string;
    description: string | null;
    tableNumber: string | null;
    /** Only an http or https URL; any other value is dropped. */
    demoUrl: string | null;
  };
  /** Null until the event is RELEASED. Never carries a judge field. */
  results: TeamResults | null;
};

export async function getTeamPage(eventId: unknown): Promise<TeamPageDto> {
  void eventId;
  return {
    eventId: "",
    eventName: "",
    status: "DRAFT",
    team: {
      id: "",
      name: "",
      description: null,
      tableNumber: null,
      demoUrl: null,
    },
    results: null,
  };
}
