# Explore: #47 team members edit their project details (US2)

2026-12-06 · Explore phase (read-only) · Issue #47 · Branch `feat/47-team-details`, from `main` at 0dc6dc6, in the worktree `F:\projects\fns-47`. Yunhong moved the start forward from 12/7 because of limited availability.

## Summary

The team page (#60) already shows the caller's own team's details as text, and `getTeamPage` already takes the team from the caller's TEAM membership. #47 adds a write path: a form on the same page, a server action, a Zod parser, and a domain validator. `Team` already has `description`, `tableNumber`, and `demoUrl`, so there's no migration.

## Decisions (Yunhong, 2026-12-06; Ziqi can still object in review)

- **Q1, editing after judging opens:** editable in `DRAFT` and `JUDGING`, read-only from `CLOSED`. Judges score against what they see, so the details freeze when judging closes.
- **Q2, renaming:** the team name stays organizer-only (#42's uniqueness rules). Teams edit only the description, table number, and demo URL.

## What exists

- **Page** (`src/app/events/[eventId]/team/page.tsx`): the details as a `<dl>`. The description is text with `whitespace-pre-line`. The demo URL is a link only after `safeDemoUrl`.
- **Query** (`src/server/queries/team-results.ts`): `requireEventRole(eventId, ["TEAM"])`, then the team from the membership. It's covered by `tests/integration/team-results.test.ts`, including every rejected role, so #47's read side is already tested.
- **`safeDemoUrl`** (`src/domain/team-results.ts:66`): `http:`/`https:` only, otherwise null. It's for display. #47 needs a validator that reports why a URL is refused.
- **Pattern to follow:** #57's scoring. `src/domain/judging.ts` (`canEditSubmission`, `validateScoreSubmission` with error codes and paths), `src/server/validation/score-form.ts` (Zod caps at twice the domain limit so a too-long value reaches the domain, CRLF → LF, `entered` kept on failure), and `src/server/actions/judging.ts` (`requireEventRole`, lock check, a transaction that re-checks the lock by writing the event row).

## Acceptance criteria → plan

| #47 criterion                                                                                                                            | How                                                                                                                                                                                                                                                                                                         |
| ---------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A team member saves description, table number, and demo URL; their own team is updated; they see only their own team                     | `updateTeamDetails` action; integration test that Alpha changes and Bravo doesn't                                                                                                                                                                                                                           |
| The team comes from the membership, never the client; other teams, judges, non-members, and other events' members can't read or write it | The action ignores any `teamId` field. Integration tests: a `teamId` for Bravo still writes only Alpha; Bravo's member writes only Bravo; a judge, an organizer, a non-member, another event's member, a malformed event ID → 404; signed out → throws. Reads are already covered by `team-results.test.ts` |
| Demo URL only `http`/`https`, shown as a link, never fetched                                                                             | Domain codes `demo_url_invalid` and `demo_url_not_http`; the page already links it with `rel="noopener noreferrer nofollow"`; no `fetch` anywhere                                                                                                                                                           |
| Description plain text, never `dangerouslySetInnerHTML`                                                                                  | Rendered as text as now; the form uses a `<textarea>`; a test stores `<script>` text and gets it back unchanged                                                                                                                                                                                             |
| Zod for shape and size caps; a domain validator with error codes; a failed save keeps what was typed                                     | `team-details-form.ts` and `team-details.ts`; integration tests for a refused URL, a too-long description, and a locked event each return `entered` and save nothing                                                                                                                                        |
| Works at 375 px                                                                                                                          | Same single-column layout and the `break-words` pattern; checked in a narrow viewport by hand, since an E2E spec is out of scope                                                                                                                                                                            |

## Limits

`MAX_DESCRIPTION_LENGTH` 2,000 (the same as a judge's comment), `MAX_TABLE_NUMBER_LENGTH` 20, `MAX_DEMO_URL_LENGTH` 2,048. All are counted after trimming. Blank fields clear the value (stored as null).

## Risks

- **A save racing a close:** the action re-checks the status inside a transaction by writing the event row, as `submitScores` does, so details can't change after `CLOSED`.
- **Credentials in a demo URL** (`https://user:pass@…`): refused (`demo_url_has_credentials`), so a link never carries a password.

## Results (2026-12-06)

- **RED:** 07fa8e7 had the tests but no stubs, so they failed on imports. 997bb1d added stubs and the save-versus-close race test. Unit: 31 failed on assertions and 3 passed against the stubs; a temporary mutation showed those 3 can fail. Integration, against a local `postgres:17` test container: 18 of 18 failed on assertions.
- **GREEN:** c9dd908 (domain), 515d766 (form parser), 2711e4b (action). Dropping the status filter from the in-transaction event write fails only the race test.
- **URL length:** counted on the trimmed text before normalizing, as the Limits section says; `Team.demoUrl` has no database length limit.
- **UI** (9d17c99): the saved details always show, the demo URL as a link through `safeDemoUrl`, and the form is added below them while the event is `DRAFT` or `JUDGING`.
- **Mutation:** one survivor, a password with no user name; 30514ce adds that case, and `team-details.ts` is at 100%.
