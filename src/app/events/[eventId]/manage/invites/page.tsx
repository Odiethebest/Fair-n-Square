import Link from "next/link";
import { AddTeamForm } from "@/app/events/[eventId]/manage/invites/add-team-form";
import { InviteLinkControls } from "@/app/events/[eventId]/manage/invites/invite-link-controls";
import {
  createLinkLabel,
  describeLink,
  type LinkSummary,
} from "@/app/events/[eventId]/manage/invites/link-status";
import { getInvitesPage } from "@/server/queries/invites";

/** What the client controls need: no dates, which they don't show. */
function linkProps(link: LinkSummary) {
  return {
    link: link && { inviteId: link.inviteId, state: link.state },
    statusText: describeLink(link),
    createLabel: createLinkLabel(link),
  };
}

export default async function InvitesPage({
  params,
}: PageProps<"/events/[eventId]/manage/invites">) {
  const { eventId } = await params;
  const page = await getInvitesPage(eventId);

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-8">
      <Link
        href={`/events/${page.id}/manage`}
        className="text-sm text-zinc-500 underline underline-offset-4 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200"
      >
        Back to the event
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">Teams and invites</h1>
      <p className="mt-1 text-zinc-600 break-words dark:text-zinc-400">
        {page.name}
      </p>
      <p className="mt-4 text-sm text-zinc-600 dark:text-zinc-400">
        Anyone with a link can join until it expires or you revoke it. A link is
        shown only once, when you create it. If one is lost, create a new link:
        the old one stops working.
      </p>

      <section className="mt-8">
        <h2 className="text-lg font-semibold">Judges</h2>
        <p className="mt-1 mb-2 text-sm text-zinc-500 dark:text-zinc-400">
          One link for all judges.
        </p>
        <InviteLinkControls
          eventId={page.id}
          targetName="judges"
          {...linkProps(page.judgeLink)}
        />
      </section>

      <section className="mt-8">
        <h2 className="text-lg font-semibold">Teams</h2>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Each team gets its own link, shared by its members.
        </p>
        <AddTeamForm eventId={page.id} />

        {page.teams.length === 0 ? (
          <p className="mt-4 text-sm text-zinc-600 dark:text-zinc-400">
            No teams yet.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-zinc-200 border-y border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
            {page.teams.map((team) => (
              <li key={team.id} className="py-3">
                <h3 className="mb-1 font-medium break-words">{team.name}</h3>
                <InviteLinkControls
                  eventId={page.id}
                  teamId={team.id}
                  targetName={`team ${team.name}`}
                  {...linkProps(team.link)}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
