"use client";

import {
  LINKED_FILE_KIND_LABEL,
  linkedRecordPath,
  useDocumentSlotsQuery,
  viewStoredFile,
  type DocumentSlotsOwner,
} from "@/entities/document-slots";
import { downloadStoredFile, logger } from "@/shared/lib";
import { formatDate } from "@/shared/lib/format";
import { showApiErrorToast, ScopedLink } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { IconDownload01, IconEye, IconFile06 } from "@/shared/ui/icons";

const reportOpenFailure = (error: unknown, name: string) => {
  logger.captureException(error, { source: "document-slots/linked-files" });
  showApiErrorToast(error, `Couldn't open ${name}.`);
};

/**
 * "Linked" under a truck's or trailer's Other files (handoff 09): files that belong to
 * another record but are about this unit — inspection reports
 * (`inspection:read`) and the newest insurance schedule / endorsement per
 * coverage (`fleet_insurance:read`); the server leaves a kind out without its
 * permission. Read-only: a row opens or downloads the file, and its label
 * links to the record, where the file is replaced. Hidden when there are none.
 */
export function LinkedFilesCard({ owner }: { owner: DocumentSlotsOwner }) {
  const { data } = useDocumentSlotsQuery(owner);
  const linked = data?.linked ?? [];
  if (linked.length === 0) return null;

  return (
    <section className="flex flex-col gap-3 bg-surface p-3">
      <div className="flex flex-col font-medium">
        <h2 className="text-lg/6.5 text-label">Linked</h2>
        <p className="text-sm/5 text-label-tertiary">
          Files kept on another record. Replace them there.
        </p>
      </div>
      <ul aria-label="Linked files" className="flex flex-col gap-2">
        {linked.map((item) => (
          <li
            key={`${item.record.type}-${item.record.uuid}-${item.file.uuid}`}
            className="flex min-w-0 items-center gap-3 rounded-2xl border border-line px-3 py-2.5"
          >
            <IconFile06 className="size-5 shrink-0 text-label-tertiary" aria-hidden />
            <div className="flex min-w-0 flex-1 flex-col">
              <ScopedLink
                href={linkedRecordPath(item.record)}
                className="truncate rounded-sm text-sm/5 font-medium text-primary outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
              >
                {item.label}
              </ScopedLink>
              <span className="truncate text-xs/5 text-label-tertiary">
                {[
                  LINKED_FILE_KIND_LABEL[item.kind] ?? item.kind,
                  item.date ? formatDate(item.date) : null,
                  item.file.name,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8 shrink-0 rounded-lg"
              aria-label={`View ${item.file.name}`}
              title="View"
              onClick={() =>
                void viewStoredFile(item.file.uuid).catch((error: unknown) =>
                  reportOpenFailure(error, item.file.name),
                )
              }
            >
              <IconEye className="size-4" aria-hidden />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-8 shrink-0 rounded-lg"
              aria-label={`Download ${item.file.name}`}
              title="Download"
              onClick={() =>
                void downloadStoredFile(item.file.uuid).catch((error: unknown) =>
                  reportOpenFailure(error, item.file.name),
                )
              }
            >
              <IconDownload01 className="size-4" aria-hidden />
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
