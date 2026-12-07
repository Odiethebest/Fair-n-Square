"use server";

import type { UpdateTeamDetailsState } from "@/server/validation/team-details-form";

// RED stub (#47): replaced in the GREEN commit. No role check, saves nothing.
export async function updateTeamDetails(
  _prevState: UpdateTeamDetailsState,
  formData: FormData,
): Promise<UpdateTeamDetailsState> {
  void formData;
  return { errors: [] };
}
