"use client";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ScopedLink } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { IconPlus } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";

/** Where "Enter MVR" goes — the Auto / Manual entry page (`widgets/enter-mvr-page`). */
export const ENTER_MVR_HREF = "/safety/tickets/mvr";

/**
 * "Enter MVR" — opens the convictions-from-an-MVR page (handoff safety 14
 * §4). Renders nothing without `citation:manage`.
 */
export function EnterMvrButton({
  className,
  label = "Enter MVR",
}: {
  className?: string;
  label?: string;
}) {
  const canManage = useCan(PERMISSIONS.CITATION_MANAGE);
  if (!canManage) return null;

  return (
    <Button
      asChild
      variant="outline"
      className={cn("h-9 gap-1.5 rounded-xl border-line px-3 shadow-none", className)}
    >
      <ScopedLink href={ENTER_MVR_HREF}>
        <IconPlus className="size-4" aria-hidden /> {label}
      </ScopedLink>
    </Button>
  );
}
