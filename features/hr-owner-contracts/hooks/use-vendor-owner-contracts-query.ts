"use client";

import { useQuery } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import {
  accountingOwnerContractsList,
  accountingOwnerContractsQueryConfig,
} from "@/shared/api/generated/accounting-owner-contracts/accounting-owner-contracts";
import type { OwnerContractRead } from "@/shared/api/generated/models";
import { isUuid } from "@/shared/lib/uuid";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { supportsFilter, useQueryConfig } from "@/shared/ui/query-filters";

import { ownerContractKeys } from "../api/query-keys";

/** Querykit path for the contract → vendor (owner) relation. */
const VENDOR_FILTER_FIELD = "vendor.uuid";

/**
 * Every owner contract of one vendor — the vendor HR tab's history table and
 * Contract card. Asks the query-config first whether `vendor.uuid` is
 * filterable: an unsupported clause would list every vendor's contracts as
 * this one's, so the request stays off and `isUnsupported` says why.
 */
export function useVendorOwnerContractsQuery(vendorUuid: string | null | undefined) {
  const canRead = useCan(PERMISSIONS.OWNER_CONTRACTS_READ);
  const scopeKey = useScopeKey();

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "owner-contracts",
    accountingOwnerContractsQueryConfig,
    { enabled: canRead },
  );
  const canFilterByVendor = supportsFilter(queryConfig, VENDOR_FILTER_FIELD, "$eq");

  const query = useQuery({
    queryKey: ownerContractKeys.list(scopeKey, { vendorUuid }),
    queryFn: async (): Promise<OwnerContractRead[]> => {
      const page = await accountingOwnerContractsList({
        filters: JSON.stringify({ [VENDOR_FILTER_FIELD]: { $eq: vendorUuid } }),
        limit: 100,
      });
      return page.items ?? [];
    },
    enabled: canRead && canFilterByVendor && Boolean(scopeKey) && isUuid(vendorUuid ?? null),
  });

  return {
    ...query,
    isLoading: canRead && (isConfigLoading || query.isLoading),
    isUnsupported: canRead && !isConfigLoading && !canFilterByVendor,
  };
}
