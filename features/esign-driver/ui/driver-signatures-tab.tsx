"use client";

import { useState } from "react";

import {
  ESIGN_TONE_CLASS,
  esignPackageStatusMeta,
  resolveEsignActions,
  useEsignRealtime,
  type EsignAction,
} from "@/entities/esign";
import type { EsignBoardPackageRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { formatDate } from "@/shared/lib/format";
import { Can, PERMISSIONS, useCan } from "@/shared/rbac";
import {
  ConfirmDialog,
  GridTable,
  gridTableBodyCellClass,
  gridTableHeadCellClass,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/shared/ui/components/empty";
import { Skeleton } from "@/shared/ui/components/skeleton";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";
import { DetailPageSection } from "@/shared/ui/detail";
import { ReportingBoundary } from "@/shared/ui/error-boundary";
import { IconDotsVertical, IconEdit02, IconSend01 } from "@/shared/ui/icons";

import { useDriverEsignMutations, useDriverEsignPackagesQuery } from "../hooks/use-driver-esign";
import { signedCountLabel } from "../lib/send-documents";
import { SendDocumentsDialog } from "./send-documents-dialog";

/** The actions a driver's package offers here: the module's remind, sync and void. */
const ROW_ACTION_LABEL: Partial<Record<EsignAction["kind"], string>> = {
  remind: "Send a reminder",
  sync: "Sync from Documenso",
  void: "Void",
};

/**
 * Signatures tab of the driver page: the driver's e-sign packages (sent after
 * hire, `GET /esign/drivers/{uuid}/packages`) and "Send documents". Actions
 * follow `resolveEsignActions` for a `drivers` owner — remind, sync, void on
 * the module routes. Hiring-case packages live on the candidate page.
 */
export function DriverSignaturesTab({
  driverUuid,
  companyUuid,
}: {
  driverUuid: string;
  /** The driver's company — the templates and the package actions stay in it under several selected companies. */
  companyUuid?: string | null;
}) {
  return (
    <ReportingBoundary name="esign-driver-signatures" variant="compact">
      <DriverSignaturesSection driverUuid={driverUuid} companyUuid={companyUuid} />
    </ReportingBoundary>
  );
}

function DriverSignaturesSection({
  driverUuid,
  companyUuid,
}: {
  driverUuid: string;
  companyUuid?: string | null;
}) {
  // Hiring-owned signals still arrive; driver-owned ones don't exist, so the
  // list also refetches on window focus.
  useEsignRealtime();
  const query = useDriverEsignPackagesQuery(driverUuid);
  const [sendOpen, setSendOpen] = useState(false);
  const rows = query.data ?? [];

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1 bg-surface-secondary">
      <DetailPageSection
        title="Signatures"
        className="flex-1"
        action={
          <Can permission={PERMISSIONS.SIGNATURE_SEND}>
            <Button className="h-9 rounded-[10px]" onClick={() => setSendOpen(true)}>
              <IconSend01 aria-hidden="true" />
              Send documents
            </Button>
          </Can>
        }
      >
        {query.isLoading ? (
          <Skeleton className="h-40 rounded-xl" />
        ) : query.isError ? (
          <p className="py-6 text-center text-sm/5 text-label-secondary">
            Couldn&apos;t load the driver&apos;s packages.
          </p>
        ) : rows.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <IconEdit02 />
              </EmptyMedia>
              <EmptyTitle>No packages yet</EmptyTitle>
              <EmptyDescription>
                Documents sent to this driver for signature show up here.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <PackagesTable driverUuid={driverUuid} companyUuid={companyUuid} rows={rows} />
        )}
      </DetailPageSection>

      <SendDocumentsDialog
        driverUuid={driverUuid}
        companyUuid={companyUuid}
        open={sendOpen}
        onOpenChange={setSendOpen}
      />
    </div>
  );
}

function PackagesTable({
  driverUuid,
  companyUuid,
  rows,
}: {
  driverUuid: string;
  companyUuid?: string | null;
  rows: EsignBoardPackageRead[];
}) {
  const canSend = useCan(PERMISSIONS.SIGNATURE_SEND);
  const { remind, sync, voidPackage } = useDriverEsignMutations(driverUuid, companyUuid);
  const [voiding, setVoiding] = useState<{
    pkg: EsignBoardPackageRead;
    action: EsignAction;
  } | null>(null);
  const busy = remind.isPending || sync.isPending || voidPackage.isPending;

  const run = (pkg: EsignBoardPackageRead, action: EsignAction) => {
    if (action.kind === "remind") {
      remind.mutate(
        { route: action.route, packageUuid: pkg.uuid },
        {
          onSuccess: () => showSuccessToast("Reminder sent."),
          onError: (error) => showApiErrorToast(error, "Couldn't send the reminder."),
        },
      );
    } else if (action.kind === "sync") {
      sync.mutate(pkg.uuid, {
        onSuccess: () => showSuccessToast("Synced from Documenso."),
        onError: (error) => showApiErrorToast(error, "Couldn't sync the package."),
      });
    } else if (action.kind === "void") {
      setVoiding({ pkg, action });
    }
  };

  return (
    <>
      <GridTable minWidth="min-w-[860px]">
        <TableHeader className="bg-surface-secondary">
          <TableRow>
            <TableHead className={cn(gridTableHeadCellClass, "w-[140px]")}>Status</TableHead>
            <TableHead className={gridTableHeadCellClass}>Package</TableHead>
            <TableHead className={cn(gridTableHeadCellClass, "w-[150px]")}>Signed</TableHead>
            <TableHead className={cn(gridTableHeadCellClass, "w-[120px]")}>Sent</TableHead>
            <TableHead className={cn(gridTableHeadCellClass, "w-[260px]")}>Last activity</TableHead>
            <TableHead className={cn(gridTableHeadCellClass, "w-14")}>
              <span className="sr-only">Actions</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((pkg) => {
            const meta = esignPackageStatusMeta(pkg.status);
            // Every row action needs signature:send (remind, sync, void).
            const actions = canSend
              ? resolveEsignActions(pkg).filter((action) => action.kind in ROW_ACTION_LABEL)
              : [];
            return (
              <TableRow key={pkg.uuid}>
                <TableCell className={gridTableBodyCellClass}>
                  <span
                    className={cn(
                      "inline-flex h-6 items-center rounded-full px-2 text-xs/4.5 font-medium",
                      ESIGN_TONE_CLASS[meta.tone],
                    )}
                  >
                    {meta.label}
                  </span>
                </TableCell>
                <TableCell
                  className={cn(gridTableBodyCellClass, "truncate")}
                  title={pkg.title ?? ""}
                >
                  {pkg.title || pkg.template_name || "—"}
                </TableCell>
                <TableCell className={cn(gridTableBodyCellClass, "text-label-secondary")}>
                  {signedCountLabel(pkg.signatures)}
                </TableCell>
                <TableCell className={cn(gridTableBodyCellClass, "text-label-secondary")}>
                  {formatDate(pkg.sent_at)}
                </TableCell>
                <TableCell
                  className={cn(gridTableBodyCellClass, "truncate text-label-secondary")}
                  title={pkg.last_event?.text ?? ""}
                >
                  {pkg.last_event
                    ? `${pkg.last_event.text ?? ""}${pkg.last_event.text ? " · " : ""}${formatDate(pkg.last_event.at)}`
                    : "—"}
                </TableCell>
                <TableCell className={cn(gridTableBodyCellClass, "px-2 text-right")}>
                  {actions.length > 0 ? (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="size-8"
                          disabled={busy}
                          aria-label={`Actions for ${pkg.title ?? "package"}`}
                        >
                          <IconDotsVertical aria-hidden="true" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {actions.map((action) => (
                          <DropdownMenuItem
                            key={action.kind}
                            className={action.kind === "void" ? "text-accent-red" : undefined}
                            onSelect={() => run(pkg, action)}
                          >
                            {ROW_ACTION_LABEL[action.kind]}
                          </DropdownMenuItem>
                        ))}
                      </DropdownMenuContent>
                    </DropdownMenu>
                  ) : null}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </GridTable>

      <ConfirmDialog
        open={voiding !== null}
        onOpenChange={(open) => {
          if (!open) setVoiding(null);
        }}
        title="Void package"
        description="Void this package? The signing link stops working and nothing unsigned can be signed."
        confirmLabel="Void package"
        cancelLabel="Keep"
        isPending={voidPackage.isPending}
        onConfirm={() => {
          if (!voiding) return;
          voidPackage.mutate(
            { route: voiding.action.route, packageUuid: voiding.pkg.uuid },
            {
              onSuccess: () => {
                setVoiding(null);
                showSuccessToast("Package voided.");
              },
              onError: (error) => showApiErrorToast(error, "Couldn't void the package."),
            },
          );
        }}
      />
    </>
  );
}
