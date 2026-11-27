"use client";

import { useState } from "react";

import type { ApplicationVersionRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { formatDate } from "@/shared/lib/format";
import { FormModal } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconArrowRight, IconChevronDown, IconDownload01 } from "@/shared/ui/icons";

import {
  useCandidateApplicationDiffQuery,
  useCandidateApplicationVersionsQuery,
} from "../../../../hooks/use-candidate-application-versions";
import { formatChangeValue, versionSourceLabel } from "../../../../lib/application-downloads";

export interface ApplicationVersionsDialogProps {
  candidateUuid: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Set when the full PDF can be downloaded — a signed version gets its own "Download". */
  onDownloadVersion?: (version: number) => void;
  /** The version whose PDF is on its way. */
  downloadingVersion: number | null;
}

/**
 * "Version history" (`GET …/application/versions`, newest first): each
 * version's number, when it was signed and who made it — the driver, or staff
 * with the edit's reason. A staff edit opens "What changed" (`…/diff`), its
 * answers before → after against the version it was built from.
 */
export function ApplicationVersionsDialog({
  candidateUuid,
  open,
  onOpenChange,
  onDownloadVersion,
  downloadingVersion,
}: ApplicationVersionsDialogProps) {
  const versions = useCandidateApplicationVersionsQuery(candidateUuid, open);
  const [expanded, setExpanded] = useState<number | null>(null);

  return (
    <FormModal open={open} onOpenChange={onOpenChange} title="Version history" size="md">
      {versions.isLoading ? (
        <div className="flex justify-center py-8">
          <Spinner className="size-5 text-label-tertiary" />
        </div>
      ) : versions.isError ? (
        <p className="py-6 text-center text-sm text-label-secondary">
          Couldn&apos;t load the version history.
        </p>
      ) : !versions.data?.length ? (
        <p className="py-6 text-center text-sm text-label-secondary">No versions yet.</p>
      ) : (
        <ul className="divide-y divide-line rounded-xl border border-line">
          {versions.data.map((version) => (
            <VersionRow
              key={version.uuid}
              candidateUuid={candidateUuid}
              version={version}
              expanded={expanded === version.version}
              onToggle={() =>
                setExpanded((current) => (current === version.version ? null : version.version))
              }
              onDownload={
                onDownloadVersion && version.status === "signed"
                  ? () => onDownloadVersion(version.version)
                  : undefined
              }
              downloading={downloadingVersion === version.version}
            />
          ))}
        </ul>
      )}
    </FormModal>
  );
}

function VersionRow({
  candidateUuid,
  version,
  expanded,
  onToggle,
  onDownload,
  downloading,
}: {
  candidateUuid: string;
  version: ApplicationVersionRead;
  expanded: boolean;
  onToggle: () => void;
  onDownload?: () => void;
  downloading: boolean;
}) {
  const signed = version.status === "signed";

  return (
    <li className="flex flex-col gap-3 p-3">
      <div className="flex items-center gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="text-sm font-semibold text-label">
            Version {version.version}
            <span className="font-normal text-label-secondary">
              {" · "}
              {signed ? `Signed ${formatDate(version.signed_at)}` : "Not signed"}
            </span>
          </span>
          <span className="truncate text-sm text-label-tertiary">
            {versionSourceLabel(version)}
          </span>
        </div>
        {version.edited_by_staff ? (
          <Button
            variant="outline"
            className="h-8 px-2.5"
            aria-expanded={expanded}
            onClick={onToggle}
          >
            What changed
            <IconChevronDown
              className={cn("size-4 transition-transform", expanded && "rotate-180")}
              aria-hidden="true"
            />
          </Button>
        ) : null}
        {onDownload ? (
          <Button
            variant="outline"
            className="h-8 w-9 px-0"
            aria-label={`Download version ${version.version}`}
            title="Download this version"
            disabled={downloading}
            onClick={onDownload}
          >
            {downloading ? (
              <Spinner className="size-4" />
            ) : (
              <IconDownload01 className="size-4" aria-hidden="true" />
            )}
          </Button>
        ) : null}
      </div>
      {expanded ? <VersionChanges candidateUuid={candidateUuid} version={version.version} /> : null}
    </li>
  );
}

/** The answers a version changed, label then before → after. */
function VersionChanges({ candidateUuid, version }: { candidateUuid: string; version: number }) {
  const diff = useCandidateApplicationDiffQuery(candidateUuid, version);

  if (diff.isLoading) {
    return (
      <div className="flex justify-center py-3">
        <Spinner className="size-4 text-label-tertiary" />
      </div>
    );
  }
  if (diff.isError || !diff.data) {
    return <p className="text-sm text-label-secondary">Couldn&apos;t load what changed.</p>;
  }
  if (!diff.data.changes.length) {
    return <p className="text-sm text-label-secondary">No answers changed.</p>;
  }
  return (
    <ul className="flex flex-col gap-2 rounded-lg bg-surface-secondary p-3">
      {diff.data.changes.map((change) => (
        <li key={change.key} className="flex flex-col gap-0.5 text-sm">
          <span className="text-label-tertiary">
            {change.label}
            {change.page ? ` · page ${change.page}` : ""}
          </span>
          <span className="flex flex-wrap items-center gap-1.5 text-label">
            <span className="text-label-secondary line-through">
              {formatChangeValue(change.before)}
            </span>
            <IconArrowRight className="size-4 text-label-tertiary" aria-hidden="true" />
            <span className="font-medium">{formatChangeValue(change.after)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
