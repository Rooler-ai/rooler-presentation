import { cn } from "@/shared/lib/cn";
import { Badge } from "@/shared/ui/components/badge";

import { SITE_ROLES, siteRoleLabel, type SiteRole } from "../model/site";

const ORDER = new Map(SITE_ROLES.map((info, index) => [info.value, index]));

/** A site's roles as small outline chips, in the standard role order. */
export function SiteRolesChips({
  roles,
  className,
}: {
  roles: readonly SiteRole[];
  className?: string;
}) {
  if (roles.length === 0) return null;
  const sorted = [...roles].sort((a, b) => (ORDER.get(a) ?? 99) - (ORDER.get(b) ?? 99));
  return (
    <div className={cn("flex min-w-0 flex-wrap items-center gap-1", className)}>
      {sorted.map((role) => (
        <Badge
          key={role}
          variant="outline"
          className="shrink-0 border-line font-medium text-label-secondary"
        >
          {siteRoleLabel(role)}
        </Badge>
      ))}
    </div>
  );
}
