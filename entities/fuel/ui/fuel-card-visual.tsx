"use client";

import type { FuelCardNetwork, FuelCardStatus } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { IconCopy06 } from "@/shared/ui/icons";
import { showErrorToast, showSuccessToast } from "@/shared/ui/toast-helpers";

import { FUEL_CARD_NETWORK_LABELS } from "../model/labels";

/** Digits the plastic shows before anything is typed — four groups of four. */
const PLACEHOLDER_LENGTH = 16;
const GROUP_SIZE = 4;

/**
 * The plastic carries the card's state (Figma 1113:72002): live cards are
 * green, suspended amber, a lost card goes graphite and a cancelled one red.
 * Raw hex on purpose — these are the card artwork, not app surfaces, so they
 * have no design token and must not follow the light/dark palette.
 */
const STATUS_GRADIENTS: Record<FuelCardStatus, string> = {
  active: "bg-[linear-gradient(-64.69deg,#25a244_4.12%,#3fb85d_117.94%)]",
  suspended: "bg-[linear-gradient(-64.69deg,#d28c39_4.12%,#cb8534_117.94%)]",
  lost: "bg-[linear-gradient(-64.69deg,#2d2c2c_4.12%,#625959_117.94%)]",
  cancelled: "bg-[linear-gradient(-64.69deg,#ae3434_4.12%,#e34848_117.94%)]",
};

/**
 * Card numbers read in 4-digit groups, the way they are embossed on the
 * plastic. Any spacing the caller already applied is re-grouped.
 */
const groupsOfFour = (value: string): string[] =>
  value.match(new RegExp(`.{1,${GROUP_SIZE}}`, "g")) ?? [];

export interface FuelCardVisualProps {
  network: FuelCardNetwork;
  /** Drives the card's colour. Defaults to `active` — a card being created is live. */
  status?: FuelCardStatus;
  /** Full or masked number — the caller decides how much of it to reveal. */
  cardNumber?: string | null;
  nickname?: string | null;
  /** Who holds the card — falls back to "Nobody yet". */
  holder?: string | null;
  /** Preformatted line under the holder (Figma 1083:65027) — since when they hold it. */
  holderSince?: string | null;
  /** Show a copy button next to the number (Figma 1113:71982) — detail views. */
  copyable?: boolean;
  /** Width/margin overrides; the card is fluid up to its 400px design width. */
  className?: string;
}

/**
 * Plastic fuel card (Figma 1083:63150): green gradient, network plate, number
 * over nickname, holder on the base. Empty fields render as dimmed
 * placeholders, so it doubles as the live preview of the Add card form.
 */
export function FuelCardVisual({
  network,
  status = "active",
  cardNumber,
  nickname,
  holder,
  holderSince,
  copyable = false,
  className,
}: FuelCardVisualProps) {
  const entered = (cardNumber ?? "").replace(/\s+/g, "");
  // A raw number is still being typed — the digits that aren't there yet stay
  // on the card as dimmed zeros. A masked value ("•••• 3919") is shown as-is,
  // since there is nothing left to type into it.
  const isRawNumber = /^\d*$/.test(entered);
  const displayNumber = isRawNumber ? entered.padEnd(PLACEHOLDER_LENGTH, "0") : entered;

  return (
    <div
      className={cn(
        "flex w-full max-w-[400px] flex-col overflow-hidden rounded-[20px] transition-colors",
        STATUS_GRADIENTS[status] ?? STATUS_GRADIENTS.active,
        className,
      )}
    >
      <div className="flex items-center justify-between p-4">
        <div className="flex items-center gap-2">
          {/* Static brand/graphic SVGs — plain <img> keeps them out of the
              image optimizer, which rejects SVG by default. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logos/rooler-mark-white.svg" alt="" width={24} height={24} aria-hidden />
          <span className="text-base leading-7 font-medium text-white">
            {FUEL_CARD_NETWORK_LABELS[network] ?? network}
          </span>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/svg/fuel-card-chip.svg" alt="" width={32} height={24} aria-hidden />
      </div>

      <div className="flex flex-col border-y border-white/20 p-4">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={cn(
              "flex min-w-0 gap-2 overflow-hidden text-[22px] leading-[26px] tabular-nums",
              // Embossed digits read heavier than the empty template (Figma 1083:65023).
              entered ? "font-semibold" : "font-medium",
            )}
          >
            {groupsOfFour(displayNumber).map((group, index) => {
              // How much of this group the user has actually typed.
              const typed = Math.min(
                Math.max(entered.length - index * GROUP_SIZE, 0),
                group.length,
              );
              return (
                <span key={index}>
                  {typed > 0 ? <span className="text-white">{group.slice(0, typed)}</span> : null}
                  {typed < group.length ? (
                    <span className="text-white/20">{group.slice(typed)}</span>
                  ) : null}
                </span>
              );
            })}
          </span>
          {copyable && entered ? (
            <button
              type="button"
              aria-label="Copy card number"
              title="Copy card number"
              className="shrink-0 cursor-pointer text-white/70 transition-colors hover:text-white"
              onClick={() => {
                navigator.clipboard
                  .writeText(entered)
                  .then(() => showSuccessToast("Card number copied"))
                  .catch(() => showErrorToast("Could not copy the card number"));
              }}
            >
              <IconCopy06 className="size-5" aria-hidden />
            </button>
          ) : null}
        </div>
        <span
          className={cn(
            "truncate text-base leading-[22px] font-medium",
            nickname?.trim() ? "text-white/70" : "text-white/40",
          )}
        >
          {nickname?.trim() || "Nickname"}
        </span>
      </div>

      <div className="flex flex-col px-4 py-3">
        <span className="truncate text-base leading-[22px] font-medium text-white">
          {holder?.trim() || "Nobody yet"}
        </span>
        {holderSince?.trim() ? (
          <span className="truncate text-sm leading-5 font-medium text-white/70 tabular-nums">
            {holderSince}
          </span>
        ) : null}
      </div>
    </div>
  );
}
