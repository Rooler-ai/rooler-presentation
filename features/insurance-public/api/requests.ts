/**
 * Thin wrappers over the generated agent approve-link endpoints. These hit
 * `/api/v1/public/insurance/unit-notices/*` with NO authentication and no
 * `X-Company-ID` — the link token is the credential (the request interceptor
 * skips token-waiting for `/public/` paths, see shared/api/client).
 */
import {
  publicInsuranceDecideUnitNotice,
  publicInsuranceOpenUnitNotice,
} from "@/shared/api/generated/public-insurance/public-insurance";
import type { AppFleetInsuranceSchemasNoticesPublicDecisionIn } from "@/shared/api/generated/models";

export const insurancePublicApi = {
  /**
   * The notice behind the link: carrier, coverage, the unit's ACORD row and the
   * answer so far. The first open is recorded; 30 requests per IP and 10 per
   * token per minute.
   */
  open: (token: string) => publicInsuranceOpenUnitNotice(token),
  /** `added` / `removed` confirm the notice; `declined` is recorded and confirms nothing. */
  decide: (token: string, body: AppFleetInsuranceSchemasNoticesPublicDecisionIn) =>
    publicInsuranceDecideUnitNotice(token, body),
};
