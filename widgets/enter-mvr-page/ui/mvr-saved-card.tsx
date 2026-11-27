"use client";

import { MvrResultSummary, type MvrSaved } from "@/features/safety-mvr-entry";
import { CreatePageCard, CreatePageFooter } from "@/shared/ui";

/**
 * After the save, in place of the form: what Rooler did with each conviction
 * (matched, new ticket, possible duplicate), the hold the count opened and
 * the releases a clean MVR made. Done goes back to the tickets.
 */
export function MvrSavedCard({ saved, onDone }: { saved: MvrSaved; onDone: () => void }) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onDone();
      }}
      className="flex min-h-0 w-full flex-1 flex-col"
    >
      <CreatePageCard>
        <h2 className="text-base/6 font-semibold text-label">MVR saved</h2>
        <div className="w-full">
          <MvrResultSummary result={saved.result} convictions={saved.convictions} />
        </div>
      </CreatePageCard>
      <CreatePageFooter submitLabel="Done" disabled={false} isSubmitting={false} />
    </form>
  );
}
