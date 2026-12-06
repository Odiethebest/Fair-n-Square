import type { EventRankingRow } from "@/domain/event-ranking";
import type { EventStatus } from "@/domain/rubric";

export type ResultsPageDto = {
  id: string;
  name: string;
  status: EventStatus;
  scaleMin: number;
  scaleMax: number;
  /** True when the event can move to RELEASED now (that is, it is CLOSED). */
  canRelease: boolean;
  /** Every team, ranked first, by src/domain/event-ranking.ts. No judge IDs. */
  rows: EventRankingRow[];
};

// RED stub (#59): replaced in the GREEN commit.
export async function getResultsPage(
  eventId: unknown,
): Promise<ResultsPageDto> {
  void eventId;
  return {
    id: "",
    name: "",
    status: "DRAFT",
    scaleMin: 0,
    scaleMax: 0,
    canRelease: false,
    rows: [],
  };
}
