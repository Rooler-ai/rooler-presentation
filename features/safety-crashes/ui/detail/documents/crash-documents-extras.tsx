"use client";

import { useState, type ReactNode } from "react";

import type { CrashDetail } from "@/shared/api/generated/models";
import { IconFile06 } from "@/shared/ui/icons";

import { useCrashPermissions } from "../../../hooks/use-crash-permissions";
import { formatCrashDay } from "../../../lib/crash-format";
import { AddCrashFileDialog } from "../add-crash-file-dialog";

/**
 * The hold note (FRONTEND-322 #10), or `null` when the crash isn't held. The
 * date is the day the hold counts from (`dated_from`, "On since", handoff 42).
 * While it's on, the backend refuses to delete any of the crash's files (409).
 */
export const crashHoldNote = (crash: Pick<CrashDetail, "legal_hold" | "held">): string | null => {
  // `legal_hold` is true exactly while a hold is on (`held` is then filled).
  if (!crash.legal_hold) return null;
  const held = crash.held;
  const day = formatCrashDay(held?.dated_from ?? held?.started_on ?? held?.start);
  return day === "—"
    ? "Everything here is under the legal hold, so nothing can be deleted until the hold is released"
    : `Everything here is under the legal hold since ${day}, so nothing can be deleted until the hold is released`;
};

/**
 * Whether the state crash report is still missing: a recordable crash (or one
 * with a police report number) needs it (`state_report_required`, handoff 43)
 * until a file is in the police report folder.
 */
const stateReportMissing = (crash: CrashDetail) =>
  (crash.state_report_required ?? crash.recordable ?? false) && !crash.police_report_on_file;

export interface CrashDocumentsExtrasProps {
  crash: CrashDetail;
  /**
   * The folder tiles (`EntityDocumentTiles ownerType="carrier_crashes"
   * showUploader`). A function gets the hold note, to pass as the tiles'
   * `deleteBlockedReason` so they offer no Delete while the hold is on.
   */
  children: ReactNode | ((deleteBlockedReason: string | null) => ReactNode);
}

/**
 * The crash's Documents tab body: the legal hold note while the crash is held,
 * the records still missing ("State crash report · Upload it", which opens
 * the crash's own upload on the police report — `crash:update`), then the
 * file manager's crash folders (the tiles, from the app layer).
 */
export function CrashDocumentsExtras({ crash, children }: CrashDocumentsExtrasProps) {
  const { canUpdate } = useCrashPermissions();
  const [uploadOpen, setUploadOpen] = useState(false);
  const holdNote = crashHoldNote(crash);
  const missing = stateReportMissing(crash);

  return (
    <div className="flex flex-col bg-surface xl:min-h-full">
      {holdNote || missing ? (
        <div className="flex flex-col gap-2 px-4 pt-4">
          {holdNote ? (
            <p
              role="note"
              className="rounded-xl border border-accent-orange/40 bg-accent-orange/5 px-4 py-3 text-sm/5 font-medium text-label"
            >
              {holdNote}
            </p>
          ) : null}
          {missing ? (
            // A record still missing (the board's "State crash report · Upload it").
            <p className="flex items-center gap-1 rounded-xl border border-line px-4 py-2.5 text-sm/5 font-medium text-label">
              <IconFile06 className="size-4 shrink-0 text-accent-orange" aria-hidden />
              {canUpdate ? (
                <>
                  State crash report ·
                  <button
                    type="button"
                    className="cursor-pointer text-primary hover:underline [text-underline-position:from-font]"
                    onClick={() => setUploadOpen(true)}
                  >
                    Upload it
                  </button>
                </>
              ) : (
                "State crash report missing"
              )}
            </p>
          ) : null}
        </div>
      ) : null}
      {typeof children === "function" ? children(holdNote) : children}
      {canUpdate ? (
        <AddCrashFileDialog
          crashUuid={crash.uuid}
          open={uploadOpen}
          onOpenChange={setUploadOpen}
          initialKind="police_report"
        />
      ) : null}
    </div>
  );
}
