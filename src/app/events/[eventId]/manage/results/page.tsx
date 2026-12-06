import Link from "next/link";
import { StatusActions } from "@/app/events/[eventId]/manage/status-actions";
import { getResultsPage } from "@/server/queries/results";

/** Two decimals, and never "-0.00". */
function formatNumber(value: number): string {
  return (Math.abs(value) < 0.005 ? 0 : value).toFixed(2);
}

/** A team score with its sign, since 0 is a judge's average. */
function formatScore(value: number): string {
  const text = formatNumber(value);
  return value >= 0.005 ? `+${text}` : text;
}

export default async function ResultsPage({
  params,
}: PageProps<"/events/[eventId]/manage/results">) {
  const { eventId } = await params;
  const page = await getResultsPage(eventId);
  const provisional = page.status === "DRAFT" || page.status === "JUDGING";

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8">
      <Link
        href={`/events/${page.id}/manage`}
        className="text-sm text-zinc-500 underline underline-offset-4 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200"
      >
        Back to the event
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">Results</h1>
      <p className="mt-1 text-zinc-600 break-words dark:text-zinc-400">
        {page.name}
      </p>

      {provisional && (
        <p className="mt-4 rounded-md border border-amber-300 p-3 text-sm text-amber-800 dark:border-amber-800 dark:text-amber-300">
          Judging is still open, so this ranking can change. Only organizers see
          it until the results are released.
        </p>
      )}

      <p className="mt-4 text-sm text-zinc-600 dark:text-zinc-400">
        Teams are ranked by their team score: each judge&apos;s scores are
        normalized, so 0 is that judge&apos;s average, and a team&apos;s score
        is the mean over its submitted reviews. A tie goes to the higher mean
        weighted score (on the {page.scaleMin}–{page.scaleMax} scale). Teams
        with no submitted review are unranked.
      </p>

      {page.rows.length === 0 ? (
        <p className="mt-6 text-sm text-zinc-600 dark:text-zinc-400">
          No teams yet.
        </p>
      ) : (
        <div className="mt-6 overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-zinc-200 text-sm text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                <th scope="col" className="py-2 pr-3 font-normal">
                  Rank
                </th>
                <th scope="col" className="py-2 pr-3 font-normal">
                  Team
                </th>
                <th scope="col" className="py-2 pr-3 text-right font-normal">
                  Team score
                </th>
                <th scope="col" className="py-2 pr-3 text-right font-normal">
                  Mean score
                </th>
                <th scope="col" className="py-2 text-right font-normal">
                  Submitted
                </th>
              </tr>
            </thead>
            <tbody>
              {page.rows.map((row) => (
                <tr
                  key={row.teamId}
                  className="border-b border-zinc-100 dark:border-zinc-900"
                >
                  <td className="py-2 pr-3 tabular-nums">
                    {row.rank ?? (
                      <span className="text-sm text-zinc-500 dark:text-zinc-400">
                        Unranked
                      </span>
                    )}
                  </td>
                  <td className="py-2 pr-3 break-words">{row.name}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">
                    {row.score === null ? "—" : formatScore(row.score)}
                  </td>
                  <td className="py-2 pr-3 text-right tabular-nums">
                    {row.meanWeightedScore === null
                      ? "—"
                      : formatNumber(row.meanWeightedScore)}
                  </td>
                  <td className="py-2 text-right tabular-nums">
                    {row.submitted} of {row.assigned}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <section className="mt-8">
        <h2 className="text-lg font-semibold">Release</h2>
        {page.status === "RELEASED" ? (
          <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
            The results are released. Every member sees the ranking, and each
            team sees its own scores and comments.
          </p>
        ) : page.canRelease ? (
          <StatusActions
            eventId={page.id}
            status={page.status}
            targets={["RELEASED"]}
            returnTo="results"
          />
        ) : (
          <p className="mt-3 text-sm text-zinc-600 dark:text-zinc-400">
            Close judging on the{" "}
            <Link
              href={`/events/${page.id}/manage`}
              className="underline underline-offset-4"
            >
              event page
            </Link>{" "}
            first; then you can release the results here.
          </p>
        )}
      </section>
    </main>
  );
}
