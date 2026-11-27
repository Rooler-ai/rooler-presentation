import { cn } from "@/shared/lib/cn";

import { ReportingBoundary } from "./error-boundary";
import type { NotesPanelProps } from "./notes";
import { NotesPanel } from "./notes";
import { PendingBackendNotice } from "./pending-backend-notice";

/**
 * A record's notes as a rail card on its own — "Notes", then the threads and
 * the composer — with its own error boundary. Two looks: the truck's and the
 * inspection's Activity rail (a white card running the rail's height), and
 * `boxed` — the dispatcher and work order rails' (Figma 6564:144127 /
 * 6559:143990): the side card's 18px title over a bordered 16px box that holds
 * the panel frameless (`NotesPanel plain`) and runs to the bottom.
 * `notice` takes the panel's place while the backend can't store notes for
 * this owner yet.
 */
export function NotesRailCard({
  ownerUuid,
  ownerType,
  boxed = false,
  notice,
  className,
}: Pick<NotesPanelProps, "ownerUuid" | "ownerType"> & {
  boxed?: boolean;
  notice?: string;
  className?: string;
}) {
  const body = notice ? (
    <PendingBackendNotice>{notice}</PendingBackendNotice>
  ) : (
    <NotesPanel ownerUuid={ownerUuid} ownerType={ownerType} plain={boxed} />
  );

  return (
    <ReportingBoundary name={`${ownerType}-notes`} variant="compact" fallbackClassName="h-64">
      {boxed ? (
        <section className={cn("flex flex-1 flex-col gap-2 bg-surface px-4 pt-3 pb-4", className)}>
          <h2 className="text-lg/6 font-semibold text-label">Notes</h2>
          <div className="flex min-h-0 flex-1 flex-col rounded-2xl border border-line p-3">
            {body}
          </div>
        </section>
      ) : (
        <section className={cn("flex min-h-full flex-col gap-3 bg-surface p-3", className)}>
          <h2 className="text-lg/6.5 font-medium text-label">Notes</h2>
          {body}
        </section>
      )}
    </ReportingBoundary>
  );
}
