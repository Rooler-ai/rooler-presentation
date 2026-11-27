"use client";

import { InfoGridCard, type InfoGridItem } from "@/shared/ui";
import { IconCreditCard02 } from "@/shared/ui/icons";
import type { BrokerRead } from "@/shared/api/generated/models";

/** `"quick_pay"` → `"Quick pay"`; the API's own word, made readable. */
const humanize = (value: string | null | undefined): string | null =>
  value ? value.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()) : null;

/** `"ach"` and `"pod"` are read as words unless they are shouted. */
const PAYMENT_METHOD_LABELS: Record<string, string> = {
  check: "Check",
  ach: "ACH",
  wire: "Wire",
  other: "Other",
};

const REQUIRED_DOC_LABELS: Record<string, string> = {
  rate_confirmation: "Rate confirmation",
  pod: "Proof of delivery (POD)",
  bol: "Bill of lading (BOL)",
  invoice: "Invoice",
};

/** The billing address as one line, or null when nothing is filled in. */
const billingAddress = (broker: BrokerRead): string | null => {
  const parts = [
    broker.billing_address_line1,
    broker.billing_address_line2,
    broker.billing_city,
    broker.billing_state,
    broker.billing_postal_code,
    broker.billing_country,
  ].filter((part): part is string => Boolean(part && part.trim()));
  return parts.length ? parts.join(", ") : null;
};

/**
 * "Billing" card of the broker detail page's Main tab (view mode) — how this
 * broker pays: billing mode, net terms, method, where the invoice goes, and
 * which documents their loads must carry.
 *
 * Every field here comes back on `GET /brokers/{uuid}` and had nowhere to be
 * read: the page showed the company, its contact and its address, and stopped —
 * so net terms and the billing email lived only in whatever created them.
 *
 * `billing_same_as_address` is rendered as the answer rather than a raw flag:
 * when it is on the invoice goes to the company address above, and repeating
 * that address here would suggest a second, independently-editable one.
 */
export function BrokerBillingCard({
  broker,
  className,
}: {
  broker: BrokerRead;
  className?: string;
}) {
  const docs = (broker.required_docs ?? [])
    .map((slug) => REQUIRED_DOC_LABELS[slug] ?? humanize(slug))
    .filter((label): label is string => Boolean(label));

  const items: InfoGridItem[] = [
    { label: "Billing type", value: humanize(broker.billing_type) },
    {
      label: "Payment terms",
      value: broker.terms_days != null ? `NET ${broker.terms_days}` : null,
    },
    {
      label: "Payment method",
      value: broker.payment_method
        ? (PAYMENT_METHOD_LABELS[broker.payment_method] ?? humanize(broker.payment_method))
        : null,
    },
    { label: "Billing email", value: broker.billing_email },
    {
      label: "Billing address",
      value: broker.billing_same_as_address
        ? "Same as the company address"
        : billingAddress(broker),
      span: "full",
    },
    {
      // Empty means the company default applies, which is not the same as "no
      // documents required" — say which it is.
      label: "Required documents",
      value: docs.length ? docs.join(", ") : "Company default",
      span: "full",
    },
  ];

  return (
    <InfoGridCard icon={IconCreditCard02} title="Billing" items={items} className={className} />
  );
}
