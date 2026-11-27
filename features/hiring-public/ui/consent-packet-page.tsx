"use client";

import { useRef } from "react";

import { Spinner } from "@/shared/ui/components/spinner";

import { useConsentPacketQuery } from "../hooks/use-consent-packet-query";
import type { PublicConsentPacket } from "../model/consent-packet";
import { ConsentDocumentCard } from "./consent-document-card";
import { ConsentIntroCard } from "./consent-intro-card";
import { ConsentSignCard } from "./consent-sign-card";
import { ConsentSignedCard } from "./consent-signed-card";
import { HiringLinkError } from "./hiring-link-error";
import { PublicCard } from "@/shared/ui/public-page";

/**
 * The candidate's consent forms (`/hiring/consents/{token}`, Figma 5675:81001):
 * read each document, tick it, sign once at the bottom. Unauthenticated — the
 * link token is the credential.
 */
export function ConsentPacketPage({ token }: { token: string }) {
  const packetQuery = useConsentPacketQuery(token);

  if (packetQuery.isPending) {
    return (
      <PublicCard className="flex justify-center py-12">
        <Spinner className="size-6 text-label-tertiary" />
      </PublicCard>
    );
  }
  if (packetQuery.isError) {
    return <HiringLinkError error={packetQuery.error} onRetry={() => packetQuery.refetch()} />;
  }
  if (packetQuery.data.signed_at) {
    return <ConsentSignedCard token={token} packet={packetQuery.data} />;
  }
  return <ConsentPacketForm token={token} packet={packetQuery.data} />;
}

function ConsentPacketForm({ token, packet }: { token: string; packet: PublicConsentPacket }) {
  const introRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Prev / next jump to the card above / below the one at the top of the view.
  const step = (direction: 1 | -1) => {
    const cards = Array.from(
      listRef.current?.querySelectorAll<HTMLElement>("[data-consent-document]") ?? [],
    );
    if (cards.length === 0) return;
    const intro = introRef.current;
    // From md up the intro sticks to the top, so a card "starts" just under it.
    const top =
      intro && getComputedStyle(intro).position === "sticky"
        ? intro.getBoundingClientRect().bottom
        : 8;
    let current = -1;
    cards.forEach((card, index) => {
      if (card.getBoundingClientRect().top <= top + 1) current = index;
    });
    const target = cards[Math.min(Math.max(current + direction, 0), cards.length - 1)];
    if (!target) return;
    window.scrollTo({
      top: window.scrollY + target.getBoundingClientRect().top - top,
      behavior: "smooth",
    });
  };

  return (
    <>
      <div
        ref={introRef}
        className="md:sticky md:top-0 md:z-10 md:-my-2 md:bg-surface-secondary md:py-2"
      >
        <ConsentIntroCard packet={packet} onPrevious={() => step(-1)} onNext={() => step(1)} />
      </div>
      <div ref={listRef} className="flex flex-col gap-1.5 md:gap-2">
        {packet.documents.map((doc) => (
          <ConsentDocumentCard key={doc.doc_key} token={token} doc={doc} />
        ))}
      </div>
      <ConsentSignCard token={token} packet={packet} />
    </>
  );
}
