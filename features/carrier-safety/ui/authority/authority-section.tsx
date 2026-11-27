"use client";

import type {
  AuthorityEvent,
  CarrierAuthorityHistoryResponse,
  CarrierProcessAgentsResponse,
} from "@/shared/api/generated/models";
import { IconAlertTriangle, IconClock, IconFile06 } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";

import { useCarrierAuthorityHistoryQuery, useCarrierProcessAgentsQuery } from "../../hooks";
import { DASH, formatDate } from "../../lib";
import type { CarrierSectionProps } from "../../model";
import { FmcsaQueryState, SourceCaption } from "../common";
import {
  authorityActionTone,
  authorityStatusTone,
  formatAddressLine,
  formatDocket,
  isForHireCarrier,
  isFutureDate,
  lniSourceLabel,
  localToday,
} from "./authority-format";
import {
  EmptyLine,
  MetaChip,
  SectionCard,
  ShowMoreList,
  TONE_DOT_CLASS,
  TonePill,
} from "./authority-ui";

/** Must stay assignable from {@link CarrierSectionProps} — the section registry renders it. */
export type AuthoritySectionProps = CarrierSectionProps;

/**
 * Authority — §4 operating-authority timeline (newest first, a future
 * `effective_date` highlighted) and §6 process agent (BOC-3), warning when a
 * for-hire carrier has none on file. The two load independently.
 */
export function AuthoritySection({ dotNumber, profile }: AuthoritySectionProps) {
  const historyQuery = useCarrierAuthorityHistoryQuery(dotNumber);
  const agentsQuery = useCarrierProcessAgentsQuery(dotNumber);
  const forHire = isForHireCarrier(profile);

  return (
    <div className="flex flex-col gap-4">
      <SectionCard title="Authority history" icon={IconClock}>
        <FmcsaQueryState query={historyQuery}>
          {(data) => <AuthorityTimeline data={data} />}
        </FmcsaQueryState>
      </SectionCard>
      <SectionCard title="Process agent (BOC-3)" icon={IconFile06}>
        <FmcsaQueryState query={agentsQuery} compactError>
          {(data) => <ProcessAgents data={data} forHire={forHire === true} />}
        </FmcsaQueryState>
      </SectionCard>
    </div>
  );
}

function AuthorityTimeline({ data }: { data: CarrierAuthorityHistoryResponse }) {
  const today = localToday();
  if (data.events.length === 0) {
    return (
      <EmptyLine>
        No authority history on file — the carrier is intrastate or has no MC docket.
      </EmptyLine>
    );
  }
  return (
    <div className="flex flex-col gap-3">
      {data.truncated ? (
        <p className="text-xs text-label-tertiary">
          More than 5,000 events on record — the oldest are not shown.
        </p>
      ) : null}
      {/* Backend order is kept: newest first, undated events last. */}
      <ShowMoreList items={data.events} className="flex flex-col">
        {(event, index) => (
          <AuthorityEventRow
            key={`${event.docket_number ?? ""}-${event.event_date ?? ""}-${index}`}
            event={event}
            today={today}
            last={index === data.events.length - 1}
          />
        )}
      </ShowMoreList>
      <SourceCaption source={data.source} fetchedAt={data.fetched_at} />
    </div>
  );
}

function AuthorityEventRow({
  event,
  today,
  last,
}: {
  event: AuthorityEvent;
  today: string;
  last: boolean;
}) {
  const tone = authorityActionTone(event.action);
  const upcoming = isFutureDate(event.effective_date, today);
  const subtitle = [event.authority_type, formatDocket(event.docket_number)]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="relative flex gap-3 pb-4">
      {!last ? (
        <span className="absolute top-3 bottom-0 left-[4px] w-px bg-line" aria-hidden />
      ) : null}
      <span
        className={cn("relative mt-1.5 size-2.5 shrink-0 rounded-full", TONE_DOT_CLASS[tone])}
        aria-hidden
      />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex flex-wrap items-center gap-2 text-xs text-label-secondary">
          <span>{event.event_date ? formatDate(event.event_date) : "Undated"}</span>
          {lniSourceLabel(event.source) ? (
            <MetaChip>{lniSourceLabel(event.source)}</MetaChip>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-label">{event.action ?? DASH}</span>
          {event.status ? (
            <TonePill tone={authorityStatusTone(event.status)}>{event.status}</TonePill>
          ) : null}
        </div>
        {subtitle ? <p className="text-xs text-label-secondary">{subtitle}</p> : null}
        {event.effective_date ? (
          upcoming ? (
            <p className="mt-1 inline-flex w-fit items-center gap-1.5 rounded-md bg-accent-orange/10 px-2 py-1 text-xs font-medium text-accent-orange">
              <IconAlertTriangle className="size-3.5" aria-hidden />
              Takes effect {formatDate(event.effective_date)}
            </p>
          ) : (
            <p className="text-xs text-label-tertiary">
              Effective {formatDate(event.effective_date)}
            </p>
          )
        ) : null}
      </div>
    </div>
  );
}

function ProcessAgents({
  data,
  forHire,
}: {
  data: CarrierProcessAgentsResponse;
  forHire: boolean;
}) {
  if (data.agents.length === 0) {
    return forHire ? (
      <div
        role="status"
        className="flex items-start gap-2 rounded-lg bg-accent-orange/10 px-3 py-2 text-sm text-accent-orange"
      >
        <IconAlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          No process agent (BOC-3) on file. A for-hire carrier needs one before FMCSA activates its
          authority.
        </span>
      </div>
    ) : (
      <EmptyLine>No process agent on file.</EmptyLine>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="divide-y divide-line">
        {data.agents.map((agent, index) => (
          <div
            key={`${agent.docket_number ?? ""}-${agent.name ?? ""}-${index}`}
            className="flex flex-col gap-0.5 py-2 first:pt-0 last:pb-0"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium text-label">{agent.name ?? DASH}</span>
              {formatDocket(agent.docket_number) ? (
                <MetaChip>{formatDocket(agent.docket_number)}</MetaChip>
              ) : null}
              {lniSourceLabel(agent.source) ? (
                <MetaChip>{lniSourceLabel(agent.source)}</MetaChip>
              ) : null}
            </div>
            {agent.attention ? (
              <p className="text-xs text-label-secondary">Attn: {agent.attention}</p>
            ) : null}
            <p className="text-xs text-label-secondary">
              {formatAddressLine(agent.address) ?? DASH}
            </p>
          </div>
        ))}
      </div>
      <SourceCaption source={data.source} fetchedAt={data.fetched_at} />
    </div>
  );
}
