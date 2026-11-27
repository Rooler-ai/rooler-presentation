"use client";

import React, { useCallback, useMemo, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { CirclePlus } from "lucide-react";

import { buildFromParam } from "@/shared/lib";
import { Can, PERMISSIONS } from "@/shared/rbac";
import { useScopedRouter } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { DataGridTable } from "@/shared/ui/data-grid-table";

import { useBatchesQuery } from "../hooks/use-batches-query";
import { getBatchColumns } from "./columns";
import { CreateBatchPanel } from "./create-batch-panel";

/**
 * Where a batch's detail page lives, app-relative (scope it with `ScopedLink`
 * / `useScopedRouter`); the board passes `?from=` so its back arrow returns here.
 */
export const batchDetailHref = (batchUuid: string, from?: string | null) =>
  `/agents/logs/batches/${batchUuid}${from ? `?from=${encodeURIComponent(from)}` : ""}`;

export interface BatchesBoardProps {
  renderToolbar?: (toolbar: React.ReactNode) => React.ReactNode;
}

export function BatchesBoard({ renderToolbar }: BatchesBoardProps = {}) {
  const [createOpen, setCreateOpen] = useState(false);

  const router = useScopedRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const openDetail = useCallback(
    (id: string) => {
      const from = buildFromParam(pathname, searchParams.toString());
      router.push(batchDetailHref(id, from));
    },
    [pathname, router, searchParams],
  );

  const { rows, isLoading } = useBatchesQuery();
  const columns = useMemo(() => getBatchColumns({ onOpen: openDetail }), [openDetail]);

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-3">
      <div className="flex min-h-0 flex-1 flex-col">
        <DataGridTable
          tableId="voice-batches"
          columns={columns}
          data={rows}
          isLoading={isLoading}
          title="Batches"
          flushToolbar
          onRowClick={(row) => openDetail(row.id)}
          renderToolbar={renderToolbar}
          renderToolbarRight={() => (
            <Can permission={PERMISSIONS.VOICE_CALL}>
              <Button className="h-8 cursor-pointer" onClick={() => setCreateOpen(true)}>
                <CirclePlus className="mr-2 h-4 w-4" />
                <span className="hidden sm:inline">New batch</span>
                <span className="sm:hidden">New</span>
              </Button>
            </Can>
          )}
        />
      </div>

      <CreateBatchPanel
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={() => setCreateOpen(false)}
      />
    </div>
  );
}

export default React.memo(BatchesBoard);
