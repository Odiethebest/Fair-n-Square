import { getProgressBoard } from "@/server/queries/progress";

/**
 * Organizer-only JSON for the polling progress board. getProgressBoard
 * runs requireEventRole first, so every other caller gets its 404.
 */
export async function GET(
  _request: Request,
  context: RouteContext<"/api/events/[eventId]/progress">,
) {
  const { eventId } = await context.params;
  const board = await getProgressBoard(eventId);
  return Response.json(board, { headers: { "Cache-Control": "no-store" } });
}
