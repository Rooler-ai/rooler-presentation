"use client";

import { Copy, RefreshCw } from "lucide-react";

import { Can, PERMISSIONS } from "@/shared/rbac";
import { RequireSingleCompany } from "@/shared/tenancy";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import {
  InfoGrid,
  type InfoGridItem,
  copyToClipboardWithToast,
  showErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { getErrorMessage } from "@/shared/lib/errors";
import { formatDateTime } from "@/shared/lib/format";

import { useEdiAccountQuery } from "../../hooks/use-edi-account-query";
import { useSyncAccountRelationshipsMutation } from "../../hooks/use-sync-account-relationships-mutation";

const dash = (value: string | null | undefined): string =>
  value && value.trim() !== "" ? value : "—";

/**
 * Read-only carrier identity. There is no write endpoint — the ISA/SCAC
 * identity is issued during onboarding by Rooler staff; an editable ISA ID
 * would silently break inbound routing for the whole company.
 */
function AccountCard() {
  const { data: account, isLoading, isError } = useEdiAccountQuery();
  const syncMutation = useSyncAccountRelationshipsMutation();

  const handleSync = async () => {
    try {
      const result = await syncMutation.mutateAsync();
      showSuccessToast(
        `Synced — ${result.partners_created} new, ${result.partners_updated} updated partners`,
      );
    } catch (error: unknown) {
      showErrorToast(getErrorMessage(error));
    }
  };

  if (isLoading) {
    return (
      <div className="mx-auto flex max-w-2xl flex-col gap-4">
        <div className="flex items-center justify-between">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-8 w-36" />
        </div>
        <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="flex divide-x divide-line">
              <div className="flex-1 space-y-2 p-3">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-4 w-32" />
              </div>
              <div className="flex-1 space-y-2 p-3">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-4 w-32" />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (isError || !account) {
    return (
      <p className="mx-auto max-w-md py-16 text-center text-sm text-label-secondary">
        Couldn&apos;t load the EDI account.
      </p>
    );
  }

  const items: InfoGridItem[] = [
    { label: "Carrier name", value: dash(account.carrier_name) },
    { label: "Organization", value: dash(account.organization_name) },
    { label: "SCAC", value: dash(account.scac) },
    { label: "MC number", value: dash(account.mc_number) },
    { label: "DOT number", value: dash(account.dot_number) },
    { label: "Federal tax ID", value: dash(account.federal_tax_id) },
    { label: "Default stream", value: account.default_stream, span: "half" },
    { label: "ISA qualifier", value: account.isa_qualifier, span: "half" },
    { label: "Live ISA ID", value: dash(account.live_isa_id) },
    { label: "Test ISA ID", value: dash(account.test_isa_id) },
    {
      label: "Webhook path token",
      value: (
        <span className="flex items-center gap-1.5 font-mono text-xs">
          {account.webhook_path_token}
          <button
            type="button"
            onClick={() =>
              void copyToClipboardWithToast(account.webhook_path_token, "Webhook path token")
            }
            aria-label="Copy webhook path token"
            className="text-label-tertiary hover:text-label"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>
        </span>
      ),
      span: "full",
    },
    {
      label: "Last relationship sync",
      value: account.last_relationship_sync_at
        ? formatDateTime(account.last_relationship_sync_at)
        : "Never",
      span: "full",
    },
  ];

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-medium text-label">Our EDI identity</h2>
        <Can permission={PERMISSIONS.EDI_ACCOUNT_UPDATE}>
          <Button
            size="sm"
            variant="outline"
            onClick={() => void handleSync()}
            disabled={syncMutation.isPending}
            className="gap-1.5"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            {syncMutation.isPending ? "Syncing…" : "Sync relationships"}
          </Button>
        </Can>
      </div>
      <InfoGrid items={items} />
      {account.notes ? <p className="text-sm text-label-secondary">{account.notes}</p> : null}
    </div>
  );
}

/**
 * The account and its "Sync relationships" action are kept per company (one
 * account per company; both endpoints take `company_uuid`), so under several
 * companies the card asks the user to pick one company to manage it — the EDI
 * lists around it span the selection and need no such guard.
 */
export function AccountPage() {
  return (
    <RequireSingleCompany>
      <AccountCard />
    </RequireSingleCompany>
  );
}
