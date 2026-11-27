"use client";

import type { ElementType } from "react";

import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/shared/ui/components/empty";

export type DetailTabPlaceholderProps = {
  /** Tab label, e.g. "Accounting". */
  label: string;
  icon: ElementType;
};

/**
 * Stand-in for a detail page's section tab the design defines but the app does
 * not build yet. Swap the call site for the real section as each one lands.
 */
export function DetailTabPlaceholder({ label, icon: Icon }: DetailTabPlaceholderProps) {
  return (
    <Empty className="h-full border border-dashed border-line">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <Icon className="size-5" aria-hidden="true" />
        </EmptyMedia>
        <EmptyTitle>{label}</EmptyTitle>
        <EmptyDescription>Coming soon.</EmptyDescription>
      </EmptyHeader>
    </Empty>
  );
}
