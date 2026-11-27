"use client";

import { useEffect, useRef, useState } from "react";

import { TagControl } from "@/entities/tag";
import { ManagerCell } from "@/entities/team";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/shared/ui/components/collapsible";
import { Input } from "@/shared/ui/components/input";
import {
  IconArrowNarrowUpRight,
  IconCheckCircle,
  IconChevronDown,
  IconMinus,
  IconPlus,
} from "@/shared/ui/icons";

import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { CopyValue, EntityLink, HoverPrefetchLink } from "@/shared/ui";

import { useLoadArQuery, useUpdateLoadMetaMutation } from "../../hooks";
import { getEffectiveLoadStatus, getLoadStatusInfo } from "../../model/status-config";
import type { Load } from "../../model/types";
import { capitalize, dash } from "./formatters";
import { metaToRows, rowsToMeta, sameMeta, type LoadMetaRow } from "./load-meta";

interface InfoRowProps {
  label: string;
  children: React.ReactNode;
}

function InfoRow({ label, children }: InfoRowProps) {
  return (
    <div className="flex items-center gap-4">
      <span className="w-[100px] shrink-0 text-sm font-medium whitespace-nowrap text-label-secondary">
        {label}
      </span>
      {children}
    </div>
  );
}

/** AR invoice status pill: paid = green + check, anything else = blue.
 * Statuses: pending | invoiced | send_failed | funded | paid | short_paid | over_paid. */
function InvoiceStatusPill({ status }: { status: string }) {
  const isPaid = status.toLowerCase() === "paid";
  return (
    <span
      className={cn(
        "flex h-6 items-center gap-1 rounded-[8px] border border-line bg-surface px-1.5 text-xs font-medium",
        isPaid ? "text-accent-green" : "text-accent-blue",
      )}
    >
      {capitalize(status.replace(/_/g, " "))}
      {isPaid ? <IconCheckCircle className="h-3.5 w-3.5" /> : null}
    </span>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const info = getLoadStatusInfo(status);
  return (
    <span
      className="flex h-6 items-center gap-1 rounded-lg border border-line bg-surface px-1.5 text-xs font-medium"
      style={{ color: info.color }}
    >
      {info.label}
      {status === "completed" ? <IconCheckCircle className="h-3.5 w-3.5" /> : null}
    </span>
  );
}

/** How long the rows must sit unchanged before they're PATCHed. */
const META_AUTOSAVE_DELAY_MS = 700;

/**
 * Always-editable free-form field list (Figma 512:21903). Like tags, it autosaves
 * itself rather than riding the panel's edit-mode Save.
 *
 * The rows are seeded from `load.meta` once and are authoritative from then on —
 * the response is never folded back in. A half-typed key ("p" on the way to "po")
 * is a real save, and re-reading the response would resurrect it as a stray row;
 * `meta` also round-trips through jsonb, which reorders keys. Mount under a
 * `key={load.uuid}` so switching loads reseeds.
 */
function AdditionalInfo({ load }: { load: Load }) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<LoadMetaRow[]>(() => metaToRows(load.meta));
  const [focusRow, setFocusRow] = useState<number | null>(null);
  const keyInputs = useRef<(HTMLInputElement | null)[]>([]);
  const { mutate } = useUpdateLoadMetaMutation();
  const canUpdate = useCan(PERMISSIONS.LOAD_UPDATE);

  // Blank rows only appear via "Add field", so focus the one we just appended.
  useEffect(() => {
    if (focusRow === null) return;
    keyInputs.current[focusRow]?.focus();
    setFocusRow(null);
  }, [focusRow]);

  // Autosave: the sole writer, so edits and removals can't double-PATCH. Once the
  // save lands, `load.meta` catches up and the `sameMeta` guard stops the loop.
  useEffect(() => {
    if (!canUpdate) return;
    const meta = rowsToMeta(load.meta, rows);
    if (sameMeta(meta, load.meta ?? {})) return;
    const timer = setTimeout(() => mutate({ loadId: load.uuid, meta }), META_AUTOSAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [rows, load.meta, load.uuid, mutate, canUpdate]);

  function addRow() {
    setRows((current) => [...current, { key: "", value: "" }]);
    setFocusRow(rows.length);
  }

  function editRow(index: number, patch: Partial<LoadMetaRow>) {
    setRows((current) => current.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  function removeRow(index: number) {
    setRows((current) => current.filter((_, i) => i !== index));
  }

  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className="w-full overflow-hidden rounded-xl border border-line bg-surface"
    >
      <div
        className={cn(
          "flex items-center justify-between gap-2 px-2",
          open ? "h-11 border-b border-line bg-surface-secondary py-3" : "py-2",
        )}
      >
        <CollapsibleTrigger className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left text-sm font-medium text-label-secondary">
          Additional information
          {open ? null : <IconChevronDown className="size-5 shrink-0" />}
        </CollapsibleTrigger>
        {open && canUpdate ? (
          <Button
            type="button"
            variant="outline"
            onClick={addRow}
            className="h-[26px] shrink-0 rounded-lg px-3 text-xs"
          >
            <IconPlus className="size-3.5" />
            Add field
          </Button>
        ) : null}
      </div>
      <CollapsibleContent>
        <div className="flex flex-col gap-2 p-2">
          {rows.map((row, index) => (
            <div key={index} className="flex items-center gap-2">
              <Input
                ref={(node) => {
                  keyInputs.current[index] = node;
                }}
                value={row.key}
                onChange={(e) => editRow(index, { key: e.target.value })}
                disabled={!canUpdate}
                placeholder="Title"
                aria-label="Field title"
                className="h-9 min-w-0 flex-1 rounded-[10px]"
              />
              <div className="flex min-w-0 flex-1 items-center gap-1">
                <Input
                  value={row.value}
                  onChange={(e) => editRow(index, { value: e.target.value })}
                  disabled={!canUpdate}
                  placeholder="Sub title"
                  aria-label="Field value"
                  className="h-9 min-w-0 flex-1 rounded-[10px]"
                />
                {canUpdate ? (
                  <Button
                    type="button"
                    variant="outline"
                    aria-label="Remove field"
                    onClick={() => removeRow(index)}
                    className="size-9 shrink-0 p-0 text-destructive"
                  >
                    <IconMinus className="size-4" />
                  </Button>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

export interface LoadInformationPanelProps {
  load: Load;
}

/** Right-column load facts panel (Figma 219:10354, invoice rows 986:53544). */
export function LoadInformationPanel({ load }: LoadInformationPanelProps) {
  /* Attaching and detaching are separate tag permissions; either one keeps
     the control live and the backend refuses the other. */
  const effectiveStatus =
    load.effective_status || getEffectiveLoadStatus(load.status, load.trip?.trip_status);
  const { invoicePageHref, brokerPageHref } = useEntityDetailUrlOpeners();

  // `GET /loads/{uuid}/ar` — all fields null until the load is on an AR batch.
  const { data: invoice } = useLoadArQuery(load.uuid);

  return (
    <section className="flex flex-col gap-3 px-4 pt-3 pb-4">
      <div className="flex items-end justify-between gap-3">
        <h2 className="text-lg leading-6 font-semibold text-label">Load Information</h2>
        <StatusBadge status={effectiveStatus} />
      </div>
      <div className="border-t border-line" />

      <div className="space-y-2">
        <InfoRow label="Load number :">
          <CopyValue value={dash(load.load_number)} copyTitle="Load number" />
        </InfoRow>
        <InfoRow label="Internal ID :">
          <CopyValue value={dash(load.internal_id)} copyTitle="Internal ID" />
        </InfoRow>
        <InfoRow label="Rate :">
          <CopyValue value={dash(load.rate)} copyTitle="Rate" />
        </InfoRow>
        <InfoRow label="Broker :">
          {load.broker ? (
            <EntityLink href={brokerPageHref(load.broker.uuid)}>{load.broker.name}</EntityLink>
          ) : (
            <span className="truncate text-sm font-medium text-label">—</span>
          )}
        </InfoRow>
        <InfoRow label="Commodity :">
          <span className="truncate text-sm font-medium text-label">{dash(load.commodity)}</span>
        </InfoRow>
        <InfoRow label="Weight :">
          <CopyValue value={dash(load.weight)} copyTitle="Weight" />
        </InfoRow>
        <InfoRow label="Dispatcher :">
          {/* A person's name or the assigned team's avatar group — one slot is
              ever set (BAC-384). */}
          <ManagerCell
            dispatcherName={load.dispatcher?.user.full_name}
            dispatcherUuid={load.dispatcher?.uuid}
            team={load.assigned_team}
            className="font-medium text-label"
          />
        </InfoRow>
        <InfoRow label="Created by :">
          <span className="text-sm font-medium text-label">{dash(load.created_by?.full_name)}</span>
        </InfoRow>
        <InfoRow label="Invoice status :">
          {invoice?.status ? (
            <InvoiceStatusPill status={invoice.status} />
          ) : (
            <span className="text-sm font-medium text-label">—</span>
          )}
        </InfoRow>
        <InfoRow label="Invoice number:">
          {invoice?.invoice_number && invoice.invoice_uuid ? (
            <HoverPrefetchLink
              href={invoicePageHref(invoice.invoice_uuid)}
              className="flex items-center gap-2 text-sm font-medium text-primary hover:underline"
            >
              {invoice.invoice_number}
              <IconArrowNarrowUpRight className="h-4 w-4" />
            </HoverPrefetchLink>
          ) : (
            <span className="text-sm font-medium text-label">{dash(invoice?.invoice_number)}</span>
          )}
        </InfoRow>
        <InfoRow label="Factoring name:">
          <span className="truncate text-sm font-medium text-label">
            {dash(invoice?.factoring_name)}
          </span>
        </InfoRow>
        <InfoRow label="Tags:">
          <TagControl ownerType="loads" ownerUuid={load.uuid} />
        </InfoRow>
        <AdditionalInfo key={load.uuid} load={load} />
      </div>
    </section>
  );
}
