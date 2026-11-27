"use client";

import { useState } from "react";

import { companyHref } from "@/entities/safety";
import { useUrlParam } from "@/shared/hooks";
import { RequireSingleCompany, useSingleCompanyId } from "@/shared/tenancy";
import { PillTabs, ReportingBoundary, useScopedRouter } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconDownload01, IconPlus } from "@/shared/ui/icons";

import { useAccidentRegisterDownload } from "../hooks/use-accident-register-download";
import { useCrashPermissions } from "../hooks/use-crash-permissions";
import { useAccidentRegisterQuery } from "../hooks/use-crash-queries";
import {
  CRASHES_VIEW_LABELS,
  CRASHES_VIEW_PARAM,
  crashesViewFromParam,
  type CrashesView,
} from "../lib/search-params";
import { AccidentRegisterTable } from "./accident-register-table";
import { CrashCandidatesCard } from "./crash-candidates-card";
import { CrashSummaryCards } from "./crash-summary-cards";
import { CrashesRail } from "./crashes-rail";
import { CrashesTable } from "./crashes-table";
import { ReportCrashDialog } from "./report-crash-dialog";

const VIEW_OPTIONS = (Object.keys(CRASHES_VIEW_LABELS) as CrashesView[]).map((value) => ({
  value,
  label: CRASHES_VIEW_LABELS[value],
}));

/**
 * The Crashes page header's actions, right of the title: the register PDF
 * (`crash:read`) and "Report a crash" (`crash:update`, handoff 43), which opens the report modal; a
 * saved crash opens its page (its tests and open items are there).
 */
export function CrashesHeaderActions() {
  const router = useScopedRouter();
  const { canRead, canUpdate: canCreate } = useCrashPermissions();
  const { data: register } = useAccidentRegisterQuery();
  const registerDownload = useAccidentRegisterDownload(register?.count);
  const { download, pending } = registerDownload;
  const [reportOpen, setReportOpen] = useState(false);
  // The register is kept per carrier (49 CFR 390.15): one company or none.
  const oneCompany = useSingleCompanyId() !== null;

  return (
    <div className="flex items-center gap-2.5">
      <Button
        type="button"
        variant="outline"
        className="h-9 gap-1.5 rounded-[10px] border-line bg-surface px-3 shadow-none"
        disabled={pending !== null || !oneCompany || !canRead}
        title={oneCompany ? undefined : "The accident register is kept per company. Pick one."}
        onClick={() => download("pdf")}
      >
        {pending === "pdf" ? (
          <Spinner className="size-4" />
        ) : (
          <IconDownload01 className="size-4" aria-hidden />
        )}
        {/* A phone keeps the title and both actions on the 54px row: the PDF
            button drops to its icon there (the name stays for screen readers). */}
        <span className="sr-only sm:not-sr-only">Accident register PDF</span>
      </Button>
      {canCreate ? (
        <>
          <Button
            type="button"
            className="h-9 gap-1.5 rounded-xl px-3 shadow-none"
            aria-haspopup="dialog"
            onClick={() => setReportOpen(true)}
          >
            <IconPlus className="size-4" aria-hidden />
            Report a crash
          </Button>
          <ReportingBoundary name="safety-crashes-report-form">
            <ReportCrashDialog
              open={reportOpen}
              onOpenChange={setReportOpen}
              onSaved={(saved) => {
                setReportOpen(false);
                router.push(companyHref(`/safety/crashes/${saved.crash.uuid}`));
              }}
            />
          </ReportingBoundary>
        </>
      ) : null}
    </div>
  );
}

/**
 * Safety › Crashes (Figma 6058:89329; plan docs/tasks/crashes-redesign.md),
 * under the page's title header: white panels 4px apart on the secondary
 * background, as the Violations board — on the left the five summary cards,
 * the not-preventable candidates (only while there are some) and the table
 * panel, whose tabs (`?view=`) switch "All crashes"
 * (a row opens the crash page) and the accident register; the 412px explainer
 * rail on the right (under the rest below xl).
 */
export function CrashesBoard() {
  const { canRead } = useCrashPermissions();
  const { data: register } = useAccidentRegisterQuery();
  const registerDownload = useAccidentRegisterDownload(register?.count);
  const oneCompany = useSingleCompanyId() !== null;
  const [viewParam, setViewParam] = useUrlParam(CRASHES_VIEW_PARAM, { method: "replace" });
  const view = crashesViewFromParam(viewParam);
  const tabs = (
    <PillTabs
      ariaLabel="Crashes view"
      items={VIEW_OPTIONS}
      value={view}
      onChange={(next) => setViewParam(next === "crashes" ? null : next)}
    />
  );

  // The list, the cards and the register need `crash:read` (handoff 43).
  if (!canRead) {
    return (
      <div className="flex min-h-0 flex-1 flex-col gap-1 bg-surface-secondary pt-1 xl:flex-row">
        <div className="flex min-w-0 flex-1 flex-col bg-surface p-4">
          <p className="text-sm/5 font-medium text-label-tertiary">
            You don’t have access to crashes. Ask an admin for the crash read permission.
          </p>
        </div>
        <CrashesRail />
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1 bg-surface-secondary pt-1 xl:flex-row">
      {/* Beside the rail (xl) the column is held to the page height, so a long
          list scrolls inside the grid instead of stretching the page; stacked
          over the rail, the page scrolls. */}
      <div className="flex min-w-0 flex-1 flex-col gap-1 xl:min-h-0">
        <div className="shrink-0 bg-surface p-3">
          <ReportingBoundary
            name="safety-crashes-summary"
            variant="compact"
            fallbackClassName="h-[106px]"
          >
            <CrashSummaryCards />
          </ReportingBoundary>
        </div>

        <ReportingBoundary
          name="safety-crashes-candidates"
          variant="compact"
          fallbackClassName="h-24"
        >
          <CrashCandidatesCard />
        </ReportingBoundary>

        {/* The table panel takes what the cards leave (`autoHeight` keeps a
            short list to its rows); the toolbar's own 12px row inset is the
            panel's top padding. */}
        <div className="flex min-h-[420px] flex-1 flex-col bg-surface px-3 pb-3 xl:min-h-0">
          {view === "crashes" ? (
            <ReportingBoundary name="safety-crashes-list">
              <CrashesTable tabs={tabs} />
            </ReportingBoundary>
          ) : oneCompany ? (
            <ReportingBoundary name="safety-crashes-register">
              <AccidentRegisterTable tabs={tabs} {...registerDownload} />
            </ReportingBoundary>
          ) : (
            // The register is kept per carrier (49 CFR 390.15): under several
            // companies the tab asks for one; the tabs stay to go back.
            <div className="flex flex-col gap-3 pt-3">
              <div className="flex">{tabs}</div>
              <RequireSingleCompany>{null}</RequireSingleCompany>
            </div>
          )}
        </div>
      </div>
      <CrashesRail />
    </div>
  );
}
