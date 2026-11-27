"use client";

import { useState } from "react";

import type { SopDetail } from "@/entities/sop";
import type { RosterPerson } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { formatDate, formatServerDateTime } from "@/shared/lib/format";
import {
  GridTable,
  gridTableBodyCellClass,
  gridTableHeadCellClass,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Spinner } from "@/shared/ui/components/spinner";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";
import { DetailPageSection } from "@/shared/ui/detail";

import { useRemindSopMutation, useSopRosterQuery } from "../../hooks";
import { sopAckMethodLabel, sopRemindMessage } from "../../lib";
import { SopPaperAckDialog } from "./sop-paper-ack-dialog";

const KIND_LABELS: Record<string, string> = { driver: "Driver", staff: "Staff" };
const kindLabel = (kind: string) => KIND_LABELS[kind] ?? kind;

const buttonClass = "h-9 rounded-[10px] border-line shadow-none";

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-xl border border-dashed border-line px-4 py-6 text-center text-sm text-label-secondary">
      {children}
    </p>
  );
}

function Head({ children, className }: { children: React.ReactNode; className?: string }) {
  return <TableHead className={cn(gridTableHeadCellClass, className)}>{children}</TableHead>;
}

function Cell({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <TableCell className={cn(gridTableBodyCellClass, "px-3", className)}>{children}</TableCell>
  );
}

const rowKey = (row: RosterPerson, index: number) => `${row.kind}:${row.person?.uuid ?? index}`;

function OwedTable({ rows }: { rows: RosterPerson[] }) {
  return (
    <GridTable minWidth="min-w-[720px]">
      <TableHeader className="bg-surface-secondary">
        <TableRow className="border-line hover:bg-transparent">
          <Head>Person</Head>
          <Head className="w-[96px]">Kind</Head>
          <Head className="w-[190px]">Owed since</Head>
          <Head className="w-[170px]">Due</Head>
          <Head className="w-[190px]">Last reminded</Head>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row, index) => (
          <TableRow key={rowKey(row, index)} className="border-line hover:bg-transparent">
            <Cell className="font-medium text-label">{row.person?.name ?? "—"}</Cell>
            <Cell>{kindLabel(row.kind)}</Cell>
            <Cell>{formatServerDateTime(row.owed_since)}</Cell>
            <Cell>
              <span className="flex items-center gap-2">
                <span className={row.overdue ? "text-accent-red" : undefined}>
                  {formatDate(row.due_on)}
                </span>
                {row.overdue ? (
                  <span className="rounded-full bg-accent-red/10 px-2 py-0.5 text-xs font-medium text-accent-red">
                    Overdue
                  </span>
                ) : null}
              </span>
            </Cell>
            <Cell>
              {row.last_reminded_at ? formatServerDateTime(row.last_reminded_at) : "Never"}
            </Cell>
          </TableRow>
        ))}
      </TableBody>
    </GridTable>
  );
}

function AcknowledgedTable({ rows }: { rows: RosterPerson[] }) {
  return (
    <GridTable minWidth="min-w-[720px]">
      <TableHeader className="bg-surface-secondary">
        <TableRow className="border-line hover:bg-transparent">
          <Head>Person</Head>
          <Head className="w-[96px]">Kind</Head>
          <Head className="w-[96px]">Version</Head>
          <Head className="w-[190px]">When</Head>
          <Head className="w-[170px]">Method</Head>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row, index) => (
          <TableRow key={rowKey(row, index)} className="border-line hover:bg-transparent">
            <Cell className="font-medium text-label">{row.person?.name ?? "—"}</Cell>
            <Cell>{kindLabel(row.kind)}</Cell>
            <Cell className="tabular-nums">{row.version != null ? `v${row.version}` : "—"}</Cell>
            <Cell>{formatServerDateTime(row.acknowledged_at)}</Cell>
            <Cell>{sopAckMethodLabel(row.method)}</Cell>
          </TableRow>
        ))}
      </TableBody>
    </GridTable>
  );
}

/**
 * The Acknowledgments tab, for the SOP's editors (`GET …/acknowledgments`):
 * "{n} of {m} acknowledged" for the version people must acknowledge now, who
 * owes it (owed since, due, overdue, last reminded) and who acknowledged it
 * (version, when, how). "Send reminder" sends the Telegram bot message to
 * everyone who owes it; "Record a signed paper copy" takes a scan for one of
 * them.
 */
export function SopAcknowledgmentsTab({ sop }: { sop: SopDetail }) {
  const roster = useSopRosterQuery(sop.uuid);
  const remind = useRemindSopMutation();
  const [paperOpen, setPaperOpen] = useState(false);

  if (roster.isPending) {
    return (
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-3">
        <Skeleton className="h-6 w-60 rounded-md" />
        <Skeleton className="h-40 rounded-xl" />
      </div>
    );
  }

  if (roster.isError) {
    return (
      <div className="mx-auto flex w-full max-w-5xl flex-col items-start gap-3 rounded-lg border border-dashed border-line p-8">
        <p className="text-sm text-label-secondary">Who acknowledged it could not be loaded.</p>
        <Button variant="outline" className={buttonClass} onClick={() => void roster.refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  const data = roster.data;
  const owed = data.owed;
  const nobodyOwes = owed.length === 0;

  const onRemind = () =>
    remind.mutate(sop.uuid, {
      onSuccess: (result) => showSuccessToast(sopRemindMessage(result)),
      onError: (error) => showApiErrorToast(error, "Couldn't send the reminders."),
    });

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-2">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4">
        <div className="flex flex-col gap-0.5">
          <p className="text-base font-medium text-label tabular-nums">
            {data.acknowledged_count} of {data.total} acknowledged
          </p>
          <p className="text-sm text-label-secondary">
            {data.version != null
              ? `Version ${data.version} is the one people must acknowledge now.`
              : "No version asks for acknowledgments yet."}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            className={buttonClass}
            disabled={nobodyOwes || remind.isPending}
            onClick={onRemind}
          >
            {remind.isPending ? <Spinner className="size-4" aria-hidden /> : null}
            Send reminder
          </Button>
          <Button
            variant="outline"
            className={buttonClass}
            disabled={nobodyOwes}
            onClick={() => setPaperOpen(true)}
          >
            Record a signed paper copy
          </Button>
        </div>
      </div>

      <DetailPageSection title={`Owe it (${owed.length})`}>
        {nobodyOwes ? <Empty>Nobody owes it.</Empty> : <OwedTable rows={owed} />}
      </DetailPageSection>

      <DetailPageSection title={`Acknowledged (${data.acknowledged.length})`}>
        {data.acknowledged.length === 0 ? (
          <Empty>Nobody has acknowledged it yet.</Empty>
        ) : (
          <AcknowledgedTable rows={data.acknowledged} />
        )}
      </DetailPageSection>

      {paperOpen ? (
        <SopPaperAckDialog sop={sop} owed={owed} open={paperOpen} onOpenChange={setPaperOpen} />
      ) : null}
    </div>
  );
}
