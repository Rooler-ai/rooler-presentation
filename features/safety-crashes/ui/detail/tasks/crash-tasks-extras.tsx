"use client";

import { useState } from "react";

import { companyHref } from "@/entities/safety";
import type { CrashDetail } from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { HoverPrefetchLink, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconArrowNarrowRight } from "@/shared/ui/icons";

import { useCrashFileQuery, useCrashTasksQuery } from "../../../hooks/use-crash-queries";
import { useMakeCrashCheckTaskMutation } from "../../../hooks/use-crash-task-mutation";

/** Words compared without case or extra spaces: a card titled with the check's text owns it. */
const norm = (text: string) => text.trim().replace(/\s+/g, " ").toLowerCase();

const ROW = "flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2.5";

/**
 * Above the crash's task board on the Tasks tab (the board, FRONTEND-322 #10):
 * - "Rooler checks nobody owns yet" — the crash file's checks (`GET
 *   /crashes/{uuid}/file` → `checks`) that ask for something (`warn` /
 *   `suggest`) and have no card of their words linked to the crash yet, each
 *   with "Make it a task" (`task:create`): a card in the crash's company,
 *   linked to the crash.
 * - "Claims' tasks" — a link to each of the crash's claims' Tasks tab.
 * Renders nothing when neither has a row (no file, no open check, no claim).
 */
export function CrashTasksExtras({ crash }: { crash: CrashDetail }) {
  const canCreateTask = useCan(PERMISSIONS.TASK_CREATE);
  const file = useCrashFileQuery(crash.uuid);
  const tasks = useCrashTasksQuery(crash.uuid);
  const makeTask = useMakeCrashCheckTaskMutation(crash.uuid, crash.company.uuid);
  // The check whose card is being made (one at a time).
  const [making, setMaking] = useState<string | null>(null);

  // A long check's card keeps the whole sentence as its description.
  const owned = new Set(
    (tasks.data ?? []).flatMap((task) => [norm(task.title), norm(task.description ?? "")]),
  );
  // Wait for the cards before offering a check, so one that has a card never flashes in.
  const checks = tasks.isPending
    ? []
    : (file.data?.checks ?? []).filter(
        (check) => check.level !== "ok" && check.text.trim() && !owned.has(norm(check.text)),
      );
  const claims = (crash.claims ?? []).filter((ref) => ref.matter !== "dispute" && ref.link);

  if (checks.length === 0 && claims.length === 0) return null;

  const make = (key: string, text: string) => {
    setMaking(key);
    makeTask.mutate(text.trim(), {
      onSuccess: () => showSuccessToast("Added to the task board"),
      // The MutationCache reports the failure; this only picks the toast.
      onError: (error) => showApiErrorToast(error, "Couldn't make it a task."),
      onSettled: () => setMaking(null),
    });
  };

  return (
    <div className="flex flex-col gap-4 bg-surface p-4">
      {checks.length > 0 ? (
        <section className="flex flex-col gap-2" aria-labelledby="crash-unowned-checks">
          <h2 id="crash-unowned-checks" className="text-lg/6.5 font-medium text-label">
            Rooler checks nobody owns yet
          </h2>
          <ul className="flex flex-col gap-1.5">
            {checks.map((check) => (
              <li key={check.key} className={ROW}>
                <p className="min-w-0 text-sm/5 font-medium text-label-secondary">{check.text}</p>
                {canCreateTask ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="h-8 shrink-0 gap-1.5 rounded-[10px] border-line px-3 shadow-none"
                    disabled={making !== null}
                    onClick={() => make(check.key, check.text)}
                  >
                    {making === check.key ? <Spinner className="size-4" /> : null}
                    Make it a task
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {claims.length > 0 ? (
        <section className="flex flex-col gap-2" aria-labelledby="crash-claim-tasks">
          <h2 id="crash-claim-tasks" className="text-lg/6.5 font-medium text-label">
            Claims’ tasks
          </h2>
          <ul className="flex flex-col gap-1.5">
            {claims.map((claim) => (
              <li key={claim.uuid}>
                <HoverPrefetchLink
                  href={`${companyHref(claim.link as string)}?tab=tasks`}
                  className={`${ROW} text-sm/5 font-medium text-label hover:bg-surface-secondary`}
                >
                  <span className="min-w-0 truncate">
                    {[claim.claim_number, claim.kind_label].filter(Boolean).join(" · ") || "Claim"}
                  </span>
                  <span className="flex shrink-0 items-center gap-1 text-primary">
                    Open its tasks
                    <IconArrowNarrowRight className="size-4" aria-hidden />
                  </span>
                </HoverPrefetchLink>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
