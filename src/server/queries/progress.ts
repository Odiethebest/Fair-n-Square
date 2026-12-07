import type { ProgressBoard } from "@/domain/progress";
import type { EventStatus } from "@/domain/rubric";

export type ProgressBoardDto = {
  id: string;
  name: string;
  status: EventStatus;
  judgesPerTeam: number;
} & ProgressBoard;

/** RED stub (#46): replaced in GREEN. */
export async function getProgressBoard(
  eventId: unknown,
): Promise<ProgressBoardDto> {
  void eventId;
  return {
    id: "",
    name: "",
    status: "DRAFT",
    judgesPerTeam: 0,
    teams: [],
    judges: [],
  };
}
