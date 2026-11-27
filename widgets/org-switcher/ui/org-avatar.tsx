"use client";

import { cn } from "@/shared/lib/cn";
import { getInitials } from "@/shared/lib/format";
import { Avatar, AvatarFallback, AvatarImage } from "@/shared/ui/components/avatar";

export type OrgAvatarProps = {
  name: string;
  logoUrl?: string | null;
  className?: string;
};

/** An organization's mark: its logo when it has one, otherwise initials on the brand colour. */
export const OrgAvatar = ({ name, logoUrl, className }: OrgAvatarProps) => (
  <Avatar className={cn("size-8 shrink-0 rounded-lg", className)}>
    {logoUrl ? <AvatarImage src={logoUrl} alt="" /> : null}
    <AvatarFallback className="rounded-[inherit] bg-primary text-xs font-semibold text-primary-foreground">
      {getInitials(name)}
    </AvatarFallback>
  </Avatar>
);
