"use client";

import { useState, type Dispatch, type SetStateAction } from "react";

import type { InsuranceDocumentDetail, ScheduleEntryRead } from "@/shared/api/generated/models";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import { formatMoney } from "@/shared/lib/format";
import {
  EntityLink,
  GridTable,
  gridTableBodyCellClass,
  gridTableHeadCellClass,
  SegmentedControl,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";
import { DetailPageSection } from "@/shared/ui/detail";
import { IconCheck, IconPlus, IconXClose } from "@/shared/ui/icons";

import { useDecideEntriesMutation } from "../../hooks/use-documents";
import {
  entryFlagLabel,
  isInformationalFlag,
  isStillReadingError,
  matchPill,
  resolutionLabel,
  unitRefLabel,
} from "../../lib/documents";
import { decisionsToBody, type EntryDecisionDraft } from "../../lib/documents-form";
import { EntryDecisionEditor } from "./entry-decision-editor";
import { InsurancePill } from "./insurance-pill";

type Drafts = Record<string, EntryDecisionDraft>;
type View = "review" | "all";

/**
 * The VIN lines read from the document (guide 06): VIN, page, check digit,
 * NHTSA vPIC year / make, the fleet match, the unit or its suggestions, flags,
 * stated value and the endorsement's add / delete. Each line that isn't settled
 * takes a decision; every draft goes out in one PATCH.
 */
export function EntriesSection({
  doc,
  canEdit,
  drafts,
  setDrafts,
  onAddByHand,
  onStillReading,
}: {
  doc: InsuranceDocumentDetail;
  /** Writes allowed: the manage permission, not reading, not confirmed. */
  canEdit: boolean;
  drafts: Drafts;
  setDrafts: Dispatch<SetStateAction<Drafts>>;
  /** Opens "Add a VIN by hand"; absent when the document takes none (declarations). */
  onAddByHand?: () => void;
  /** A 409 "still being read" — the caller re-reads the document. */
  onStillReading: () => void;
}) {
  const entries = doc.entries ?? [];
  const toReview = entries.filter((entry) => entry.needs_review);
  const [view, setView] = useState<View>(toReview.length > 0 ? "review" : "all");
  const [problems, setProblems] = useState<Record<string, string>>({});
  const decide = useDecideEntriesMutation(doc.uuid);
  const pending = Object.keys(drafts).length;
  const rows = view === "review" ? toReview : entries;

  const setDraft = (uuid: string, draft: EntryDecisionDraft | null) => {
    setDrafts((current) => {
      const { [uuid]: _dropped, ...rest } = current;
      return draft ? { ...rest, [uuid]: draft } : rest;
    });
    setProblems((current) => {
      if (!(uuid in current)) return current;
      const { [uuid]: _dropped, ...rest } = current;
      return rest;
    });
  };

  const save = () => {
    const { entries: body, problems: found } = decisionsToBody(drafts);
    setProblems(found);
    if (Object.keys(found).length > 0 || body.length === 0) return;
    decide.mutate(body, {
      onSuccess: () => {
        setDrafts({});
        showSuccessToast(`Saved ${body.length} decision${body.length === 1 ? "" : "s"}.`);
      },
      onError: (error) => {
        if (isStillReadingError(error)) onStillReading();
        showApiErrorToast(error, "Couldn't save the decisions.");
      },
    });
  };

  return (
    <DetailPageSection
      title={`Vehicles (${entries.length})`}
      action={
        <div className="flex items-center gap-2">
          {entries.length > 0 ? (
            <SegmentedControl<View>
              size="xs"
              value={view}
              onValueChange={setView}
              ariaLabel="Which lines"
              options={[
                { value: "review", label: `To check (${toReview.length})` },
                { value: "all", label: `All (${entries.length})` },
              ]}
            />
          ) : null}
          {onAddByHand ? (
            <Button
              type="button"
              variant="outline"
              className="h-8 rounded-[10px]"
              onClick={onAddByHand}
              disabled={!canEdit}
            >
              <IconPlus className="size-4" aria-hidden="true" />
              Add a VIN by hand
            </Button>
          ) : null}
        </div>
      }
    >
      {entries.length === 0 ? (
        <p className="text-sm/5 font-medium text-label-tertiary">
          {doc.kind === "declarations"
            ? "A declarations page lists no vehicles — confirm its terms below."
            : "No vehicles on this list yet. Add them by hand."}
        </p>
      ) : rows.length === 0 ? (
        <p className="text-sm/5 font-medium text-label-tertiary">
          Nothing left to check — every line is settled.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          <GridTable minWidth="min-w-[1420px]">
            <colgroup>
              <col className="w-[190px]" />
              <col className="w-[60px]" />
              <col className="w-[70px]" />
              <col className="w-[130px]" />
              <col className="w-[120px]" />
              <col className="w-[200px]" />
              <col className="w-[200px]" />
              <col className="w-[110px]" />
              <col className="w-[80px]" />
              <col className="w-[260px]" />
            </colgroup>
            <TableHeader className="bg-surface-secondary">
              <TableRow>
                <TableHead className={gridTableHeadCellClass}>VIN</TableHead>
                <TableHead className={gridTableHeadCellClass}>Page</TableHead>
                <TableHead className={gridTableHeadCellClass}>Check</TableHead>
                <TableHead className={gridTableHeadCellClass}>vPIC</TableHead>
                <TableHead className={gridTableHeadCellClass}>Match</TableHead>
                <TableHead className={gridTableHeadCellClass}>Unit</TableHead>
                <TableHead className={gridTableHeadCellClass}>Flags</TableHead>
                <TableHead className={gridTableHeadCellClass}>Stated value</TableHead>
                <TableHead className={gridTableHeadCellClass}>Change</TableHead>
                <TableHead className={gridTableHeadCellClass}>Decision</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((entry) => (
                <EntryRow
                  key={entry.uuid}
                  entry={entry}
                  canEdit={canEdit && !decide.isPending}
                  draft={drafts[entry.uuid]}
                  problem={problems[entry.uuid]}
                  onDraftChange={(draft) => setDraft(entry.uuid, draft)}
                />
              ))}
            </TableBody>
          </GridTable>

          {pending > 0 ? (
            <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface px-3 py-2">
              <p className="text-sm/5 font-medium text-label">
                {pending} decision{pending === 1 ? "" : "s"} not saved yet
              </p>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="h-8 rounded-[10px]"
                  onClick={() => {
                    setDrafts({});
                    setProblems({});
                  }}
                  disabled={decide.isPending}
                >
                  Discard
                </Button>
                <Button
                  type="button"
                  className="h-8 rounded-[10px]"
                  onClick={save}
                  disabled={!canEdit || decide.isPending}
                >
                  {decide.isPending ? <Spinner className="size-4" /> : null}
                  Save decisions
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </DetailPageSection>
  );
}

function EntryRow({
  entry,
  canEdit,
  draft,
  problem,
  onDraftChange,
}: {
  entry: ScheduleEntryRead;
  canEdit: boolean;
  draft: EntryDecisionDraft | undefined;
  problem: string | undefined;
  onDraftChange: (draft: EntryDecisionDraft | null) => void;
}) {
  const { truckPageHref, trailerPageHref } = useEntityDetailUrlOpeners();
  const resolution = resolutionLabel(entry.resolution);
  const vpic = [entry.vpic_year, entry.vpic_make].filter(Boolean).join(" ");
  const read = [entry.year, entry.make, entry.model].filter(Boolean).join(" ");
  const unitHref = (unit: NonNullable<ScheduleEntryRead["unit"]>) =>
    unit.uuid && unit.in_fleet !== false
      ? unit.kind === "trailer"
        ? trailerPageHref(unit.uuid)
        : truckPageHref(unit.uuid)
      : null;

  return (
    <TableRow className={cn(entry.needs_review && !draft && "bg-surface-secondary/40")}>
      <TableCell className={gridTableBodyCellClass}>
        <span className="flex min-w-0 flex-col py-1">
          <span className="truncate font-mono text-[13px] text-label">{entry.vin}</span>
          {read || entry.unit_number ? (
            <span className="truncate text-xs/4 text-label-tertiary">
              {[entry.unit_number ? `#${entry.unit_number}` : null, read]
                .filter(Boolean)
                .join(" · ")}
            </span>
          ) : null}
        </span>
      </TableCell>
      <TableCell className={gridTableBodyCellClass}>{entry.page ?? "—"}</TableCell>
      <TableCell className={gridTableBodyCellClass}>
        {entry.vin_check_ok === true ? (
          <IconCheck className="size-4 text-accent-green" aria-label="Check digit ok" />
        ) : entry.vin_check_ok === false ? (
          <IconXClose className="size-4 text-accent-red" aria-label="Check digit fails" />
        ) : (
          "—"
        )}
      </TableCell>
      <TableCell className={gridTableBodyCellClass}>
        <span className="block truncate">{vpic || "—"}</span>
      </TableCell>
      <TableCell className={gridTableBodyCellClass}>
        <span className="flex flex-col items-start gap-0.5 py-1">
          <InsurancePill pill={matchPill(entry.match)} />
          {resolution ? <span className="text-xs/4 text-label-tertiary">{resolution}</span> : null}
        </span>
      </TableCell>
      <TableCell className={gridTableBodyCellClass}>
        {entry.unit ? (
          (() => {
            const href = unitHref(entry.unit);
            const label = unitRefLabel(entry.unit);
            return href ? <EntityLink href={href}>{label}</EntityLink> : label;
          })()
        ) : (entry.suggestions?.length ?? 0) > 0 ? (
          <span className="flex min-w-0 flex-col py-1 text-xs/4">
            <span className="text-label-tertiary">Did you mean</span>
            {entry.suggestions?.map((suggestion, index) => (
              <span key={suggestion.uuid ?? index} className="truncate text-label">
                {unitRefLabel(suggestion)}
                {suggestion.vin ? (
                  <span className="ms-1 font-mono text-label-secondary">{suggestion.vin}</span>
                ) : null}
              </span>
            ))}
          </span>
        ) : (
          "—"
        )}
      </TableCell>
      <TableCell className={gridTableBodyCellClass}>
        <span className="flex flex-wrap gap-1 py-1">
          {(entry.flags ?? []).length === 0
            ? "—"
            : entry.flags?.map((flag) => (
                <span
                  key={flag}
                  className={cn(
                    "rounded-md border border-line px-1.5 text-xs/5",
                    isInformationalFlag(flag) ? "text-label-secondary" : "text-accent-orange",
                  )}
                >
                  {entryFlagLabel(flag)}
                </span>
              ))}
        </span>
      </TableCell>
      <TableCell className={gridTableBodyCellClass}>{formatMoney(entry.stated_value)}</TableCell>
      <TableCell className={gridTableBodyCellClass}>
        {entry.change === "add" ? "Add" : entry.change === "delete" ? "Delete" : "—"}
      </TableCell>
      <TableCell className={cn(gridTableBodyCellClass, "overflow-visible")}>
        {canEdit || draft ? (
          <EntryDecisionEditor
            entry={entry}
            draft={draft}
            problem={problem}
            disabled={!canEdit}
            onChange={onDraftChange}
          />
        ) : (
          <span className="text-label-tertiary">{entry.listed ? "Listed" : "—"}</span>
        )}
      </TableCell>
    </TableRow>
  );
}
