"use client";

import { useMemo, useRef, useState, type MouseEvent } from "react";

import { StackedWarningsBanner, WarningCardText, warningCardClass } from "@/entities/safety";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useSingleCompanyId } from "@/shared/tenancy";
import { FormModal, HintTooltip, ScopedLink } from "@/shared/ui";
import { IconArrowNarrowRight, IconChevronDown, IconPlus } from "@/shared/ui/icons";
import { Button } from "@/shared/ui/components/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/shared/ui/components/collapsible";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";

import { useAddPtiCheck } from "../hooks/use-violation-actions";
import {
  useActivePtiTemplatesQuery,
  useViolationInsightsQuery,
} from "../hooks/use-violations-queries";
import {
  alreadyCheckedSentence,
  checklistReason,
  codeCardPeriodDays,
  insightWarnings,
  parseCodeInsights,
  parseDvirRepeat,
  periodPhrase,
  sinceStepSentence,
  type CodeChecklist,
  type CodeInsight,
  type DvirRepeatItem,
  type InsightWarning,
  type SuggestedStep,
} from "../lib/violation-insights";

/**
 * The Violations page's warnings (FRONTEND-305), in the driver page's banner:
 * every code cited on 3+ trucks or trailers and every DVIR repeat, as stacked
 * cards under the header; the front card opens the "Warnings" dialog. Each
 * card there starts closed — the title, its sentence and the points — and opens
 * (chevron) onto its details and compact actions: for a code, the checklists
 * its step belongs on and whether they already check it, the before / after
 * numbers once the step is 30 days old, "Add to checklist" and "Show
 * violations"; for a DVIR repeat, the issue and the inspection. Nothing
 * renders without cards.
 */
export function ViolationWarnings({
  onShowCode,
}: {
  /** "Show these violations": the page narrows its table to the code. */
  onShowCode: (code: string) => void;
}) {
  const insights = useViolationInsightsQuery();
  const today = useMemo(() => new Date(), []);
  const warnings = useMemo(
    () => insightWarnings(parseCodeInsights(insights.data), parseDvirRepeat(insights.data), today),
    [insights.data, today],
  );
  const periodDays = codeCardPeriodDays(insights.data);
  // A step goes to one company's checklist: several companies → none listed.
  const singleCompany = useSingleCompanyId() !== null;
  const [open, setOpen] = useState(false);
  const bannerRef = useRef<HTMLButtonElement>(null);

  if (warnings.length === 0) return null;

  return (
    <>
      <StackedWarningsBanner
        warnings={warnings}
        onOpen={() => setOpen(true)}
        expanded={open}
        buttonRef={bannerRef}
      />
      <FormModal
        open={open}
        onOpenChange={setOpen}
        title="Warnings"
        titleAddon={
          periodDays ? (
            <HintTooltip
              label="Period"
              text={`Codes and DVIR repeats ${periodPhrase(periodDays).replace(/^In/, "in")}.`}
            />
          ) : null
        }
        size="xl"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          bannerRef.current?.focus();
        }}
      >
        <ul className="flex flex-col gap-1.5">
          {warnings.map((warning) => (
            <WarningRow
              key={warning.key}
              warning={warning}
              singleCompany={singleCompany}
              today={today}
              onShowCode={(code) => {
                setOpen(false);
                onShowCode(code);
              }}
              onNavigate={() => setOpen(false)}
            />
          ))}
        </ul>
      </FormModal>
    </>
  );
}

function WarningRow({
  warning,
  singleCompany,
  today,
  onShowCode,
  onNavigate,
}: {
  warning: InsightWarning;
  singleCompany: boolean;
  today: Date;
  onShowCode: (code: string) => void;
  onNavigate: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <li className={warningCardClass(warning.tone)}>
      <Collapsible open={open} onOpenChange={setOpen}>
        <CollapsibleTrigger className="flex min-h-[52px] w-full cursor-pointer items-center justify-between gap-3 rounded-[14px] py-[7px] pr-2 pl-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring/50">
          <WarningCardText warning={warning} detailLines={open ? 3 : 1} />
          <span className="flex shrink-0 items-center gap-1.5">
            {warning.kind === "code" ? (
              <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-surface-card px-1.5 text-xs/4 font-semibold text-primary tabular-nums">
                {warning.code.points}
              </span>
            ) : null}
            <IconChevronDown
              aria-hidden
              className={cn(
                "size-4 text-label-tertiary transition-transform",
                open && "rotate-180",
              )}
            />
          </span>
        </CollapsibleTrigger>
        <CollapsibleContent className="flex flex-col gap-2 px-3 pb-2.5">
          {warning.kind === "code" ? (
            <CodeDetails
              code={warning.code}
              singleCompany={singleCompany}
              today={today}
              onShowCode={onShowCode}
            />
          ) : (
            <DvirActions item={warning.item} onNavigate={onNavigate} />
          )}
        </CollapsibleContent>
      </Collapsible>
    </li>
  );
}

/** A plain left click follows the link and closes the dialog; a modified one opens a new tab. */
const isPlainClick = (event: MouseEvent) =>
  event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

/** The cards' small actions: 28px, 12px text, on the card's tint. */
const ACTION_CLASS = "h-7 gap-1 rounded-lg border-line bg-surface px-2.5 text-xs shadow-none";

/** A DVIR repeat: open the driver's report (the issue) and the inspection that repeated it. */
function DvirActions({ item, onNavigate }: { item: DvirRepeatItem; onNavigate: () => void }) {
  const { issuePageHref } = useEntityDetailUrlOpeners();
  const follow = (event: MouseEvent) => {
    if (isPlainClick(event)) onNavigate();
  };
  if (!item.issueUuid && !item.inspectionUuid) return null;
  return (
    <span className="flex flex-wrap gap-1.5">
      {item.issueUuid ? (
        <Button asChild variant="outline" className={ACTION_CLASS}>
          <ScopedLink href={issuePageHref(item.issueUuid)} onClick={follow}>
            {item.issueNumber ? `Issue #${item.issueNumber}` : "Issue"}
            <IconArrowNarrowRight aria-hidden className="size-3.5" />
          </ScopedLink>
        </Button>
      ) : null}
      {item.inspectionUuid ? (
        <Button asChild variant="outline" className={ACTION_CLASS}>
          <ScopedLink href={`/safety/inspection/${item.inspectionUuid}`} onClick={follow}>
            {item.reportNumber ? `Inspection ${item.reportNumber}` : "Inspection"}
            <IconArrowNarrowRight aria-hidden className="size-3.5" />
          </ScopedLink>
        </Button>
      ) : null}
    </span>
  );
}

function CodeDetails({
  code,
  singleCompany,
  today,
  onShowCode,
}: {
  code: CodeInsight;
  singleCompany: boolean;
  today: Date;
  onShowCode: (code: string) => void;
}) {
  const canUpdatePti = useCan(PERMISSIONS.PTI_UPDATE);
  // Listed checklists that lack the step get their own "Add"; with none listed,
  // the picker chooses one.
  const offerPicker = code.step !== null && code.checklists.length === 0 && canUpdatePti;
  return (
    <>
      {code.step ? (
        <p className="text-xs/4.5 text-label-secondary">
          Suggested pre-trip step:{" "}
          <span className="font-medium text-label">“{code.step.label}”</span>
        </p>
      ) : (
        <p className="text-xs/4.5 text-label-tertiary">
          Rooler has no pre-trip step to suggest for this code.
        </p>
      )}
      {code.sinceStep ? (
        <p className="text-xs/4.5 text-label">{sinceStepSentence(code.sinceStep, today)}</p>
      ) : null}
      {code.checklists.length > 0 ? (
        <ul className="flex flex-col divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
          {code.checklists.map((checklist) => (
            <ChecklistLine key={checklist.uuid} checklist={checklist} code={code} />
          ))}
        </ul>
      ) : null}
      <span className="flex flex-wrap items-center gap-1.5">
        {offerPicker && code.step ? (
          <AddToChecklistPopover
            step={code.step}
            initialTemplateUuid={code.ptiTemplateUuid}
            singleCompany={singleCompany}
          />
        ) : null}
        <Button
          type="button"
          variant="outline"
          className={ACTION_CLASS}
          onClick={() => onShowCode(code.code)}
        >
          Show violations
          <IconArrowNarrowRight aria-hidden className="size-3.5" />
        </Button>
      </span>
    </>
  );
}

/** "Add to checklist" → a small popover: pick an active checklist, Add. */
function AddToChecklistPopover({
  step,
  initialTemplateUuid,
  singleCompany,
}: {
  step: SuggestedStep;
  initialTemplateUuid: string | null;
  singleCompany: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [templateUuid, setTemplateUuid] = useState(initialTemplateUuid ?? "");
  const templates = useActivePtiTemplatesQuery(open);
  const addCheck = useAddPtiCheck();
  const options = templates.data ?? [];

  if (addCheck.isSuccess) {
    return <span className="text-xs/4 font-medium text-accent-green">Step added</span>;
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" className={ACTION_CLASS}>
          <IconPlus aria-hidden className="size-3.5" />
          Add to checklist
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="flex w-72 flex-col gap-2 p-3">
        <p className="text-xs/4.5 text-label-secondary">
          Add <span className="font-medium text-label">“{step.label}”</span> to:
        </p>
        <Select value={templateUuid} onValueChange={setTemplateUuid}>
          <SelectTrigger
            className="h-8 w-full rounded-lg border-line text-sm shadow-none [&>span]:truncate"
            aria-label="Checklist"
          >
            <SelectValue placeholder={templates.isPending ? "Loading…" : "Pick a checklist"} />
          </SelectTrigger>
          <SelectContent>
            {options.length === 0 && !templates.isPending ? (
              <span className="block px-2 py-1.5 text-sm text-label-tertiary">
                No active checklists
              </span>
            ) : (
              options.map((t) => (
                <SelectItem key={t.uuid} value={t.uuid}>
                  {singleCompany ? t.name : `${t.name} · ${t.company.name}`}
                  {t.is_default ? " (default)" : ""}
                </SelectItem>
              ))
            )}
          </SelectContent>
        </Select>
        <Button
          type="button"
          size="sm"
          className="self-end"
          disabled={!templateUuid || addCheck.isPending}
          onClick={() =>
            addCheck.mutate({ templateUuid, step }, { onSuccess: () => setOpen(false) })
          }
        >
          Add step
        </Button>
      </PopoverContent>
    </Popover>
  );
}

/** One listed checklist, on one compact line: name, Default, why — then "Already checks it" or "Add". */
function ChecklistLine({ checklist, code }: { checklist: CodeChecklist; code: CodeInsight }) {
  const canUpdatePti = useCan(PERMISSIONS.PTI_UPDATE);
  const addCheck = useAddPtiCheck();
  const reason = checklistReason(checklist);

  return (
    <li className="flex flex-col gap-0.5 px-2.5 py-2">
      <span className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-xs/4.5">
          <span className="font-medium text-label">{checklist.name}</span>
          {checklist.isDefault ? (
            <span className="rounded-full border border-line px-1.5 text-[11px]/4 text-label-secondary">
              Default
            </span>
          ) : null}
          {reason ? <span className="text-label-tertiary">· {reason}</span> : null}
        </span>
        {!checklist.hasStep && code.step && canUpdatePti ? (
          addCheck.isSuccess ? (
            <span className="shrink-0 text-xs/4 font-medium text-accent-green">Added</span>
          ) : (
            <Button
              type="button"
              variant="outline"
              className={cn(ACTION_CLASS, "shrink-0")}
              disabled={addCheck.isPending}
              onClick={() => addCheck.mutate({ templateUuid: checklist.uuid, step: code.step! })}
            >
              <IconPlus aria-hidden className="size-3.5" />
              Add
            </Button>
          )
        ) : null}
      </span>
      {checklist.hasStep ? (
        <p className="text-xs/4.5 text-label-secondary">{alreadyCheckedSentence(checklist)}</p>
      ) : !canUpdatePti || !code.step ? (
        <p className="text-xs/4.5 text-label-tertiary">Doesn’t check this yet.</p>
      ) : null}
    </li>
  );
}
