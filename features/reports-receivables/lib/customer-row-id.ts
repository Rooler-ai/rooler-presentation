import type { CompanySummary } from "@/shared/api/generated/models";

/**
 * A customer row's grid id in the aging / invoice-summary matrices. Rows are
 * per (company, customer): brokers belong to the organization, so over several
 * companies one broker comes back once per company that invoiced it — the
 * broker alone collides. "No broker" rows fall back to their name.
 */
export const customerRowId = (row: {
  company?: Pick<CompanySummary, "uuid"> | null;
  broker_uuid?: string | null;
  broker_name: string;
}): string => `${row.company?.uuid ?? ""}:${row.broker_uuid ?? row.broker_name}`;
