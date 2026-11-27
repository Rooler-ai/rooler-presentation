import type { CompanySummary } from "@/shared/api/generated/models";

import type { PhoneNumberRead } from "./types";

export interface PhoneNumberRow {
  id: string;
  name: string;
  e164: string;
  provider: string;
  ownership: string;
  /** The owning company; null = an organization line every company dials from. */
  company: CompanySummary | null;
  direction: string;
  isDefault: boolean;
}

export function mapApiPhoneNumberToRow(p: PhoneNumberRead): PhoneNumberRow {
  return {
    id: p.uuid,
    name: p.name ?? p.e164 ?? "—",
    e164: p.e164 ?? "—",
    provider: p.provider,
    ownership: p.ownership ?? "—",
    direction: p.direction_capability ?? "—",
    isDefault: p.is_default ?? false,
    company: p.company ?? null,
  };
}
