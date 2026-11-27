/**
 * EDI TanStack Query key factories — public contract of the feature.
 * One scope per sub-resource so a tender realtime invalidation never touches
 * the ledger cache, and vice versa.
 */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

export const ediStatusKeys = createQueryKeys("edi-status");
export const ediAccountKeys = createQueryKeys("edi-account");
export const ediSetupRequestsKeys = createQueryKeys("edi-setup-requests");
export const ediTendersKeys = createQueryKeys("edi-tenders");
export const ediPartnersKeys = createQueryKeys("edi-partners");
export const ediTransactionsKeys = createQueryKeys("edi-transactions");

const loadBase = createQueryKeys("edi-load");

/** Load-scoped sub-resources: status options, timeline — keyed by `loadUuid`. */
export const ediLoadKeys = {
  ...loadBase,
  statusOptions: (scopeKey: QueryScope, loadUuid: string) =>
    loadBase.sub(scopeKey, "status-options", loadUuid),
  timeline: (scopeKey: QueryScope, loadUuid: string) =>
    loadBase.sub(scopeKey, "timeline", loadUuid),
};
