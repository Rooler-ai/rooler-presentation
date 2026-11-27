"use client";

import { HoverPrefetchLink } from "@/shared/ui";

import { IconArrowNarrowUpRight } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";

import type { VoiceCallRead } from "../model/types";
import { getCallStatusInfo } from "../model/call-status-config";
import { formatCallDuration, formatCallStartedAt } from "../lib/format-call";
import { voiceCallOwnerLabel } from "../model/recipient-types";
import { CallStatusBadge } from "./call-status-badge";
import { CallRecordingSection } from "./call-recording-section";

export interface VoiceCallCardProps {
  call: VoiceCallRead;
  /** Who was dialled, resolved by the consumer (shop name, driver name); falls back to the number. */
  title?: string | null;
  /** Second line (address for a shop, role for a person). Omitted → nothing. */
  subtitle?: string | null;
  /** Where "Open in Logs" goes; omit to hide the link. */
  logsHref?: string;
  className?: string;
}

/**
 * One voice call as an ActivityCard (Figma 3260:71804 "Calls made") — the
 * same canon as a shop card: name, second line, meta row, status pill. Pure
 * presentational; renders as an `<li>`, consumers wrap it in a list.
 */
export function VoiceCallCard({ call, title, subtitle, logsHref, className }: VoiceCallCardProps) {
  const { isActive } = getCallStatusInfo(call.status);
  const failedReason = call.status === "failed" ? call.ended_reason : null;
  // Consumer title → the server-resolved owner name → the dialled number.
  const heading = title ?? call.owner?.name ?? call.to_number ?? "Unknown number";
  const secondLine = subtitle ?? (call.owner ? voiceCallOwnerLabel(call.owner.type) : null);

  return (
    <li
      className={cn("flex flex-col gap-2 rounded-xl border border-line bg-surface p-2", className)}
    >
      <span className="truncate text-base/5 font-medium text-label">{heading}</span>

      {secondLine ? <p className="text-sm/5 text-label-secondary">{secondLine}</p> : null}

      <div className="flex flex-wrap items-center gap-2.5 text-sm/5 text-label-tertiary">
        <span>{formatCallStartedAt(call)}</span>
        {call.duration_seconds != null ? (
          <>
            <span className="h-3 w-px bg-line" aria-hidden="true" />
            <span>{formatCallDuration(call.duration_seconds)}</span>
          </>
        ) : null}
        {heading !== call.to_number && call.to_number ? (
          <>
            <span className="h-3 w-px bg-line" aria-hidden="true" />
            <span>{call.to_number}</span>
          </>
        ) : null}
      </div>

      {failedReason ? <p className="text-sm/5 text-accent-red">{failedReason}</p> : null}

      {/* The summary arrives after the call ends — never shown for a live call. */}
      {!isActive && call.summary ? (
        <p className="line-clamp-2 text-sm/5 text-label">{call.summary}</p>
      ) : null}

      {/* Pill row exactly as ShopPlaceCard renders its badges. */}
      <div className="flex flex-wrap items-center gap-1.5">
        <CallStatusBadge status={call.status} />
      </div>

      {/* The recording exists only once the call has ended; the section
          fetches nothing until "Listen" is pressed. */}
      {!isActive && call.recording_available ? (
        <CallRecordingSection callUuid={call.uuid} className="border-t border-line pt-2" />
      ) : null}

      {logsHref ? (
        <div className="border-t border-line pt-2">
          <HoverPrefetchLink
            href={logsHref}
            className="inline-flex items-center gap-1 text-sm/5 font-medium text-primary hover:underline"
          >
            Open in Logs
            <IconArrowNarrowUpRight className="size-4" aria-hidden="true" />
          </HoverPrefetchLink>
        </div>
      ) : null}
    </li>
  );
}
