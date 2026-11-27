"use client";

import { useId, useRef, type KeyboardEvent, type PointerEvent, type RefObject } from "react";

import type { EsignFieldRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Input } from "@/shared/ui/components/input";
import { Label } from "@/shared/ui/components/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import { IconSettings01, IconXClose } from "@/shared/ui/icons";

import {
  clampRect,
  defaultRequired,
  moveRect,
  resizeRect,
  type PageSize,
  type PdfPlacement,
} from "../lib/placement";

/** Box colours per field group (tokens only). */
const GROUP_CLASS: Record<string, string> = {
  driver: "border-primary bg-primary/10 text-primary",
  carrier: "border-accent-violet bg-accent-violet/10 text-accent-violet",
  rooler: "border-accent-blue bg-accent-blue/10 text-accent-blue",
};

/** Arrow keys move a box this far (percent of the page); Shift + arrows resize it. */
const KEY_STEP = 0.5;

type Gesture = { mode: "move" | "resize"; x: number; y: number; start: PdfPlacement };

export interface PlacementBoxProps {
  placement: PdfPlacement;
  field: EsignFieldRead | undefined;
  /** The page overlay the box sits on — its size turns a drag in pixels into percent. */
  pageRef: RefObject<HTMLDivElement | null>;
  editable: boolean;
  /** Id of the shared keyboard hint (described-by). */
  hintId: string;
  onChange: (next: PdfPlacement) => void;
  onRemove: () => void;
}

/**
 * One placed field: positioned in percent of its page, moved by dragging it,
 * resized by its corner handle (or the arrow keys), its hint and required flag
 * in a small popover, removed with ×. Read-only: just the labelled box.
 */
export function PlacementBox({
  placement,
  field,
  pageRef,
  editable,
  hintId,
  onChange,
  onRemove,
}: PlacementBoxProps) {
  const gesture = useRef<Gesture | null>(null);
  const labelId = useId();
  const requiredId = useId();

  const name = field?.label ?? placement.field;
  const text = placement.label?.trim() || name;
  const group = field?.group ?? "driver";
  const type = field?.type ?? "TEXT";
  const required = placement.required ?? (group === "rooler" ? false : defaultRequired(type));

  const pageSize = (): PageSize => {
    const rect = pageRef.current?.getBoundingClientRect();
    return { width: rect?.width ?? 0, height: rect?.height ?? 0 };
  };

  const startGesture = (mode: Gesture["mode"]) => (event: PointerEvent<HTMLElement>) => {
    if (!editable || event.button !== 0) return;
    const target = event.target as HTMLElement;
    // React bubbles the popover's (portalled) events here too; only the box itself drags.
    if (!event.currentTarget.contains(target) || target.closest("button")) return;
    event.preventDefault();
    event.stopPropagation();
    event.currentTarget.setPointerCapture(event.pointerId);
    gesture.current = { mode, x: event.clientX, y: event.clientY, start: placement };
  };

  const onPointerMove = (event: PointerEvent<HTMLElement>) => {
    const g = gesture.current;
    if (!g) return;
    const delta = { dx: event.clientX - g.x, dy: event.clientY - g.y };
    const rect =
      g.mode === "move"
        ? moveRect(g.start, delta, pageSize())
        : resizeRect(g.start, delta, pageSize());
    onChange({ ...placement, ...rect });
  };

  const endGesture = (event: PointerEvent<HTMLElement>) => {
    if (!gesture.current) return;
    gesture.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!editable || event.target !== event.currentTarget) return;
    if (event.key === "Delete" || event.key === "Backspace") {
      event.preventDefault();
      onRemove();
      return;
    }
    const dx = event.key === "ArrowRight" ? KEY_STEP : event.key === "ArrowLeft" ? -KEY_STEP : 0;
    const dy = event.key === "ArrowDown" ? KEY_STEP : event.key === "ArrowUp" ? -KEY_STEP : 0;
    if (!dx && !dy) return;
    event.preventDefault();
    const rect = event.shiftKey
      ? clampRect({
          ...placement,
          width: Math.min(placement.width + dx, 100 - placement.x),
          height: Math.min(placement.height + dy, 100 - placement.y),
        })
      : clampRect({ ...placement, x: placement.x + dx, y: placement.y + dy });
    onChange({ ...placement, ...rect });
  };

  return (
    <div
      role="group"
      tabIndex={0}
      aria-label={`${text}, page ${placement.page}${required ? ", required" : ""}`}
      aria-describedby={editable ? hintId : undefined}
      title={text}
      onClick={(event) => event.stopPropagation()}
      onPointerDown={startGesture("move")}
      onPointerMove={onPointerMove}
      onPointerUp={endGesture}
      onPointerCancel={endGesture}
      onKeyDown={onKeyDown}
      className={cn(
        "group/box absolute flex min-h-0 min-w-0 items-center rounded-[4px] border text-[11px] leading-tight font-medium outline-none focus-visible:ring-2 focus-visible:ring-ring",
        GROUP_CLASS[group] ?? GROUP_CLASS.driver,
        editable && "cursor-move touch-none select-none",
      )}
      style={{
        left: `${placement.x}%`,
        top: `${placement.y}%`,
        width: `${placement.width}%`,
        height: `${placement.height}%`,
      }}
    >
      <span className="min-w-0 flex-1 truncate px-1">{text}</span>

      {editable ? (
        <>
          <div className="absolute -top-3 -right-3 flex gap-0.5 opacity-0 transition-opacity group-hover/box:opacity-100 group-focus-within/box:opacity-100">
            <Popover>
              <PopoverTrigger asChild>
                <button
                  type="button"
                  aria-label={`Settings for ${text}`}
                  className="flex size-5 items-center justify-center rounded-full border border-line bg-surface text-label-secondary shadow-sm hover:text-label focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  <IconSettings01 className="size-3" aria-hidden />
                </button>
              </PopoverTrigger>
              <PopoverContent align="start" className="flex w-64 flex-col gap-3 p-3">
                <p className="text-[13px] font-medium text-label">{name}</p>
                {field?.takes_label ? (
                  <div className="flex flex-col gap-1.5">
                    <Label htmlFor={labelId} className="text-xs text-label-secondary">
                      Hint shown in the box
                    </Label>
                    <Input
                      id={labelId}
                      value={placement.label ?? ""}
                      maxLength={120}
                      onChange={(event) => onChange({ ...placement, label: event.target.value })}
                    />
                  </div>
                ) : null}
                {group !== "rooler" ? (
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id={requiredId}
                      checked={required}
                      onCheckedChange={(checked) =>
                        onChange({ ...placement, required: checked === true })
                      }
                    />
                    <Label htmlFor={requiredId} className="text-[13px] text-label">
                      Required
                    </Label>
                  </div>
                ) : (
                  <p className="text-xs text-label-secondary">
                    Filled from Rooler when it&apos;s sent; the driver can&apos;t change it.
                  </p>
                )}
              </PopoverContent>
            </Popover>
            <button
              type="button"
              aria-label={`Remove ${text}`}
              onClick={onRemove}
              className="flex size-5 items-center justify-center rounded-full border border-line bg-surface text-label-secondary shadow-sm hover:text-accent-red focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
            >
              <IconXClose className="size-3" aria-hidden />
            </button>
          </div>
          <span
            aria-hidden
            onPointerDown={startGesture("resize")}
            onPointerMove={onPointerMove}
            onPointerUp={endGesture}
            onPointerCancel={endGesture}
            className="absolute -right-1 -bottom-1 size-2.5 cursor-nwse-resize rounded-[2px] border border-current bg-surface"
          />
        </>
      ) : null}
    </div>
  );
}
