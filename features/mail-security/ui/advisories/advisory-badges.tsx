import type { ReactNode } from "react";

import {
  MAIL_SECURITY_ADVISORY_SCOPE_LABELS,
  mailSecurityAdvisoryStatusLabel,
  mailSecurityAttackVectorLabel,
  mailSecuritySeverityLabel,
} from "@/entities/mail-security";
import { cn } from "@/shared/lib/cn";

const pillClass =
  "inline-flex h-6 items-center gap-1.5 rounded-full px-2 text-xs leading-5 font-medium whitespace-nowrap";

/** Severity tones, token colours only (yellow text is unreadable on white — label text on a wash). */
const LOW_TONE = { pill: "bg-surface-secondary text-label-secondary", dot: "bg-label-tertiary" };
const SEVERITY_CLASS: Record<string, { pill: string; dot: string } | undefined> = {
  low: LOW_TONE,
  medium: { pill: "bg-accent-yellow/15 text-label", dot: "bg-accent-yellow" },
  high: { pill: "bg-accent-orange/10 text-accent-orange", dot: "bg-accent-orange" },
  critical: { pill: "bg-accent-red/10 text-accent-red", dot: "bg-accent-red" },
};

export function AdvisorySeverityBadge({ severity }: { severity: string }) {
  const tone = SEVERITY_CLASS[severity] ?? LOW_TONE;
  return (
    <span className={cn(pillClass, tone.pill)}>
      <span aria-hidden className={cn("size-1.5 shrink-0 rounded-full", tone.dot)} />
      {mailSecuritySeverityLabel(severity)}
    </span>
  );
}

/** Grey chip: attack vector, scope, status. */
export function AdvisoryChip({ children }: { children: ReactNode }) {
  return (
    <span className={cn(pillClass, "bg-surface-secondary text-label-secondary")}>{children}</span>
  );
}

export const AdvisoryVectorChip = ({ vector }: { vector: string }) => (
  <AdvisoryChip>{mailSecurityAttackVectorLabel(vector)}</AdvisoryChip>
);

export const advisoryScopeLabel = (scope: string): string =>
  scope in MAIL_SECURITY_ADVISORY_SCOPE_LABELS
    ? MAIL_SECURITY_ADVISORY_SCOPE_LABELS[scope as keyof typeof MAIL_SECURITY_ADVISORY_SCOPE_LABELS]
    : scope;

const STATUS_CLASS: Record<string, string> = {
  draft: "bg-surface-secondary text-label-secondary",
  published: "bg-accent-green/10 text-accent-green",
  withdrawn: "bg-accent-red/10 text-accent-red",
};

export function AdvisoryStatusChip({ status }: { status: string }) {
  return (
    <span className={cn(pillClass, STATUS_CLASS[status] ?? STATUS_CLASS.draft)}>
      {mailSecurityAdvisoryStatusLabel(status)}
    </span>
  );
}
