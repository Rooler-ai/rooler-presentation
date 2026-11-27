"use client";

import { useState } from "react";

import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";

import { useSignConsentsMutation } from "../hooks/use-consent-packet-mutations";
import { canSign, packetProgress, type PublicConsentPacket } from "../model/consent-packet";
import { ConsentCheckRow } from "./consent-check-row";
import { PublicCard } from "@/shared/ui/public-page";

/**
 * Bottom of the consent page (Figma 5683:82380). The backend refuses a sign
 * without the signature box ("Tick the box above to sign."), so its dated
 * `signature_intent_text` sits above "Sign and submit".
 */
export function ConsentSignCard({ token, packet }: { token: string; packet: PublicConsentPacket }) {
  const [intent, setIntent] = useState(false);
  const signMutation = useSignConsentsMutation(token);
  const { remaining } = packetProgress(packet);

  return (
    <PublicCard className="flex flex-col gap-3">
      <div className="overflow-hidden rounded-2xl border border-line">
        <ConsentCheckRow checked={intent} onCheckedChange={setIntent}>
          {packet.signature_intent_text}
        </ConsentCheckRow>
      </div>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm font-medium text-label-tertiary">
          {remaining > 0
            ? `Accept ${remaining} more required document${remaining === 1 ? "" : "s"} to sign.`
            : null}
        </p>
        <Button
          type="button"
          disabled={!canSign(packet) || !intent || signMutation.isPending}
          onClick={() => signMutation.mutate()}
          className="h-10 w-full rounded-xl px-3 shadow-none md:h-9 md:w-auto"
        >
          {signMutation.isPending ? <Spinner className="size-4" /> : null}
          Sign and submit
        </Button>
      </div>
    </PublicCard>
  );
}
