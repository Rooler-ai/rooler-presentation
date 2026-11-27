"use client";

import { useState } from "react";

import type { AppHrSchemasCandidateCandidateRead as CandidateRead } from "@/shared/api/generated/models";
import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconChevronDown, IconClockRewind, IconDownload01 } from "@/shared/ui/icons";

import { useCandidateApplicationDownload } from "../../../../hooks/use-candidate-application-downloads";
import {
  APPLICATION_PDF_FORMAT_LABELS,
  hasVersionHistory,
} from "../../../../lib/application-downloads";
import type { CandidateApplicationView } from "../../../../model/candidate-application";
import { ApplicationVersionsDialog } from "./application-versions-dialog";

export interface ApplicationToolbarProps {
  candidate: CandidateRead;
  application: CandidateApplicationView;
}

/**
 * The Application tab's actions, above its cards (no Figma; the detail
 * header's outline buttons): a Download menu with what the server offers in
 * `downloads` — the full and the summary application once something is
 * signed (the signed consents live on the Pipeline's Consents step) — and "Version
 * history" once there is more than one version or a staff edit. Nothing to
 * offer → nothing drawn.
 */
export function ApplicationToolbar({ candidate, application }: ApplicationToolbarProps) {
  const download = useCandidateApplicationDownload(candidate.uuid, candidate.full_name);
  const [historyOpen, setHistoryOpen] = useState(false);

  const formats = application.downloads.application_formats;
  const offerHistory = hasVersionHistory(application);
  if (application.source === "empty" || (!formats.length && !offerHistory)) {
    return null;
  }

  const pendingVersion =
    download.isPending && download.variables?.kind === "application"
      ? (download.variables.version ?? null)
      : null;

  return (
    <div className="flex items-center justify-end gap-2">
      {offerHistory ? (
        <Button variant="outline" className="h-9 px-3" onClick={() => setHistoryOpen(true)}>
          <IconClockRewind className="size-4" aria-hidden="true" />
          Version history
        </Button>
      ) : null}
      {formats.length ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="h-9 px-3" disabled={download.isPending}>
              {download.isPending ? (
                <Spinner className="size-4" />
              ) : (
                <IconDownload01 className="size-4" aria-hidden="true" />
              )}
              Download
              <IconChevronDown className="size-4 text-label-tertiary" aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="min-w-52">
            {formats.map((format) => (
              <DropdownMenuItem
                key={format}
                onSelect={() => download.mutate({ kind: "application", format })}
              >
                {APPLICATION_PDF_FORMAT_LABELS[format]}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
      {offerHistory ? (
        <ApplicationVersionsDialog
          candidateUuid={candidate.uuid}
          open={historyOpen}
          onOpenChange={setHistoryOpen}
          onDownloadVersion={
            formats.includes("regular")
              ? (version) => download.mutate({ kind: "application", format: "regular", version })
              : undefined
          }
          downloadingVersion={pendingVersion}
        />
      ) : null}
    </div>
  );
}
