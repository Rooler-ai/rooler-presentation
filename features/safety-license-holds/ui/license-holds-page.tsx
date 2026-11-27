"use client";

import { useState } from "react";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";
import { ReportingBoundary } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { IconChevronDown, IconPlus } from "@/shared/ui/icons";
import { SectionPageHeader } from "@/shared/ui/section-page";

import { useLicenseHoldsUrl } from "../hooks/use-license-holds-url";
import { useLicenseHoldsRealtime } from "../realtime/use-license-holds-realtime";
import { DisqualificationDialog } from "./disqualification-dialog";
import { RecordDisqualificationDialog } from "./forms/disqualification-decision-dialog";
import { LicenseActionDialog } from "./forms/license-action-dialog";
import { HoldsTable } from "./holds-table";
import { HowItWorksButton } from "./how-it-works";
import { NoticeDialog } from "./notice-dialog";
import { LicenseHoldsSummary } from "./summary-strip";

export const LICENSE_HOLDS_TITLE = "License holds";

/**
 * The page header: the title, "How this works" and one "Record" menu — a
 * license action or a disqualification the state sent
 * (`cdl_disqualification:record`). Reads the URL, so render it inside a
 * `Suspense`.
 */
export function LicenseHoldsHeader() {
  const { openNotice, openDisqualification } = useLicenseHoldsUrl();
  const canRecord = useCan(PERMISSIONS.CDL_DISQUALIFICATION_RECORD);
  const [dialog, setDialog] = useState<"license_action" | "disqualification" | null>(null);
  const close = (open: boolean) => {
    if (!open) setDialog(null);
  };

  return (
    <>
      <SectionPageHeader
        title={LICENSE_HOLDS_TITLE}
        actions={
          <>
            <HowItWorksButton />
            {canRecord ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    className="h-9 gap-1.5 rounded-xl border border-transparent px-3 shadow-none"
                  >
                    <IconPlus className="size-4" aria-hidden />
                    Record
                    <IconChevronDown className="size-4" aria-hidden />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-72">
                  {RECORD_ITEMS.map((item) => (
                    <DropdownMenuItem
                      key={item.key}
                      className="flex cursor-pointer flex-col items-start gap-0.5"
                      onSelect={() => setDialog(item.key)}
                    >
                      <span className="text-sm font-medium text-label">{item.label}</span>
                      <span className="text-[12px]/4 text-label-secondary">{item.hint}</span>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : null}
          </>
        }
      />
      {canRecord ? (
        <ReportingBoundary name="safety-license-holds-record-dialogs" variant="compact">
          <LicenseActionDialog
            open={dialog === "license_action"}
            onOpenChange={close}
            onRecorded={openNotice}
          />
          <RecordDisqualificationDialog
            open={dialog === "disqualification"}
            onOpenChange={close}
            onRecorded={openDisqualification}
          />
        </ReportingBoundary>
      ) : null}
    </>
  );
}

/** What "Record" offers: the two things the state tells the company that Rooler can't count on its own. */
const RECORD_ITEMS = [
  {
    key: "license_action",
    label: "License action",
    hint: "The state suspended, revoked or cancelled a license",
  },
  {
    key: "disqualification",
    label: "CDL disqualification",
    hint: "The state disqualified a driver Rooler hadn’t flagged",
  },
] as const;

/**
 * The page body (Figma 6820:88506, the Disputes board's shell): the summary
 * cards in their own white panel, 4px of the secondary background, then the
 * list in another; the open record's dialog (`?notice=` /
 * `?disqualification=`) and the realtime refetch. Reads the URL, so render it
 * inside a `Suspense`.
 */
export function LicenseHoldsBoard() {
  const scopeKey = useScopeKey();
  useLicenseHoldsRealtime(scopeKey);

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1 bg-surface-secondary pt-1">
      <div className="shrink-0 bg-surface p-3">
        <ReportingBoundary
          name="safety-license-holds-summary"
          variant="compact"
          fallbackClassName="h-[88px]"
        >
          <LicenseHoldsSummary />
        </ReportingBoundary>
      </div>
      <div className="flex min-h-[420px] flex-1 flex-col bg-surface px-3 pb-3">
        <ReportingBoundary name="safety-license-holds-list">
          <HoldsTable />
        </ReportingBoundary>
      </div>
      <NoticeDialog />
      <DisqualificationDialog />
    </div>
  );
}
