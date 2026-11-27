"use client";

import type { ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";

import { FmcsaErrorState } from "./fmcsa-error-state";
import { SectionSkeleton } from "./section-skeleton";

export interface FmcsaQueryStateProps<TData> {
  /**
   * A carrier hook's result as-is. Its error is `unknown` (the hooks' `retry`
   * takes `error: unknown`); it only reaches `fmcsaErrorCopy`, which classifies
   * any shape.
   */
  query: Pick<
    UseQueryResult<TData, unknown>,
    "data" | "error" | "isPending" | "isError" | "refetch"
  >;
  children: (data: TData) => ReactNode;
  /**
   * Replaces the default {@link SectionSkeleton}; `null` or `false` shows
   * nothing while loading (only `undefined` falls back to the skeleton).
   */
  loading?: ReactNode;
  /** Passed to the error state (`compact` for a card-sized hole). */
  compactError?: boolean;
  className?: string;
}

/**
 * Loading → skeleton, error → {@link FmcsaErrorState} with Try again,
 * data → `children(data)`. The usual body of a section:
 *
 * ```tsx
 * const query = useCarrierInsuranceQuery(dotNumber);
 * return <FmcsaQueryState query={query}>{(data) => <InsuranceLists data={data} />}</FmcsaQueryState>;
 * ```
 *
 * A failed refetch while data is cached still shows the data.
 */
export function FmcsaQueryState<TData>({
  query,
  children,
  loading,
  compactError = false,
  className,
}: FmcsaQueryStateProps<TData>) {
  if (query.data !== undefined) return <>{children(query.data)}</>;
  if (query.isError) {
    return (
      <FmcsaErrorState
        error={query.error}
        onRetry={() => void query.refetch()}
        compact={compactError}
        className={className}
      />
    );
  }
  return <>{loading === undefined ? <SectionSkeleton className={className} /> : loading}</>;
}
