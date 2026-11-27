"use client";

import { cn } from "@/shared/lib/cn";
import { getInitials } from "@/shared/lib/format";

import { Avatar, AvatarFallback, AvatarImage } from "./avatar";

export interface AvatarGroupItem {
  id: string;
  /** Display name — drives the initials fallback and the image alt. */
  name: string;
  src?: string | null;
}

export type AvatarGroupSize = "xs" | "sm" | "md";

const SIZES: Record<AvatarGroupSize, { avatar: string; overlap: string }> = {
  /* 20px — table cells and dense rows. */
  xs: { avatar: "size-5 text-[9px]", overlap: "-ml-1.5" },
  /* 24px — cards, detail rows. */
  sm: { avatar: "size-6 text-[10px]", overlap: "-ml-2" },
  /* 32px — headers and panels. */
  md: { avatar: "size-8 text-xs", overlap: "-ml-2.5" },
};

export interface AvatarGroupProps {
  items: readonly AvatarGroupItem[];
  /** Avatars drawn before the rest collapse into a `+N` tally. */
  max?: number;
  size?: AvatarGroupSize;
  className?: string;
}

/**
 * Overlapping avatar stack (the shadcn "avatar group" pattern) — the first
 * `max` people as initials/photos ringed in the page surface, the rest as a
 * `+N` tally. Fills are opaque tokens on purpose — an alpha wash would show
 * the neighbour through the overlap. Presentation only: pair it with a
 * `Tooltip` when the reader needs the names (see `TeamAvatarGroup` in
 * `@/entities/team`).
 */
export function AvatarGroup({ items, max = 3, size = "sm", className }: AvatarGroupProps) {
  const sizing = SIZES[size];
  const visible = items.slice(0, max);
  const overflow = items.length - visible.length;

  return (
    <span data-slot="avatar-group" className={cn("inline-flex items-center", className)}>
      {visible.map((item, index) => (
        <Avatar
          key={item.id}
          className={cn(sizing.avatar, "ring-2 ring-surface", index > 0 && sizing.overlap)}
        >
          {item.src ? <AvatarImage src={item.src} alt={item.name} /> : null}
          <AvatarFallback className="bg-primary-disabled-light font-semibold uppercase tracking-tight text-primary">
            {getInitials(item.name)}
          </AvatarFallback>
        </Avatar>
      ))}
      {overflow > 0 ? (
        <span
          className={cn(
            sizing.avatar,
            sizing.overlap,
            // `relative` puts the tally in the same paint order as the Radix
            // avatars (positioned) — without it the negative margin tucks it
            // UNDER the last avatar instead of over it.
            "relative inline-flex shrink-0 items-center justify-center rounded-full bg-surface-secondary font-medium text-label-secondary ring-2 ring-surface",
          )}
        >
          +{overflow}
        </span>
      ) : null}
    </span>
  );
}
