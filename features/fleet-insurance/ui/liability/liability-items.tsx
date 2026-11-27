"use client";

import type { LiabilityItemRead } from "@/shared/api/generated/models";
import { formatDate, toIsoDate } from "@/shared/lib/format";
import { IconArrowNarrowUpRight, IconClipboardCheck } from "@/shared/ui/icons";

import { itemDueLine } from "../../lib/liability";
import { LiabilityPill, LiabilitySection } from "./liability-ui";
import { ScopedLink } from "@/shared/ui";

/** The open liability compliance items, deep-linked to Safety · Compliance. */
export function LiabilityItems({ items }: { items: readonly LiabilityItemRead[] }) {
  const today = toIsoDate(new Date());

  return (
    <LiabilitySection
      title="Open compliance items"
      icon={IconClipboardCheck}
      aside={
        <ScopedLink
          href={`/safety/compliance`}
          className="flex items-center gap-1 text-xs text-label-secondary hover:text-label"
        >
          Safety · Compliance <IconArrowNarrowUpRight className="size-3.5" aria-hidden />
        </ScopedLink>
      }
    >
      <ul className="divide-y divide-line">
        {items.map((item) => {
          const due = itemDueLine(item, today);
          return (
            <li
              key={item.uuid}
              className="flex flex-wrap items-center gap-2 py-2.5 first:pt-0 last:pb-0"
            >
              <span className="text-sm text-label">{item.title}</span>
              {item.blocking ? (
                <LiabilityPill tone="bad">Blocks every unit</LiabilityPill>
              ) : (
                <LiabilityPill tone="warn">Not blocking</LiabilityPill>
              )}
              <span className="ml-auto text-xs text-label-tertiary">
                {due ?? (item.raised_at ? `Since ${formatDate(item.raised_at)}` : null)}
              </span>
            </li>
          );
        })}
      </ul>
    </LiabilitySection>
  );
}
