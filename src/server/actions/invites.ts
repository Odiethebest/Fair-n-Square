"use server";

import type {
  AddTeamState,
  CreateInviteState,
  RevokeInviteState,
} from "@/server/validation/invite-forms";

// RED stub (#42): replaced in the GREEN commit.
export async function addTeam(
  _prevState: AddTeamState,
  _formData: FormData,
): Promise<AddTeamState> {
  return { errors: [] };
}

// RED stub (#42): replaced in the GREEN commit.
export async function createInvite(
  _prevState: CreateInviteState,
  _formData: FormData,
): Promise<CreateInviteState> {
  return { errors: [] };
}

// RED stub (#42): replaced in the GREEN commit.
export async function revokeInvite(
  _prevState: RevokeInviteState,
  _formData: FormData,
): Promise<RevokeInviteState> {
  return { errors: [] };
}
