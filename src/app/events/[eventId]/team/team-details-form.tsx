"use client";

import { useActionState, useId, useState, type ChangeEvent } from "react";
import {
  MAX_DEMO_URL_LENGTH,
  MAX_DESCRIPTION_LENGTH,
  MAX_TABLE_NUMBER_LENGTH,
} from "@/domain/team-details";
import { updateTeamDetails } from "@/server/actions/team";
import type {
  EnteredTeamDetails,
  UpdateTeamDetailsErrorCode,
  UpdateTeamDetailsState,
} from "@/server/validation/team-details-form";

const ERROR_MESSAGES: Record<UpdateTeamDetailsErrorCode, string> = {
  invalid_request: "The form couldn't be read. Reload the page and try again.",
  details_locked:
    "Judging has closed, so project details can no longer be changed.",
  description_too_long: `Keep the description to ${MAX_DESCRIPTION_LENGTH} characters or fewer.`,
  table_number_too_long: `Keep the table number to ${MAX_TABLE_NUMBER_LENGTH} characters or fewer.`,
  demo_url_too_long: `Keep the demo URL to ${MAX_DEMO_URL_LENGTH} characters or fewer.`,
  demo_url_invalid:
    "Enter a full web address, starting with https:// or http://.",
  demo_url_not_http: "The demo URL must start with https:// or http://.",
  demo_url_has_credentials:
    "Remove the user name or password from the demo URL.",
};

const INITIAL_STATE: UpdateTeamDetailsState = { errors: [] };

const inputClass =
  "w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-base disabled:bg-zinc-100 disabled:text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:disabled:bg-zinc-800 aria-[invalid=true]:border-red-600 dark:aria-[invalid=true]:border-red-400";
const errorClass = "mt-1 text-sm text-red-700 dark:text-red-400";

type Field = keyof EnteredTeamDetails;

type Props = {
  eventId: string;
  saved: EnteredTeamDetails;
};

export function TeamDetailsForm({ eventId, saved }: Props) {
  const [state, formAction, pending] = useActionState(
    updateTeamDetails,
    INITIAL_STATE,
  );
  // Starts from what was entered (after a full-page POST) or what's saved.
  const [values, setValues] = useState<EnteredTeamDetails>(
    () => state.entered ?? saved,
  );
  const id = useId();

  // Each failed save carries what the server received; adopt it so the
  // fields show exactly what was checked.
  const [adoptedState, setAdoptedState] = useState(state);
  if (state !== adoptedState) {
    setAdoptedState(state);
    if (state.entered) {
      setValues(state.entered);
    }
  }

  // Hide the last result while the next save is in flight, so it is
  // announced again when the new one arrives.
  const errors = pending ? [] : state.errors;
  const formErrors = errors
    .filter((e) => e.path.length === 0)
    .map((e) => ERROR_MESSAGES[e.code]);
  const fieldErrorCount = errors.length - formErrors.length;
  const showSaved = !pending && state.saved === true;

  function fieldErrors(field: Field): string[] {
    return errors
      .filter((e) => e.path.length === 1 && e.path[0] === field)
      .map((e) => ERROR_MESSAGES[e.code]);
  }

  function fieldProps(field: Field) {
    const messages = fieldErrors(field);
    return {
      id: `${id}-${field}`,
      name: field,
      disabled: pending,
      value: values[field],
      onChange: (
        event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
      ) => {
        const text = event.target.value;
        setValues((current) => ({ ...current, [field]: text }));
      },
      "aria-invalid": messages.length > 0,
      "aria-describedby":
        messages.length > 0 ? `${id}-${field}-error` : undefined,
      className: `mt-1 ${inputClass}`,
    };
  }

  function errorText(field: Field) {
    const messages = fieldErrors(field);
    return messages.length > 0 ? (
      <p id={`${id}-${field}-error`} className={errorClass}>
        {messages.join(" ")}
      </p>
    ) : null;
  }

  return (
    <form action={formAction} noValidate className="mt-2 space-y-5">
      <input type="hidden" name="eventId" value={eventId} />

      <div role="alert" aria-live="assertive">
        {(formErrors.length > 0 || fieldErrorCount > 0) && (
          <div className="rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-800 dark:bg-red-950 dark:text-red-300">
            {formErrors.map((message) => (
              <p key={message}>{message}</p>
            ))}
            {fieldErrorCount > 0 && (
              <p>Fix the highlighted fields and save again.</p>
            )}
          </div>
        )}
      </div>
      <div role="status" aria-live="polite">
        {showSaved && (
          <p className="rounded-md border border-green-300 bg-green-50 px-3 py-2 text-sm text-green-800 dark:border-green-800 dark:bg-green-950 dark:text-green-300">
            Project details saved.
          </p>
        )}
      </div>

      <div>
        <label htmlFor={`${id}-tableNumber`} className="block font-medium">
          Table{" "}
          <span className="text-sm font-normal text-zinc-500 dark:text-zinc-400">
            (optional)
          </span>
        </label>
        <input
          type="text"
          maxLength={MAX_TABLE_NUMBER_LENGTH}
          {...fieldProps("tableNumber")}
        />
        {errorText("tableNumber")}
      </div>

      <div>
        <label htmlFor={`${id}-description`} className="block font-medium">
          Description{" "}
          <span className="text-sm font-normal text-zinc-500 dark:text-zinc-400">
            (optional; plain text)
          </span>
        </label>
        <textarea
          rows={5}
          maxLength={MAX_DESCRIPTION_LENGTH}
          {...fieldProps("description")}
        />
        {errorText("description")}
      </div>

      <div>
        <label htmlFor={`${id}-demoUrl`} className="block font-medium">
          Demo URL{" "}
          <span className="text-sm font-normal text-zinc-500 dark:text-zinc-400">
            (optional; https:// or http://)
          </span>
        </label>
        <input
          type="url"
          inputMode="url"
          autoComplete="url"
          maxLength={MAX_DEMO_URL_LENGTH}
          {...fieldProps("demoUrl")}
        />
        {errorText("demoUrl")}
      </div>

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-md bg-zinc-900 px-4 py-3 font-medium text-white hover:bg-zinc-700 disabled:opacity-60 sm:w-auto dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
      >
        {pending ? "Saving…" : "Save details"}
      </button>
    </form>
  );
}
