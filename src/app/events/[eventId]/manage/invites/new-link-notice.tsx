"use client";

import { useId, useRef, useState, useSyncExternalStore } from "react";

const noSubscription = () => () => {};

/**
 * The page's origin in the browser. The server snapshot is empty, so the
 * server render and hydration agree, and the browser then fills it in.
 */
function useOrigin(): string {
  return useSyncExternalStore(
    noSubscription,
    () => window.location.origin,
    () => "",
  );
}

/**
 * A link just created, with a Copy button. The server keeps only the token's
 * hash, so this is the only time the organizer sees it.
 */
export function NewLinkNotice({
  heading,
  joinPath,
}: {
  heading: string;
  joinPath: string;
}) {
  const url = `${useOrigin()}${joinPath}`;
  const [copy, setCopy] = useState<"idle" | "copied" | "failed">("idle");
  const inputRef = useRef<HTMLInputElement>(null);
  const inputId = useId();

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      setCopy("copied");
    } catch {
      inputRef.current?.select();
      setCopy("failed");
    }
  }

  return (
    <div
      role="status"
      className="mt-3 rounded-md border border-emerald-300 bg-emerald-50 p-3 dark:border-emerald-800 dark:bg-emerald-950"
    >
      <p className="text-sm font-medium break-words">{heading}</p>
      <p className="mt-1 text-sm text-zinc-700 dark:text-zinc-300">
        Copy this link now. It won&apos;t be shown again.
      </p>
      <label htmlFor={inputId} className="sr-only">
        {heading}
      </label>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        <input
          id={inputId}
          ref={inputRef}
          readOnly
          value={url}
          onFocus={(event) => event.currentTarget.select()}
          className="w-full min-w-0 rounded-md border border-zinc-300 bg-white px-3 py-2 font-mono text-sm dark:border-zinc-700 dark:bg-zinc-900"
        />
        <button
          type="button"
          onClick={copyLink}
          className="shrink-0 rounded-md bg-zinc-900 px-4 py-2 text-base font-medium text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
        >
          {copy === "copied" ? "Copied" : "Copy"}
        </button>
      </div>
      {copy === "failed" && (
        <p className="mt-1 text-sm text-red-700 dark:text-red-400">
          Couldn&apos;t copy. The link is selected: copy it yourself.
        </p>
      )}
    </div>
  );
}
