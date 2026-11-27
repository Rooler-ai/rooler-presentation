/**
 * FMCSA public carrier lookup — thin wrappers over the generated `carriers`
 * client (`/api/v1/safety/...`). No UI, no toasts: the hooks decide what the
 * user sees. Field meanings and display rules live in the backend handoff
 * `docs/api-changes-fmcsa-carriers-2026-10.md`.
 */

import {
  carriersCreateCarrierWatch,
  carriersDeleteCarrierWatch,
  carriersGetCarrierActivity,
  carriersGetCarrierAssociations,
  carriersGetCarrierAuthorityHistory,
  carriersGetCarrierChanges,
  carriersGetCarrierCrashes,
  carriersGetCarrierEquipment,
  carriersGetCarrierEquipmentUnit,
  carriersGetCarrierInspectionMap,
  carriersGetCarrierInspections,
  carriersGetCarrierInsurance,
  carriersGetCarrierMcs150Signals,
  carriersGetCarrierProcessAgents,
  carriersGetCarrierProfile,
  carriersGetCarrierReport,
  carriersGetCarrierRiskFactors,
  carriersGetCarrierSafety,
  carriersGetCarrierShippers,
  carriersGetCarrierSms,
  carriersGetCarrierViolationCategories,
  carriersGetFmcsaSyncStatus,
  carriersGetMyCarrierProfile,
  carriersListCarrierWatches,
  carriersSearchCarriers,
  carriersUpdateCarrierWatch,
} from "@/shared/api/generated/carriers/carriers";

export const carrierSafetyApi = {
  // §1 / §2
  search: carriersSearchCarriers,
  getMine: carriersGetMyCarrierProfile,
  getProfile: carriersGetCarrierProfile,
  // §3 – §11
  getSafety: carriersGetCarrierSafety,
  getAuthorityHistory: carriersGetCarrierAuthorityHistory,
  getInsurance: carriersGetCarrierInsurance,
  getProcessAgents: carriersGetCarrierProcessAgents,
  getInspections: carriersGetCarrierInspections,
  getCrashes: carriersGetCarrierCrashes,
  getEquipment: carriersGetCarrierEquipment,
  getEquipmentUnit: carriersGetCarrierEquipmentUnit,
  getSms: carriersGetCarrierSms,
  getAssociations: carriersGetCarrierAssociations,
  // §12 — watchlist, change log, archive status
  listWatches: carriersListCarrierWatches,
  createWatch: carriersCreateCarrierWatch,
  updateWatch: carriersUpdateCarrierWatch,
  deleteWatch: carriersDeleteCarrierWatch,
  getChanges: carriersGetCarrierChanges,
  getSyncStatus: carriersGetFmcsaSyncStatus,
  // §14 – §20
  getViolationCategories: carriersGetCarrierViolationCategories,
  getRiskFactors: carriersGetCarrierRiskFactors,
  getActivity: carriersGetCarrierActivity,
  getMcs150Signals: carriersGetCarrierMcs150Signals,
  getInspectionMap: carriersGetCarrierInspectionMap,
  getShippers: carriersGetCarrierShippers,
  /** §20 — the generated call already asks for `responseType: "blob"`. */
  getReportPdf: (dotNumber: string) => carriersGetCarrierReport(dotNumber),
};
