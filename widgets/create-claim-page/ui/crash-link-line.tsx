"use client";

import { formatCrashDay, useCrashDetailQuery } from "@/features/safety-crashes";

/**
 * "Linked to crash …" under the tab switcher when the page was opened from a
 * crash (`?crash=`, "Open a claim"). The crash is named by its report number,
 * else its date — only for a member who may read crashes; anyone else gets the
 * line without the name. Both Auto and Manual Create send `crash_uuid`.
 */
export function CrashLinkLine({ crashUuid }: { crashUuid: string }) {
  const { data: crash } = useCrashDetailQuery(crashUuid);
  const name = crash
    ? (crash.report_number ?? crash.police_report_number ?? formatCrashDay(crash.occurred_on))
    : null;

  return (
    <p className="text-[13px]/5 text-label-secondary">
      {`Linked to crash${name ? ` ${name}` : ""}`}
    </p>
  );
}
