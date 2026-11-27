import Image from "next/image";
import type { ReactNode } from "react";

/**
 * Frame of every public page opened from a link with no login — the hiring
 * pages (`/hiring/*`, a link token), the binder officer view (`/binder/*`,
 * the QR code), and the PTI no-login link (`/pti/*`, a link token): grey
 * page, an 880px column, the Rooler wordmark card on top.
 * Below md the cards run edge to edge, 6px apart (Figma 5687:82422). The
 * segment's `layout.tsx` wraps its pages in it; the root layout gives these
 * paths a bare shell (query cache + toasts, no authenticated providers).
 */
export function PublicShell({ children }: { children: ReactNode }) {
  return (
    <main className="min-h-dvh bg-surface-secondary">
      <div className="mx-auto flex w-full max-w-228 flex-col gap-1.5 pb-6 md:gap-2 md:px-4">
        <header className="flex h-14 items-center rounded-b-[20px] bg-surface p-4 shadow-card md:h-auto md:px-5 md:py-6">
          <Image
            src="/logos/rooler-wordmark.svg"
            alt="Rooler"
            width={92}
            height={26}
            priority
            className="h-6 w-auto md:h-6.5"
          />
        </header>
        {children}
      </div>
    </main>
  );
}
