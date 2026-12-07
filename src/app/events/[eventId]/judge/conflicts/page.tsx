import Link from "next/link";
import { STATUS_LABELS } from "@/app/events/event-labels";
import { conflictSourceLabel } from "@/app/events/[eventId]/conflict-messages";
import { DeclareConflictButton } from "@/app/events/[eventId]/judge/conflicts/declare-conflict-button";
import { getJudgeConflicts } from "@/server/queries/conflicts";

export default async function JudgeConflictsPage({
  params,
}: PageProps<"/events/[eventId]/judge/conflicts">) {
  const { eventId } = await params;
  // 404 unless the user is a judge in this event.
  const data = await getJudgeConflicts(eventId);

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8">
      <p className="text-sm text-zinc-500 dark:text-zinc-400">
        <Link
          href={`/events/${data.eventId}/judge`}
          className="underline underline-offset-4 hover:text-zinc-700 dark:hover:text-zinc-200"
        >
          My teams
        </Link>
      </p>
      <h1 className="mt-2 text-2xl font-semibold">Conflicts of interest</h1>
      <p className="mt-1 break-words text-zinc-600 dark:text-zinc-400">
        {data.eventName} · {STATUS_LABELS[data.status]}
      </p>
      <p className="mt-4 text-sm text-zinc-600 dark:text-zinc-400">
        Declare a conflict with any team you shouldn&apos;t score, such as a
        coworker&apos;s or a friend&apos;s. You won&apos;t be assigned that
        team, and if it&apos;s on your list and not scored yet, it&apos;s
        removed. Only the organizer can remove a conflict.
      </p>
      {!data.canEdit && (
        <p className="mt-4 rounded-md border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700">
          Judging is closed, so conflicts can&apos;t change.
        </p>
      )}

      {data.teams.length === 0 ? (
        <p className="mt-6 text-zinc-600 dark:text-zinc-400">No teams yet.</p>
      ) : (
        <ul className="mt-6 divide-y divide-zinc-200 border-y border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {data.teams.map((team) => (
            <li key={team.teamId} className="py-3">
              <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                <span className="min-w-0 font-medium break-words">
                  {team.name}
                </span>
                {team.conflict && (
                  <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
                    Conflict · {conflictSourceLabel("judge", team.conflict)}
                  </span>
                )}
              </div>
              {!team.conflict && data.canEdit && (
                <DeclareConflictButton
                  eventId={data.eventId}
                  teamId={team.teamId}
                  teamName={team.name}
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
