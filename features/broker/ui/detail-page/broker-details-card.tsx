"use client";

import { TagControl } from "@/entities/tag";
import { BROKER_STATUS_CONFIG } from "@/entities/broker";
import type { BrokerRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { formatDate } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { DetailSideCard, DetailSideCardRow, OutlineStatusBadge, RatingStars } from "@/shared/ui";

/** The Figma rail renders an unset value as `---`, not an em dash. */
const DASH = "---";

const dash = (value: string | number | null | undefined) => {
  if (value === null || value === undefined) return DASH;
  const text = String(value).trim();
  return text === "" ? DASH : text;
};

/**
 * Star count for the "Credit rating" row. The API's own `credit_rating` is a
 * free-form label derived server-side and carries no scale, so the meter is
 * built from `credit_score` (0–850) instead, on the FICO bands the score is
 * scored against. The label is rendered beside the meter rather than as a
 * tooltip — it is the field's real value, and a `title` would hide it from
 * touch and keyboard users. No score → the label alone.
 */
const creditRatingStars = (score: number | null | undefined): number | null => {
  if (score === null || score === undefined) return null;
  if (score >= 800) return 5;
  if (score >= 740) return 4;
  if (score >= 670) return 3;
  if (score >= 580) return 2;
  return 1;
};

/**
 * "Broker Details" card of the detail page's right rail (Figma 3998:86527):
 * the record's identity and contact, the status as the card's trailing pill,
 * the credit rating as a star meter, and the tag control.
 *
 * The design refresh folded the old General and Contact cards of the main
 * column into this one card — the main column is now Address / Billing over
 * the AR invoices table.
 */
export function BrokerDetailsCard({ broker }: { broker: BrokerRead }) {
  const canUpdate = useCan(PERMISSIONS.BROKER_UPDATE);
  const status = broker.status ? BROKER_STATUS_CONFIG[broker.status] : undefined;
  const stars = creditRatingStars(broker.credit_score);

  return (
    <DetailSideCard
      title="Broker Details"
      action={
        status ? (
          <OutlineStatusBadge label={status.label} className={cn("px-3", status.textClassName)} />
        ) : null
      }
    >
      <DetailSideCardRow label="MC number :">{dash(broker.mc_number)}</DetailSideCardRow>
      <DetailSideCardRow label="Credit score :">{dash(broker.credit_score)}</DetailSideCardRow>
      <DetailSideCardRow label="Email :">
        <span className="block truncate" title={broker.email ?? undefined}>
          {dash(broker.email)}
        </span>
      </DetailSideCardRow>
      <DetailSideCardRow label="Phone :">{dash(broker.phone)}</DetailSideCardRow>
      <DetailSideCardRow label="Website :">
        <span className="block truncate" title={broker.website_url ?? undefined}>
          {dash(broker.website_url)}
        </span>
      </DetailSideCardRow>
      <DetailSideCardRow label="Created :">{formatDate(broker.created_at)}</DetailSideCardRow>
      <DetailSideCardRow label="Updated :">{formatDate(broker.updated_at)}</DetailSideCardRow>
      <DetailSideCardRow label="Credit rating :">
        {stars === null ? (
          dash(broker.credit_rating)
        ) : (
          <span className="flex min-w-0 items-center gap-2">
            <RatingStars rating={stars} />
            {broker.credit_rating?.trim() ? (
              <span className="truncate text-label-secondary">{broker.credit_rating}</span>
            ) : null}
          </span>
        )}
      </DetailSideCardRow>
      <DetailSideCardRow label="Tags:" className="items-start">
        <TagControl ownerType="brokers" ownerUuid={broker.uuid} disabled={!canUpdate} />
      </DetailSideCardRow>
    </DetailSideCard>
  );
}
