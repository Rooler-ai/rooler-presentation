"use client";

import { useState } from "react";

import type { CompanySummary } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { CompanyBadge, OutlineStatusBadge } from "@/shared/ui";
import { IconCheckCircle } from "@/shared/ui/icons";

import { partnerInitials } from "../../lib/partner-initials";

/** Text colour of the card's status pill — the border stays neutral, per the design. */
export type PartnerCardTone = "connected" | "pending" | "closed";

const TONE_CLASS: Record<PartnerCardTone, string> = {
  connected: "text-accent-green",
  pending: "text-amber-600",
  closed: "text-label-tertiary",
};

export interface PartnerCardProps {
  name: string;
  /**
   * The partner's mark (`EdiPartnerRead.logo_url`, BAC-377). Absent on a setup
   * request, which has no partner record behind it yet.
   */
  logoUrl?: string | null;
  statusLabel: string;
  tone: PartnerCardTone;
  /**
   * The company this counterparty trades with — pass it only while
   * `useShowCompanyColumn()` is true (the board spans several companies).
   * Not clickable: the whole card is already a button.
   */
  company?: CompanySummary;
  onOpen: () => void;
}

/**
 * One counterparty on the Partners board (Figma 3435:43341): a fixed 201px
 * card holding the partner's mark, its name, and a status pill.
 *
 * The mark is the partner's logo where there is one, and their initials where
 * there is not — most partners will have no logo on day one, and a setup
 * request has no partner record to carry one, so the tile must never be empty.
 */
export function PartnerCard({
  name,
  logoUrl,
  statusLabel,
  tone,
  company,
  onOpen,
}: PartnerCardProps) {
  /**
   * The URL whose image failed to load, not a boolean: a permanent object URL
   * can still 404 after the object is deleted, and remembering WHICH url broke
   * means a partner whose logo is replaced gets a fresh attempt without an
   * effect to reset the flag.
   */
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showLogo = Boolean(logoUrl) && failedUrl !== logoUrl;

  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex w-[201px] cursor-pointer flex-col items-center gap-3 overflow-hidden rounded-xl border border-line bg-surface p-3 text-center transition-colors hover:border-primary/40"
    >
      <span
        aria-hidden
        className="flex h-20 w-full items-center justify-center overflow-hidden rounded-[10px] border border-line bg-surface-card text-xl font-semibold text-label-tertiary"
      >
        {showLogo ? (
          // Plain <img>: a partner's logo can be hosted anywhere, and
          // `next/image` would need every such host in `remotePatterns`.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={logoUrl!}
            alt=""
            className="max-h-full max-w-full object-contain p-2"
            onError={() => setFailedUrl(logoUrl!)}
          />
        ) : (
          partnerInitials(name)
        )}
      </span>
      {/* `min-w-0` on the flex child, or a long name pushes past the card. */}
      <span className="w-full min-w-0 truncate text-sm font-medium text-label" title={name}>
        {name}
      </span>
      {company ? <CompanyBadge company={company} className="text-label-secondary" /> : null}
      <OutlineStatusBadge
        label={statusLabel}
        className={cn(TONE_CLASS[tone])}
        icon={tone === "connected" ? IconCheckCircle : undefined}
      />
    </button>
  );
}
