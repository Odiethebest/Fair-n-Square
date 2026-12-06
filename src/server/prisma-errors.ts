import { Prisma } from "@/generated/prisma";

/**
 * True when a write broke a unique constraint (Prisma's P2002), as when two
 * requests insert the same row at once.
 */
export function isUniqueViolation(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}
