"use client";

import { InfoGridCard, type InfoGridItem } from "@/shared/ui";
import { IconCreditCard02 } from "@/shared/ui/icons";
import { formatPaymentMethod, formatPaymentTerms } from "@/entities/vendor";
import type { VendorRead } from "@/shared/api/generated/models";

/** "Billing" card of the vendor detail page's Main tab (view mode) — tax id, payment terms/method, notes. */
export function VendorBillingCard({
  vendor,
  className,
}: {
  vendor: VendorRead;
  className?: string;
}) {
  // `formatPaymentTerms`/`formatPaymentMethod` return their own "—"
  // placeholder when unset; pass `null` instead so `InfoGrid` renders its
  // "---" placeholder — one glyph for "not set" across the whole grid.
  const items: InfoGridItem[] = [
    { label: "Tax ID (EIN / SSN)", value: vendor.tax_id },
    {
      label: "Payment terms",
      value:
        vendor.payment_terms_days != null ? formatPaymentTerms(vendor.payment_terms_days) : null,
    },
    {
      label: "Payment method",
      value: vendor.payment_method ? formatPaymentMethod(vendor.payment_method) : null,
      span: "full",
    },
    { label: "Notes", value: vendor.notes, span: "full" },
  ];

  return (
    <InfoGridCard icon={IconCreditCard02} title="Billing" items={items} className={className} />
  );
}
