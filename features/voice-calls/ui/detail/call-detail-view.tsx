"use client";

import type { ReactNode } from "react";
import { PhoneOff, Wrench } from "lucide-react";

import {
  CompanyBadge,
  showErrorToast,
  showSuccessToast,
  OutlineStatusBadge,
  useShowCompanyColumn,
} from "@/shared/ui";
import { copyToClipboardWithToast } from "@/shared/ui/copy-to-clipboard";
import {
  IconArrowNarrowLeft,
  IconArrowNarrowRight,
  IconCheckCircle,
  IconCopy06,
} from "@/shared/ui/icons";
import { Badge } from "@/shared/ui/components/badge";
import { Can, PERMISSIONS } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { getErrorMessage } from "@/shared/lib/errors";
import { cn } from "@/shared/lib/cn";

import {
  CALL_ORIGIN_LABEL,
  CALL_ORIGIN_TEXT_CLASS,
  formatCallDuration,
  getCallOrigin,
  getCallStatusInfo,
  unwrapProviderError,
  voiceCallOwnerLabel,
  CallStatusBadge,
  RecordingPlayer,
  useCallRecordingQuery,
} from "@/entities/voice-assistant";

import type { CallStatus, VoiceCallRead } from "../../model/types";
import { useCallTranscriptQuery } from "../../hooks/use-call-transcript-query";
import { useHangUpCallMutation } from "../../hooks/use-hang-up-call-mutation";
import { CallOwnerCell } from "../call-owner-cell";

export interface CallDetailViewProps {
  call: VoiceCallRead;
  /** Renders the header's "Close" action when the view sits in a drawer. */
  onClose?: () => void;
}

/**
 * Call detail per Figma 3406:78447: a chip header (provider, from → to,
 * short id), a bordered facts grid, the Summary card, the recording player
 * and the transcript as chat bubbles.
 */
export function CallDetailView({ call, onClose }: CallDetailViewProps) {
  const info = getCallStatusInfo(call.status);
  const extracted = call.extracted_data as Record<string, unknown> | undefined;
  const isActive = info.isActive;
  const hangUpMutation = useHangUpCallMutation();
  const transcriptQuery = useCallTranscriptQuery(call.uuid, call.status as CallStatus);
  const turns = transcriptQuery.data ?? [];
  const recordingQuery = useCallRecordingQuery(
    call.uuid,
    Boolean(call.recording_available) && !isActive,
  );

  const handleHangUp = async () => {
    try {
      await hangUpMutation.mutateAsync(call.uuid);
      showSuccessToast("Call ended");
    } catch (error) {
      showErrorToast(unwrapProviderError(getErrorMessage(error)) || "Failed to end call");
    }
  };

  const providerId = call.provider_call_id ?? null;
  const DirectionIcon = call.direction === "inbound" ? IconArrowNarrowLeft : IconArrowNarrowRight;
  const shopName = typeof call.metadata?.shop_name === "string" ? call.metadata.shop_name : null;
  const { origin } = getCallOrigin(call);
  // The company only tells calls apart when the selection spans several companies.
  const showCompany = useShowCompanyColumn();

  return (
    <div className="flex min-h-full flex-col">
      <header className="flex items-center justify-between gap-3 border-b border-line bg-surface px-4 py-3">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <HeaderChip className="uppercase">{call.provider}</HeaderChip>
          <HeaderChip className="gap-2 pl-0">
            <span className="flex size-9 items-center justify-center border-r border-line text-label-secondary">
              <DirectionIcon className="size-5" />
            </span>
            <span className="font-semibold tabular-nums">{call.from_number ?? "—"}</span>
            <IconArrowNarrowRight className="size-4 text-label-secondary" />
            <span className="font-semibold tabular-nums">{call.to_number ?? "—"}</span>
          </HeaderChip>
          <CopyChip label={shortId(call.uuid)} value={call.uuid} title="Call id" muted />
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {isActive ? (
            <Can permission={PERMISSIONS.VOICE_CALL}>
              <Button
                variant="destructive"
                size="sm"
                onClick={handleHangUp}
                disabled={hangUpMutation.isPending}
              >
                <PhoneOff className="mr-2 size-4" />
                {hangUpMutation.isPending ? "Ending…" : "End call"}
              </Button>
            </Can>
          ) : null}
          {onClose ? (
            <button
              type="button"
              onClick={onClose}
              className="text-base font-medium text-status-red hover:opacity-80"
            >
              Close
            </button>
          ) : null}
        </div>
      </header>

      <div className="flex flex-1 flex-col gap-3 p-4">
        <FactGrid
          rows={[
            [
              { label: "Started", value: fmt(call.started_at) },
              {
                label: isActive ? "Elapsed" : "Ended",
                value: isActive ? formatCallDuration(call.duration_seconds) : fmt(call.ended_at),
              },
              { label: "Duration", value: formatCallDuration(call.duration_seconds) },
            ],
            [
              { label: "Cost", value: call.cost != null ? `$${call.cost.toFixed(2)}` : "—" },
              {
                label: `${call.provider} id`,
                value: providerId ? (
                  <CopyChip
                    label={shortId(providerId)}
                    value={providerId}
                    title={`${call.provider} call id`}
                  />
                ) : (
                  "—"
                ),
              },
              {
                // The provider's goal evaluation (Figma "Successful"); until it
                // lands (active or unevaluated calls) fall back to the call status.
                label: "Status",
                value:
                  call.success_evaluation != null ? (
                    <OutlineStatusBadge
                      label={call.success_evaluation ? "Successful" : "Not successful"}
                      icon={call.success_evaluation ? IconCheckCircle : undefined}
                      className={
                        call.success_evaluation ? "text-accent-green" : "text-label-secondary"
                      }
                    />
                  ) : (
                    <CallStatusBadge status={call.status} wide={false} />
                  ),
              },
            ],
            call.owner_type
              ? [
                  { label: "Referral", value: voiceCallOwnerLabel(call.owner_type) },
                  {
                    label: "Name",
                    value: (
                      <CallOwnerCell
                        owner={
                          call.owner ?? {
                            type: call.owner_type,
                            uuid: call.owner_uuid ?? null,
                            name: null,
                          }
                        }
                        shopName={shopName}
                        hideType
                      />
                    ),
                    span: 2,
                  },
                ]
              : null,
            [
              {
                label: "Origin",
                value: (
                  <OutlineStatusBadge
                    label={CALL_ORIGIN_LABEL[origin]}
                    className={CALL_ORIGIN_TEXT_CLASS[origin]}
                  />
                ),
              },
              ...(showCompany
                ? [
                    {
                      label: "Company",
                      value: <CompanyBadge company={call.company} empty="organization" />,
                    },
                  ]
                : []),
              { label: "Ended reason", value: call.ended_reason ?? "—", span: showCompany ? 1 : 2 },
            ],
          ]}
        />

        <SurfaceCard>
          <p className="text-sm/5 font-medium text-label-tertiary">Summary</p>
          <p className="whitespace-pre-wrap text-sm/5 font-semibold text-label">
            {call.summary ?? (
              <span className="font-medium text-label-secondary">
                Summary appears after the call ends.
              </span>
            )}
          </p>
        </SurfaceCard>

        {extracted && Object.keys(extracted).length > 0 ? (
          <SurfaceCard>
            <p className="text-sm/5 font-medium text-label-tertiary">Extracted data</p>
            <pre className="overflow-x-auto text-xs text-label">
              {JSON.stringify(extracted, null, 2)}
            </pre>
          </SurfaceCard>
        ) : null}

        {call.recording_available ? (
          <RecordingPlayer
            isLoading={recordingQuery.isLoading}
            url={recordingQuery.data?.url}
            contentType={recordingQuery.data?.content_type}
            storage={recordingQuery.data?.storage}
            errored={recordingQuery.isError}
          />
        ) : null}

        <section className="flex flex-1 flex-col gap-2">
          <h3 className="text-lg/6 font-semibold text-label">Transcript</h3>
          <div className="flex flex-1 flex-col gap-4 rounded-xl border border-line bg-surface p-4">
            {transcriptQuery.isLoading && turns.length === 0 ? (
              <div className="flex items-center gap-2 text-sm text-label-secondary">
                <Spinner /> Loading transcript…
              </div>
            ) : turns.length === 0 ? (
              <p className="text-sm text-label-secondary">
                {isActive
                  ? "Turns will stream in as the call progresses."
                  : "No transcript recorded."}
              </p>
            ) : (
              turns.map((turn) => <TranscriptTurn key={turn.uuid} turn={turn} />)
            )}
          </div>
        </section>
      </div>
    </div>
  );
}

function HeaderChip({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex h-9 items-center rounded-[10px] border border-line bg-surface px-3 text-sm font-medium text-label",
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Bordered cell grid on the card background — the multi-row facts block of the call drawer. */
function FactGrid({
  rows,
}: {
  rows: (Array<{ label: string; value: ReactNode; span?: number }> | null)[];
}) {
  return (
    <dl className="overflow-hidden rounded-xl border border-line bg-surface-card">
      {rows
        .filter((r): r is NonNullable<typeof r> => Boolean(r))
        .map((row, i) => (
          <div key={i} className="-mb-px flex last:mb-0">
            {row.map((cell) => (
              <div
                key={cell.label}
                style={{ flex: cell.span ?? 1 }}
                className="-mr-px flex min-h-[62px] min-w-px flex-col justify-center gap-0.5 border border-line px-3 py-2 last:mr-0"
              >
                <dt className="text-sm/5 font-medium text-label-tertiary">{cell.label}</dt>
                <dd className="min-w-0 truncate text-sm/5 font-semibold text-label">
                  {cell.value}
                </dd>
              </div>
            ))}
          </div>
        ))}
    </dl>
  );
}

function SurfaceCard({ children }: { children: ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-xl border border-line bg-surface-card p-3">
      {children}
    </div>
  );
}

/**
 * One conversation turn as a chat bubble: assistant left on the tertiary
 * background, customer right on primary; tool + system events collapse into
 * a centered chip since they're metadata rather than dialogue.
 */
function TranscriptTurn({
  turn,
}: {
  turn: {
    uuid: string;
    role: string;
    text?: string | null;
    seconds_from_start?: number | null;
    tool_name?: string | null;
  };
}) {
  const timestamp = turn.seconds_from_start != null ? fmtTurnStamp(turn.seconds_from_start) : null;

  if (turn.role === "tool" || turn.role === "system") {
    return (
      <div className="flex items-center justify-center gap-2 text-[11px] text-label-secondary">
        {turn.role === "tool" ? (
          <Wrench className="size-3" aria-hidden />
        ) : (
          <span className="uppercase tracking-wide">System</span>
        )}
        {turn.tool_name ? (
          <Badge variant="outline" className="font-mono text-[10px]">
            {turn.tool_name}
          </Badge>
        ) : null}
        {turn.text ? <span className="max-w-[70%] truncate">{turn.text}</span> : null}
        {timestamp ? <span className="tabular-nums">{timestamp}</span> : null}
      </div>
    );
  }

  const isUser = turn.role === "user";
  return (
    <div className={cn("flex w-full flex-col gap-0.5", isUser ? "items-end" : "items-start")}>
      <div
        className={cn(
          "max-w-[60%] whitespace-pre-wrap rounded-2xl px-3 py-2.5 text-sm/[22px] font-medium",
          isUser ? "bg-primary text-primary-foreground" : "bg-surface-tertiary text-label",
        )}
      >
        {turn.text?.trim() ? turn.text : <span className="italic opacity-60">(no text)</span>}
      </div>
      {timestamp ? (
        <span className="text-xs/4 font-medium tabular-nums text-label-tertiary">{timestamp}</span>
      ) : null}
    </div>
  );
}

function fmtTurnStamp(seconds: number) {
  const total = Math.max(0, Math.floor(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function fmt(iso?: string | null) {
  if (!iso) return "—";
  const d = new Date(iso);
  return isNaN(d.getTime()) ? "—" : d.toLocaleString("en-US");
}

function shortId(id: string) {
  if (id.length <= 12) return id;
  return `${id.slice(0, 6)}…${id.slice(-4)}`;
}

/** Short-form id with a trailing copy icon; `muted` = the header's card-background chip. */
function CopyChip({
  label,
  value,
  title,
  muted = false,
}: {
  label: string;
  value: string;
  title: string;
  muted?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={() => void copyToClipboardWithToast(value, title)}
      aria-label={`Copy ${title}`}
      className={cn(
        "inline-flex items-center gap-2 font-semibold text-label hover:text-primary",
        muted && "h-9 rounded-[10px] border border-line bg-surface-card px-3 text-sm font-medium",
      )}
    >
      <span className="tabular-nums">{label}</span>
      <IconCopy06 className="size-4 shrink-0 text-label-secondary" />
    </button>
  );
}
