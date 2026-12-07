import Link from "next/link";
import { STATUS_LABELS } from "@/app/events/event-labels";
import { getJudgeAssignments } from "@/server/queries/judging";

export default async function JudgeTeamsPage({
  params,
}: PageProps<"/events/[eventId]/judge">) {
  const { eventId } = await params;
  // 404 unless the user is a judge in this event.
  const data = await getJudgeAssignments(eventId);
  const done = data.teams.filter((team) => team.submitted).length;

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8">
      <p className="text-sm text-zinc-500 dark:text-zinc-400">
        <Link
          href="/events"
          className="underline underline-offset-4 hover:text-zinc-700 dark:hover:text-zinc-200"
        >
          My events
        </Link>
      </p>
      <h1 className="mt-2 text-2xl font-semibold break-words">
        {data.eventName}
      </h1>
      <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
        Status: {STATUS_LABELS[data.status]} · {done} of {data.teams.length}{" "}
        submitted
      </p>
      <p className="mt-2 text-sm">
        <Link
          href={`/events/${data.eventId}/judge/conflicts`}
          className="underline underline-offset-4 hover:text-zinc-700 dark:hover:text-zinc-200"
        >
          Conflicts of interest
        </Link>
      </p>
      {!data.canEdit && (
        <p className="mt-4 rounded-md border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700">
          Scoring is closed. You can view your scores but not change them.
        </p>
      )}

      {data.teams.length === 0 ? (
        <p className="mt-6 text-zinc-600 dark:text-zinc-400">
          No teams are assigned to you yet.
        </p>
      ) : (
        <ul className="mt-6 divide-y divide-zinc-200 border-y border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {data.teams.map((team) => (
            <li key={team.teamId}>
              <Link
                href={`/events/${data.eventId}/judge/${team.teamId}`}
                className="flex min-h-12 items-center justify-between gap-3 py-3 hover:bg-zinc-50 dark:hover:bg-zinc-900"
              >
                <span className="min-w-0">
                  <span className="block font-medium break-words">
                    {team.name}
                  </span>
                  {team.tableNumber && (
                    <span className="block text-sm text-zinc-500 dark:text-zinc-400">
                      Table {team.tableNumber}
                    </span>
                  )}
                </span>
                <span
                  className={
                    team.submitted
                      ? "shrink-0 rounded-full bg-green-100 px-2 py-0.5 text-sm text-green-800 dark:bg-green-950 dark:text-green-300"
                      : "shrink-0 rounded-full bg-zinc-100 px-2 py-0.5 text-sm text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300"
                  }
                >
                  {team.submitted ? "Submitted" : "To score"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
