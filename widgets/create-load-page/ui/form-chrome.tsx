"use client";

import type { ReactNode } from "react";

import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";

/** Grey 848px card both tabs share (Figma 2144:175495). */
export function FormCard({ children }: { children: ReactNode }) {
  return (
    <div className="flex w-full flex-col items-start gap-2 rounded-2xl border border-line bg-surface-card px-8 py-6 lg:px-[120px]">
      {children}
    </div>
  );
}

/**
 * Right-aligned submit row under the card. The button says what it does — the
 * form has no further step: submitting creates the load and opens its page.
 * (Figma 2144:175495 labels it "Next", which read as a wizard step.)
 */
export function FormFooter({
  disabled,
  isSubmitting,
}: {
  disabled: boolean;
  isSubmitting: boolean;
}) {
  return (
    <div className="flex w-full items-center justify-end py-4">
      <Button type="submit" disabled={disabled} className="h-9 min-w-[120px] rounded-xl px-4">
        {isSubmitting ? <Spinner /> : "Create load"}
      </Button>
    </div>
  );
}
