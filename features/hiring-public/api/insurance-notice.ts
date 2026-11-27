/**
 * The insurer's decision page (`/api/v1/public/hiring/insurance-notices/{token}`).
 * No login: the link token (purpose `insurance_notice`, 30 days) is the
 * credential. Kept apart from `requests.ts` / `query-keys.ts` so the slice's
 * shared files stay untouched.
 */

import {
  hrHiringPublicDecideInsuranceNotice,
  hrHiringPublicOpenInsuranceNotice,
} from "@/shared/api/generated/hr-hiring-public/hr-hiring-public";

import { readInsuranceNotice, type InsuranceDecisionBody } from "../model/insurance-notice";
import { hiringPublicKeys } from "./query-keys";

export const insuranceNoticeKeys = {
  notice: (token: string) => [...hiringPublicKeys.all, "insurance-notice", token] as const,
};

export const insuranceNoticeApi = {
  /** The carrier, the masked driver summary, the decision so far. Records the first open. */
  open: async (token: string) =>
    readInsuranceNotice(await hrHiringPublicOpenInsuranceNotice(token)),
  /** Approve / decline; answers the whole notice. The same decision again is a no-op. */
  decide: async (token: string, body: InsuranceDecisionBody) =>
    readInsuranceNotice(await hrHiringPublicDecideInsuranceNotice(token, body)),
};
