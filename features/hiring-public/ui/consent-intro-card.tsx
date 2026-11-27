"use client";

import { Button } from "@/shared/ui/components/button";
import { IconChevronDown } from "@/shared/ui/icons";

import { firstName, packetProgress, type PublicConsentPacket } from "../model/consent-packet";
import { PublicCard } from "@/shared/ui/public-page";

/**
 * Top of the consent page (Figma 5675:81864): the greeting, the candidate the
 * link was issued to, and the required-documents progress with prev / next
 * jumps between the document cards.
 */
export function ConsentIntroCard({
  packet,
  onPrevious,
  onNext,
}: {
  packet: PublicConsentPacket;
  onPrevious: () => void;
  onNext: () => void;
}) {
  const { accepted, required } = packetProgress(packet);
  const percent = required ? Math.round((accepted / required) * 100) : 0;

  return (
    <PublicCard className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5 md:gap-0">
        <h1 className="text-base leading-5.5 font-semibold text-label md:text-xl md:leading-6.5">
          Consent forms
        </h1>
        <p className="text-[13px] leading-4.5 font-medium text-label-tertiary md:text-sm md:leading-5">
          Hi {firstName(packet.person.name)}, {packet.carrier.name} needs your permission to check
          your driving record, work history and drug and alcohol testing history. Read each document
          to the end and tick the box under it, then sign at the bottom. It takes about 10 minutes.
        </p>
      </div>

      <div className="flex flex-col gap-2 md:flex-row">
        <div className="flex min-w-0 flex-1 items-center gap-2 rounded-2xl border border-line bg-surface-card px-3 py-2">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-sm font-semibold text-label">
            {packet.person.initials}
          </span>
          <div className="flex min-w-0 flex-col text-sm">
            <span className="truncate font-semibold text-label">{packet.person.name}</span>
            {packet.person.email ? (
              <span className="truncate font-medium text-label-tertiary">
                {packet.person.email}
              </span>
            ) : null}
          </div>
        </div>

        <div className="flex flex-1 items-center gap-2 rounded-2xl border border-line bg-surface-card px-3 py-2 md:p-3">
          <div
            role="progressbar"
            aria-label="Required documents accepted"
            aria-valuemin={0}
            aria-valuemax={required}
            aria-valuenow={accepted}
            className="h-3.5 min-w-0 flex-1 overflow-hidden rounded-xl bg-surface"
          >
            <div
              className="h-full rounded-l-xl bg-primary transition-[width]"
              style={{ width: `${percent}%` }}
            />
          </div>
          <span className="shrink-0 text-sm font-semibold text-label">
            {accepted} of {required}
          </span>
          <div className="flex shrink-0 items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Previous document"
              onClick={onPrevious}
              className="rounded-xl"
            >
              <IconChevronDown className="size-5 rotate-180" />
            </Button>
            <Button
              type="button"
              size="icon"
              aria-label="Next document"
              onClick={onNext}
              className="rounded-xl border border-line shadow-none"
            >
              <IconChevronDown className="size-5" />
            </Button>
          </div>
        </div>
      </div>
    </PublicCard>
  );
}
