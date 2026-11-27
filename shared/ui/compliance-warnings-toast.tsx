"use client";

import { toast } from "sonner";
import { TriangleAlert } from "lucide-react";

import {
  complianceWarningLine,
  complianceWarningsOf,
  type ComplianceWarning,
} from "@/shared/lib/compliance-warnings";
import { readScopeKeyFromLocation } from "@/shared/tenancy";
import { ScopedLink } from "@/shared/ui";

/** Long enough to read a few lines and click the link. */
const DURATION_MS = 12_000;

/**
 * After a dispatch mutation succeeds: if its response carried
 * `X-Compliance-Warnings` (captured by the axios interceptor against the body),
 * a warning toast lists each driver / unit with what would have blocked it and
 * links to Safety › Compliance. No warnings → nothing. Call it from `onSuccess`
 * with the mutation's data (or with parsed warnings). Returns whether it showed.
 */
export function showComplianceWarnings(
  dataOrWarnings: unknown,
  // Outside React: the link needs an organization in the URL (`ScopedLink` adds it).
  scopeKey: string | null = readScopeKeyFromLocation(),
): boolean {
  const warnings: ComplianceWarning[] = Array.isArray(dataOrWarnings)
    ? (dataOrWarnings as ComplianceWarning[])
    : complianceWarningsOf(dataOrWarnings);
  if (warnings.length === 0) return false;

  toast.custom(
    (id) => (
      <div
        role="status"
        className="w-[356px] max-w-full rounded-md border border-amber-500/50 bg-background px-4 py-3 text-sm text-amber-600 shadow-lg"
      >
        <p className="flex items-start gap-2 font-medium">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 opacity-70" aria-hidden="true" />
          Saved, but compliance would block it
        </p>
        <ul className="mt-1.5 flex flex-col gap-1 pl-6 text-label">
          {warnings.map((warning, index) => (
            <li key={`${warning.subject}-${warning.label}-${index}`}>
              {complianceWarningLine(warning)}
            </li>
          ))}
        </ul>
        {scopeKey ? (
          <ScopedLink
            href={`/safety/compliance`}
            onClick={() => toast.dismiss(id)}
            className="mt-2 inline-block pl-6 font-medium underline underline-offset-2"
          >
            Open compliance
          </ScopedLink>
        ) : null}
      </div>
    ),
    { duration: DURATION_MS },
  );
  return true;
}
