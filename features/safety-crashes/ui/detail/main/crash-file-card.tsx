"use client";

import { useMemo } from "react";

import {
  SafetyMainPanel,
  SafetyPanelEmpty,
  SafetyPanelLinesSkeleton,
  companyHref,
  safetyPanelButtonClass,
} from "@/entities/safety";
import { cn } from "@/shared/lib/cn";
import { ScopedLink } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";

import { useCrashFileQuery } from "../../../hooks/use-crash-queries";
import { crashMatterRows } from "../../../lib/crash-main";

/**
 * The Crash file card on Main (FRONTEND-322 #2): each matter of the crash's
 * file — its number (to the claim or the dispute), title, amount and stage —
 * and "Open the crash file" at the foot. The file is `GET /crashes/{uuid}/file`,
 * the same fetch as the rail's file owner and the file page.
 */
export function CrashFileCard({ crashUuid, fileHref }: { crashUuid: string; fileHref: string }) {
  const file = useCrashFileQuery(crashUuid);
  const rows = useMemo(() => crashMatterRows(file.data?.matters ?? []), [file.data]);

  return (
    <SafetyMainPanel
      name="safety-crash-file"
      title="Crash file"
      footer={
        <Button asChild variant="outline" className={safetyPanelButtonClass}>
          <ScopedLink href={fileHref}>Open the crash file</ScopedLink>
        </Button>
      }
    >
      {file.isPending ? (
        <SafetyPanelLinesSkeleton />
      ) : file.isError ? (
        <SafetyPanelEmpty>Couldn’t load the crash file.</SafetyPanelEmpty>
      ) : rows.length === 0 ? (
        <SafetyPanelEmpty>No matters in the crash file yet.</SafetyPanelEmpty>
      ) : (
        <ul className="flex flex-col divide-y divide-line">
          {rows.map((row) => (
            <li key={row.key} className="flex min-w-0 items-start gap-3 py-2 first:pt-0 last:pb-0">
              <div className="flex min-w-0 flex-1 flex-col">
                <span className="flex min-w-0 flex-wrap items-baseline gap-x-2 text-sm/5 font-medium">
                  {row.number ? (
                    <ScopedLink
                      href={companyHref(row.href)}
                      className="font-semibold text-primary underline underline-offset-2 hover:no-underline"
                    >
                      {row.number}
                    </ScopedLink>
                  ) : null}
                  <span className="min-w-0 truncate text-label">{row.title}</span>
                </span>
                {row.stage ? (
                  <span
                    className={cn(
                      "text-xs/4 font-medium",
                      row.closed ? "text-label-tertiary" : "text-label-secondary",
                    )}
                  >
                    {row.stage}
                  </span>
                ) : null}
              </div>
              <span className="shrink-0 text-sm/5 font-semibold text-label">{row.amount}</span>
            </li>
          ))}
        </ul>
      )}
    </SafetyMainPanel>
  );
}
