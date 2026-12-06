import type { Metadata } from "next";
import Link from "next/link";
import { JoinForm } from "@/app/join/[token]/join-form";
import { JOIN_ERROR_MESSAGES } from "@/app/join/[token]/join-messages";
import { getInvitePreview } from "@/server/queries/invites";

export const metadata: Metadata = {
  title: "Join an event",
  robots: { index: false, follow: false },
};

const linkClass =
  "mt-6 inline-block underline underline-offset-4 hover:text-zinc-600 dark:hover:text-zinc-300";

/**
 * Where an invite link lands. getInvitePreview calls requireUser() first, so
 * a signed-out visitor goes to sign-in and comes back here. This page only
 * reads; joining happens when the Join button calls acceptInvite.
 */
export default async function JoinPage({ params }: PageProps<"/join/[token]">) {
  const { token } = await params;
  const preview = await getInvitePreview(token);

  if (!preview.ok) {
    return (
      <main className="mx-auto w-full max-w-md px-4 py-8">
        <h1 className="text-2xl font-semibold">This link doesn&apos;t work</h1>
        <p className="mt-3 text-zinc-700 dark:text-zinc-300">
          {JOIN_ERROR_MESSAGES.invite_invalid}
        </p>
        <Link href="/events" className={linkClass}>
          Go to my events
        </Link>
      </main>
    );
  }

  const asWhat =
    preview.role === "JUDGE"
      ? "a judge"
      : `a member of team ${preview.teamName ?? ""}`;
  const { decision } = preview;

  return (
    <main className="mx-auto w-full max-w-md px-4 py-8">
      <p className="text-sm text-zinc-500 dark:text-zinc-400">
        You&apos;re invited to
      </p>
      <h1 className="mt-1 text-2xl font-semibold break-words">
        {preview.eventName}
      </h1>

      {!decision.ok ? (
        <>
          <div
            role="alert"
            className="mt-4 rounded-md border border-red-300 p-3 text-red-700 dark:border-red-800 dark:text-red-400"
          >
            {decision.errors.map((error) => (
              <p key={error.code}>{JOIN_ERROR_MESSAGES[error.code]}</p>
            ))}
          </div>
          <Link href="/events" className={linkClass}>
            Go to my events
          </Link>
        </>
      ) : decision.value === "already_member" ? (
        <>
          <p className="mt-4 break-words text-zinc-700 dark:text-zinc-300">
            You&apos;re already {asWhat} in this event.
          </p>
          <Link href="/events" className={linkClass}>
            Go to my events
          </Link>
        </>
      ) : (
        <>
          <p className="mt-4 break-words text-zinc-700 dark:text-zinc-300">
            Join as {asWhat}.
          </p>
          <JoinForm token={token} label="Join" />
        </>
      )}
    </main>
  );
}
