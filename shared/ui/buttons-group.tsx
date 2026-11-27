import { cn } from "@/shared/lib/cn";

/**
 * Segmented group of icon buttons (Figma design-refresh "Buttons" component,
 * node 141:18786): 36px tall, rounded-10, full-height dividers between cells.
 */
export interface ButtonsGroupProps {
  children: React.ReactNode;
  className?: string;
}

export function ButtonsGroup({ children, className }: ButtonsGroupProps) {
  return (
    <div
      className={cn(
        "flex h-9 items-stretch divide-x divide-line overflow-hidden rounded-[10px] border border-line bg-surface",
        className,
      )}
    >
      {children}
    </div>
  );
}

/** A single 44px cell of the group — pass an icon as children. */
export function ButtonsGroupItem({
  className,
  ...props
}: React.ComponentPropsWithoutRef<"button">) {
  return (
    <button
      type="button"
      className={cn(
        "flex w-11 cursor-pointer items-center justify-center bg-surface text-label transition-colors hover:bg-surface-secondary disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4",
        className,
      )}
      {...props}
    />
  );
}
