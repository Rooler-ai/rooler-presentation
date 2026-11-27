import { cn } from "@/shared/lib/cn";

/** What the pin colours mean (Figma 5567:82560): blue while the engine runs, the off pin's grey (label/tertiary) when it is off. */
const ITEMS = [
  { label: "Engine On", dotClass: "bg-primary" },
  { label: "Engine Off", dotClass: "bg-label-tertiary" },
] as const;

/**
 * The key in the map's top-right corner (Figma 5567:82560): a 40px bar on the
 * secondary surface — a 12px dot and its label per engine state, 100px each.
 * A key, not a filter — nothing in it is clickable.
 */
export function FleetEngineLegend({ className }: { className?: string }) {
  return (
    <ul
      aria-label="Pin colours"
      className={cn(
        "flex h-10 items-center rounded-xl border border-line bg-surface-secondary p-1",
        className,
      )}
    >
      {ITEMS.map((item) => (
        <li
          key={item.label}
          className="flex h-full w-25 items-center justify-center gap-1.5 px-3 text-sm/5 font-medium whitespace-nowrap text-label"
        >
          <span className={cn("size-3 shrink-0 rounded-full", item.dotClass)} aria-hidden="true" />
          {item.label}
        </li>
      ))}
    </ul>
  );
}
