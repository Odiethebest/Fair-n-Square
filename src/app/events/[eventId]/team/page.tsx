import Link from "next/link";
import { STATUS_LABELS } from "@/app/events/event-labels";
import { canEditTeamDetails } from "@/domain/team-details";
import { getTeamPage } from "@/server/queries/team-results";
import { TeamDetailsForm } from "./team-details-form";

const averageFormat = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 1,
});

export default async function TeamPage({
  params,
}: PageProps<"/events/[eventId]/team">) {
  const { eventId } = await params;
  // 404 unless the user is a team member in this event.
  const data = await getTeamPage(eventId);
  const { team, results } = data;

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
      <h1 className="mt-2 text-2xl font-semibold break-words">{team.name}</h1>
      <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
        {data.eventName} · Status: {STATUS_LABELS[data.status]}
      </p>

      <section className="mt-6" aria-labelledby="details-heading">
        <h2 id="details-heading" className="text-lg font-semibold">
          Project details
        </h2>
        <dl className="mt-2 space-y-2">
          <div>
            <dt className="text-sm text-zinc-500 dark:text-zinc-400">Table</dt>
            <dd>{team.tableNumber ?? "Not set"}</dd>
          </div>
          <div>
            <dt className="text-sm text-zinc-500 dark:text-zinc-400">
              Description
            </dt>
            {/* Plain text from the team: rendered as text, never as HTML. */}
            <dd className="break-words whitespace-pre-line">
              {team.description ?? "Not set"}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-zinc-500 dark:text-zinc-400">Demo</dt>
            <dd className="break-all">
              {team.demoUrl ? (
                <a
                  href={team.demoUrl}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="underline underline-offset-4"
                >
                  {team.demoUrl}
                </a>
              ) : (
                "Not set"
              )}
            </dd>
          </div>
        </dl>
      </section>

      {canEditTeamDetails(data.status) ? (
        <section className="mt-8" aria-labelledby="edit-details-heading">
          <h2 id="edit-details-heading" className="text-lg font-semibold">
            Edit project details
          </h2>
          <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
            Judges see your table and description when they score you. You can
            change these details until judging closes. The team name is set by
            the organizers.
          </p>
          <TeamDetailsForm
            eventId={data.eventId}
            saved={{
              description: team.description ?? "",
              tableNumber: team.tableNumber ?? "",
              demoUrl: team.demoUrl ?? "",
            }}
          />
        </section>
      ) : (
        <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
          Judging has closed, so these details can no longer be changed.
        </p>
      )}

      {results === null ? (
        <p className="mt-8 rounded-md border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700">
          Results appear here after the organizers release them.
        </p>
      ) : (
        <>
          <section className="mt-8" aria-labelledby="ranking-heading">
            <h2 id="ranking-heading" className="text-lg font-semibold">
              Ranking
            </h2>
            <ol className="mt-2 divide-y divide-zinc-200 border-y border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
              {results.ranking.map((entry) => (
                <li
                  key={entry.teamId}
                  className={`flex items-baseline gap-3 py-2 ${entry.isOwnTeam ? "font-semibold" : ""}`}
                >
                  <span className="w-16 shrink-0 text-sm text-zinc-500 dark:text-zinc-400">
                    {entry.rank === null ? "Unranked" : `#${entry.rank}`}
                  </span>
                  <span className="min-w-0 break-words">
                    {entry.name}
                    {entry.isOwnTeam && (
                      <span className="ml-2 text-sm font-normal text-zinc-500 dark:text-zinc-400">
                        (your team)
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ol>
          </section>

          <section className="mt-8" aria-labelledby="averages-heading">
            <h2 id="averages-heading" className="text-lg font-semibold">
              Your scores by criterion
            </h2>
            <ul className="mt-2 divide-y divide-zinc-200 border-y border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
              {results.averages.map((average) => (
                <li
                  key={average.criterionId}
                  className="flex items-baseline justify-between gap-3 py-2"
                >
                  <span className="min-w-0 break-words">
                    {average.name}{" "}
                    <span className="text-sm text-zinc-500 dark:text-zinc-400">
                      ({average.weight}%)
                    </span>
                  </span>
                  <span className="shrink-0 tabular-nums">
                    {average.average === null
                      ? "No scores"
                      : averageFormat.format(average.average)}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              Averages of the judges&apos; submitted scores.
            </p>
          </section>

          <section className="mt-8" aria-labelledby="comments-heading">
            <h2 id="comments-heading" className="text-lg font-semibold">
              Judges&apos; comments
            </h2>
            {results.comments.length === 0 ? (
              <p className="mt-2 text-zinc-600 dark:text-zinc-400">
                No comments.
              </p>
            ) : (
              <ul className="mt-2 space-y-3">
                {results.comments.map((comment, index) => (
                  // Plain text from a judge: rendered as text, never as HTML.
                  <li
                    key={index}
                    className="rounded-md border border-zinc-200 px-3 py-2 break-words whitespace-pre-line dark:border-zinc-800"
                  >
                    {comment}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </main>
  );
}
