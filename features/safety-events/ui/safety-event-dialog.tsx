"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import type { SafetyEventDetail } from "@/shared/api/generated/models";
import { safetyEventsGetSafetyEventMedia } from "@/shared/api/generated/safety-events/safety-events";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { httpStatusOf, logger } from "@/shared/lib";
import { cn } from "@/shared/lib/cn";
import { titleCase } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  FormModal,
  ReportingBoundary,
  ScopedLink,
  TruncatedText,
  copyToClipboardWithToast,
  showApiErrorToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { KanbanCardDialog, KanbanCardDialogSpinner } from "@/shared/ui/kanban-card-dialog";
import { IconCopy06, IconEye, IconUserPlus01 } from "@/shared/ui/icons";

import { useSafetyEventDialog } from "../hooks/use-safety-event-dialog";
import {
  useCompanyTimeZone,
  useRequestCoachingCall,
  useReviewSafetyEvent,
  useSafetyEventDetail,
} from "../hooks/use-safety-events";
import {
  LOCATION_NOT_REPORTED,
  eventLocationLabel,
  firstName,
  formatEventTime,
  formatScoreDelta,
  peakAlertUuid,
} from "../lib/event-format";
import {
  REVIEW_ACTION_BUTTON_LABEL,
  coachingMethodLabel,
  coachingSummary,
  dismissReasonLabel,
  newestFirst,
  nextReviewActions,
  reviewHistoryLabel,
} from "../model/review";
import { AssignDriverDialog } from "./assign-driver-dialog";
import { EventLocationMap } from "./event-location-map";
import { EventStatusChip } from "./event-status-chip";
import { MarkCoachableDialog } from "./mark-coachable-dialog";
import { CoachedDialog, DismissDialog } from "./review-dialogs";

const IMAGE_URL = /\.(jpe?g|png|gif|webp)(\?|#|$)/i;

const PROVIDER_LABEL: Record<string, string> = { motive: "Motive", samsara: "Samsara" };
const providerLabel = (provider: string) => PROVIDER_LABEL[provider] ?? titleCase(provider);

/**
 * One safety event as a dialog over the page that lists it (Safety › Events,
 * the driver's Events tab), opened by `?event=<uuid>` (`useSafetyEventDialog`):
 * the board's record dialog (`KanbanCardDialog`) at 1200px, laid out after
 * Figma 5949:98425 (`EventBody`). Every action applies to the whole group of
 * alerts. Mount it once per page.
 */
export function SafetyEventDialog() {
  const { eventUuid, closeEvent } = useSafetyEventDialog();
  const { data: event, isLoading, isError, error, refetch } = useSafetyEventDetail(eventUuid);
  const loaded = Boolean(eventUuid && event && event.uuid === eventUuid);

  return (
    <KanbanCardDialog
      open={eventUuid !== null}
      onClose={closeEvent}
      title={loaded && event ? event.label : "Safety event"}
      titleAddon={
        loaded && event ? (
          <EventStatusChip status={event.review_status} label={event.status_label} />
        ) : null
      }
      loaded={loaded}
      size="2xl"
    >
      {loaded && event ? (
        <ReportingBoundary name="safety-event-dialog" variant="compact">
          <EventBody event={event} />
        </ReportingBoundary>
      ) : isError ? (
        <div className="flex flex-col items-center gap-3 py-10 text-sm/5 text-label-secondary">
          {httpStatusOf(error) === 404 ? (
            <p>This event wasn&apos;t found. It may have been removed.</p>
          ) : (
            <>
              <p>This event couldn&apos;t be loaded.</p>
              <Button
                type="button"
                variant="outline"
                className="h-9 rounded-[10px]"
                onClick={() => void refetch()}
              >
                Try again
              </Button>
            </>
          )}
        </div>
      ) : isLoading || eventUuid ? (
        <KanbanCardDialogSpinner />
      ) : null}
    </KanbanCardDialog>
  );
}

/** A 16px-radius card of the dialog (Figma 5949:98425); `muted` = the grey ones on the right. */
const cardClass = "rounded-2xl border border-line";
const mutedCardClass = cn(cardClass, "bg-surface-card");
const linkClass = "text-primary underline [text-underline-position:from-font] hover:opacity-80";

/**
 * The event after Figma 5949:98425: on the left the map beside what was
 * measured, when and where, over the alerts beside the review history (each
 * list scrolls in its card); on the right a 280px column — the event's
 * details, the video, and what it costs the score with the review buttons.
 * Below `lg` the parts stack and the body scrolls as one.
 */
function EventBody({ event }: { event: SafetyEventDetail }) {
  const timeZone = useCompanyTimeZone();

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto lg:flex-row lg:overflow-hidden">
      <div className="flex min-w-0 flex-1 flex-col gap-2 lg:min-h-0">
        <div className="grid shrink-0 gap-2 md:h-[214px] md:grid-cols-2">
          <EventLocationMap latitude={event.latitude} longitude={event.longitude} />
          <EventFacts event={event} timeZone={timeZone} />
        </div>
        <div className="grid gap-2 md:grid-cols-2 lg:min-h-0 lg:flex-1 lg:grid-rows-[minmax(0,1fr)]">
          <AlertsCard event={event} timeZone={timeZone} />
          <HistoryCard event={event} timeZone={timeZone} />
        </div>
      </div>
      <EventRail event={event} />
    </div>
  );
}

/** Measured · When · Where, one bordered row each (Figma 5966:98705). */
function EventFacts({ event, timeZone }: { event: SafetyEventDetail; timeZone: string | null }) {
  const location = eventLocationLabel(event.location);
  const row = "flex flex-col gap-0.5 px-3 py-2 text-sm/5 font-medium";
  return (
    <div className={cn(cardClass, "flex min-w-0 flex-col divide-y divide-line overflow-hidden")}>
      <div className={row}>
        <span className="text-label-tertiary">Measured</span>
        <span className="text-label">{event.detail || event.label}</span>
      </div>
      <div className={row}>
        <span className="text-label-tertiary">When</span>
        <span className="text-label">
          {formatEventTime(event.occurred_at, timeZone)}
          {event.duration_s ? (
            <span className="text-label-secondary"> · lasted {event.duration_s} s</span>
          ) : null}
        </span>
      </div>
      <div className={cn(row, "flex-1")}>
        <span className="text-label-tertiary">Where</span>
        {location === LOCATION_NOT_REPORTED ? (
          <span className="text-muted-foreground">{location}</span>
        ) : (
          <span className="flex min-w-0 items-center gap-2">
            <TruncatedText lines={2} className="text-label">
              {location}
            </TruncatedText>
            <button
              type="button"
              aria-label="Copy the address"
              title="Copy the address"
              onClick={() => void copyToClipboardWithToast(location, "Address")}
              className="shrink-0 cursor-pointer rounded-md text-label hover:text-primary focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:outline-none"
            >
              <IconCopy06 className="size-4" aria-hidden />
            </button>
          </span>
        )}
      </div>
    </div>
  );
}

/** A white card with a grey title bar and a list that scrolls under it (Alerts, History). */
function ListCard({
  title,
  count,
  children,
}: {
  title: string;
  count?: number;
  children: ReactNode;
}) {
  return (
    <section className={cn(cardClass, "flex min-w-0 flex-col overflow-hidden bg-surface")}>
      <h3 className="flex shrink-0 items-center gap-2 border-b border-line bg-surface-card p-3 text-sm/5 font-semibold text-label">
        {title}
        {count !== undefined ? (
          <span className="font-medium text-label-secondary tabular-nums">{count}</span>
        ) : null}
      </h3>
      <div className="max-h-72 min-h-0 flex-1 overflow-y-auto lg:max-h-none">{children}</div>
    </section>
  );
}

/** Every alert of the group, in the provider's order; the one that set the reading in red. */
function AlertsCard({ event, timeZone }: { event: SafetyEventDetail; timeZone: string | null }) {
  const alerts = event.alerts ?? [];
  const peak = peakAlertUuid(alerts);
  return (
    <ListCard title="Alerts" count={alerts.length > 1 ? alerts.length : undefined}>
      {alerts.length === 0 ? (
        <p className="px-3 py-2 text-sm/5 font-medium text-label-secondary">No alerts.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line px-3">
          {alerts.map((alert) => {
            const speed =
              alert.speed_mph != null
                ? alert.posted_speed_limit_mph != null
                  ? `${Math.round(alert.speed_mph)} mph in a ${Math.round(alert.posted_speed_limit_mph)}`
                  : `${Math.round(alert.speed_mph)} mph`
                : null;
            const isPeak = alert.uuid === peak;
            return (
              <li
                key={alert.uuid}
                className={cn(
                  "flex items-center justify-between gap-4 py-2 text-sm/5 font-medium",
                  isPeak ? "text-accent-red" : "text-label",
                )}
              >
                <span className="min-w-0 truncate">{alert.detail || speed || event.label}</span>
                <span className={cn("shrink-0 tabular-nums", !isPeak && "text-label-secondary")}>
                  {formatEventTime(alert.occurred_at, timeZone)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </ListCard>
  );
}

/** The review history, newest first, two to a row (Figma 5969:72155). */
function HistoryCard({ event, timeZone }: { event: SafetyEventDetail; timeZone: string | null }) {
  const reviews = newestFirst(event.reviews ?? []);
  return (
    <ListCard title="History">
      {reviews.length === 0 ? (
        <p className="px-3 py-2 text-sm/5 font-medium text-label-secondary">No reviews yet.</p>
      ) : (
        <ol className="grid grid-cols-2">
          {reviews.map((row) => {
            const how = coachingMethodLabel(row.method) ?? dismissReasonLabel(row.reason);
            return (
              <li
                key={row.uuid}
                className="flex min-w-0 flex-col gap-0.5 border-b border-line px-3 py-2 text-sm/5 font-medium odd:border-r"
              >
                <span className="text-label-tertiary">
                  {reviewHistoryLabel(row.action)}
                  {how ? ` · ${how}` : ""}
                </span>
                <span className="text-label">
                  {[row.by?.full_name, formatEventTime(row.created_at, timeZone)]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
                {row.note ? <span className="text-label-secondary">{row.note}</span> : null}
              </li>
            );
          })}
        </ol>
      )}
    </ListCard>
  );
}

/**
 * A row of the details card (Figma 5949:98535): the name, then a short value.
 * The card is a grid whose name column is at least Figma's 100px and as wide
 * as its longest name, so no name wraps and every value starts on one line.
 */
function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <span className="whitespace-nowrap text-label-secondary">{label}</span>
      <div className="flex min-w-0 flex-col text-label">{children}</div>
    </>
  );
}

/**
 * The 280px right column: the event's details (driver with Change / Assign,
 * truck, source and the provider's own state and labels, acknowledgement,
 * coaching, outcome), the video, then what it costs the score and the review.
 */
function EventRail({ event }: { event: SafetyEventDetail }) {
  const { driverPageHref, truckPageHref } = useEntityDetailUrlOpeners();
  const timeZone = useCompanyTimeZone();
  const canReview = useCan(PERMISSIONS.SAFETY_EVENT_REVIEW) && Boolean(event.can_review);
  const [assignOpen, setAssignOpen] = useState(false);
  const coaching = coachingSummary(event.coaching, timeZone);

  return (
    <div className="flex shrink-0 flex-col gap-1.5 lg:min-h-0 lg:w-[280px]">
      <div
        className={cn(
          mutedCardClass,
          "flex flex-col gap-1.5 px-3 py-2 text-sm/5 font-medium lg:min-h-0 lg:flex-1 lg:overflow-y-auto",
        )}
      >
        {/* Every row shares one name column, so the values start in one line. */}
        <div className="grid grid-cols-[minmax(100px,max-content)_minmax(0,1fr)] items-start gap-x-4 gap-y-1.5">
          <DetailRow label="Driver:">
            <span className="flex min-w-0 items-center gap-2.5">
              {event.driver ? (
                // A plain link, not `EntityLink`: its hover arrow's room would cut the name.
                <ScopedLink
                  href={driverPageHref(event.driver.uuid)}
                  className={cn("min-w-0", linkClass)}
                >
                  <TruncatedText>{event.driver.full_name}</TruncatedText>
                </ScopedLink>
              ) : (
                <span className="text-muted-foreground">No driver</span>
              )}
              {canReview ? (
                <button
                  type="button"
                  onClick={() => setAssignOpen(true)}
                  aria-label={event.driver ? "Change the driver" : "Assign a driver"}
                  title={event.driver ? "Change the driver" : "Assign a driver"}
                  className="shrink-0 cursor-pointer rounded-md text-label-secondary hover:text-primary focus-visible:ring-2 focus-visible:ring-primary/40 focus-visible:outline-none"
                >
                  <IconUserPlus01 className="size-4" aria-hidden />
                </button>
              ) : null}
            </span>
          </DetailRow>
          <DetailRow label="Truck:">
            {event.truck ? (
              <ScopedLink
                href={truckPageHref(event.truck.uuid)}
                className={cn("min-w-0 truncate", linkClass)}
              >
                {event.truck.truck_number}
              </ScopedLink>
            ) : (
              <span className="text-muted-foreground">—</span>
            )}
          </DetailRow>
          <DetailRow label="Source:">{providerLabel(event.provider)}</DetailRow>
          {/* The provider's own state — only until Rooler has reviewed the event. */}
          {event.provider_coaching_status && event.review_status === "needs_review" ? (
            <DetailRow label={`In ${providerLabel(event.provider)}:`}>
              {titleCase(event.provider_coaching_status)}
            </DetailRow>
          ) : null}
          {event.raw_labels && event.raw_labels.length > 0 ? (
            <DetailRow label="Provider labels:">{event.raw_labels.join(", ")}</DetailRow>
          ) : null}
          {event.acknowledged_at ? (
            <DetailRow label="Acknowledged:">
              {formatEventTime(event.acknowledged_at, timeZone)}
            </DetailRow>
          ) : null}
          {coaching ? (
            <DetailRow label="Coaching:">
              <TruncatedText lines={3} className={coaching.overdue ? "text-accent-red" : undefined}>
                {coaching.text}
              </TruncatedText>
              {coaching.marked ? (
                <TruncatedText lines={2} className="text-label-secondary">
                  {coaching.marked}
                </TruncatedText>
              ) : null}
            </DetailRow>
          ) : null}
          <DetailRow label="Outcome:">
            {event.outcome ? (
              <TruncatedText lines={3}>{event.outcome}</TruncatedText>
            ) : (
              <span className="text-muted-foreground">Not reviewed yet</span>
            )}
          </DetailRow>
        </div>
      </div>

      <EventVideoCard event={event} />

      <div className={cn(mutedCardClass, "flex flex-col gap-3 px-3 pt-2 pb-3")}>
        <div className="flex flex-col gap-1.5 text-sm/5 font-medium">
          <div className="flex items-start justify-between gap-3">
            <span className="text-label-secondary">Costs the driver&apos;s score now</span>
            <span className="shrink-0 text-label tabular-nums">
              {formatScoreDelta(event.score_points)}
            </span>
          </div>
          <div className="flex items-start justify-between gap-3">
            <span className="text-label-secondary">A dismissal gives back</span>
            <span className="shrink-0 text-label tabular-nums">
              {formatScoreDelta(event.dismissal_gives_back)}
            </span>
          </div>
        </div>
        <div className="border-t border-dashed border-line" aria-hidden />
        <ReviewActions event={event} />
      </div>

      {canReview ? (
        <AssignDriverDialog
          eventUuid={event.uuid}
          currentDriverUuid={event.driver?.uuid ?? null}
          alertCount={event.alert_count ?? 1}
          open={assignOpen}
          onOpenChange={setAssignOpen}
        />
      ) : null}
    </div>
  );
}

/**
 * The Video row (Figma 5969:72233). "Watch" opens the clip in its own dialog;
 * without media, or without `safety_event:media` (or the event's
 * `can_view_media`), one quiet word says so.
 */
function EventVideoCard({ event }: { event: SafetyEventDetail }) {
  const canMedia = useCan(PERMISSIONS.SAFETY_EVENT_MEDIA) && Boolean(event.can_view_media);
  const [open, setOpen] = useState(false);
  const watchable = Boolean(event.has_media) && canMedia;

  return (
    <div
      className={cn(
        mutedCardClass,
        "flex items-center justify-between gap-3 p-3 text-sm/5 font-medium",
      )}
    >
      <span className="text-label-secondary">Video</span>
      {watchable ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={cn("inline-flex cursor-pointer items-center gap-2", linkClass)}
        >
          Watch
          <IconEye className="size-4" aria-hidden />
        </button>
      ) : (
        <span className="text-label-secondary">{event.has_media ? "No access" : "No video"}</span>
      )}
      {watchable ? (
        // Keyed by the event, so another event never shows this one's links.
        <EventVideoDialog
          key={event.uuid}
          eventUuid={event.uuid}
          title={event.label}
          open={open}
          onOpenChange={setOpen}
        />
      ) : null}
    </div>
  );
}

/**
 * The clip. The provider links are asked for only once the dialog opens:
 * every call is logged and the links expire, so they live in this component's
 * state and are dropped when it closes — never cached.
 */
function EventVideoDialog({
  eventUuid,
  title,
  open,
  onOpenChange,
}: {
  eventUuid: string;
  title: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <FormModal open={open} onOpenChange={onOpenChange} title="Video" size="md">
      {open ? <ClipLoader eventUuid={eventUuid} title={title} /> : null}
    </FormModal>
  );
}

function ClipLoader({ eventUuid, title }: { eventUuid: string; title: string }) {
  const [urls, setUrls] = useState<string[] | null>(null);
  const [note, setNote] = useState<string | null>(null);
  // StrictMode runs the effect twice; the links are asked for once.
  const asked = useRef(false);

  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    void (async () => {
      try {
        const media = await safetyEventsGetSafetyEventMedia(eventUuid);
        setUrls(media.urls);
        setNote(media.note ?? null);
      } catch (error) {
        // 404 = no media for this event; the backend's sentence says so.
        logger.captureException(error, { source: "safety-events/clip" });
        showApiErrorToast(error, "Couldn't load the clip");
        setUrls([]);
      }
    })();
  }, [eventUuid]);

  return (
    <div className="flex flex-col gap-3">
      {urls === null ? (
        <div className="flex justify-center py-10">
          <Spinner className="size-6 text-label-tertiary" />
        </div>
      ) : urls.length === 0 ? (
        <p className="text-sm/5 text-label-secondary">No video for this event.</p>
      ) : (
        urls.map((url, index) => (
          <div key={url} className="flex flex-col gap-1.5">
            {IMAGE_URL.test(url) ? (
              // Provider-hosted, short-lived link — not a Next/Image candidate.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={url}
                alt={`${title}, photo ${index + 1}`}
                className="w-full rounded-lg bg-surface-secondary"
              />
            ) : (
              <video
                src={url}
                controls
                preload="metadata"
                className="w-full rounded-lg bg-surface-secondary"
              />
            )}
            <a
              href={url}
              target="_blank"
              rel="noreferrer noopener"
              className={cn("self-start text-[13px]", linkClass)}
            >
              Open in a new tab
            </a>
          </div>
        ))
      )}
      {note ? <p className="text-sm/5 text-label-secondary">{note}</p> : null}
    </div>
  );
}

/** The review buttons and the coaching call (`safety_event:review` and the event's `can_review`). */
function ReviewActions({ event }: { event: SafetyEventDetail }) {
  const canReview = useCan(PERMISSIONS.SAFETY_EVENT_REVIEW) && Boolean(event.can_review);
  const review = useReviewSafetyEvent(event.uuid);
  const call = useRequestCoachingCall(event.uuid);
  const [dialog, setDialog] = useState<"coachable" | "coached" | "dismissed" | null>(null);

  if (!canReview) {
    return (
      <p className="text-sm/5 font-medium text-label-secondary">You can&apos;t review events.</p>
    );
  }

  const actions = nextReviewActions(event.review_status);
  const alertCount = event.alert_count ?? 1;
  const driverFirst = firstName(event.driver?.full_name) ?? "the driver";
  const showCall = event.review_status === "coachable" && Boolean(event.driver);

  return (
    <div className="flex flex-col gap-2 text-sm/5">
      {/* Figma 5969:72222: the actions share the row. Each applies to the whole group of
          alerts — its confirm dialog says how many. */}
      <div className="flex gap-1.5">
        {actions.map((action) => (
          <Button
            key={action}
            type="button"
            variant={action === "coached" || action === "coachable" ? "default" : "outline"}
            // 8px, not Figma's 12px: "Needs coaching" fits its half in the app's font.
            className="h-9 min-w-0 flex-1 rounded-xl px-2 shadow-none"
            disabled={review.isPending}
            onClick={() =>
              action === "coachable" || action === "coached" || action === "dismissed"
                ? setDialog(action)
                : review.mutate({ action })
            }
          >
            <span className="truncate">{REVIEW_ACTION_BUTTON_LABEL[action]}</span>
          </Button>
        ))}
      </div>

      {showCall ? (
        <div className="flex flex-col gap-1.5">
          <Button
            type="button"
            variant="outline"
            className="h-9 w-full rounded-xl shadow-none"
            disabled={!event.call_available || call.isPending}
            onClick={() => call.mutate()}
          >
            {call.isPending ? "Asking the assistant…" : `Set up a call with ${driverFirst}`}
          </Button>
          {!event.call_available && event.call_unavailable_reason ? (
            <p className="text-label-secondary">{event.call_unavailable_reason}</p>
          ) : null}
        </div>
      ) : null}

      <MarkCoachableDialog
        open={dialog === "coachable"}
        onOpenChange={(open) => !open && setDialog(null)}
        isPending={review.isPending}
        alertCount={alertCount}
        onSubmit={(assigneeUuid) =>
          review.mutateAsync({
            action: "coachable",
            ...(assigneeUuid ? { assignee_uuid: assigneeUuid } : {}),
          })
        }
      />
      <CoachedDialog
        open={dialog === "coached"}
        onOpenChange={(open) => !open && setDialog(null)}
        isPending={review.isPending}
        alertCount={alertCount}
        onSubmit={(values) =>
          review.mutateAsync({ action: "coached", method: values.method, note: values.note })
        }
      />
      <DismissDialog
        open={dialog === "dismissed"}
        onOpenChange={(open) => !open && setDialog(null)}
        isPending={review.isPending}
        alertCount={alertCount}
        onSubmit={(values) =>
          review.mutateAsync({
            action: "dismissed",
            reason: values.reason,
            note: values.note || null,
          })
        }
      />
    </div>
  );
}
