"use client";

import { useMemo, type ReactNode } from "react";

import { companyHref } from "@/entities/safety";
import { ButtonsGroup, useScopedRouter } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { DataGridTable } from "@/shared/ui/data-grid-table";
import { IconDownload01 } from "@/shared/ui/icons";
import { QueryFilterError } from "@/shared/ui/query-filters";

import type { useAccidentRegisterDownload } from "../hooks/use-accident-register-download";
import { useAccidentRegisterQuery } from "../hooks/use-crash-queries";
import { getAccidentRegisterColumns } from "./accident-register-columns";

const REGISTER_FORMATS = ["csv", "pdf"] as const;

/**
 * The "Accident register" tab (`GET /safety/accident-register?format=json`):
 * every DOT-recordable crash for 3 years, as 49 CFR 390.15 asks, on the data
 * grid with the board's tabs on the left and the CSV / PDF downloads (shared
 * with the page head, so one run disables both) beside the settings cell on
 * the right; the server's note under it. A row opens the crash page.
 */
export function AccidentRegisterTable({
  tabs,
  download,
  pending,
}: { tabs: ReactNode } & ReturnType<typeof useAccidentRegisterDownload>) {
  const router = useScopedRouter();
  const register = useAccidentRegisterQuery();
  const columns = useMemo(() => getAccidentRegisterColumns(), []);
  const note = register.data?.note;

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2">
      <DataGridTable
        tableId="safety-accident-register"
        autoHeight
        // One line per row, so the loading rows are the loaded ones' height.
        estimatedRowHeight={45}
        toolbarVariant="bar"
        compactLayout
        flushToolbar
        columns={columns}
        data={register.data?.rows ?? []}
        getRowId={(row) => row.crash_uuid}
        isLoading={register.isPending}
        onRowClick={(row) => router.push(companyHref(`/safety/crashes/${row.crash_uuid}`))}
        // A failed register says so above the grid; "no crashes" under it would be wrong.
        emptyState={
          register.isError ? (
            false
          ) : (
            <p className="py-8 text-center text-sm text-label-secondary">
              No recordable crashes in the last 3 years.
            </p>
          )
        }
        // The settings gear is a cell of the right-hand group, as on Claims.
        settingsButton="custom"
        renderToolbarLeft={() => <div className="flex min-w-0 items-center">{tabs}</div>}
        renderToolbarRight={(_table, { settingsMenu }) => (
          <>
            {REGISTER_FORMATS.map((format) => (
              <Button
                key={format}
                type="button"
                variant="outline"
                className="h-9 gap-1.5 rounded-[10px] border-line bg-surface px-3 shadow-none"
                disabled={pending !== null}
                onClick={() => download(format)}
              >
                {pending === format ? (
                  <Spinner className="size-4" />
                ) : (
                  <IconDownload01 className="size-4" aria-hidden />
                )}
                {format.toUpperCase()}
              </Button>
            ))}
            {/* The Claims board's 36px cell, not the group's default 44px. */}
            <ButtonsGroup className="shrink-0 [&>button]:w-9">{settingsMenu}</ButtonsGroup>
          </>
        )}
        renderBeforeBody={
          <QueryFilterError
            isError={register.isError}
            error={register.error}
            fallback="Couldn't load the accident register"
            onRetry={() => void register.refetch()}
            isRetrying={register.isFetching}
          />
        }
      />
      {note ? <p className="shrink-0 text-sm text-label-secondary">{note}</p> : null}
    </div>
  );
}
