import type { ArBatchCompanyFactorRef } from "@/shared/api/generated/models";

/** Integration `/post` is allowed only when the batch's factor is connected. */
export function isArBatchIntegrationConnected(
  companyFactor: ArBatchCompanyFactorRef | null | undefined,
): boolean {
  return companyFactor?.is_connected === true;
}
