import type { ReactNode } from "react";

import type { DriverCheck } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { IconAlertTriangle, IconCheckCircle, IconInfoCircle } from "@/shared/ui/icons";

import { driverCheckView } from "../../model/document-read";

/**
 * What a read says about the driver (`driver_check`). "differs" is a red box
 * the person can't miss — the document may be another driver's; "matches" and
 * "unknown" are one quiet line each.
 */
export function DriverCheckNotice({ check, noun }: { check: DriverCheck; noun: string }) {
  const view = driverCheckView(check, noun);
  if (view.tone === "differs") {
    return (
      <div
        role="alert"
        className="flex items-start gap-2 rounded-xl border border-accent-red/40 bg-accent-red/10 px-3 py-2"
      >
        <IconAlertTriangle className="mt-0.5 size-5 shrink-0 text-accent-red" aria-hidden />
        <div className="flex min-w-0 flex-col gap-0.5">
          <p className="text-sm/5 font-semibold text-accent-red">{view.title}</p>
          {view.detail ? <p className="text-[13px]/5 text-label">{view.detail}</p> : null}
          {view.onDocument ? (
            <p className="text-[13px]/5 text-label-secondary">{view.onDocument}</p>
          ) : null}
        </div>
      </div>
    );
  }
  const match = view.tone === "match";
  const Icon = match ? IconCheckCircle : IconInfoCircle;
  return (
    <div className="flex items-start gap-2">
      <Icon
        className={cn(
          "mt-0.5 size-4 shrink-0",
          match ? "text-accent-green" : "text-label-tertiary",
        )}
        aria-hidden
      />
      <p className="text-[13px]/5 text-label-secondary">
        <span className="font-medium text-label">{view.title}</span>
        {view.detail ? ` ${view.detail}` : null}
        {view.onDocument ? ` ${view.onDocument}.` : null}
      </p>
    </div>
  );
}

/** The read's `warnings[]` as an orange "Check these" list. */
export function DocumentReadWarnings({
  warnings,
}: {
  warnings: readonly string[] | null | undefined;
}) {
  if (!warnings || warnings.length === 0) return null;
  return (
    <div className="flex flex-col gap-1 rounded-xl border border-accent-orange/40 bg-accent-orange/10 px-3 py-2">
      <p className="flex items-center gap-1.5 text-[13px]/5 font-semibold text-accent-orange">
        <IconAlertTriangle className="size-4" aria-hidden />
        Check these
      </p>
      <ul className="flex list-disc flex-col gap-0.5 pl-5 text-[13px]/5 text-label">
        {warnings.map((line, index) => (
          <li key={`${line}-${index}`}>{line}</li>
        ))}
      </ul>
    </div>
  );
}

/**
 * The frame a read's outcome sits in under the read box: the driver check,
 * the warnings, then the slice's own lines (Rooler's seriousness call, what
 * the MVR shows) — and a reminder that nothing is saved until the form is.
 */
export function DocumentReadResult({
  check,
  noun,
  warnings,
  summary,
  children,
}: {
  check: DriverCheck;
  noun: string;
  warnings: readonly string[] | null | undefined;
  /** "Filled 9 fields from the ticket." */
  summary: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <DriverCheckNotice check={check} noun={noun} />
      <DocumentReadWarnings warnings={warnings} />
      {children}
      <p className="text-[13px]/5 text-label-secondary">
        {summary} Check every field against the {noun}: nothing is saved until you save.
      </p>
    </div>
  );
}
