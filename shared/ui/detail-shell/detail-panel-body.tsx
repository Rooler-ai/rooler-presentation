import type { ReactNode } from "react";
import { DetailSkeleton } from "./detail-skeleton";

type DetailPanelBodyProps<T> = {
  isLoading: boolean;
  isError?: boolean;
  errorMessage?: string;
  detail: T | null | undefined;
  /** Row count for the built-in skeleton. Ignored when `skeleton` is passed. */
  skeletonRows?: number;
  skeletonVariant?: "drawer" | "sheet";
  /**
   * Replaces the built-in stacked skeleton. Pass one when the panel isn't a
   * single column of fields — the default shape would read as a different
   * layout than the one that resolves.
   */
  skeleton?: ReactNode;
  notFoundMessage: string;
  render: (item: T) => ReactNode;
};

export const DetailPanelBody = <T,>({
  isLoading,
  isError = false,
  errorMessage = "Failed to load details",
  detail,
  skeletonRows = 6,
  skeletonVariant = "sheet",
  skeleton,
  notFoundMessage,
  render,
}: DetailPanelBodyProps<T>) => {
  if (isLoading) {
    return <>{skeleton ?? <DetailSkeleton rows={skeletonRows} variant={skeletonVariant} />}</>;
  }

  if (detail) {
    return <>{render(detail)}</>;
  }

  if (isError) {
    return <p className="py-8 text-center text-sm text-destructive">{errorMessage}</p>;
  }

  return <p className="py-8 text-center text-sm text-muted-foreground">{notFoundMessage}</p>;
};
