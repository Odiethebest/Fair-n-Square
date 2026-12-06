"use server";

import type { AssignJudgesState } from "@/server/validation/assignment-form";

// RED stub (#43): replaced in the GREEN commit.
export async function assignJudges(
  _prevState: AssignJudgesState,
  formData: FormData,
): Promise<AssignJudgesState> {
  void formData;
  return { errors: [] };
}
