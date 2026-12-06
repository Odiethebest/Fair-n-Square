## Do / Don't

Do:

- Put every scoring, assignment, and visibility rule in `src/domain`, with tests, before wiring it to the UI.
- Read the scale and weights from the event's rubric.
- Ask when an acceptance criterion is ambiguous instead of guessing.
- Update `.env.example` whenever you add an environment variable.

Don't:

- Import Prisma, Clerk, or Next.js in `src/domain`.
- Edit or weaken a test to make it pass.
- Read, print, or modify any env file other than `.env.example`, or anything in `.vercel/`.
- Run destructive database commands (`prisma migrate reset`, `prisma db push --force-reset`) or edit a merged migration. Create a new migration instead.
- Show judge identities to teams, or results before release.
- Fetch URLs that teams or judges supplied.
