import Link from "next/link";
import { conflictSourceLabel } from "@/app/events/[eventId]/conflict-messages";
import { DeclareConflictForm } from "@/app/events/[eventId]/manage/conflicts/declare-conflict-form";
import { RemoveConflictButton } from "@/app/events/[eventId]/manage/conflicts/remove-conflict-button";
import { getConflictsPage } from "@/server/queries/conflicts";

/** Judges have no names here, only their join order (see the query). */
function judgeLabel(judge: { number: number; isYou: boolean }): string {
  return judge.isYou ? `Judge ${judge.number} (you)` : `Judge ${judge.number}`;
}

export default async function ConflictsPage({
  params,
}: PageProps<"/events/[eventId]/manage/conflicts">) {
  const { eventId } = await params;
  // 404 unless the user is an organizer of this event.
  const page = await getConflictsPage(eventId);
  const isYou = new Map(page.judges.map((judge) => [judge.id, judge.isYou]));

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8">
      <Link
        href={`/events/${page.id}/manage`}
        className="text-sm text-zinc-500 underline underline-offset-4 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200"
      >
        Back to the event
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">Conflicts of interest</h1>
      <p className="mt-1 break-words text-zinc-600 dark:text-zinc-400">
        {page.name}
      </p>
      <p className="mt-4 text-sm text-zinc-600 dark:text-zinc-400">
        Judges are never assigned a team they have a conflict with. Declaring
        one removes the judge&apos;s assignment to that team if they
        haven&apos;t scored it yet; it can&apos;t be declared once they have.
        Judges are numbered in the order they joined, as on the assignments
        page.
      </p>

      <section className="mt-6">
        <h2 className="text-lg font-semibold">Declare a conflict</h2>
        {!page.canEdit ? (
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
            Judging is closed, so conflicts can&apos;t change.
          </p>
        ) : page.judges.length === 0 || page.teams.length === 0 ? (
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
            Add teams and judges first, from{" "}
            <Link
              href={`/events/${page.id}/manage/invites`}
              className="underline underline-offset-4"
            >
              Teams and invites
            </Link>
            .
          </p>
        ) : (
          <DeclareConflictForm
            eventId={page.id}
            judges={page.judges.map((judge) => ({
              id: judge.id,
              label: judgeLabel(judge),
            }))}
            teams={page.teams}
          />
        )}
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-semibold">Conflicts</h2>
        {page.conflicts.length === 0 ? (
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
            No conflicts yet.
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-zinc-200 border-y border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
            {page.conflicts.map((conflict) => {
              const judge = judgeLabel({
                number: conflict.judgeNumber,
                isYou: isYou.get(conflict.judgeId) ?? false,
              });
              return (
                <li
                  key={`${conflict.judgeId}-${conflict.teamId}`}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="font-medium break-words">
                      {judge} · {conflict.teamName}
                    </p>
                    <p className="text-sm text-zinc-500 dark:text-zinc-400">
                      {conflictSourceLabel("organizer", conflict.declaredBy)}
                    </p>
                  </div>
                  {page.canEdit && (
                    <RemoveConflictButton
                      eventId={page.id}
                      judgeId={conflict.judgeId}
                      teamId={conflict.teamId}
                      label={`${judge} and ${conflict.teamName}`}
                    />
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
