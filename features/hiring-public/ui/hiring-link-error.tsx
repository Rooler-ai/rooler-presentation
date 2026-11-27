"use client";

import { PublicLinkError, type PublicLinkErrorCopy } from "@/shared/ui/public-page";

const HIRING_LINK_COPY: PublicLinkErrorCopy = {
  notFoundTitle: "This link is not valid",
  notFoundDescription:
    "Open the full link from your message, or ask the company that sent it for a new one.",
  goneTitle: "This link no longer works",
  goneFallback: "Ask the company that sent it for a new one.",
};

/**
 * A link token that did not open: 404 = unknown link, 410 = expired or replaced
 * (the backend's message names the carrier's phone), anything else = retry.
 */
export function HiringLinkError({ error, onRetry }: { error: unknown; onRetry: () => unknown }) {
  return <PublicLinkError error={error} onRetry={onRetry} copy={HIRING_LINK_COPY} />;
}
