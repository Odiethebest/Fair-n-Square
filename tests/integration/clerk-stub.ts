/**
 * Stands in for Clerk's session. Only identity is stubbed: authorization still
 * runs through requireEventRole and the database.
 */
let currentUserId: string | null = null;

export function signInAs(userId: string): void {
  currentUserId = userId;
}

export function signOut(): void {
  currentUserId = null;
}

export async function protect(): Promise<{ userId: string }> {
  if (currentUserId === null) {
    throw new Error("test stub: signed out");
  }
  return { userId: currentUserId };
}
