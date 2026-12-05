import type { StatusErrorCode } from "@/domain/event-status";

export type ChangeEventStatusErrorCode =
  StatusErrorCode | "invalid_request" | "status_changed";

export type ChangeEventStatusError = {
  code: ChangeEventStatusErrorCode;
  path: (string | number)[];
};

/** What the change-status action returns to the manage page after a failure. */
export type ChangeEventStatusState = { errors: ChangeEventStatusError[] };
