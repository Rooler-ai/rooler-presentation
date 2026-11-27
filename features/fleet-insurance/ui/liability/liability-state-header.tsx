"use client";

import type { LiabilityRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { IconAlertTriangle, IconInfoCircle, IconShieldTick, IconXCircle } from "@/shared/ui/icons";

import { lastSyncLine, liabilityStateView } from "../../lib/liability";
import type { InsuranceTone } from "../../model/types";
import {
  LIABILITY_TONE_CARD_CLASS,
  LIABILITY_TONE_TEXT_CLASS,
  LiabilityChip,
} from "./liability-ui";

const TONE_ICON: Record<InsuranceTone, typeof IconShieldTick> = {
  ok: IconShieldTick,
  warn: IconAlertTriangle,
  bad: IconXCircle,
  info: IconInfoCircle,
  muted: IconInfoCircle,
};

/** The overall state, what Rooler watches (USDOT + dockets) and when the files were last read. */
export function LiabilityStateHeader({ read }: { read: LiabilityRead }) {
  const view = liabilityStateView(read);
  const Icon = TONE_ICON[view.tone];
  const dockets = read.carrier.dockets ?? [];

  return (
    <section
      className={cn(
        "flex flex-col gap-3 rounded-xl border p-4",
        LIABILITY_TONE_CARD_CLASS[view.tone],
      )}
    >
      <div className="flex items-start gap-3">
        <Icon
          className={cn("mt-0.5 size-5 shrink-0", LIABILITY_TONE_TEXT_CLASS[view.tone])}
          aria-hidden
        />
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className={cn("text-base font-semibold", LIABILITY_TONE_TEXT_CLASS[view.tone])}>
            {view.title}
          </h2>
          {view.body ? <p className="text-sm text-label-secondary">{view.body}</p> : null}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 pl-8 text-xs text-label-tertiary">
        {read.carrier.usdot_number ? (
          <LiabilityChip>USDOT {read.carrier.usdot_number}</LiabilityChip>
        ) : null}
        {dockets.map((docket) => (
          <LiabilityChip key={docket}>{docket}</LiabilityChip>
        ))}
        {read.carrier.watched ? <span>{lastSyncLine(read.last_sync)}</span> : null}
      </div>
    </section>
  );
}
