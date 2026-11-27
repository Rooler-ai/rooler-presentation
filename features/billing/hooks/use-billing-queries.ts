"use client";

import { useMemo } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";

import { useOrg } from "@/shared/tenancy";
import { useFlattenInfinitePages } from "@/shared/hooks";
import { rulesToFiltersParam, useQueryConfig, type FilterRule } from "@/shared/ui/query-filters";
import type { InvoiceRead } from "@/shared/api/generated/models";

import { billingApi } from "../api/billing-api";
import { billingKeys } from "../api/query-keys";

/** Active plan catalog — static enough to cache for a while. */
export const usePlansQuery = () => {
  const orgUuid = useOrg().uuid;
  return useQuery({
    queryKey: billingKeys.plans(orgUuid),
    queryFn: () => billingApi.listPlans(),
    enabled: Boolean(orgUuid),
    staleTime: 5 * 60 * 1000,
  });
};

/**
 * The organization's subscription. This page is Stripe Checkout/Portal's
 * return destination, so a cached "no subscription" / stale quantity from
 * before the redirect can't be trusted — always refetch on mount.
 */
export const useSubscriptionQuery = () => {
  const orgUuid = useOrg().uuid;
  return useQuery({
    queryKey: billingKeys.subscription(orgUuid),
    queryFn: () => billingApi.getSubscription(),
    enabled: Boolean(orgUuid),
    refetchOnMount: "always",
  });
};

/** Stripe customer summary — billing email, default payment method, live truck count. */
export const useOrgBillingOverviewQuery = () => {
  const orgUuid = useOrg().uuid;
  return useQuery({
    queryKey: billingKeys.orgOverview(orgUuid),
    queryFn: () => billingApi.getOrgBillingOverview(),
    enabled: Boolean(orgUuid),
    refetchOnMount: "always",
  });
};

/**
 * Invoice history. `GET /billing/invoices` lists the ORGANIZATION's invoices
 * (one Stripe customer per organization), so there is nothing to scope by:
 * the only filters are the panel's.
 *
 * `rules` are `QueryFilterPanel`'s raw filter rules — converted to a
 * filters-JSON fragment here (not by the caller) because that conversion
 * needs `queryConfig`, which the table would otherwise fetch twice.
 */
export const useInvoicesQuery = (rules: FilterRule[] = []) => {
  const orgUuid = useOrg().uuid;

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "billing-invoices",
    billingApi.invoicesQueryConfig,
  );
  const panelFilters = useMemo(() => rulesToFiltersParam(rules, queryConfig), [rules, queryConfig]);

  const infiniteQuery = useInfiniteQuery({
    queryKey: billingKeys.invoicesList(orgUuid, { panelFilters }),
    queryFn: ({ pageParam = 1 }) =>
      billingApi.listInvoices({
        page: pageParam as number,
        limit: 50,
        sort: "created_at:desc",
        filters: panelFilters,
      }),
    getNextPageParam: (lastPage) => (lastPage.meta.has_next ? lastPage.meta.page + 1 : undefined),
    initialPageParam: 1,
    enabled: Boolean(orgUuid) && !isConfigLoading,
  });

  const rows: InvoiceRead[] = useFlattenInfinitePages(
    infiniteQuery.data?.pages,
    (page) => page.items ?? [],
  );

  return {
    rows,
    isLoading: infiniteQuery.isLoading || isConfigLoading,
    hasNextPage: Boolean(infiniteQuery.hasNextPage),
    fetchNextPage: () => void infiniteQuery.fetchNextPage(),
    isFetchingNextPage: infiniteQuery.isFetchingNextPage,
    isError: infiniteQuery.isError,
    error: infiniteQuery.error,
    refetch: () => void infiniteQuery.refetch(),
    isFetching: infiniteQuery.isFetching,
    queryConfig,
    isConfigLoading,
  };
};
