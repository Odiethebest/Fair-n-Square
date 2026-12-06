"use server";

import type { SubmitScoresState } from "@/server/validation/score-form";

/** Stub for the [RED] commit (#57). */
export async function submitScores(
  _prevState: SubmitScoresState,
  formData: FormData,
): Promise<SubmitScoresState> {
  void formData;
  return { errors: [] };
}
