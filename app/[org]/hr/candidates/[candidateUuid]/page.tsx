"use client";

import { useState } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";

import {
  CandidateDetailView,
  hrCandidatesKeys,
  useCandidateDetailQuery,
} from "@/features/hr-candidates";
import { InterviewCreateDialog } from "@/features/hr-meetings";
import { sanitizeFromParam } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";
import { IconPlus } from "@/shared/ui/icons";
import { DetailSkeleton } from "@/shared/ui/detail-shell";
import { useScopeKey } from "@/shared/tenancy";

/**
 * "+ New meeting" (Figma 2796:43930) — opens the shared meeting-scheduling
 * dialog from `features/hr-meetings` with the candidate pre-selected, then
 * refreshes this candidate's interviews list (the mutation itself only
 * invalidates the calendar feed).
 */
function NewMeetingAction({ candidateUuid }: { candidateUuid: string }) {
  const [open, setOpen] = useState(false);
  const canCreate = useCan(PERMISSIONS.INTERVIEW_CREATE);
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();

  return (
    <>
      {canCreate ? (
        <Button className="h-9 gap-1.5 rounded-xl px-4" onClick={() => setOpen(true)}>
          <IconPlus className="size-4" aria-hidden="true" />
          New meeting
        </Button>
      ) : null}
      <InterviewCreateDialog
        open={open}
        onOpenChange={setOpen}
        initialCandidateUuid={candidateUuid}
        onCreated={() =>
          void queryClient.invalidateQueries({
            queryKey: hrCandidatesKeys.interviews(scopeKey, candidateUuid),
          })
        }
      />
    </>
  );
}

export default function CandidateDetailPage() {
  const { candidateUuid } = useParams<{ candidateUuid: string }>();
  const searchParams = useSearchParams();

  // Opened from the candidates board (or any other page) → the back arrow
  // returns there, query string and all — the same `?from=` contract as the
  // driver / vendor / truck detail routes. A deep link lands on the board.
  // (`router.back()` would walk the `?tab=` history the tab strip writes.)
  // Scope-relative: the header renders it through `ScopedLink`.
  const from = sanitizeFromParam(searchParams.get("from"));
  const backHref = from ?? "/hr/candidates";

  const { data: candidate, isLoading, isError } = useCandidateDetailQuery(candidateUuid);

  return (
    // The tenant shell pads every page; this frame runs edge to edge so the
    // header bar and content bands span the full width, as in Figma.
    <div className="-mx-4 -my-4 flex min-h-0 flex-1 flex-col md:-mx-6 lg:-mx-8 lg:-my-6">
      {isLoading ? (
        <div className="p-4">
          <DetailSkeleton rows={8} />
        </div>
      ) : isError || !candidate ? (
        <div className="flex h-64 items-center justify-center text-muted-foreground">
          Candidate not found.
        </div>
      ) : (
        <CandidateDetailView
          data={candidate}
          backHref={backHref}
          interviewsAction={<NewMeetingAction candidateUuid={candidate.uuid} />}
        />
      )}
    </div>
  );
}
