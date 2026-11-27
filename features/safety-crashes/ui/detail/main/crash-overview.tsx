"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import {
  SafetyFactStrip,
  SafetyFactStripSkeleton,
  SafetySkeletonLine,
  SafetyToneChip,
  SafetyWhatHappened,
} from "@/entities/safety";
import type { CrashDetail } from "@/shared/api/generated/models";
import { useScopeKey } from "@/shared/tenancy";

import { crashKeys } from "../../../api/query-keys";
import {
  crashFactStrip,
  crashIncidentLine,
  whatHappenedChips,
  whatHappenedView,
} from "../../../lib/crash-main";

/** How often, and how many times at most, a pending "What happened" is re-read. */
const PENDING_POLL_MS = 5_000;
const PENDING_POLL_LIMIT = 24;

/**
 * While Rooler rewrites "What happened" (`pending`, about 30 seconds after the
 * last change) re-read the crash itself every few seconds — only its exact
 * key — and stop once the text lands or after two minutes (the claim page's
 * rule).
 */
const useRefetchWhileWriting = (crashUuid: string, pending: boolean) => {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  useEffect(() => {
    if (!pending) return;
    let ticks = 0;
    const timer = window.setInterval(() => {
      ticks += 1;
      if (ticks > PENDING_POLL_LIMIT) {
        window.clearInterval(timer);
        return;
      }
      void queryClient.invalidateQueries({
        queryKey: crashKeys.detail(scopeKey, crashUuid),
        exact: true,
      });
    }, PENDING_POLL_MS);
    return () => window.clearInterval(timer);
  }, [pending, queryClient, scopeKey, crashUuid]);
};

/**
 * Main's top panel (Figma 6159:97173, 6159:96794): the fact strip — Severity
 * · Post-accident test · Preventability · Crash points today — then "What
 * happened" (handoff 39): the crash type (read-only, the server's label for
 * the crash's date), work zone and vehicles as chips, the text — a person's,
 * or Rooler's from FMCSA's record, the police report… — with who wrote it,
 * what isn't on file yet in amber, "Updating…" while a rewrite is queued, and
 * the incident line. Nothing written and nothing pending: no story at all.
 */
export function CrashOverview({ crash }: { crash: CrashDetail }) {
  const chips = whatHappenedChips(crash);
  const { story, caption, missing, pending } = whatHappenedView(crash);
  useRefetchWhileWriting(crash.uuid, pending);

  return (
    <>
      <SafetyFactStrip label="At a glance" items={crashFactStrip(crash)} />
      <SafetyWhatHappened
        line={crashIncidentLine(crash)}
        chips={
          chips.length > 0 ? chips.map((chip) => <SafetyToneChip key={chip} label={chip} />) : null
        }
      >
        {story || pending ? (
          <>
            {story}
            {/* Spans: the kit wraps the story in a <p>. */}
            {missing ? (
              <span className="mt-2 block text-xs/5 text-accent-orange">{missing}</span>
            ) : null}
            {pending ? (
              <span
                role="status"
                className={
                  story ? "mt-2 block text-xs/5 text-label-tertiary" : "text-label-tertiary"
                }
              >
                {story ? "Updating…" : "Rooler is writing what happened…"}
              </span>
            ) : caption ? (
              <span className="mt-2 block text-xs/5 text-label-tertiary">{caption}</span>
            ) : null}
          </>
        ) : null}
      </SafetyWhatHappened>
    </>
  );
}

/** The top panel while the crash loads, in its shape. */
export function CrashOverviewSkeleton() {
  return (
    <>
      <SafetyFactStripSkeleton />
      <div className="flex flex-col overflow-hidden rounded-2xl border border-line">
        <div className="bg-surface-card p-3">
          <SafetySkeletonLine box="h-6" bar="h-4 w-32" />
        </div>
        <div className="flex flex-col gap-2 px-3 py-2">
          <SafetySkeletonLine box="h-5" bar="h-3.5 w-11/12" />
          <SafetySkeletonLine box="h-5" bar="h-3.5 w-2/3" />
          <SafetySkeletonLine box="h-5" bar="h-3 w-1/2" />
        </div>
      </div>
    </>
  );
}
