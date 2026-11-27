"use client";

import { DetailSkeleton } from "@/shared/ui/detail-shell";
import { Button } from "@/shared/ui/components/button";
import { getApiErrorMessage } from "@/shared/lib";

import { useBinderQuery } from "../../../hooks";
import { BinderDocumentsSection } from "./binder-documents-section";
import { BinderQrSection } from "./binder-qr-section";

/**
 * The truck page's Binder tab (§38, `docs/guides/fleet/03-binders.md`): what
 * the truck must carry for a roadside inspection, built from its own facts.
 * The documents (groups, "Shown when scanned", upload / replace) fill the main
 * column; the QR card, its code and the scan log sit in the rail beside it —
 * one view instead of the reference's two tabs, so the card is never more
 * than a glance away from the documents it shows. Below `xl` the rail stacks
 * under the documents and the tab scrolls as one.
 */
export function TruckBinderTab({
  truckUuid,
  truckNumber,
}: {
  truckUuid: string;
  truckNumber: string | null;
}) {
  const {
    data: binder,
    isLoading,
    isError,
    error,
    refetch,
    isRefetching,
  } = useBinderQuery(truckUuid);

  if (isLoading) {
    return (
      <div className="flex-1 bg-surface p-4">
        <DetailSkeleton rows={8} />
      </div>
    );
  }

  if (isError || !binder) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-3 bg-surface p-8 text-center">
        <p className="text-sm/5 font-semibold text-label">Couldn&apos;t load the binder</p>
        <p className="max-w-[48ch] text-sm/5 font-medium text-label-tertiary">
          {getApiErrorMessage(error, "Check your connection and try again.")}
        </p>
        <Button
          variant="outline"
          className="h-9 px-3"
          disabled={isRefetching}
          onClick={() => void refetch()}
        >
          Try again
        </Button>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto xl:flex-row xl:overflow-hidden">
      <div className="flex flex-col gap-1 xl:min-h-0 xl:min-w-0 xl:flex-1 xl:overflow-y-auto">
        <BinderDocumentsSection truckUuid={truckUuid} binder={binder} />
      </div>
      <aside className="shrink-0 xl:w-103 xl:overflow-y-auto">
        <BinderQrSection truckUuid={truckUuid} truckNumber={truckNumber} binder={binder} />
      </aside>
    </div>
  );
}
