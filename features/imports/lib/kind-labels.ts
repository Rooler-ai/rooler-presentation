import type { ImportKind } from "@/shared/api/generated/models";

/** Human labels per import kind — wizard titles, run-history rows, rule forms. */
export const KIND_LABELS: Record<ImportKind, string> = {
  fuel: "fuel transactions",
  toll: "toll transactions",
  fuel_card: "fuel cards",
  // BAC-321 — fuel-station imports; the wizard itself is kind-agnostic.
  fuel_stop: "fuel stops",
  truck: "trucks",
  trailer: "trailers",
  broker: "brokers",
};
