import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("fuel-cards");

export const fuelCardKeys = {
  ...base,
  /**
   * Assignment history. One endpoint answers it from either end — a card's
   * holders, or the cards a driver or truck has held — so the direction is
   * part of the key.
   */
  assignments: (scopeKey: QueryScope, by: "card" | "driver" | "truck", uuid: string) =>
    base.sub(scopeKey, "assignments", by, uuid),
  remote: (scopeKey: QueryScope, network: string) => base.sub(scopeKey, "remote", network),
};
