"use client";

import { Button } from "@/shared/ui/components/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/shared/ui/components/empty";
import { Spinner } from "@/shared/ui/components/spinner";

import { useAcknowledgePageParam } from "../../hooks/use-acknowledge-page-param";

/**
 * The DER page link for a member without `inspection:read` (backend answer 3):
 * the acknowledge endpoint needs only sign-in, so this calls it once and says
 * how it went — it never loads the crash, which that member can't read. No back
 * link and no record header: the board would only bounce them.
 *
 * The host route cancels the shell padding; this renders edge to edge.
 */
export function CrashAcknowledgeView({ crashUuid }: { crashUuid: string }) {
  const { state, notice, retry } = useAcknowledgePageParam(crashUuid, { inline: true });

  return (
    <Empty className="flex-1">
      {state === "done" ? (
        <EmptyHeader>
          <EmptyTitle>You’re on it</EmptyTitle>
          <EmptyDescription>Paging stopped for everyone on this crash.</EmptyDescription>
        </EmptyHeader>
      ) : state === "not_yours" ? (
        <EmptyHeader>
          <EmptyDescription role="status">{notice}</EmptyDescription>
        </EmptyHeader>
      ) : state === "failed" ? (
        <>
          <EmptyHeader>
            <EmptyTitle>Couldn’t acknowledge the page</EmptyTitle>
          </EmptyHeader>
          {retry ? (
            <EmptyContent>
              <Button type="button" variant="outline" className="h-9 rounded-xl" onClick={retry}>
                Try again
              </Button>
            </EmptyContent>
          ) : null}
        </>
      ) : (
        <EmptyHeader>
          <Spinner className="size-5 text-label-secondary" />
          <EmptyDescription>Acknowledging the page…</EmptyDescription>
        </EmptyHeader>
      )}
    </Empty>
  );
}
