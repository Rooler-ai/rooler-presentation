"use client";

import { Suspense } from "react";

import { IssuesBoard } from "@/features/fleet-issues";
import { EXPORT_TABLE_KEYS, useTableExport } from "@/features/data-export";
import { SectionPage, SectionPageHeader } from "@/shared/ui/section-page";

function IssuesContent() {
  // No strict column list → the export dialog offers the backend's full field
  // set minus raw uuid/internal columns (fallbackExportColumns).
  const { onExport, onExportAll, isExportDisabled } = useTableExport(EXPORT_TABLE_KEYS.issues);

  return (
    <IssuesBoard
      onExport={onExport}
      onExportAll={onExportAll}
      isExportDisabled={isExportDisabled}
    />
  );
}

export default function IssuesPage() {
  return (
    // Edge to edge (Trucks shell): a 55px page header over the board, the
    // tenant shell's padding cancelled here and reapplied around the content.
    <SectionPage>
      <SectionPageHeader title="Issues" />
      <div className="flex min-h-0 flex-1 flex-col px-4 pt-3 pb-4">
        <Suspense fallback={<div>Loading…</div>}>
          <IssuesContent />
        </Suspense>
      </div>
    </SectionPage>
  );
}
