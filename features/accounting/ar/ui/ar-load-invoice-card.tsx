"use client";

import { useMemo } from "react";

import type { LoadArStatusRead } from "@/shared/api/generated/models";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { EntityLink, InfoGridPanel, OutlineStatusBadge, type InfoGridItem } from "@/shared/ui";
import { IconClipboard } from "@/shared/ui/icons";

import { useArInvoiceLineDetailQuery } from "../hooks/use-ar-invoice-line-detail-query";
import { formatArMoney, formatArStatus } from "../lib/formatters";
import { AR_LOAD_INVOICE_STATUS_CONFIG } from "../model/load-invoice-status-config";

const money = (value: string | null | undefined) =>
  value != null && value !== "" ? formatArMoney(value) : null;

const text = (value: string | null | undefined) => {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
};

/** `20` → "20 days". */
const invoiceTerms = (days: number | null | undefined) =>
  days == null ? null : `${days} ${days === 1 ? "day" : "days"}`;

export type ArLoadInvoiceCardProps = {
  /**
   * Where the load stands with AR, from `GET /loads/{uuid}/ar` — a loads
   * endpoint, so every role that can open the load gets the number, status,
   * batch and terms (BAC-432). Undefined while it loads.
   */
  loadAr: LoadArStatusRead | null | undefined;
  /** The load's broker — the card's last row, linking to its page; the load's fact, not AR's. */
  broker: { uuid: string; name: string } | null;
  className?: string;
};

/**
 * The Invoice card of the load page's Load info tab (Figma 2920:74189): the
 * invoice's number, amount, terms and batch, with the line's invoice status as
 * the header pill. A summary only — the full view (details, factoring,
 * waypoints, payments, fees, Edit invoice) is the invoice's own page, which
 * the number links to.
 *
 * The amount is the one figure `GET /loads/{uuid}/ar` does not carry, so it
 * comes off the invoice line (`GET /accounting/ar/invoices/{uuid}`) — for
 * viewers who may read AR; for the rest the cell stays a dash and the number
 * is plain text, since the invoice page would refuse them anyway.
 *
 * Composed into the load page at the app layer: `features/loads` may not
 * import this feature.
 */
export function ArLoadInvoiceCard({ loadAr, broker, className }: ArLoadInvoiceCardProps) {
  const canReadAr = useCan(PERMISSIONS.AR_BATCH_READ);
  const invoiceUuid = loadAr?.invoice_uuid ?? null;
  const { data: line } = useArInvoiceLineDetailQuery(invoiceUuid, { enabled: canReadAr });
  const { invoicePageHref, brokerPageHref } = useEntityDetailUrlOpeners();

  const items = useMemo((): InfoGridItem[] => {
    const invoiceNumber = text(loadAr?.invoice_number);
    return [
      {
        label: "Invoice #",
        value: invoiceNumber ? (
          canReadAr && invoiceUuid ? (
            <EntityLink href={invoicePageHref(invoiceUuid)}>{invoiceNumber}</EntityLink>
          ) : (
            <span className="text-primary">{invoiceNumber}</span>
          )
        ) : null,
      },
      { label: "Invoice amount", value: money(line?.invoice_amount) },
      { label: "Terms", value: invoiceTerms(loadAr?.invoice_terms_days) },
      { label: "Batch", value: text(loadAr?.batch_number) },
      {
        label: "Broker",
        value: broker ? (
          <EntityLink href={brokerPageHref(broker.uuid)}>{broker.name}</EntityLink>
        ) : null,
        span: "full",
      },
    ];
  }, [loadAr, line, canReadAr, invoiceUuid, broker, invoicePageHref, brokerPageHref]);

  const status = loadAr?.status ?? null;
  const statusConfig = status ? AR_LOAD_INVOICE_STATUS_CONFIG[status] : undefined;

  return (
    <InfoGridPanel
      icon={IconClipboard}
      title="Invoice"
      items={items}
      className={className}
      headerAction={
        status ? (
          <OutlineStatusBadge
            label={statusConfig?.label ?? formatArStatus(status)}
            className={statusConfig?.textClassName}
            icon={statusConfig?.icon}
          />
        ) : undefined
      }
    />
  );
}
