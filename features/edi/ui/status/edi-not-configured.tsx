import { CloudOff } from "lucide-react";

import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/shared/ui/components/empty";

/** `orderful_configured: false` — a non-production environment state, not a user error. */
export function EdiNotConfigured() {
  return (
    <Empty className="mx-auto max-w-md">
      <EmptyHeader>
        <EmptyMedia variant="icon">
          <CloudOff className="h-6 w-6" />
        </EmptyMedia>
        <EmptyTitle>EDI isn&apos;t available here</EmptyTitle>
        <EmptyDescription>
          This environment has no Orderful key configured yet. EDI trading isn&apos;t enabled until
          that&apos;s set up — this isn&apos;t something you can fix from this screen.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent />
    </Empty>
  );
}
