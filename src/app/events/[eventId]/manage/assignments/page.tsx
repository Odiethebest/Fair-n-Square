import Link from "next/link";
import { AssignJudgesForm } from "@/app/events/[eventId]/manage/assignments/assign-judges-form";
import {
  getAssignmentsPage,
  type AssignmentJudgeDto,
} from "@/server/queries/assignments";

/** Judges have no names here, only their join order (see the query). */
function judgeLabel(judge: AssignmentJudgeDto): string {
  return judge.isYou ? `Judge ${judge.number} (you)` : `Judge ${judge.number}`;
}

function teamCount(count: number): string {
  return count === 1 ? "1 team" : `${count} teams`;
}

export default async function AssignmentsPage({
  params,
}: PageProps<"/events/[eventId]/manage/assignments">) {
  const { eventId } = await params;
  const page = await getAssignmentsPage(eventId);
  const teamNames = Object.fromEntries(
    page.teams.map((team) => [team.id, team.name]),
  );

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8">
      <Link
        href={`/events/${page.id}/manage`}
        className="text-sm text-zinc-500 underline underline-offset-4 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200"
      >
        Back to the event
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">Assignments</h1>
      <p className="mt-1 text-zinc-600 break-words dark:text-zinc-400">
        {page.name}
      </p>
      <p className="mt-4 text-sm text-zinc-600 dark:text-zinc-400">
        Each team gets {page.judgesPerTeam} judges, never one with a conflict,
        and every judge gets about the same number of teams. Running it again
        only fills gaps, such as teams added since: judges already assigned
        stay.
      </p>

      <section className="mt-6">
        {page.canAssign ? (
          <AssignJudgesForm
            eventId={page.id}
            judgesPerTeam={page.judgesPerTeam}
            teamNames={teamNames}
          />
        ) : (
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Judging is closed, so assignments can&apos;t change.
          </p>
        )}
        {page.judges.length === 0 && (
          <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
            No judges yet. Share the judge link from{" "}
            <Link
              href={`/events/${page.id}/manage/invites`}
              className="underline underline-offset-4"
            >
              Teams and invites
            </Link>
            .
          </p>
        )}
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-semibold">Teams</h2>
        {page.teams.length === 0 ? (
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
            No teams yet.
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-zinc-200 border-y border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
            {page.teams.map((team) => (
              <li key={team.id} className="py-3">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                  <h3 className="font-medium break-words">{team.name}</h3>
                  <p className="text-sm text-zinc-500 tabular-nums dark:text-zinc-400">
                    {team.judges.length} of {page.judgesPerTeam} judges
                  </p>
                </div>
                {team.judges.length > 0 && (
                  <ul className="mt-1 flex flex-wrap gap-2">
                    {team.judges.map((judge) => (
                      <li
                        key={judge.number}
                        className="rounded-md border border-zinc-200 px-2 py-0.5 text-sm dark:border-zinc-800"
                      >
                        {judgeLabel(judge)}
                        {judge.submitted && (
                          <span className="text-zinc-500 dark:text-zinc-400">
                            {" "}
                            · submitted
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {page.judges.length > 0 && (
        <section className="mt-8">
          <h2 className="text-lg font-semibold">Judges</h2>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Numbered in the order they joined.
          </p>
          <ul className="mt-2 divide-y divide-zinc-200 border-y border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
            {page.judges.map((judge) => (
              <li
                key={judge.number}
                className="flex justify-between gap-4 py-2 text-base"
              >
                <span>{judgeLabel(judge)}</span>
                <span className="text-zinc-500 tabular-nums dark:text-zinc-400">
                  {teamCount(judge.load)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
