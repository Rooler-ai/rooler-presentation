"use client";

import { useMemo, useState, type ReactNode } from "react";
import { formatDistanceToNow } from "date-fns";

import { httpStatusOf, logger } from "@/shared/lib";
import { cn } from "@/shared/lib/cn";
import { parseServerDateTime } from "@/shared/lib/format";
import { Can, useCan } from "@/shared/rbac";
import { CompanyBadge, ScopedLink, useScopedRouter } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconArrowLeft, IconTrash01 } from "@/shared/ui/icons";
import { showErrorToast, showSuccessToast } from "@/shared/ui/toast-helpers";

import type { ConnectionRead } from "../api/integrations-requests";
import { useConnectionQuery, useDeleteConnectionMutation, useProviderDetailQuery } from "../hooks";
import { canUpdateCredentials } from "../lib/connection-actions";
import { resolveIntegrationsError } from "../lib/errors";
import { providerDescription } from "../lib/job-categories";
import { integrationPermissionFor } from "../lib/scope-permissions";
import { connectionScope, connectionScopeLabel } from "../lib/scope";
import { connectionFormFields } from "../lib/settings-schema";
import { classifyConnectionState, connectionStateMeta } from "../lib/status";
import { ConnectionSettingsForm } from "./connection-settings-form";
import { ProviderLogo } from "./provider-logo";
import { RemoveConnectionDialog } from "./remove-connection-dialog";

interface IntegrationDetailProps {
  providerKey: string;
  /** `?connection=` — which of the caller's connections to show; the first one when absent. */
  connectionUuid: string | null;
  /** The integrations list this page belongs to. */
  backHref: string;
  /**
   * A provider's own panel between the header card and the settings (the
   * Rooler bot's link). The route composes it — this feature can't import
   * another feature's UI.
   */
  extra?: ReactNode;
}

/**
 * One connection's page (Figma 4188:64185): a header card — back, the
 * provider, its state, remove — over the provider's description, then the
 * route's `extra` panel, if any, then the connection's rows in "Auth" /
 * "Capabilities" / "Advanced" cards. The provider comes from
 * `GET /integrations/providers/{key}`; the connection from
 * `GET /integrations/connections/{uuid}`, so a cached provider detail can't
 * hide a row that was just made. Without `?connection=` the provider's first
 * connection is shown.
 */
export function IntegrationDetail({
  providerKey,
  connectionUuid,
  backHref,
  extra,
}: IntegrationDetailProps) {
  const router = useScopedRouter();
  const providerQuery = useProviderDetailQuery(providerKey);
  const connectionQuery = useConnectionQuery(connectionUuid);
  const deleteMutation = useDeleteConnectionMutation();
  const [confirmDelete, setConfirmDelete] = useState(false);

  const provider = providerQuery.data;
  const connection = connectionUuid ? connectionQuery.data : provider?.connections?.[0];
  // The connection carries its provider's forms, so every row comes off the
  // connection itself; the provider request is only the header (logo,
  // description).
  const auth = connection?.auth;
  const capabilities = connection?.capabilities;
  const fields = useMemo(
    () => connectionFormFields({ provider_key: connection?.provider_key, auth, capabilities }),
    [connection?.provider_key, auth, capabilities],
  );
  const ownerScope = connection ? connectionScope(connection) : "organization";
  const hasUpdatePermission = useCan(integrationPermissionFor(ownerScope, "update"));

  // Once removed, stay on the skeleton until the list page takes over — the
  // refetch would otherwise flash "no longer exists" first.
  if (providerQuery.isLoading || connectionQuery.isLoading || deleteMutation.isSuccess) {
    return (
      <div className="flex flex-col gap-2">
        <Skeleton className="h-[110px] rounded-xl" />
        <Skeleton className="h-[140px] rounded-xl" />
        <Skeleton className="h-[140px] rounded-xl" />
      </div>
    );
  }

  if (!provider) {
    return (
      <Notice backHref={backHref}>
        {httpStatusOf(providerQuery.error) === 404
          ? "This integration isn't available here."
          : "Couldn't load this integration."}
      </Notice>
    );
  }

  if (!connection || connection.provider_key !== provider.key) {
    return (
      <Notice backHref={backHref}>
        {connectionQuery.isError && httpStatusOf(connectionQuery.error) !== 404
          ? "Couldn't load this connection."
          : "This connection no longer exists."}
      </Notice>
    );
  }

  const runDelete = async () => {
    try {
      await deleteMutation.mutateAsync({
        uuid: connection.uuid,
        providerKey: connection.provider_key,
      });
      showSuccessToast("Connection removed");
      router.replace(backHref);
    } catch (error) {
      logger.captureException(error, { source: "integrations/detail-remove" });
      showErrorToast(resolveIntegrationsError(error, "Failed to remove connection"));
    }
  };

  const name = connection.label?.trim() || provider.display_name;

  return (
    <div className="flex flex-col gap-2">
      <section className="flex flex-col gap-3 rounded-xl border border-line bg-surface px-4 pt-3 pb-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <BackButton href={backHref} />
            <div className="flex min-w-0 items-center gap-2 rounded-full border border-line pr-3">
              <ProviderLogo
                logoUrl={provider.logo_url}
                name={provider.display_name}
                className="size-9 rounded-full"
                imgClassName="size-6"
              />
              <h1 className="truncate text-lg/6 font-semibold text-label">{name}</h1>
            </div>
            <ConnectionStatusPill connection={connection} />
            {/* Whose connection it is: the organization's, or one company's —
                a company connection without its block reads "Company", never
                "Organization" (the same words as the card). */}
            {ownerScope !== "user" ? (
              <span className="flex h-9 items-center rounded-full border border-line px-3">
                {ownerScope === "company" && !connection.company ? (
                  <span className="text-sm text-label-secondary">
                    {connectionScopeLabel(connection)}
                  </span>
                ) : (
                  <CompanyBadge
                    company={ownerScope === "organization" ? null : connection.company}
                    empty="organization"
                  />
                )}
              </span>
            ) : null}
          </div>
          <Can permission={integrationPermissionFor(ownerScope, "delete")}>
            <button
              type="button"
              aria-label="Remove connection"
              onClick={() => setConfirmDelete(true)}
              className="flex size-9 shrink-0 items-center justify-center rounded-[10px] border border-line bg-surface text-accent-red hover:bg-surface-secondary"
            >
              <IconTrash01 className="size-4" />
            </button>
          </Can>
        </div>
        <div className="border-t border-dashed border-line" />
        <p className="text-sm/5 font-medium text-label-secondary">
          {providerDescription(provider)}
        </p>
        {connection.last_error ? (
          <p className="text-sm/[20px] font-medium text-accent-red">{connection.last_error}</p>
        ) : null}
      </section>

      {extra}

      {fields.length > 0 ? (
        <ConnectionSettingsForm
          key={connection.uuid}
          connection={connection}
          fields={fields}
          canEditSettings={hasUpdatePermission}
          canEditCredentials={hasUpdatePermission && canUpdateCredentials(connection, provider)}
        />
      ) : null}

      <RemoveConnectionDialog
        connection={connection}
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        isPending={deleteMutation.isPending}
        onConfirm={() => void runDelete()}
      />
    </div>
  );
}

/** Round back button of the design refresh (Figma 4190:65335). */
function BackButton({ href }: { href: string }) {
  return (
    <ScopedLink
      href={href}
      aria-label="Back to integrations"
      className="flex size-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-label hover:bg-surface-secondary"
    >
      <IconArrowLeft className="size-4" />
    </ScopedLink>
  );
}

/** "Connected: 5 minutes ago", or the state a connection is stuck in. */
function ConnectionStatusPill({ connection }: { connection: ConnectionRead }) {
  const state = classifyConnectionState(connection.status);
  // The backend sends naive UTC timestamps (`2026-09-10T11:20:00`).
  const since = parseServerDateTime(connection.created_at);

  return (
    <span className="inline-flex h-9 items-center rounded-full border border-line bg-surface-card px-3 text-xs/[18px] font-medium whitespace-nowrap text-label">
      {state === "connected" ? (
        <>
          Connected:
          {since ? (
            <span className="ml-1 text-primary">
              {formatDistanceToNow(since, { addSuffix: true })}
            </span>
          ) : null}
        </>
      ) : (
        <span className={cn(state === "error" && "text-accent-red")}>
          {connectionStateMeta(state).label}
        </span>
      )}
    </span>
  );
}

function Notice({ backHref, children }: { backHref: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3">
      <BackButton href={backHref} />
      <p className="text-sm font-medium text-label-secondary">{children}</p>
    </div>
  );
}
