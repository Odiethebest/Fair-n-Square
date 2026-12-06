import Link from "next/link";
import { ROLE_LABELS, STATUS_LABELS } from "@/app/events/event-labels";
import { listMyEvents } from "@/server/queries/events";

export default async function MyEventsPage() {
  // Redirects a signed-out visitor to sign-in.
  const events = await listMyEvents();

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8">
      <h1 className="text-2xl font-semibold">My events</h1>

      {events.length === 0 ? (
        <section className="mt-6">
          <p className="text-zinc-600 dark:text-zinc-400">
            {"You don't have any events yet."}
          </p>
          <Link
            href="/events/new"
            className="mt-4 inline-block rounded-md bg-zinc-900 px-4 py-2 font-medium text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
          >
            Create an event
          </Link>
        </section>
      ) : (
        <ul className="mt-6 divide-y divide-zinc-200 border-y border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {events.map((event) => (
            <li key={event.id} className="py-3">
              <h2 className="font-medium break-words">
                {event.canManage ? (
                  <Link
                    href={`/events/${event.id}/manage`}
                    className="underline underline-offset-4 hover:text-zinc-600 dark:hover:text-zinc-300"
                  >
                    {event.name}
                  </Link>
                ) : (
                  event.name
                )}
              </h2>
              <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
                Status: {STATUS_LABELS[event.status]} · Your roles:{" "}
                {event.roles.map((role) => ROLE_LABELS[role]).join(", ")}
              </p>
              {event.roles.includes("JUDGE") && (
                <Link
                  href={`/events/${event.id}/judge`}
                  className="mt-1 inline-block text-sm underline underline-offset-4 hover:text-zinc-600 dark:hover:text-zinc-300"
                >
                  Score teams
                </Link>
              )}
              {event.roles.includes("TEAM") && (
                <Link
                  href={`/events/${event.id}/team`}
                  className="mt-1 inline-block text-sm underline underline-offset-4 hover:text-zinc-600 dark:hover:text-zinc-300"
                >
                  Team page
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
