import type { SmsCategoryCard } from "@/shared/api/generated/models";

/**
 * The record keys its categories by FMCSA's names (`hos_driv`), the outlook
 * by the Safety API's short keys (`HOS`). A record card carries the short key
 * as `code`; Crash Indicator, which FMCSA publishes no measure for, carries none.
 */
const RECORD_KEY_TO_BASIC: Record<string, string> = {
  unsafe_driv: "UD",
  crash_ind: "CI",
  hos_driv: "HOS",
  veh_maint: "VM",
  contr_subst: "CS",
  driv_fit: "DF",
  hm_compl: "HM",
};

/** The outlook's key for a record category; the record's own key when neither maps. */
export const basicKeyOf = (card: Pick<SmsCategoryCard, "key" | "code">): string =>
  card.code ?? RECORD_KEY_TO_BASIC[card.key] ?? card.key;
