"use client";

import {
  SafetyFigureCards,
  SafetyToneChip,
  SafetyWhatHappened,
  safetyPanelButtonClass,
} from "@/entities/safety";
import type { ClaimDetailRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { Button } from "@/shared/ui/components/button";

import { useRefetchWhileWriting } from "../../hooks/use-claim-main-queries";
import { useWriteWhatHappened } from "../../hooks/use-claim-page-actions";
import { reportWriteError } from "../../lib/write-errors";
import {
  claimKindPill,
  directionPill,
  incidentLine,
  moneyCards,
  whatHappenedCaption,
} from "../../lib/claim-main";

/**
 * The Main tab's top panel body (Figma 5939:96864, 5939:96934): the four money
 * cards the backend sends for the claim's kind (`money_cards`, BAC-563 #11),
 * then "What happened" — the claim's kind and direction pills, the story
 * Rooler writes and keeps current (`what_happened.text`), "Written by AI …
 * Check it before relying on it." under it, "Updating…" while a rewrite is
 * pending (the claim is re-read until it lands), and the incident line.
 * A claim with no text and nothing pending (one opened before Rooler wrote
 * these) says so, with "Write it now" (`POST …/summary`, answered once the
 * text is stored).
 */
export function ClaimOverview({ claim }: { claim: ClaimDetailRead }) {
  const kind = claimKindPill(claim.claim_type);
  const direction = directionPill(claim.direction);
  const line = incidentLine(claim);
  const story = claim.what_happened?.text?.trim() || null;
  const pending = claim.what_happened?.pending === true;
  const caption = whatHappenedCaption(claim.what_happened);
  const cards = moneyCards(claim);
  const note = claim.money_cards?.note?.trim();
  useRefetchWhileWriting(claim.uuid, pending);
  const canRead = useCan(PERMISSIONS.CLAIM_READ);
  const write = useWriteWhatHappened(claim.uuid);
  const writing = write.isPending;

  return (
    <>
      {cards.length > 0 ? <SafetyFigureCards label="Money" cards={cards} /> : null}
      {note ? <p className="-mt-1 text-xs/5 font-medium text-label-tertiary">{note}</p> : null}

      <SafetyWhatHappened
        line={line}
        chips={
          kind || direction ? (
            <>
              {kind ? <SafetyToneChip label={kind} /> : null}
              {direction ? <SafetyToneChip label={direction.label} tone={direction.tone} /> : null}
            </>
          ) : null
        }
      >
        {story || pending || writing ? (
          <>
            {story}
            {/* Spans: the kit wraps the story in a <p>. */}
            {pending || writing ? (
              <span
                role="status"
                className={
                  story ? "mt-2 block text-xs/5 text-label-tertiary" : "text-label-tertiary"
                }
              >
                {/* No text yet (an older claim's first write, handoff 38): say it's being written. */}
                {story ? "Updating…" : "Rooler is writing what happened…"}
              </span>
            ) : caption ? (
              <span className="mt-2 block text-xs/5 text-label-tertiary">{caption}</span>
            ) : null}
          </>
        ) : (
          <>
            <span className="block text-label-tertiary">
              Rooler hasn’t written this claim’s story yet.
            </span>
            {canRead ? (
              <Button
                type="button"
                variant="outline"
                className={cn("mt-2", safetyPanelButtonClass)}
                onClick={() =>
                  write.mutate(undefined, {
                    onError: (e) => reportWriteError(e, "Couldn't write what happened"),
                  })
                }
              >
                Write it now
              </Button>
            ) : null}
          </>
        )}
      </SafetyWhatHappened>
    </>
  );
}
