import Link from "next/link";
import { ProgressBoard } from "@/app/events/[eventId]/manage/progress/progress-board";
import { getProgressBoard } from "@/server/queries/progress";

export default async function ProgressPage({
  params,
}: PageProps<"/events/[eventId]/manage/progress">) {
  const { eventId } = await params;
  const board = await getProgressBoard(eventId);

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8">
      <Link
        href={`/events/${board.id}/manage`}
        className="text-sm text-zinc-500 underline underline-offset-4 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200"
      >
        Back to the event
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">Progress</h1>
      <p className="mt-1 text-zinc-600 break-words dark:text-zinc-400">
        {board.name}
      </p>
      <ProgressBoard initial={board} />
    </main>
  );
}
