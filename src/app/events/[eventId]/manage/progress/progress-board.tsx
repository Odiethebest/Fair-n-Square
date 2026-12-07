"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { ProgressBoardDto } from "@/server/queries/progress";
import { POLL_INTERVAL_MS, pollOutcome } from "./poll";

type Connection = "live" | "retrying" | "stopped";

function formatScore(value: number): string {
  return value.toFixed(2);
}

/**
 * The organizer's progress board. Polls the organizer-only API every 5
 * seconds and updates in place. A failed poll keeps the last data and
 * retries; an authorization failure stops polling for good. Unmounting
 * clears the timer and aborts the request in flight.
 */
export function ProgressBoard({ initial }: { initial: ProgressBoardDto }) {
  const [board, setBoard] = useState(initial);
  const [connection, setConnection] = useState<Connection>("live");
  const eventId = initial.id;

  useEffect(() => {
    const url = `/api/events/${encodeURIComponent(eventId)}/progress`;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function poll() {
      let outcome: "update" | "retry" | "stop" = "retry";
      try {
        const response = await fetch(url, {
          cache: "no-store",
          headers: { Accept: "application/json" },
          // A redirect only ever means sign-in: stop rather than follow it.
          redirect: "manual",
          signal: controller.signal,
        });
        outcome = pollOutcome(response.status, response.type);
        if (outcome === "update") {
          setBoard((await response.json()) as ProgressBoardDto);
        }
      } catch {
        // Offline, aborted, or not JSON: retry, unless unmounted.
        outcome = "retry";
      }
      if (controller.signal.aborted) {
        return;
      }
      if (outcome === "stop") {
        setConnection("stopped");
        return;
      }
      setConnection(outcome === "update" ? "live" : "retrying");
      timer = setTimeout(poll, POLL_INTERVAL_MS);
    }

    timer = setTimeout(poll, POLL_INTERVAL_MS);
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [eventId]);

  const submitted = board.teams.reduce((sum, t) => sum + t.submitted, 0);
  const assigned = board.teams.reduce((sum, t) => sum + t.assigned, 0);
  const flags =
    board.teams.reduce((sum, t) => sum + t.outliers.length, 0) +
    board.judges.filter((j) => j.flat !== null).length;

  return (
    <div>
      <p
        aria-live="polite"
        className={
          connection === "live"
            ? "mt-4 text-sm text-zinc-500 dark:text-zinc-400"
            : "mt-4 rounded-md border border-amber-300 p-3 text-sm text-amber-800 dark:border-amber-800 dark:text-amber-300"
        }
      >
        {connection === "live" && "Updates every 5 seconds."}
        {connection === "retrying" &&
          "Couldn't refresh. Showing the last data and trying again."}
        {connection === "stopped" &&
          "Stopped updating: you can no longer see this board. Reload the page to check your access."}
      </p>

      {assigned === 0 ? (
        <div className="mt-6 rounded-lg border border-dashed border-zinc-300 p-6 text-center dark:border-zinc-700">
          <p className="font-medium">No assignments yet</p>
          <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
            Progress shows up here once judges are assigned to teams.
          </p>
          <Link
            href={`/events/${board.id}/manage/assignments`}
            className="mt-3 inline-block text-sm underline underline-offset-4"
          >
            Go to assignments
          </Link>
        </div>
      ) : (
        <>
          <dl className="mt-6 grid grid-cols-2 gap-3">
            <div className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
              <dt className="text-sm text-zinc-500 dark:text-zinc-400">
                Reviews submitted
              </dt>
              <dd className="mt-1 font-medium tabular-nums">
                {submitted} of {assigned}
              </dd>
            </div>
            <div className="rounded-lg border border-zinc-200 p-3 dark:border-zinc-800">
              <dt className="text-sm text-zinc-500 dark:text-zinc-400">
                Unusual scores
              </dt>
              <dd className="mt-1 font-medium tabular-nums">{flags}</dd>
            </div>
          </dl>

          <section className="mt-8">
            <h2 className="text-lg font-semibold">Teams</h2>
            <ul className="mt-3 divide-y divide-zinc-100 border-y border-zinc-200 dark:divide-zinc-900 dark:border-zinc-800">
              {board.teams.map((team) => (
                <li key={team.teamId} className="py-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 font-medium break-words">
                      {team.name}
                    </span>
                    <span className="shrink-0 text-sm tabular-nums">
                      {team.submitted} of {team.assigned} judges
                    </span>
                  </div>
                  {team.missingJudges.length > 0 && (
                    <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                      Waiting on{" "}
                      {team.missingJudges.map((n) => `Judge ${n}`).join(", ")}
                    </p>
                  )}
                  {team.outliers.map((o) => (
                    <p
                      key={o.judge}
                      className="mt-1 text-sm text-amber-800 dark:text-amber-300"
                    >
                      Outlier: Judge {o.judge} gave{" "}
                      {formatScore(o.weightedScore)}; the others average{" "}
                      {formatScore(o.othersMean)}
                    </p>
                  ))}
                </li>
              ))}
            </ul>
          </section>

          <section className="mt-8">
            <h2 className="text-lg font-semibold">Judges</h2>
            <ul className="mt-3 divide-y divide-zinc-100 border-y border-zinc-200 dark:divide-zinc-900 dark:border-zinc-800">
              {board.judges.map((judge) => (
                <li key={judge.number} className="py-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-medium">Judge {judge.number}</span>
                    <span className="shrink-0 text-sm tabular-nums">
                      {judge.submitted} of {judge.assigned} teams
                    </span>
                  </div>
                  {judge.flat !== null && (
                    <p className="mt-1 text-sm text-amber-800 dark:text-amber-300">
                      Flat: gave every team{" "}
                      {formatScore(judge.flat.weightedScore)}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
