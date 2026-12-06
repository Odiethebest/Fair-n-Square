# Plan: #47 team members edit their project details (US2)

Written in the session, not by plan mode (2026-12-06), following Yunhong's Sprint 2 execution plan. Explore note: [`47-team-details.md`](../explore/47-team-details.md).

## Steps

0. **Explore note and this plan,** plus a row in `docs/plans/README.md`.
1. **[RED] tests,** then **stop for Yunhong's review:**
   - `src/domain/team-details.test.ts`:
     - `canEditTeamDetails`: true for `DRAFT` and `JUDGING`, false for `CLOSED` and `RELEASED`.
     - `validateTeamDetails`:
       - trims each field and turns a blank one into null;
       - enforces the length limits, boundary included;
       - accepts `http`/`https` URLs and stores them normalized;
       - refuses other schemes (`demo_url_not_http`), unparsable URLs (`demo_url_invalid`), and URLs with a user name or password (`demo_url_has_credentials`);
       - reports every failure.
   - `src/server/validation/team-details-form.test.ts`: shape and caps (`invalid_request`), a missing field as "", CRLF → LF, and `entered` exactly as typed.
   - `tests/integration/team-details.test.ts` (the `updateTeamDetails` action):
     - the save updates only the caller's team, `DRAFT` and `JUDGING` both work, and a client `teamId` is ignored;
     - `CLOSED` and `RELEASED` give `details_locked`;
     - a refused URL or a too-long description saves nothing and returns `entered`;
     - `<script>` text is stored as typed;
     - judge, organizer, non-member, other event's member, and malformed ID → 404; signed out → throws.
2. **GREEN, domain:** `src/domain/team-details.ts`.
3. **GREEN, form parser:** `src/server/validation/team-details-form.ts`.
4. **GREEN, action:** `src/server/actions/team.ts` (`requireEventRole(TEAM)`, team from the membership, lock re-check in a transaction, `revalidatePath`).
5. **UI:** `TeamDetailsForm` (client, `useActionState`) on the team page while editable; read-only details otherwise. Error messages by code. Hand-check at 375 px.
6. **Docs:** README status, explore note results.

## Not changed

The schema and migrations, `getTeamPage`'s authorization, the name (organizer-only), and anything of Ziqi's from #37.

## Verification

`npm run typecheck`, `lint`, `format:check`, `npm test`, `npm run test:integration`, `npm run test:mutation` on the new domain file, and the `security-reviewer` sub-agent on the diff. CI green, and Ziqi's review before merge.
