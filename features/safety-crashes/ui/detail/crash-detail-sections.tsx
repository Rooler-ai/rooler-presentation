"use client";

import type { ReactNode } from "react";

import { SAFETY_TONE_CLASSES, SafetySectionCard } from "@/entities/safety";
import { formatLongDate } from "@/entities/safety/lib/dates";
import type { CrashDetail } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { showApiErrorToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconLock01 } from "@/shared/ui/icons";

import { useResolveCrashMatchMutation } from "../../hooks/use-crash-mutations";
import { useCrashPermissions } from "../../hooks/use-crash-permissions";
import { useCrashMatchQuery } from "../../hooks/use-crash-queries";

/** A titled card of the crash page. */
export function CrashSection({
  title,
  action,
  children,
  className,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <SafetySectionCard title={title} action={action} className={cn("py-4", className)}>
      {children}
    </SafetySectionCard>
  );
}

/**
 * "Needs a person": the crash's open match card — why Rooler couldn't pick the
 * driver (the card's reason, else the crash's `match_reason`, handoff 40) and
 * a button per driver the evidence names. Without the card (it failed to
 * load), the crash's reason alone, so the crash never reads as matched.
 */
export function CrashMatchCard({
  matchUuid,
  matchReason,
}: {
  matchUuid: string;
  /** `CrashDetail.match_reason`. */
  matchReason?: string | null;
}) {
  const { canUpdate } = useCrashPermissions();
  const { data: match, isPending, isError } = useCrashMatchQuery(matchUuid);
  const resolve = useResolveCrashMatchMutation();
  const fallbackReason = matchReason?.trim() || null;

  if (isError && !fallbackReason) return null;

  return (
    <CrashSection title="Needs a person" className={SAFETY_TONE_CLASSES.attention.border}>
      {isError ? (
        <p className="text-[13px]/5 text-label">{fallbackReason}</p>
      ) : isPending || !match ? (
        <Skeleton className="h-10 rounded-lg" />
      ) : (
        <>
          {match.reason || fallbackReason ? (
            <p className="text-[13px]/5 text-label">{match.reason || fallbackReason}</p>
          ) : null}
          {match.asked_text ? (
            <p className="text-[13px]/5 text-label-secondary">{match.asked_text}</p>
          ) : null}
          {canUpdate && match.candidates && match.candidates.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {match.candidates.map((driver) => (
                <Button
                  key={driver.uuid}
                  type="button"
                  variant="outline"
                  className="h-9 rounded-xl"
                  disabled={resolve.isPending}
                  onClick={() =>
                    resolve.mutate(
                      { matchUuid, body: { driver_uuid: driver.uuid } },
                      {
                        onError: (error) => showApiErrorToast(error, "Couldn't link the driver."),
                      },
                    )
                  }
                >
                  {resolve.isPending && resolve.variables?.body.driver_uuid === driver.uuid ? (
                    <Spinner className="size-4" />
                  ) : null}
                  It was {driver.full_name ?? "this driver"}
                </Button>
              ))}
            </div>
          ) : null}
        </>
      )}
    </CrashSection>
  );
}

/**
 * The legal hold on the crash's records (`held`, handoffs 08 and 42): "On
 * since …" (the day Rooler learned of the crash when the hold started later),
 * the server's sentence, what may already be gone when Rooler learned late
 * (amber), and — with no truck or driver matched — that it keeps every
 * company record for those dates.
 */
export function CrashHeldBox({ held }: { held: NonNullable<CrashDetail["held"]> }) {
  const since = formatLongDate(held.dated_from ?? held.started_on ?? held.start ?? null);
  return (
    <section
      className={cn(
        "flex items-start gap-3 rounded-xl border bg-surface-card px-5 py-4",
        SAFETY_TONE_CLASSES.warning.border,
      )}
    >
      <IconLock01 className="mt-0.5 size-5 shrink-0 text-accent-orange" aria-hidden />
      <div className="flex min-w-0 flex-col gap-1">
        <h2 className="text-[15px]/6 font-semibold text-label">
          Legal hold{since ? ` · On since ${since}` : ""}
        </h2>
        {held.late_line?.trim() ? (
          <p className="text-[13px]/5 text-accent-orange">{held.late_line}</p>
        ) : null}
        <p className="text-[13px]/5 text-label">{held.line}</p>
        {held.company_wide ? (
          <p className="text-[13px]/5 text-label">
            Covers all company records for these dates; no truck or driver matched yet
          </p>
        ) : null}
        <p className="text-[13px]/5 text-label-secondary">
          Released from the crash file only, with counsel’s approval.
        </p>
      </div>
    </section>
  );
}
