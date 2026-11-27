"use client";

import * as React from "react";
import { Mail, TriangleAlert } from "lucide-react";
import { isGrantStale } from "@/entities/email";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { useEmailAttributesForLoad } from "../../hooks/use-email-attributes-for-load";
import type { Dispatch } from "../../model/dispatch";
import type { ColumnActions } from "./types";

interface EmailCellProps {
  row: { original: Dispatch };
  actions: ColumnActions;
}

export const EmailCell = ({ row, actions }: EmailCellProps) => {
  const loadUuid = row.original.loadId;
  const emailAttrs = useEmailAttributesForLoad(loadUuid);
  const hasEmails = emailAttrs.length > 0;
  const hasUnread = emailAttrs.some((attr) => attr.is_unread);
  const EmailForLoad = actions.emailForLoad;
  const hasGrants = actions.emailGrants.length > 0;
  const hasActiveGrants = actions.emailGrants.some((grant) => !isGrantStale(grant));
  const allGrantsExpired = hasGrants && !hasActiveGrants;

  if (!actions.hasReceivedEmailAttributes && !hasGrants) {
    return (
      <div className="flex items-center justify-center">
        <Button
          variant="ghost"
          size="icon"
          className="size-10 cursor-not-allowed opacity-50 [&_svg]:size-5"
          disabled
        >
          <Mail className="size-5 text-muted-foreground" />
        </Button>
      </div>
    );
  }

  if (allGrantsExpired) {
    return (
      <div className="flex items-center justify-center">
        <EmailForLoad loadUuid={loadUuid}>
          <Button
            variant="ghost"
            size="icon"
            className="relative size-10 cursor-pointer hover:bg-accent hover:text-accent-foreground [&_svg]:size-5"
          >
            <Mail className="size-5 text-amber-600" />
            <div className="absolute -right-0.5 -top-0.5 flex size-3.5 items-center justify-center rounded-full bg-amber-500 ring-2 ring-background">
              <TriangleAlert className="size-2.5 text-white" />
            </div>
          </Button>
        </EmailForLoad>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center">
      <EmailForLoad loadUuid={loadUuid}>
        <Button
          variant="ghost"
          size="icon"
          className={cn(
            "relative size-10 cursor-pointer hover:bg-accent hover:text-accent-foreground [&_svg]:size-5",
            !hasEmails && "opacity-80",
          )}
        >
          <Mail className="size-5 text-yellow-500" />
          {hasUnread ? (
            <div className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-red-500 ring-2 ring-background" />
          ) : null}
        </Button>
      </EmailForLoad>
    </div>
  );
};
