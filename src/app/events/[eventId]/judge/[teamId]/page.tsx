import Link from "next/link";
import { ScoreForm } from "@/app/events/[eventId]/judge/[teamId]/score-form";
import { getScoringForm } from "@/server/queries/judging";

export default async function ScoreTeamPage({
  params,
}: PageProps<"/events/[eventId]/judge/[teamId]">) {
  const { eventId, teamId } = await params;
  // 404 unless the user is a judge in this event assigned to this team.
  const data = await getScoringForm(eventId, teamId);

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8">
      <p className="text-sm text-zinc-500 dark:text-zinc-400">
        <Link
          href={`/events/${data.eventId}/judge`}
          className="underline underline-offset-4 hover:text-zinc-700 dark:hover:text-zinc-200"
        >
          {data.eventName}: my teams
        </Link>
      </p>
      <h1 className="mt-2 text-2xl font-semibold break-words">
        {data.team.name}
      </h1>
      {data.team.tableNumber && (
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Table {data.team.tableNumber}
        </p>
      )}
      {data.team.description && (
        // Plain text from the team: rendered as text, never as HTML.
        <p className="mt-3 whitespace-pre-line break-words text-zinc-700 dark:text-zinc-300">
          {data.team.description}
        </p>
      )}
      {data.submittedAt && (
        <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">
          Submitted. {data.canEdit ? "Submitting again replaces it." : ""}
        </p>
      )}

      <ScoreForm
        eventId={data.eventId}
        teamId={data.team.id}
        canEdit={data.canEdit}
        scaleMin={data.scaleMin}
        scaleMax={data.scaleMax}
        criteria={data.criteria}
        savedScores={data.scores}
        savedComment={data.comment ?? ""}
      />
    </main>
  );
}
