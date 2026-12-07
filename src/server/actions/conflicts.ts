"use server";

import type { ConflictFormState } from "@/server/validation/conflict-form";

/**
 * RED stub (#45): replaced in GREEN. A judge declares a conflict with one of
 * the event's teams, for themselves only.
 */
export async function declareOwnConflict(
  _prevState: ConflictFormState,
  formData: FormData,
): Promise<ConflictFormState> {
  void formData;
  return { errors: [] };
}

/**
 * RED stub (#45): replaced in GREEN. An organizer declares a conflict for
 * any judge–team pair of their event.
 */
export async function declareConflict(
  _prevState: ConflictFormState,
  formData: FormData,
): Promise<ConflictFormState> {
  void formData;
  return { errors: [] };
}

/**
 * RED stub (#45): replaced in GREEN. An organizer removes the conflict of a
 * judge–team pair of their event, whoever declared it.
 */
export async function removeConflict(
  _prevState: ConflictFormState,
  formData: FormData,
): Promise<ConflictFormState> {
  void formData;
  return { errors: [] };
}
