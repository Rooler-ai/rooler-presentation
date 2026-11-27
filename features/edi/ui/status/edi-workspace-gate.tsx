"use client";

import type { ReactNode } from "react";

import {
  needsCompanyChoice,
  useKnownAccessibleCompanies,
  useSingleCompanyId,
} from "@/shared/tenancy";
import { ScopedLink } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";

import { useEdiStatusQuery } from "../../hooks/use-edi-status-query";
import { useEdiRealtime } from "../../realtime";
import { EdiNotConfigured } from "./edi-not-configured";

export interface EdiWorkspaceGateProps {
  children: ReactNode;
}

const WorkspaceSkeleton = () => (
  <div className="flex min-h-0 flex-1 flex-col gap-3 py-2">
    <div className="flex items-center justify-between">
      <Skeleton className="h-9 w-64" />
      <Skeleton className="h-9 w-24" />
    </div>
    <Skeleton className="h-64 w-full" />
  </div>
);

/**
 * The per-company half of the gate: the EDI account and its status snapshot
 * are kept per company, so this only mounts while one company is resolved —
 * `useEdiStatusQuery` then has the `company_uuid` the backend needs. Before
 * `has_account` the open request is handled by the `/edi` landing (form or
 * ladder), so the workspace points there instead of showing empty lists.
 */
function EdiAccountGate({ children }: EdiWorkspaceGateProps) {
  const { data: status, isLoading, isError } = useEdiStatusQuery();

  if (isLoading) return <WorkspaceSkeleton />;

  if (isError || !status) {
    return (
      <p className="mx-auto max-w-md py-24 text-center text-sm text-label-secondary">
        Couldn&apos;t load EDI status. Refresh to try again.
      </p>
    );
  }

  if (!status.orderful_configured) {
    return (
      <div className="py-24">
        <EdiNotConfigured />
      </div>
    );
  }

  if (!status.has_account) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center gap-3 py-24 text-center">
        <p className="text-base font-medium text-label">EDI isn&apos;t set up yet</p>
        <p className="text-sm text-label-secondary">
          {status.open_request
            ? `Onboarding ${status.open_request.partner_name} is still in progress.`
            : "Ask for a partner to get started."}
        </p>
        <Button asChild variant="outline">
          <ScopedLink href="/edi">Go to setup</ScopedLink>
        </Button>
      </div>
    );
  }

  return <>{children}</>;
}

/**
 * Guards the tabbed workspace routes (Tenders / Partners).
 *
 * The rule follows the selection (`needsCompanyChoice`):
 *  - one company resolved → today's account gate (`EdiAccountGate`): the
 *    workspace needs that company's `has_account`;
 *  - several / all companies → the lists render directly. They span the
 *    selection (every row carries its `company`), a company without an EDI
 *    account simply contributes no rows, and the status snapshot is per
 *    company — there is no single `has_account` to branch on, and asking for
 *    one without `company_uuid` is the backend's 422;
 *  - the companies not known yet → a skeleton, so a one-company org does not
 *    flash the lists before its account gate.
 *
 * Also the single mount point for `useEdiRealtime()`: it must live above the
 * individual tab pages, not inside `TendersTable`, or a tender that lands
 * while you're on Partners invalidates nothing — and navigating back to
 * Tenders within `staleTime` (60s) then serves the stale cached list instead
 * of refetching, which reads as "realtime doesn't work."
 */
export function EdiWorkspaceGate({ children }: EdiWorkspaceGateProps) {
  useEdiRealtime();
  const choice = needsCompanyChoice(useSingleCompanyId(), useKnownAccessibleCompanies());

  if (choice === "wait") return <WorkspaceSkeleton />;
  if (choice === "choose") return <>{children}</>;
  return <EdiAccountGate>{children}</EdiAccountGate>;
}
