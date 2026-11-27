"use client";

import { TruncatedText } from "@/shared/ui";

/** Plain text in the label colour (cut with a tooltip when long), or a muted dash when empty. */
export function Text({ value }: { value: string | number | null | undefined }) {
  if (value === null || value === undefined || value === "") {
    return <span className="text-sm text-muted-foreground">—</span>;
  }
  return <TruncatedText className="text-sm">{String(value)}</TruncatedText>;
}
