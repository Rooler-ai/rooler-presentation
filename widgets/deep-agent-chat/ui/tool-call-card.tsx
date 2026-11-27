"use client";

/**
 * One tool call of the agent (Figma 4769:96468): a white 14px-radius card with the
 * wrench, the tool's name and a status chip, and a chevron that opens the details
 * under it — the parameters, the result, and for a call that waits on the user the
 * Reject / Accept row.
 *
 * The design names four statuses (Pending, Completed, Awaiting Approval) plus Error and
 * Denied from its reference; "Pending" is drawn there as a copy of Completed (green,
 * check), so it takes the neutral label colour and the clock here instead — a running
 * call must not read as done.
 */
import { useState, type ComponentType, type ReactNode } from "react";
import { cn } from "@/shared/lib/cn";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/shared/ui/components/collapsible";
import {
  IconCheckCircle,
  IconChevronDown,
  IconClock,
  IconSlashCircle01,
  IconTool01,
  IconXCircle,
} from "@/shared/ui/icons";
import type { ToolCallStatus } from "../lib/tool-call-status";

const STATUS: Record<
  ToolCallStatus,
  { label: string; className: string; icon: ComponentType<{ className?: string }> }
> = {
  pending: { label: "Pending", className: "text-label-secondary", icon: IconClock },
  completed: { label: "Completed", className: "text-accent-green", icon: IconCheckCircle },
  awaiting: { label: "Awaiting Approval", className: "text-accent-orange", icon: IconClock },
  error: { label: "Error", className: "text-accent-red", icon: IconXCircle },
  denied: { label: "Denied", className: "text-accent-red", icon: IconSlashCircle01 },
};

/** The 20px Untitled UI glyphs drawn at 14px keep Figma's 1.2px line. */
const CHIP_ICON = "size-3.5 shrink-0 [&_path]:[stroke-width:1.714]";

function StatusChip({ status }: { status: ToolCallStatus }) {
  const { label, className, icon: Icon } = STATUS[status];
  return (
    <span
      className={cn(
        "flex h-6 shrink-0 items-center gap-1 rounded-lg border border-line bg-surface px-1.5 text-xs/[18px] font-medium",
        className,
      )}
    >
      {label}
      <Icon className={CHIP_ICON} />
    </span>
  );
}

/** A labelled block of the details — "Parameters", "Result". */
export function ToolCallSection({
  label,
  value,
  wrap = false,
}: {
  label: string;
  /** Shown as JSON unless it is already a string. */
  value: unknown;
  /** Wrap long lines (a result) instead of scrolling them sideways (parameters). */
  wrap?: boolean;
}) {
  const text = typeof value === "string" ? value : JSON.stringify(value ?? {}, null, 2);
  return (
    <div className="flex flex-col gap-1">
      <span className="text-sm/5 font-medium text-label-secondary">{label}</span>
      <pre
        className={cn(
          "scrollbar-hide max-h-80 overflow-auto rounded-xl border border-line bg-surface-card px-3 py-2 font-sans text-sm/5 font-medium text-primary",
          wrap ? "whitespace-pre-wrap break-words" : "whitespace-pre",
        )}
      >
        {text}
      </pre>
    </div>
  );
}

interface ToolCallCardProps {
  name: string;
  status: ToolCallStatus;
  defaultOpen?: boolean;
  /** The details under the header — `ToolCallSection`s, the approval row. */
  children?: ReactNode;
}

export function ToolCallCard({ name, status, defaultOpen = false, children }: ToolCallCardProps) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <Collapsible
      open={open}
      onOpenChange={setOpen}
      className="w-full overflow-hidden rounded-[14px] border border-line bg-surface"
    >
      <CollapsibleTrigger
        disabled={!children}
        className="group flex w-full items-center justify-between gap-3 p-3 text-left outline-none focus-visible:bg-surface-secondary"
      >
        <span className="flex min-w-0 items-center gap-3">
          <span className="flex min-w-0 items-center gap-2">
            <IconTool01 className="size-5 shrink-0 text-label" />
            <span className="truncate text-sm/5 font-medium text-label">{name}</span>
          </span>
          <StatusChip status={status} />
        </span>
        {children && (
          <IconChevronDown className="size-5 shrink-0 text-label transition-transform duration-200 group-data-[state=open]:rotate-180" />
        )}
      </CollapsibleTrigger>
      {children && (
        <CollapsibleContent className="flex flex-col gap-1 px-3 pb-3">
          {children}
        </CollapsibleContent>
      )}
    </Collapsible>
  );
}
