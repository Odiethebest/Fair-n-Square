import { getProgressBoard } from "@/server/queries/progress";

/** RED stub (#46): replaced in GREEN. */
export async function GET(
  _request: Request,
  context: RouteContext<"/api/events/[eventId]/progress">,
) {
  const { eventId } = await context.params;
  return Response.json(await getProgressBoard(eventId));
}
