"use client";

import { useMemo, useState, type ReactNode } from "react";

import type { ArBatchStatus } from "@/shared/api/generated/models";
import {
  ConfirmDialog,
  EditCardShell,
  EditDateField,
  EditFieldRow,
  EditSelectField,
  EditTextField,
  HoverPrefetchLink,
  InfoGridCard,
  InfoGridPanel,
  OutlineStatusBadge,
  type InfoGridItem,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconBank, IconClipboard, IconRefreshCw } from "@/shared/ui/icons";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { sanitizeArPaidAmountInput } from "@/shared/schemas";

import { useArInvoiceLineDetailQuery } from "../hooks/use-ar-invoice-line-detail-query";
import { useArLoadInvoiceEdit } from "../lib/ar-load-invoice-edit-context";
import { formatArMoney, formatArRate, formatArStatus } from "../lib/formatters";
import { AR_LOAD_INVOICE_STATUS_CONFIG } from "../model/load-invoice-status-config";
import { ArBatchStatusBadge } from "./ar-batch-status-badge";
import { ArInvoiceLineFeesSection } from "./ar-invoice-line-fees-section";
import { ArInvoiceLinePaymentsSection } from "./ar-invoice-line-payments-section";
import { ArInvoiceLineSection } from "./ar-invoice-line-section";
import { ArInvoiceLineWaypointsSection } from "./ar-invoice-line-waypoints-section";

const money = (value: string | null | undefined) =>
  value != null && value !== "" ? formatArMoney(value) : null;

const text = (value: string | null | undefined) => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
};

/** `20` → "20 days"; falls back to the server's own terms sentence. */
const invoiceTerms = (days: number | null | undefined, statement: string | null | undefined) => {
  if (days != null) return `${days} ${days === 1 ? "day" : "days"}`;
  return text(statement);
};

/** The four a person may set — `send_failed` is written by transport, not chosen. */
const INVOICE_STATUS_OPTIONS = (["pending", "invoiced", "paid", "short_paid"] as const).map(
  (status) => ({ value: status, label: AR_LOAD_INVOICE_STATUS_CONFIG[status].label }),
);

const RECOURSE_OPTIONS = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
] as const;

const REGENERATE_UNAVAILABLE_TITLE =
  "This invoice hasn't reached the factor yet — its PDF is rendered fresh from current data every time, so there is nothing to rebuild.";

export type ArLoadInvoiceTabProps = {
  loadUuid: string;
  /**
   * This load's invoice line, from `GET /loads/{uuid}/ar` (`invoice_uuid`).
   * Set as soon as the load completes — batch or no batch. Null only while the
   * load has no invoice line at all.
   */
  invoiceUuid: string | null;
  /**
   * The AR batch the load sits on, from the same call. Null until somebody puts
   * the load on a batch; only narrows which batch list is refetched after an
   * edit, so it stays optional.
   */
  batchUuid: string | null;
  /**
   * Replaces "Regenerate invoice" in the Invoice details card — the invoice's
   * own page puts "View in PDF" there instead.
   */
  invoiceDetailsAction?: ReactNode;
  /**
   * `"panel"` is the invoice page's refresh (Figma 2920:74792): the two top
   * cards, view and edit mode, carry their title on a grey strip inside the
   * frame, and the invoice number is plain text — it would link to itself. The
   * load page keeps the default round-icon cards.
   */
  cardStyle?: "card" | "panel";
  /**
   * The invoice's accounting-sync offer (`useArInvoiceAccountingSync`), from a
   * host that carries the invoice's own Sync button: each payment then gets
   * one too. Without it the Payments table only shows where a payment stands.
   */
  accountingSync?: { offered: boolean; systemName: string };
};

/**
 * The load page's Invoice tab (Figma 2920:74191): Invoice details + Factoring
 * side by side, then Waypoints, Payments and Fees as full-width bands.
 *
 * Everything on it now answers before the load reaches a batch:
 *
 * - **Invoice details / Factoring / Waypoints** come from the invoice line
 *   (`GET /accounting/ar/invoices/{invoice_uuid}`), which exists from load
 *   completion. It used to be `GET /batches/{batch}/loads/{load}` — a route
 *   that could not answer at all until the load was attached, so these three
 *   cards rendered empty frames for every pending line.
 * - **Payments / Fees** are keyed by the LOAD (`/accounting/ar/loads/{load}/…`)
 *   and always worked from the moment the load existed — which is the point:
 *   fees are normally added *before* the invoice goes out.
 *
 * Only the batch-level fields (batch number, batch status) stay blank until the
 * line is actually swept onto a batch.
 *
 * The two top cards turn into fields when the header's "Edit invoice" is
 * pressed. That state lives in `ArLoadInvoiceEditProvider` because the button
 * starting it belongs to the page header, a layer away; outside a provider the
 * tab is simply read-only.
 */
export function ArLoadInvoiceTab({
  loadUuid,
  invoiceUuid,
  batchUuid,
  invoiceDetailsAction,
  cardStyle = "card",
  accountingSync,
}: ArLoadInvoiceTabProps) {
  const { data: line, isLoading } = useArInvoiceLineDetailQuery(invoiceUuid);
  const { invoicePageHref } = useEntityDetailUrlOpeners();
  const edit = useArLoadInvoiceEdit();
  const [regenerateOpen, setRegenerateOpen] = useState(false);

  const invoiceItems = useMemo((): InfoGridItem[] => {
    const statusConfig = line ? AR_LOAD_INVOICE_STATUS_CONFIG[line.load_invoice_status] : undefined;
    return [
      {
        label: "Invoice number",
        // Blue — the subject of this tab, matching the AR invoice-line page.
        value: !text(line?.invoice_number) ? null : cardStyle === "panel" || !invoiceUuid ? (
          <span className="text-primary">{line?.invoice_number}</span>
        ) : (
          <HoverPrefetchLink
            href={invoicePageHref(invoiceUuid)}
            className="text-primary hover:underline"
          >
            {line?.invoice_number}
          </HoverPrefetchLink>
        ),
      },
      { label: "Invoice batch number", value: text(line?.batch_reference_number) },
      {
        label: "Batch status",
        value: line?.batch_status ? (
          <ArBatchStatusBadge status={line.batch_status as ArBatchStatus} />
        ) : null,
      },
      { label: "Is delivered", value: line == null ? null : line.is_delivered ? "Yes" : "No" },
      { label: "Invoice amount", value: money(line?.invoice_amount) },
      { label: "Billed total", value: money(line?.billed_total ?? line?.line_amount) },
      { label: "Amount received", value: money(line?.amount_received) },
      { label: "Short paid", value: money(line?.short_paid) },
      {
        label: "Invoice terms",
        value: invoiceTerms(line?.invoice_terms_days, line?.invoice_terms_statement),
      },
      // The line's own invoice status has no cell in Figma's grid; it rides
      // along as a full-width row so the tab still says where the money stands.
      ...(line
        ? [
            {
              label: "Invoice status",
              span: "full" as const,
              value: (
                <OutlineStatusBadge
                  label={statusConfig?.label ?? formatArStatus(line.load_invoice_status)}
                  className={statusConfig?.textClassName}
                  icon={statusConfig?.icon}
                />
              ),
            },
          ]
        : []),
    ];
  }, [line, invoiceUuid, invoicePageHref, cardStyle]);

  const factoringItems = useMemo((): InfoGridItem[] => {
    const rate = (value: string | null | undefined) => {
      const formatted = formatArRate(value);
      return formatted === "—" ? null : formatted;
    };
    return [
      { label: "Company", value: text(line?.factoring?.name) },
      // The rate frozen onto the line when the load was attached — a fraction
      // (0.0250). `factoring.fee_pct` is the factor's *current* percentage and
      // drifts from it once the fee is edited.
      { label: "Fee rate", value: rate(line?.factoring_fee_rate) },
      { label: "Advance rate", value: rate(line?.advance_rate) },
      { label: "Advance amount", value: money(line?.advance_amount) },
      { label: "Reserve amount", value: money(line?.reserve_amount) },
      {
        label: "Recourse",
        value: line?.is_recourse == null ? null : line.is_recourse ? "Yes" : "No",
      },
    ];
  }, [line]);

  /* Once the invoice reaches the factor its stored PDF is frozen on purpose — a
     correction made afterwards never reaches the document on its own.
     "Regenerate" is the deliberate override that rebuilds it. */
  const invoiceHeaderAction =
    invoiceDetailsAction ??
    (edit ? (
      <Button
        variant="outline"
        className="h-9 shrink-0 gap-1.5 rounded-[10px] px-3"
        disabled={!edit.canRegenerate || edit.isRegenerating}
        title={edit.canRegenerate ? undefined : REGENERATE_UNAVAILABLE_TITLE}
        onClick={() => setRegenerateOpen(true)}
      >
        <IconRefreshCw className="size-4" aria-hidden="true" />
        Regenerate invoice
      </Button>
    ) : undefined);

  const form = edit?.form;
  const isSaving = Boolean(edit?.isSaving);

  return (
    <div className="flex flex-col gap-1 bg-surface-secondary">
      {isLoading && batchUuid ? (
        <div className="flex items-stretch gap-1">
          <Skeleton className="h-[220px] flex-[2]" />
          <Skeleton className="h-[220px] flex-1" />
        </div>
      ) : edit?.isEditing && form ? (
        /* Edit mode swaps only the two top cards — the amounts and factoring
           terms this endpoint can patch. Everything else on the tab has its own
           editor (fees, payments) or is the system's own (batch, delivery). */
        <Form {...form}>
          <div className="flex flex-col items-stretch gap-1 xl:flex-row">
            <EditCardShell
              icon={IconClipboard}
              title="Invoice details"
              hint="Batch, delivery and received figures follow the batch and its payments — they are not edited here."
              className="min-w-0 flex-[2]"
              variant={cardStyle}
            >
              <EditFieldRow>
                <EditSelectField
                  control={form.control}
                  name="loadInvoiceStatus"
                  label="Invoice status"
                  options={INVOICE_STATUS_OPTIONS}
                  disabled={isSaving}
                />
                <EditTextField
                  control={form.control}
                  name="invoiceAmount"
                  label="Invoice amount"
                  inputMode="decimal"
                  sanitize={sanitizeArPaidAmountInput}
                  disabled={isSaving}
                />
              </EditFieldRow>
            </EditCardShell>
            <EditCardShell
              icon={IconBank}
              title="Factoring"
              className="min-w-0 flex-1"
              variant={cardStyle}
            >
              <EditFieldRow>
                <EditTextField
                  control={form.control}
                  name="advanceAmount"
                  label="Advance amount"
                  inputMode="decimal"
                  sanitize={sanitizeArPaidAmountInput}
                  disabled={isSaving}
                />
                <EditTextField
                  control={form.control}
                  name="reserveAmount"
                  label="Reserve amount"
                  inputMode="decimal"
                  sanitize={sanitizeArPaidAmountInput}
                  disabled={isSaving}
                />
              </EditFieldRow>
              <EditFieldRow>
                <EditDateField
                  control={form.control}
                  name="fundedAt"
                  label="Funded on"
                  disabled={isSaving}
                />
                <EditDateField
                  control={form.control}
                  name="reserveReleasedAt"
                  label="Reserve released on"
                  disabled={isSaving}
                />
              </EditFieldRow>
              <EditSelectField
                control={form.control}
                name="isRecourse"
                label="Recourse"
                options={RECOURSE_OPTIONS}
                disabled={isSaving}
              />
            </EditCardShell>
          </div>
        </Form>
      ) : (
        <div className="flex flex-col items-stretch gap-1 xl:flex-row">
          {/* 3 cells per row vs 2 — the Figma cards are ~2:1, so their grids
              are too. */}
          {cardStyle === "panel" ? (
            <>
              <div className="min-w-0 flex-[2] bg-surface p-3">
                <InfoGridPanel
                  icon={IconClipboard}
                  title="Invoice details"
                  items={invoiceItems}
                  columns={3}
                  headerAction={invoiceHeaderAction}
                />
              </div>
              <div className="min-w-0 flex-1 bg-surface p-3">
                <InfoGridPanel icon={IconBank} title="Factoring" items={factoringItems} />
              </div>
            </>
          ) : (
            <>
              <InfoGridCard
                icon={IconClipboard}
                title="Invoice details"
                items={invoiceItems}
                columns={3}
                className="min-w-0 flex-[2]"
                headerAction={invoiceHeaderAction}
              />
              <InfoGridCard
                icon={IconBank}
                title="Factoring"
                items={factoringItems}
                className="min-w-0 flex-1"
              />
            </>
          )}
        </div>
      )}

      {/* Only the batch line knows the route's two ends, so with no batch the
          table is empty — but the band still shows, like Payments and Fees.
          A section that comes and goes reads as a glitch, and its empty state
          is what says WHY there is nothing to show. */}
      <ArInvoiceLineSection>
        <ArInvoiceLineWaypointsSection
          loadUuid={loadUuid}
          firstWaypoint={line?.first_waypoint}
          lastWaypoint={line?.last_waypoint}
          isLoading={isLoading && Boolean(invoiceUuid)}
        />
      </ArInvoiceLineSection>

      <ArInvoiceLineSection>
        <ArInvoiceLinePaymentsSection
          loadUuid={loadUuid}
          invoiceUuid={invoiceUuid}
          batchUuid={batchUuid}
          billedTotal={line?.billed_total}
          invoiceAmount={line?.invoice_amount}
          amountReceived={line?.amount_received}
          lineAmount={line?.line_amount}
          companyUuid={line ? (line.company?.uuid ?? null) : undefined}
          accountingSync={accountingSync}
        />
      </ArInvoiceLineSection>

      <ArInvoiceLineSection>
        <ArInvoiceLineFeesSection
          loadUuid={loadUuid}
          invoiceUuid={invoiceUuid}
          batchUuid={batchUuid}
        />
      </ArInvoiceLineSection>

      <ConfirmDialog
        open={regenerateOpen}
        onOpenChange={(next) => {
          if (!next) setRegenerateOpen(false);
        }}
        variant="default"
        title="Rebuild this invoice's PDF?"
        description="The factor already holds this invoice, so its document still shows the figures it was sent with. Rebuilding runs in the background and takes a few seconds — the PDF is briefly unavailable while it does. Nothing is re-sent to the factor."
        confirmLabel="Rebuild"
        pendingLabel="Rebuilding…"
        cancelLabel="Cancel"
        isPending={Boolean(edit?.isRegenerating)}
        onConfirm={() => {
          void edit?.regenerate().then(() => setRegenerateOpen(false));
        }}
      />
    </div>
  );
}
