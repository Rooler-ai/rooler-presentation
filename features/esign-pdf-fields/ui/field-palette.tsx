"use client";

import type { DragEvent } from "react";

import type { EsignFieldRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { Skeleton } from "@/shared/ui/components/skeleton";

/** The drag payload's type: a field key dragged from the palette onto a page. */
export const FIELD_DRAG_TYPE = "application/x-esign-field";

const GROUPS: { group: string; title: string }[] = [
  { group: "driver", title: "The driver fills" },
  { group: "carrier", title: "You fill (countersignature)" },
  { group: "rooler", title: "Filled from Rooler" },
];

/**
 * The fields to place (`GET /esign/forms/fields`), by group. Drag one onto a
 * page, or pick one (pressed) and click — or press Enter on — a page.
 */
export function FieldPalette({
  fields,
  loading,
  armed,
  onArm,
}: {
  fields: EsignFieldRead[];
  loading: boolean;
  armed: string | null;
  onArm: (key: string | null) => void;
}) {
  const onDragStart = (event: DragEvent<HTMLButtonElement>, key: string) => {
    event.dataTransfer.setData(FIELD_DRAG_TYPE, key);
    event.dataTransfer.effectAllowed = "copy";
  };

  return (
    <aside
      aria-label="Fields"
      className="flex w-full flex-col gap-4 rounded-xl border border-line bg-surface p-3 lg:sticky lg:top-4 lg:w-60 lg:flex-none"
    >
      <p className="text-xs text-label-secondary">
        Drag a field onto a page, or pick one and click where it goes.
      </p>
      {loading ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-8 w-full" />
          ))}
        </div>
      ) : (
        GROUPS.map(({ group, title }) => {
          const items = fields.filter((f) => f.group === group);
          if (!items.length) return null;
          return (
            <section key={group} className="flex flex-col gap-1.5">
              <h3 className="text-[11px] font-semibold tracking-wide text-label-tertiary uppercase">
                {title}
              </h3>
              <ul className="flex flex-col gap-1">
                {items.map((field) => (
                  <li key={field.key}>
                    <button
                      type="button"
                      draggable
                      aria-pressed={armed === field.key}
                      onDragStart={(event) => onDragStart(event, field.key)}
                      onClick={() => onArm(armed === field.key ? null : field.key)}
                      className={cn(
                        "w-full cursor-grab rounded-lg border px-2.5 py-1.5 text-left text-[13px] text-label transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                        armed === field.key
                          ? "border-primary bg-primary/10"
                          : "border-line bg-surface hover:bg-surface-secondary",
                      )}
                    >
                      {field.label}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          );
        })
      )}
    </aside>
  );
}
