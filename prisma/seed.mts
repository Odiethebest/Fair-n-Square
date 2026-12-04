/**
 * The demo event for `npm run db:seed` (#40). Each run deletes the event with
 * DEMO_EVENT_ID, and so every row under it, then creates it again, all in one
 * transaction. No other event is read or written.
 *
 * Node runs this file directly (`prisma db seed` runs `node prisma/seed.mts`),
 * so its only project import is the generated client, by relative path: no
 * `@/` alias and no other `.mts` file. The tests import seedDemoEvent; the
 * CLI at the bottom runs only when Node starts this file.
 */
import { PrismaPg } from "@prisma/adapter-pg";
import { z } from "zod";
import { PrismaClient } from "../src/generated/prisma/index.js";

/** Fixed, so a second run finds and resets the demo. Must pass `z.cuid()`. */
export const DEMO_EVENT_ID = "cdemo0fair0n0square0event";

export type SeedOptions = {
  /** The developer's Clerk user ID; it gets every role in the demo event. */
  userId: string;
  /** Submission times are set relative to this. */
  now: Date;
};

export type SeedSummary = {
  eventId: string;
  teams: number;
  judges: number;
  assignments: number;
  submitted: number;
};

const EVENT = {
  name: "Fair-n-Square Demo Day",
  status: "JUDGING",
  judgesPerTeam: 3,
  scaleMin: 1,
  scaleMax: 10,
} as const;

const CRITERIA = [
  { name: "Impact", weight: 30 },
  { name: "Technical execution", weight: 30 },
  { name: "Design", weight: 20 },
  { name: "Presentation", weight: 20 },
] as const;

/** One score per criterion, in CRITERIA order. */
type Scores = readonly [
  impact: number,
  technical: number,
  design: number,
  presentation: number,
];

/** Stands for the developer's own user ID in the tables below. */
const DEVELOPER = "developer";

/** Every other user ID is made up and starts with `user_demo_`. */
const JUDGES = [
  DEVELOPER,
  "user_demo_judge_1",
  "user_demo_judge_2",
  "user_demo_judge_3",
] as const;
type DemoJudge = (typeof JUDGES)[number];

/** A submitted review, or "pending": assigned, with no scores yet. */
type Review = { scores: Scores; comment: string } | "pending";

type DemoTeam = {
  name: string;
  description: string;
  tableNumber: string;
  /** Display only; the app never fetches it. */
  demoUrl: string;
  /** The team's one member. */
  member: typeof DEVELOPER | `user_demo_team_${number}`;
  /** Exactly EVENT.judgesPerTeam judges, none of them conflicted. */
  reviews: Partial<Record<DemoJudge, Review>>;
};

/**
 * Weighted scores (weights 30/30/20/20) give the demo its anomalies:
 * - user_demo_judge_3 is flat: 7.0 on all four of their submissions.
 * - user_demo_judge_1's 3.0 for Lunchbox Labs is the one outlier: the other
 *   two judges average 7.15, more than 30% of the 1–10 range away.
 * - Four reviews are pending, two of them the developer's.
 * Normalization also changes the order: by raw mean Quiet Hours is 5th and
 * Paper Trail 3rd; by normalized score they swap places.
 */
const TEAMS: readonly DemoTeam[] = [
  {
    name: "Lunchbox Labs",
    description: "Splits a group lunch order and its bill in one shared link.",
    tableNumber: "A1",
    demoUrl: "https://example.com/lunchbox-labs",
    member: DEVELOPER,
    reviews: {
      user_demo_judge_1: {
        scores: [3, 3, 3, 3],
        comment: "The demo crashed twice, so I never saw the bill split work.",
      },
      user_demo_judge_2: {
        scores: [7, 8, 7, 7],
        comment:
          "Useful idea with a clean flow. Payment links need error states.",
      },
      user_demo_judge_3: {
        scores: [7, 7, 7, 7],
        comment: "Good work overall.",
      },
    },
  },
  {
    name: "Green Commute",
    description:
      "Matches students who drive to campus with riders on their route.",
    tableNumber: "A2",
    demoUrl: "https://example.com/green-commute",
    member: "user_demo_team_2",
    reviews: {
      [DEVELOPER]: {
        scores: [8, 9, 7, 8],
        comment: "Route matching worked live. Think about rider safety next.",
      },
      user_demo_judge_2: {
        scores: [9, 9, 8, 9],
        comment: "Best demo I saw today; the map view is excellent.",
      },
      user_demo_judge_3: {
        scores: [7, 7, 7, 7],
        comment: "Solid project.",
      },
    },
  },
  {
    name: "Quiet Hours",
    description:
      "A live map of how loud each library floor is, from phone reports.",
    tableNumber: "A3",
    demoUrl: "https://example.com/quiet-hours",
    member: "user_demo_team_3",
    reviews: {
      [DEVELOPER]: {
        scores: [6, 7, 6, 5],
        comment: "Clever data source, but the pitch ran long.",
      },
      user_demo_judge_1: {
        scores: [6, 5, 6, 6],
        comment: "Show how you filter out bad readings.",
      },
      user_demo_judge_3: {
        scores: [7, 7, 7, 7],
        comment: "Nice job.",
      },
    },
  },
  {
    name: "Pantry Pal",
    description: "Inventory and pickup slots for the campus food pantry.",
    tableNumber: "B1",
    demoUrl: "https://example.com/pantry-pal",
    member: "user_demo_team_4",
    reviews: {
      [DEVELOPER]: "pending",
      user_demo_judge_1: {
        scores: [7, 7, 6, 7],
        comment: "A real need, and the quote from pantry staff helped.",
      },
      user_demo_judge_2: {
        scores: [9, 10, 9, 9],
        comment: "Polished and ready to deploy. Great scheduling logic.",
      },
    },
  },
  {
    name: "StudyBuddy",
    description: "Finds study partners in your course section by free time.",
    tableNumber: "B2",
    demoUrl: "https://example.com/studybuddy",
    member: "user_demo_team_5",
    reviews: {
      user_demo_judge_1: "pending",
      user_demo_judge_2: {
        scores: [8, 7, 7, 8],
        comment: "Matching worked well; onboarding takes too many steps.",
      },
      user_demo_judge_3: {
        scores: [7, 7, 7, 7],
        comment: "Well done.",
      },
    },
  },
  {
    name: "Paper Trail",
    description: "Snaps receipts and files them by trip for reimbursement.",
    tableNumber: "B3",
    demoUrl: "https://example.com/paper-trail",
    member: "user_demo_team_6",
    reviews: {
      [DEVELOPER]: "pending",
      user_demo_judge_2: {
        scores: [8, 7, 8, 8],
        comment: "Receipt capture was quick and accurate.",
      },
      user_demo_judge_3: "pending",
    },
  },
];

/** Judge–team pairs that must never be assigned. */
const CONFLICTS: readonly {
  team: string;
  judge: DemoJudge;
  declaredBy: "JUDGE" | "ORGANIZER";
}[] = [
  // The developer is on this team.
  { team: "Lunchbox Labs", judge: DEVELOPER, declaredBy: "JUDGE" },
  // The organizer knows this judge mentored the team.
  {
    team: "Green Commute",
    judge: "user_demo_judge_1",
    declaredBy: "ORGANIZER",
  },
];

/** Minutes between one demo submission and the next. */
const SUBMISSION_SPACING_MINUTES = 4;

export async function seedDemoEvent(
  db: PrismaClient,
  { userId, now }: SeedOptions,
): Promise<SeedSummary> {
  const userIdOf = (person: string) => (person === DEVELOPER ? userId : person);

  // About 45 round trips: over Neon from a laptop that can pass the
  // 5-second default timeout.
  return db.$transaction(
    async (tx) => {
      // Cascades to every row under the demo event, and to nothing else.
      await tx.event.deleteMany({ where: { id: DEMO_EVENT_ID } });

      const event = await tx.event.create({
        data: {
          id: DEMO_EVENT_ID,
          ...EVENT,
          criteria: {
            create: CRITERIA.map((criterion, position) => ({
              ...criterion,
              position,
            })),
          },
          members: { create: { userId, role: "ORGANIZER" } },
        },
        include: { criteria: { orderBy: { position: "asc" } } },
      });

      const judgeIds = new Map<string, string>();
      for (const judge of JUDGES) {
        const member = await tx.eventMember.create({
          data: { eventId: event.id, userId: userIdOf(judge), role: "JUDGE" },
        });
        judgeIds.set(judge, member.id);
      }

      const teamIds = new Map<string, string>();
      for (const { name, description, tableNumber, demoUrl, member } of TEAMS) {
        const team = await tx.team.create({
          data: { eventId: event.id, name, description, tableNumber, demoUrl },
        });
        teamIds.set(name, team.id);
        await tx.eventMember.create({
          data: {
            eventId: event.id,
            userId: userIdOf(member),
            role: "TEAM",
            teamId: team.id,
          },
        });
      }

      for (const { team, judge, declaredBy } of CONFLICTS) {
        await tx.conflict.create({
          data: {
            eventId: event.id,
            judgeId: lookup(judgeIds, judge),
            teamId: lookup(teamIds, team),
            declaredBy,
          },
        });
      }

      let assignments = 0;
      let submitted = 0;
      for (const team of TEAMS) {
        for (const [judge, review] of Object.entries(team.reviews)) {
          const ids = {
            eventId: event.id,
            judgeId: lookup(judgeIds, judge),
            teamId: lookup(teamIds, team.name),
          };
          assignments += 1;
          if (review === "pending") {
            await tx.assignment.create({ data: ids });
            continue;
          }
          submitted += 1;
          await tx.assignment.create({
            data: {
              ...ids,
              comment: review.comment,
              submittedAt: new Date(
                now.getTime() - submitted * SUBMISSION_SPACING_MINUTES * 60_000,
              ),
              scores: {
                create: review.scores.map((value, i) => ({
                  criterionId: event.criteria[i].id,
                  value,
                })),
              },
            },
          });
        }
      }

      return {
        eventId: event.id,
        teams: TEAMS.length,
        judges: JUDGES.length,
        assignments,
        submitted,
      };
    },
    { timeout: 60_000 },
  );
}

/** A row ID the seed created earlier in the same run; missing is a bug here. */
function lookup(ids: ReadonlyMap<string, string>, key: string): string {
  const id = ids.get(key);
  if (id === undefined) {
    throw new Error(`seed: no row for "${key}"`);
  }
  return id;
}

// CLI: `npm run db:seed`.

/**
 * A real Clerk user ID. The made-up `user_demo_…` IDs and `.env.example`'s
 * `user_replace_me` contain more underscores, so neither can pass.
 */
const CLERK_USER_ID = /^user_[A-Za-z0-9]+$/;

const seedEnvSchema = z.object({
  DATABASE_URL_UNPOOLED: z.string().min(1),
  SEED_USER_ID: z.string().regex(CLERK_USER_ID),
});

async function main(): Promise<void> {
  // Variables already set in the environment win over .env, as with Prisma.
  await import("dotenv/config");

  const env = seedEnvSchema.safeParse(process.env);
  if (!env.success) {
    // Name the variables only: one is a database URL with a password.
    const names = [
      ...new Set(env.error.issues.map((issue) => String(issue.path[0]))),
    ];
    console.error(
      `db:seed: ${names.join(" and ")} is missing or invalid. Set it in .env ` +
        "(see .env.example). SEED_USER_ID is your own Clerk user ID, from " +
        "Clerk Dashboard > Users.",
    );
    process.exitCode = 1;
    return;
  }

  const db = new PrismaClient({
    adapter: new PrismaPg({
      connectionString: env.data.DATABASE_URL_UNPOOLED,
    }),
  });
  try {
    const summary = await seedDemoEvent(db, {
      userId: env.data.SEED_USER_ID,
      now: new Date(),
    });
    console.log(
      `Seeded "${EVENT.name}": ${summary.teams} teams, ${summary.judges} ` +
        `judges, ${summary.assignments} assignments ` +
        `(${summary.submitted} submitted).\n` +
        `Signed in as SEED_USER_ID, open /events/${summary.eventId}/manage`,
    );
  } finally {
    await db.$disconnect();
  }
}

// True only when Node starts this file, not when a test imports it.
if (import.meta.main) {
  await main();
}
