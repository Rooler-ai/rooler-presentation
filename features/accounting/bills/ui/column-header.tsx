import type { LucideIcon } from "lucide-react";

/** Left-aligned column header: icon + label. */
export function ColumnHeader({ icon: Icon, label }: { icon: LucideIcon; label: string }) {
  return (
    <span className="flex items-center gap-1.5">
      <Icon className="h-3.5 w-3.5 shrink-0 opacity-60" />
      {label}
    </span>
  );
}
