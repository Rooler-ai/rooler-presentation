/**
 * One TanStack hook per per-carrier read endpoint (§3 – §19). Every hook has
 * the same shape — `(dotNumber, [params,] { enabled })` — and stays idle while
 * `dotNumber` is null or `enabled` is false. Errors are not toasted: a section
 * renders `FmcsaQueryState` / `FmcsaErrorState` for them.
 */

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import type {
  CarriersGetCarrierActivityParams,
  CarriersGetCarrierChangesParams,
  CarriersGetCarrierCrashesParams,
  CarriersGetCarrierEquipmentParams,
  CarriersGetCarrierInspectionMapParams,
  CarriersGetCarrierInspectionsParams,
  CarriersGetCarrierShippersParams,
  CarriersGetCarrierViolationCategoriesParams,
} from "@/shared/api/generated/models";

import { carrierSafetyApi } from "../api/carriers";
import { carrierSafetyKeys } from "../api/query-keys";
import { carrierQueryGate, FMCSA_QUERY_DEFAULTS, type CarrierQueryOptions } from "./query-defaults";

type Dot = string | null;

/** §3 live safety (QCMobile). `503` + "not configured" when the server has no FMCSA key. */
export function useCarrierSafetyQuery(dotNumber: Dot, options: CarrierQueryOptions = {}) {
  const scopeKey = useScopeKey();
  const gate = carrierQueryGate(scopeKey, dotNumber, options);
  return useQuery({
    queryKey: carrierSafetyKeys.safety(scopeKey, gate.dot),
    queryFn: () => carrierSafetyApi.getSafety(gate.dot),
    enabled: gate.enabled,
    ...FMCSA_QUERY_DEFAULTS,
  });
}

/** §4 authority history — newest first, undated last. */
export function useCarrierAuthorityHistoryQuery(dotNumber: Dot, options: CarrierQueryOptions = {}) {
  const scopeKey = useScopeKey();
  const gate = carrierQueryGate(scopeKey, dotNumber, options);
  return useQuery({
    queryKey: carrierSafetyKeys.authorityHistory(scopeKey, gate.dot),
    queryFn: () => carrierSafetyApi.getAuthorityHistory(gate.dot),
    enabled: gate.enabled,
    ...FMCSA_QUERY_DEFAULTS,
  });
}

/** §5 insurance — current / history / rejected, plus `note` (always show it near "current"). */
export function useCarrierInsuranceQuery(dotNumber: Dot, options: CarrierQueryOptions = {}) {
  const scopeKey = useScopeKey();
  const gate = carrierQueryGate(scopeKey, dotNumber, options);
  return useQuery({
    queryKey: carrierSafetyKeys.insurance(scopeKey, gate.dot),
    queryFn: () => carrierSafetyApi.getInsurance(gate.dot),
    enabled: gate.enabled,
    ...FMCSA_QUERY_DEFAULTS,
  });
}

/** §6 process agents (BOC-3). */
export function useCarrierProcessAgentsQuery(dotNumber: Dot, options: CarrierQueryOptions = {}) {
  const scopeKey = useScopeKey();
  const gate = carrierQueryGate(scopeKey, dotNumber, options);
  return useQuery({
    queryKey: carrierSafetyKeys.processAgents(scopeKey, gate.dot),
    queryFn: () => carrierSafetyApi.getProcessAgents(gate.dot),
    enabled: gate.enabled,
    ...FMCSA_QUERY_DEFAULTS,
  });
}

/**
 * §7 inspections. `period` defaults to `current` (24 months) on the backend;
 * `counts.historical` sizes the "Historical (N)" fold, `summary` is the
 * 24-month headline whatever the filters.
 */
export function useCarrierInspectionsQuery(
  dotNumber: Dot,
  params: CarriersGetCarrierInspectionsParams = {},
  options: CarrierQueryOptions = {},
) {
  const scopeKey = useScopeKey();
  const gate = carrierQueryGate(scopeKey, dotNumber, options);
  return useQuery({
    queryKey: carrierSafetyKeys.inspections(scopeKey, gate.dot, params),
    queryFn: () => carrierSafetyApi.getInspections(gate.dot, params),
    enabled: gate.enabled,
    placeholderData: keepPreviousData,
    ...FMCSA_QUERY_DEFAULTS,
  });
}

/** §8 crashes — same period / counts / summary pattern as inspections. */
export function useCarrierCrashesQuery(
  dotNumber: Dot,
  params: CarriersGetCarrierCrashesParams = {},
  options: CarrierQueryOptions = {},
) {
  const scopeKey = useScopeKey();
  const gate = carrierQueryGate(scopeKey, dotNumber, options);
  return useQuery({
    queryKey: carrierSafetyKeys.crashes(scopeKey, gate.dot, params),
    queryFn: () => carrierSafetyApi.getCrashes(gate.dot, params),
    enabled: gate.enabled,
    placeholderData: keepPreviousData,
    ...FMCSA_QUERY_DEFAULTS,
  });
}

/** §9 equipment — every unit seen on inspections, VIN-decoded. */
export function useCarrierEquipmentQuery(
  dotNumber: Dot,
  params: CarriersGetCarrierEquipmentParams = {},
  options: CarrierQueryOptions = {},
) {
  const scopeKey = useScopeKey();
  const gate = carrierQueryGate(scopeKey, dotNumber, options);
  return useQuery({
    queryKey: carrierSafetyKeys.equipment(scopeKey, gate.dot, params),
    queryFn: () => carrierSafetyApi.getEquipment(gate.dot, params),
    enabled: gate.enabled,
    ...FMCSA_QUERY_DEFAULTS,
  });
}

/** §9 one vehicle (`/equipment/{vin}`); idle while `vin` is null. `422` bad VIN, `404` never on this carrier. */
export function useCarrierEquipmentUnitQuery(
  dotNumber: Dot,
  vin: string | null,
  options: CarrierQueryOptions = {},
) {
  const scopeKey = useScopeKey();
  const gate = carrierQueryGate(scopeKey, dotNumber, options);
  const unitVin = vin?.trim() ?? "";
  return useQuery({
    queryKey: carrierSafetyKeys.equipmentUnit(scopeKey, gate.dot, unitVin),
    queryFn: () => carrierSafetyApi.getEquipmentUnit(gate.dot, unitVin),
    enabled: gate.enabled && unitVin !== "",
    ...FMCSA_QUERY_DEFAULTS,
  });
}

/** §10 SMS measures and percentiles — `percentile_source: "rooler_estimate"` must be labelled so. */
export function useCarrierSmsQuery(dotNumber: Dot, options: CarrierQueryOptions = {}) {
  const scopeKey = useScopeKey();
  const gate = carrierQueryGate(scopeKey, dotNumber, options);
  return useQuery({
    queryKey: carrierSafetyKeys.sms(scopeKey, gate.dot),
    queryFn: () => carrierSafetyApi.getSms(gate.dot),
    enabled: gate.enabled,
    ...FMCSA_QUERY_DEFAULTS,
  });
}

/** §11 associations — always show `note`. */
export function useCarrierAssociationsQuery(dotNumber: Dot, options: CarrierQueryOptions = {}) {
  const scopeKey = useScopeKey();
  const gate = carrierQueryGate(scopeKey, dotNumber, options);
  return useQuery({
    queryKey: carrierSafetyKeys.associations(scopeKey, gate.dot),
    queryFn: () => carrierSafetyApi.getAssociations(gate.dot),
    enabled: gate.enabled,
    ...FMCSA_QUERY_DEFAULTS,
  });
}

/** §12 change log — `tracked: false` = not archived, offer "Watch this carrier". */
export function useCarrierChangesQuery(
  dotNumber: Dot,
  params: CarriersGetCarrierChangesParams = {},
  options: CarrierQueryOptions = {},
) {
  const scopeKey = useScopeKey();
  const gate = carrierQueryGate(scopeKey, dotNumber, options);
  return useQuery({
    queryKey: carrierSafetyKeys.changes(scopeKey, gate.dot, params),
    queryFn: () => carrierSafetyApi.getChanges(gate.dot, params),
    enabled: gate.enabled,
    placeholderData: keepPreviousData,
    ...FMCSA_QUERY_DEFAULTS,
  });
}

/** §14 violation categories — `period` defaults to `all` on the backend. */
export function useCarrierViolationCategoriesQuery(
  dotNumber: Dot,
  params: CarriersGetCarrierViolationCategoriesParams = {},
  options: CarrierQueryOptions = {},
) {
  const scopeKey = useScopeKey();
  const gate = carrierQueryGate(scopeKey, dotNumber, options);
  return useQuery({
    queryKey: carrierSafetyKeys.violationCategories(scopeKey, gate.dot, params),
    queryFn: () => carrierSafetyApi.getViolationCategories(gate.dot, params),
    enabled: gate.enabled,
    // Keep the chart up while a period chip switch loads.
    placeholderData: keepPreviousData,
    ...FMCSA_QUERY_DEFAULTS,
  });
}

/** §15 risk factors — our own roll-up; always show `note`, label `iss_estimate` as ours. */
export function useCarrierRiskFactorsQuery(dotNumber: Dot, options: CarrierQueryOptions = {}) {
  const scopeKey = useScopeKey();
  const gate = carrierQueryGate(scopeKey, dotNumber, options);
  return useQuery({
    queryKey: carrierSafetyKeys.riskFactors(scopeKey, gate.dot),
    queryFn: () => carrierSafetyApi.getRiskFactors(gate.dot),
    enabled: gate.enabled,
    ...FMCSA_QUERY_DEFAULTS,
  });
}

/** §16 activity timeline — `counts` feeds the category chips. */
export function useCarrierActivityQuery(
  dotNumber: Dot,
  params: CarriersGetCarrierActivityParams = {},
  options: CarrierQueryOptions = {},
) {
  const scopeKey = useScopeKey();
  const gate = carrierQueryGate(scopeKey, dotNumber, options);
  return useQuery({
    queryKey: carrierSafetyKeys.activity(scopeKey, gate.dot, params),
    queryFn: () => carrierSafetyApi.getActivity(gate.dot, params),
    enabled: gate.enabled,
    placeholderData: keepPreviousData,
    ...FMCSA_QUERY_DEFAULTS,
  });
}

/** §17 MCS-150 signals — label them signals, not findings; always show `note`. */
export function useCarrierMcs150SignalsQuery(dotNumber: Dot, options: CarrierQueryOptions = {}) {
  const scopeKey = useScopeKey();
  const gate = carrierQueryGate(scopeKey, dotNumber, options);
  return useQuery({
    queryKey: carrierSafetyKeys.mcs150Signals(scopeKey, gate.dot),
    queryFn: () => carrierSafetyApi.getMcs150Signals(gate.dot),
    enabled: gate.enabled,
    ...FMCSA_QUERY_DEFAULTS,
  });
}

/** §18 inspection map — county-level approximate points; can be 2–3 MB for a large carrier. */
export function useCarrierInspectionMapQuery(
  dotNumber: Dot,
  params: CarriersGetCarrierInspectionMapParams = {},
  options: CarrierQueryOptions = {},
) {
  const scopeKey = useScopeKey();
  const gate = carrierQueryGate(scopeKey, dotNumber, options);
  return useQuery({
    queryKey: carrierSafetyKeys.inspectionMap(scopeKey, gate.dot, params),
    queryFn: () => carrierSafetyApi.getInspectionMap(gate.dot, params),
    enabled: gate.enabled,
    placeholderData: keepPreviousData,
    ...FMCSA_QUERY_DEFAULTS,
  });
}

/** §19 shippers — `period` defaults to `all`, `limit` to 50 on the backend. */
export function useCarrierShippersQuery(
  dotNumber: Dot,
  params: CarriersGetCarrierShippersParams = {},
  options: CarrierQueryOptions = {},
) {
  const scopeKey = useScopeKey();
  const gate = carrierQueryGate(scopeKey, dotNumber, options);
  return useQuery({
    queryKey: carrierSafetyKeys.shippers(scopeKey, gate.dot, params),
    queryFn: () => carrierSafetyApi.getShippers(gate.dot, params),
    enabled: gate.enabled,
    ...FMCSA_QUERY_DEFAULTS,
  });
}
