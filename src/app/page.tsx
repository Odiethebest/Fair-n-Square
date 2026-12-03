import { Show } from "@clerk/nextjs";
import Link from "next/link";

export default function HomePage() {
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8">
      <h1 className="text-3xl font-semibold">Fair-n-Square</h1>
      <p className="mt-2 text-zinc-600 dark:text-zinc-400">
        Fair judging for hackathons, demo days, and class showcases.
      </p>
      <Show
        when="signed-in"
        fallback={
          <p className="mt-6 text-zinc-600 dark:text-zinc-400">
            Sign in to create an event.
          </p>
        }
      >
        <Link
          href="/events/new"
          className="mt-6 inline-block rounded-md bg-zinc-900 px-4 py-2 font-medium text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
        >
          Create an event
        </Link>
      </Show>
    </main>
  );
}
