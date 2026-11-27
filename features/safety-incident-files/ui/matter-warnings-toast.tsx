"use client";

import { toast } from "sonner";

import type { MatterCreatedWarning } from "@/shared/api/generated/models";
import { ScopedLink } from "@/shared/ui";
import { IconAlertTriangle } from "@/shared/ui/icons";

/** Long enough to read the sentence and press the link. */
const DURATION_MS = 15_000;

/**
 * After "Add the matter": each `MatterCreatedRead.warnings` item (handoff 32
 * §11 — so far only `crash_no_injuries`) as its own warning toast, the
 * backend's sentence as sent, with "Correct the crash" to the crash page
 * (`crash_uuid`, else the file's crash). The crash's Edit opens from its page;
 * there is no URL that opens it directly. Returns how many it showed.
 */
export function showMatterWarnings(
  warnings: readonly MatterCreatedWarning[] | null | undefined,
  fallbackCrashUuid: string | null = null,
): number {
  const list = (warnings ?? []).filter((warning) => warning.message);
  for (const warning of list) {
    const crashUuid = warning.crash_uuid || fallbackCrashUuid;
    toast.custom(
      (id) => (
        <div
          role="status"
          className="w-[356px] max-w-full rounded-md border border-line bg-surface px-4 py-3 text-sm text-label shadow-lg"
        >
          <p className="flex items-start gap-2 font-medium">
            <IconAlertTriangle
              className="mt-0.5 size-4 shrink-0 text-accent-orange"
              aria-hidden="true"
            />
            {warning.message}
          </p>
          {crashUuid ? (
            <ScopedLink
              href={`/safety/crashes/${crashUuid}`}
              onClick={() => toast.dismiss(id)}
              className="mt-2 inline-block pl-6 font-medium text-primary hover:underline"
            >
              Correct the crash
            </ScopedLink>
          ) : null}
        </div>
      ),
      { duration: DURATION_MS },
    );
  }
  return list.length;
}
