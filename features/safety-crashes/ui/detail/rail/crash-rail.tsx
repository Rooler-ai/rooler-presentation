"use client";

import { useMemo } from "react";

import {
  SafetyLocationCard,
  SafetyRecordRail,
  SafetyRecordRailCard,
  safetyPanelButtonClass,
} from "@/entities/safety";
import type { CrashDetail, PostAccidentTestRead } from "@/shared/api/generated/models";
import { DetailSideCard, DetailSideCardRow, ScopedLink, TruncatedText } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { IconEdit02 } from "@/shared/ui/icons";

import { useCrashPermissions } from "../../../hooks/use-crash-permissions";
import { useCrashFileQuery } from "../../../hooks/use-crash-queries";
import { CrashPagingCard } from "./crash-paging-card";
import {
  crashFileOwner,
  crashInfoRows,
  crashLocation,
  crashUnitRows,
  nextActions,
} from "../../../lib/crash-main";

/**
 * The crash page's rail (Figma 6159:96934): Crash info, Driver and equipment,
 * Location, Next action and Who was paged — each its own card with its own
 * error boundary, the last running to the bottom.
 */
export function CrashRail({
  crash,
  onEdit,
  onRecordTest,
  onAnswerTicket,
}: {
  crash: CrashDetail;
  /** Crash info's pencil: the Edit dialog. */
  onEdit: () => void;
  onRecordTest: (test: PostAccidentTestRead) => void;
  /** Takes the user to the ticket box (the Post-accident test panel). */
  onAnswerTicket: () => void;
}) {
  return (
    <SafetyRecordRail>
      <SafetyRecordRailCard name="safety-crash-info">
        <CrashInfo crash={crash} onEdit={onEdit} />
      </SafetyRecordRailCard>
      <SafetyRecordRailCard name="safety-crash-units">
        <CrashUnits crash={crash} />
      </SafetyRecordRailCard>
      <SafetyRecordRailCard name="safety-crash-location">
        <CrashLocation crash={crash} />
      </SafetyRecordRailCard>
      <SafetyRecordRailCard name="safety-crash-next">
        <NextAction crash={crash} onRecordTest={onRecordTest} onAnswerTicket={onAnswerTicket} />
      </SafetyRecordRailCard>
      <SafetyRecordRailCard name="safety-crash-pages" grow>
        <CrashPagingCard crash={crash} />
      </SafetyRecordRailCard>
    </SafetyRecordRail>
  );
}

/**
 * Crash info (6159:96935): name: value rows; the file owner from the crash
 * file; the pencil opens Edit (as the header's button does).
 */
export function CrashInfo({ crash, onEdit }: { crash: CrashDetail; onEdit: () => void }) {
  const { canUpdate } = useCrashPermissions();
  const file = useCrashFileQuery(crash.uuid);
  const owner = crashFileOwner(file.data);
  const rows = useMemo(() => crashInfoRows(crash, owner), [crash, owner]);
  return (
    <DetailSideCard
      title="Crash info"
      contentClassName="gap-1.5"
      action={
        canUpdate ? (
          <button
            type="button"
            aria-label="Edit the crash"
            title="Edit the crash"
            onClick={onEdit}
            className="flex size-6 cursor-pointer items-center justify-center rounded-md text-primary hover:bg-surface-secondary"
          >
            <IconEdit02 className="size-5" aria-hidden />
          </button>
        ) : null
      }
    >
      {rows.map((row) => (
        <DetailSideCardRow key={row.label} label={row.label} className="items-start">
          <TruncatedText lines={2}>{row.value}</TruncatedText>
        </DetailSideCardRow>
      ))}
    </DetailSideCard>
  );
}

/**
 * Driver and equipment (FRONTEND-322 #2): the driver, the second driver, the
 * truck, the trailer and the load, each to its page, with how the driver was
 * matched ("matched by dispatch"). No driver: why Rooler couldn't pick one
 * (`match_reason`, handoff 40) — the "Needs a person" card on Main settles it.
 */
export function CrashUnits({ crash }: { crash: CrashDetail }) {
  const rows = useMemo(() => crashUnitRows(crash), [crash]);
  const reason = crash.driver ? null : crash.match_reason?.trim() || null;
  return (
    <DetailSideCard title="Driver and equipment" contentClassName="gap-1.5">
      {rows.map((row) => (
        <DetailSideCardRow key={row.key} label={row.label} className="items-start">
          {row.value ? (
            <span className="flex min-w-0 flex-col">
              {row.href ? (
                <ScopedLink
                  href={row.href}
                  className="truncate text-primary underline-offset-2 hover:underline"
                >
                  {row.value}
                </ScopedLink>
              ) : (
                <TruncatedText>{row.value}</TruncatedText>
              )}
              {row.how ? <span className="text-xs/4 text-label-tertiary">{row.how}</span> : null}
            </span>
          ) : (
            <span className="text-label-tertiary">
              {row.key === "driver" ? "Not matched yet" : "—"}
            </span>
          )}
        </DetailSideCardRow>
      ))}
      {reason ? <p className="text-xs/4 font-medium text-accent-orange">{reason}</p> : null}
    </DetailSideCard>
  );
}

/**
 * Location (6163:97248): the map on the crash's point, the place
 * (`place`) and why it differs from FMCSA's record (`place_note`), Copy. No
 * point yet (an FMCSA crash with only a road and a state): the place alone, no
 * map — the server places crashes; the page never geocodes a road.
 */
export function CrashLocation({ crash }: { crash: CrashDetail }) {
  const place = crashLocation(crash);
  return (
    <SafetyLocationCard
      latitude={crash.lat}
      longitude={crash.lng}
      line={place.line}
      sub={place.sub ?? undefined}
      copyText={place.copy}
    />
  );
}

/**
 * Next action (6163:97269): the server's urgent items, each with the button
 * that settles it. They clear themselves when done — no pencil, no Mark done
 * (plan Q4, with the designer).
 */
function NextAction({
  crash,
  onRecordTest,
  onAnswerTicket,
}: {
  crash: CrashDetail;
  onRecordTest: (test: PostAccidentTestRead) => void;
  onAnswerTicket: () => void;
}) {
  const { canRecordTests } = useCrashPermissions();
  const tests = crash.post_accident_tests ?? [];
  const items = nextActions(crash.open_items ?? [], tests, crash);

  return (
    <DetailSideCard title="Next action" divider={false} contentClassName="gap-3">
      {items.length === 0 ? (
        <p className="text-sm/5 font-medium text-label-secondary">Nothing to do right now.</p>
      ) : (
        items.map((item) => {
          const test = item.testUuid ? tests.find((t) => t.uuid === item.testUuid) : undefined;
          return (
            <div key={item.key} className="flex flex-col items-start gap-2">
              <p className="text-sm/5 font-semibold text-label">{item.text}</p>
              {canRecordTests && item.kind === "record_test" && test ? (
                <Button
                  type="button"
                  variant="outline"
                  className={safetyPanelButtonClass}
                  onClick={() => onRecordTest(test)}
                >
                  Record why
                </Button>
              ) : canRecordTests && item.kind === "answer_ticket" ? (
                <Button
                  type="button"
                  variant="outline"
                  className={safetyPanelButtonClass}
                  onClick={onAnswerTicket}
                >
                  Answer
                </Button>
              ) : null}
            </div>
          );
        })
      )}
    </DetailSideCard>
  );
}
