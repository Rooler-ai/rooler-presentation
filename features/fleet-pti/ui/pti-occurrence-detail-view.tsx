"use client";

import { useState, type ReactNode } from "react";
import { Image as ImageIcon, Loader2 } from "lucide-react";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useReverseGeocodedAddress } from "@/shared/hooks";
import { showApiErrorToast, showErrorToast, showSuccessToast, useScopedRouter } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconArrowNarrowLeft, IconDownload01, IconLink03 } from "@/shared/ui/icons";
import { MapLocationMarker, VehicleMapSurface } from "@/shared/ui/vehicle-map-surface";
import { cn } from "@/shared/lib/cn";
import { getErrorMessage } from "@/shared/lib/errors";
import { formatShortDateTime } from "@/shared/lib/format";

import {
  useDownloadPtiReportMutation,
  usePtiOccurrenceDetailQuery,
  useReviewPtiOccurrenceMutation,
} from "../hooks/use-pti-occurrences";
import { APPLIES_TO_LABELS, RESPONSE_TYPE_LABELS } from "../model/labels";
import type { PTIStepOutcome, PTIStepResultRead } from "../model/types";
import { OccurrenceStatusBadge } from "@features/fleet-pti";
import { PtiAiReviewPanel } from "./pti-ai-review-panel";
import { PtiShareLinkDialog } from "./pti-share-link-dialog";
import { ReviewNoteDialog } from "./review-note-dialog";

/** White pill chip of the review screen (Figma 1948:152938). */
function Chip({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center justify-center rounded-[10px] border border-line bg-surface px-2 text-xs/4 font-medium whitespace-nowrap text-label",
        className,
      )}
    >
      {children}
    </span>
  );
}

const OUTCOME_CHIPS: Record<PTIStepOutcome, { label: string; tone: string }> = {
  pass: { label: "Passed", tone: "text-accent-green" },
  fail: { label: "Failed", tone: "text-accent-red" },
  na: { label: "N/A", tone: "text-label-secondary" },
};

/** The step's progress chip: its outcome once judged, else its session state. */
function stepChip(step: PTIStepResultRead): { label: string; tone: string } {
  if (step.outcome) return OUTCOME_CHIPS[step.outcome];
  if (step.status === "completed") return { label: "Completed", tone: "text-accent-green" };
  return { label: "In progress", tone: "text-accent-orange" };
}

export interface PtiOccurrenceDetailViewProps {
  occurrenceUuid: string;
  /** Where the back arrow navigates without {@link onBack} — the inspections list. */
  basePath?: string;
  /** Override back navigation entirely (embedded hosts, e.g. the truck PTI tab). */
  onBack?: () => void;
}

/**
 * PTI occurrence review (Figma 2285:186098): a 54px bar carrying the back arrow
 * and the inspection's reference number against Reject / Approve, then a
 * two-column body — the numbered step cards on the left (label + chips beside
 * the photos the driver attached), a sidebar on the right with the template
 * summary card (the template's name over the driver's), the reviewer's note
 * (once reviewed), and the AI review panel. The verdict buttons collect an
 * optional note in {@link ReviewNoteDialog} before posting.
 *
 * The record replaces the PTI section's title and tabs (the layout stands down
 * off a section root), so this view owns the page's top bar.
 */
export function PtiOccurrenceDetailView({
  occurrenceUuid,
  basePath,
  onBack,
}: PtiOccurrenceDetailViewProps) {
  const router = useScopedRouter();
  const canReview = useCan(PERMISSIONS.PTI_UPDATE);
  const root = basePath ?? "/fleet/pti/inspections";

  const detailQuery = usePtiOccurrenceDetailQuery(occurrenceUuid);
  const data = detailQuery.data;
  const isLoading = detailQuery.isLoading;

  const reviewMutation = useReviewPtiOccurrenceMutation();
  const downloadMutation = useDownloadPtiReportMutation();
  const [pendingVerdict, setPendingVerdict] = useState<"approved" | "rejected" | null>(null);
  const [shareLinkOpen, setShareLinkOpen] = useState(false);

  // A verdict is final — once approved/rejected there's nothing left to decide
  // or hand off, so only the PDF stays. Approve/Reject themselves only make
  // sense once the driver has actually submitted; before that there's nothing
  // to review yet.
  const isReviewed = data?.status === "approved" || data?.status === "rejected";
  const canShareLink = canReview && !isReviewed;
  const canDecide = canReview && data?.status === "submitted";

  const handleBack = onBack ?? (() => router.push(root));

  const handleSaveReview = async (note: string) => {
    if (!pendingVerdict) return;
    try {
      await reviewMutation.mutateAsync({
        uuid: occurrenceUuid,
        data: { status: pendingVerdict, review_note: note || null },
      });
      showSuccessToast(
        pendingVerdict === "approved" ? "Inspection approved" : "Inspection rejected",
      );
      setPendingVerdict(null);
    } catch (error) {
      showErrorToast(getErrorMessage(error));
    }
  };

  const steps = [...(data?.steps ?? [])].sort((a, b) => a.order - b.order);
  const passed = steps.filter((s) => s.outcome === "pass").length;
  const failed = steps.filter((s) => s.outcome === "fail").length;
  const total = data?.total_steps ?? steps.length;
  const completed = data?.completed_steps ?? 0;

  // Which steps the AI flagged — their number badge tints to match the
  // concern card below (Figma 6579:145010 vs 6579:145512).
  const flaggedStepUuids = new Set(
    (data?.ai_review?.concerns ?? [])
      .map((c) => c.step_uuid)
      .filter((uuid): uuid is string => Boolean(uuid)),
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* 55px bar, full-bleed with its own rule — it stands in for the section
          header on a record page (Figma 2285:186919), so it matches the height
          the PTI list headers use and the rule doesn't shift on the way in. */}
      <header className="flex h-[55px] shrink-0 items-center justify-between gap-2 border-b border-line bg-surface px-4 py-3">
        <button
          type="button"
          onClick={handleBack}
          className="flex min-w-0 cursor-pointer items-center gap-2 text-label"
        >
          <IconArrowNarrowLeft className="size-6 shrink-0" aria-hidden="true" />
          <span className="truncate text-xl/8 font-medium tabular-nums">
            {data?.reference_number ?? data?.driver?.full_name ?? "PTI inspection"}
          </span>
        </button>

        <div className="flex shrink-0 items-center gap-2">
          {canShareLink ? (
            <Button
              type="button"
              variant="outline"
              className="h-9 cursor-pointer gap-1.5 rounded-[10px] shadow-none"
              disabled={!data}
              onClick={() => setShareLinkOpen(true)}
            >
              <IconLink03 className="size-4" aria-hidden="true" />
              Share link
            </Button>
          ) : null}
          {/* The same PDF the Rooler bot sends the dispatcher on submit — the office can
              save it from here too. Needs the auth headers, so it is fetched, not linked. */}
          <Button
            type="button"
            variant="outline"
            className="h-9 cursor-pointer gap-1.5 rounded-[10px] shadow-none"
            disabled={downloadMutation.isPending || !data}
            onClick={() =>
              data &&
              downloadMutation.mutate(data, {
                onError: (error) => showApiErrorToast(error, "Could not download the report"),
              })
            }
          >
            {downloadMutation.isPending ? (
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
            ) : (
              <IconDownload01 className="size-4" aria-hidden="true" />
            )}
            Download PDF
          </Button>
          {canDecide ? (
            <>
              <Button
                type="button"
                variant="outline"
                disabled={reviewMutation.isPending || !data}
                onClick={() => setPendingVerdict("rejected")}
                className="h-9 w-[82px] cursor-pointer rounded-[10px] text-accent-red shadow-none hover:text-accent-red"
              >
                Reject
              </Button>
              <Button
                type="button"
                disabled={reviewMutation.isPending || !data}
                onClick={() => setPendingVerdict("approved")}
                className="h-9 w-[82px] cursor-pointer rounded-xl shadow-none"
              >
                Approve
              </Button>
            </>
          ) : null}
        </div>
      </header>

      {isLoading || !data ? (
        <div className="flex flex-col gap-3 p-3">
          <Skeleton className="h-[124px] w-[318px] rounded-2xl" />
          <Skeleton className="h-80 w-full rounded-2xl" />
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 gap-3 overflow-hidden p-3">
          {/* Inspection steps: each its own numbered card — label + chips
              beside the photos the driver attached (Figma 2285:186532). */}
          <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto">
            {steps.length === 0 ? (
              <p className="p-6 text-center text-sm text-label-secondary">No step results yet.</p>
            ) : (
              steps.map((step, index) => (
                <StepCard
                  key={step.uuid}
                  step={step}
                  position={index + 1}
                  flagged={flaggedStepUuids.has(step.uuid)}
                />
              ))
            )}
          </div>

          {/* Sidebar: template summary, the review note once reviewed, then
              the AI review panel (Figma 6579:145291). */}
          <div className="flex w-[382px] shrink-0 flex-col gap-2 overflow-y-auto">
            <section className="w-full shrink-0 overflow-hidden rounded-2xl border border-line bg-surface">
              <div className="flex flex-col gap-2 border-b border-line bg-surface-card p-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <OccurrenceStatusBadge status={data.status} />
                  {passed > 0 ? <Chip className="text-accent-green">{passed} passed</Chip> : null}
                  {failed > 0 ? <Chip className="text-accent-red">{failed} failed</Chip> : null}
                  <Chip>Due {data.due_date}</Chip>
                </div>
                <div className="flex flex-col gap-0.5">
                  <h2 className="truncate text-base/[22px] font-semibold text-label">
                    {data.template_name ?? "PTI inspection"}
                  </h2>
                  {data.driver?.full_name ? (
                    <p className="truncate text-sm/5 font-medium text-label-secondary">
                      {data.driver.full_name}
                    </p>
                  ) : null}
                </div>
              </div>
              <div className="flex items-center gap-3 p-3">
                <div className="flex min-w-px flex-1 items-center gap-1">
                  {Array.from({ length: Math.max(total, 1) }).map((_, index) => (
                    <div
                      key={index}
                      className={cn(
                        "h-2 flex-1 rounded-xl",
                        index < completed ? "bg-primary" : "bg-surface-tertiary",
                      )}
                    />
                  ))}
                </div>
                <span className="text-sm/5 font-medium text-label tabular-nums">
                  {completed}/{total}
                </span>
              </div>
            </section>

            {/* The reviewer's card (Figma 6579:145712): who decided, what they
                wrote, and when — the name leads, as a comment does. */}
            {data.reviewed_by || data.reviewed_at || data.review_note ? (
              <section className="flex shrink-0 flex-col gap-px rounded-2xl border border-line bg-surface p-3">
                <div className="flex flex-col gap-0.5 text-sm/5 font-medium">
                  <p className="text-label">{data.reviewed_by?.full_name ?? "Reviewed"}</p>
                  {data.review_note ? (
                    <p className="whitespace-pre-line text-label-secondary">{data.review_note}</p>
                  ) : null}
                </div>
                {data.reviewed_at ? (
                  <p className="text-xs/4 font-medium text-label-tertiary">
                    {formatShortDateTime(data.reviewed_at)}
                  </p>
                ) : null}
              </section>
            ) : null}

            <PtiAiReviewPanel
              review={data.ai_review}
              occurrenceUuid={data.uuid}
              canRerun={canReview}
              steps={steps}
            />
          </div>
        </div>
      )}

      <ReviewNoteDialog
        open={pendingVerdict !== null}
        onOpenChange={(open) => {
          if (!open) setPendingVerdict(null);
        }}
        onSave={(note) => void handleSaveReview(note)}
        isSaving={reviewMutation.isPending}
      />

      {data ? (
        <PtiShareLinkDialog
          occurrenceUuid={data.uuid}
          open={shareLinkOpen}
          onOpenChange={setShareLinkOpen}
        />
      ) : null}
    </div>
  );
}

/**
 * Where a `location` step was answered: the map, the place, and the fix.
 *
 * The step result carries only the coordinates, so the address is
 * reverse-geocoded — a dispatcher reading "Trailer Location" wants to know the
 * trailer is at a yard in Bolingbrook, and `41.27491, 69.26326` says that to
 * nobody. The numbers stay underneath: they are what was actually recorded, and
 * a geocoder's guess at the nearest address must not replace the reading.
 */
function StepLocation({ latitude, longitude }: { latitude: number; longitude: number }) {
  const { address, isResolving } = useReverseGeocodedAddress(latitude, longitude);

  return (
    <div className="flex w-[320px] max-w-full shrink-0 flex-col gap-1">
      <VehicleMapSurface
        latitude={latitude}
        longitude={longitude}
        zoom={14}
        /* A place, not a verdict — the red shield reads as a safety finding,
           and this pin only says where the step was answered. */
        marker={<MapLocationMarker />}
        className="h-[160px] w-full rounded-xl"
      />
      {address ? (
        <span className="text-sm/5 font-medium text-label">{address}</span>
      ) : isResolving ? (
        <span className="text-sm/5 text-label-tertiary">Locating…</span>
      ) : null}
      <span className="text-xs text-label-tertiary tabular-nums">
        {latitude.toFixed(5)}, {longitude.toFixed(5)}
      </span>
    </div>
  );
}

/**
 * One inspection step as its own card (Figma 6579:145010): number | label +
 * chips | attached photos. The number badge tints when the AI flagged this
 * step, matching the concern card's own position badge in the sidebar.
 */
function StepCard({
  step,
  position,
  flagged,
}: {
  step: PTIStepResultRead;
  position: number;
  flagged: boolean;
}) {
  const media = (step.media ?? []).filter((m) => m.url);
  const progress = stepChip(step);
  const value = step.value_text ?? step.value_number;
  const latitude = step.latitude != null ? Number(step.latitude) : null;
  const longitude = step.longitude != null ? Number(step.longitude) : null;
  const hasLocation =
    latitude != null && longitude != null && !Number.isNaN(latitude) && !Number.isNaN(longitude);

  return (
    <div className="flex shrink-0 items-stretch overflow-hidden rounded-2xl border border-line bg-surface">
      <div
        className={cn(
          "flex w-14 shrink-0 items-center justify-center border-r border-line p-3",
          flagged ? "bg-accent-red/10" : "bg-surface-card",
        )}
      >
        <span className="text-base font-semibold text-label-secondary tabular-nums">
          {position}
        </span>
      </div>

      <div className="flex w-[300px] shrink-0 flex-col gap-2 border-r border-line p-3">
        <span className="text-sm/[22px] font-medium text-label">{step.label}</span>
        <div className="flex flex-wrap items-center gap-[5px]">
          <Chip>{RESPONSE_TYPE_LABELS[step.response_type]}</Chip>
          {/* A template step that "applies to both" is expanded into one result
              per vehicle, so two template steps can arrive as four rows sharing a
              label. Name the vehicle on the row — it is the only thing telling
              them apart. */}
          <Chip>
            {step.vehicle
              ? `${APPLIES_TO_LABELS[step.vehicle.type]} ${step.vehicle.number}`
              : APPLIES_TO_LABELS[step.kind]}
          </Chip>
          <Chip className={progress.tone}>{progress.label}</Chip>
        </div>
        {value != null && value !== "" ? <p className="text-sm text-label">{value}</p> : null}
        {step.note ? <p className="text-sm text-label-secondary">{step.note}</p> : null}
      </div>

      {/* Whatever the step brought back: the photos it was answered with, and —
          for a `location` step — where it was answered. Both live in this
          column rather than under the label: it is the wide one and it was
          empty on a location step, while the 300px label column squeezed the
          map into a strip too small to recognise a place in. */}
      <div className="flex min-h-[74px] min-w-0 flex-1 flex-wrap items-center gap-2 p-3">
        {hasLocation ? <StepLocation latitude={latitude!} longitude={longitude!} /> : null}
        {media.map((m) => (
          <a
            key={m.uuid}
            href={m.url ?? undefined}
            target="_blank"
            rel="noopener noreferrer"
            className="relative h-[50px] w-[72px] shrink-0 overflow-hidden rounded-[10px] border border-line bg-surface-card transition-shadow hover:ring-2 hover:ring-primary/40"
          >
            {m.content_type?.startsWith("image/") ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={m.url ?? ""}
                alt={m.original_filename}
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="flex h-full w-full items-center justify-center text-label-secondary">
                <ImageIcon className="size-5" aria-hidden="true" />
              </span>
            )}
          </a>
        ))}
      </div>
    </div>
  );
}

export default PtiOccurrenceDetailView;
