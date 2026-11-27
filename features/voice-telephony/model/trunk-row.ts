import type { CompanySummary } from "@/shared/api/generated/models";

import type { SipTrunkRead } from "./types";

export interface TrunkRow {
  id: string;
  name: string;
  provider: string;
  kind: string;
  ownership: string;
  /** The owning company; null = an organization line every company dials from. */
  company: CompanySummary | null;
  address: string;
  numbersCount: number;
}

export function mapApiTrunkToRow(t: SipTrunkRead): TrunkRow {
  const numbers = t.numbers as unknown;
  const count = Array.isArray(numbers) ? numbers.length : 0;
  return {
    id: t.uuid,
    name: t.name ?? "Unnamed trunk",
    provider: t.provider,
    kind: t.kind,
    ownership: t.ownership,
    address: t.address ?? "—",
    numbersCount: count,
    company: t.company ?? null,
  };
}
