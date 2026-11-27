"use client";

import { showErrorToast } from "@/shared/ui/toast-helpers";

import { useState } from "react";
import { toast } from "sonner";

import { logger } from "@/shared/lib";
import { ScopedLink } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Can } from "@/shared/rbac";
import { integrationPermissionFor } from "../lib/scope-permissions";
import { connectionScope, connectionScopeLabel } from "../lib/scope";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { cn } from "@/shared/lib/cn";
import {
  IconInfoCircle,
  IconCheck,
  IconCheckCircle,
  IconDotsVertical,
  IconEdit02,
  IconLock01,
  IconRefreshCw,
  IconTrash01,
} from "@/shared/ui/icons";

import { isGrantStale, useReconnectMailbox } from "@/entities/email";

import type { ConnectionRead, ProviderRead } from "../api/integrations-requests";
import {
  useDeleteConnectionMutation,
  useInvalidateConnections,
  useReconnectConnectionMutation,
  useTestConnectionMutation,
} from "../hooks";
import type { ExternalFlowOpeners } from "../lib/connect-method";
import { canUpdateCredentials, reconnectFlowOf } from "../lib/connection-actions";
import { resolveIntegrationsError } from "../lib/errors";
import { openNangoConnect } from "../lib/nango";
import { providerDescription } from "../lib/job-categories";
import { classifyConnectionState, connectionStateMeta } from "../lib/status";
import { IntegrationCardShell } from "./integration-card-shell";
import {
  IntegrationRowChip,
  IntegrationRowShell,
  integrationRowButtonClass,
  integrationRowIconButtonClass,
} from "./integration-row-shell";
import { RemoveConnectionDialog } from "./remove-connection-dialog";
import { RenameConnectionDialog } from "./rename-connection-dialog";
import { UpdateCredentialsDialog } from "./update-credentials-dialog";

interface ConnectionCardProps {
  connection: ConnectionRead;
  provider: ProviderRead | undefined;
  /** The connection's detail page, when the host has one. */
  href?: string;
  /**
   * The page's module openers — a Telegram account or the Rooler bot reconnects
   * through its own dialog.
   */
  externalFlows?: ExternalFlowOpeners;
  /** `card` = the grid tile (default); `row` = a settings row (`IntegrationsSettings layout="rows"`). */
  layout?: "card" | "row";
}

export function ConnectionCard({
  connection,
  provider,
  href,
  externalFlows,
  layout = "card",
}: ConnectionCardProps) {
  const testMutation = useTestConnectionMutation();
  const reconnectMutation = useReconnectConnectionMutation();
  const deleteMutation = useDeleteConnectionMutation();

  const [renameOpen, setRenameOpen] = useState(false);
  const [credentialsOpen, setCredentialsOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const state = classifyConnectionState(connection.status);
  const stateMeta = connectionStateMeta(state);
  const mailboxReconnect = useReconnectMailbox();
  const invalidateConnections = useInvalidateConnections();

  // Rename, test and remove work on every row; the other two come from the
  // payload (see `lib/connection-actions`). A mailbox re-authorises only once
  // it is stale — the backend 400s for one that is still active.
  const moduleFlow = reconnectFlowOf(connection, provider);
  const reconnectFlow =
    moduleFlow === "email" && !isGrantStale({ state: connection.status }) ? null : moduleFlow;
  const showCredentials = canUpdateCredentials(connection, provider);
  const target = { uuid: connection.uuid, providerKey: connection.provider_key };

  const runTest = async () => {
    try {
      await testMutation.mutateAsync(target);
      toast.success("Connection is healthy");
    } catch (error) {
      showErrorToast(resolveIntegrationsError(error, "Connection test failed"));
    }
  };

  const runReconnect = async () => {
    const flow = reconnectFlow;
    if (!flow) return;
    if (flow === "email") {
      await mailboxReconnect.reconnect({
        uuid: connection.uuid,
        provider: connection.provider_key,
      });
      return;
    }
    if (flow !== "nango") {
      // A Telegram account or the Rooler bot: the module's own dialog, which the
      // route page mounts and hands over as an opener.
      const open = externalFlows?.[flow];
      if (open && provider) open(provider);
      else
        showErrorToast(
          `Reconnect ${connection.provider_display_name} from your personal integrations.`,
        );
      return;
    }
    try {
      const session = await reconnectMutation.mutateAsync(connection.uuid);
      const result = await openNangoConnect(session.token);
      if (result) {
        toast.success("Reconnected");
        void invalidateConnections().catch(logger.captureException);
      }
    } catch (error) {
      showErrorToast(resolveIntegrationsError(error, "Failed to reconnect"));
    }
  };

  const runDelete = async () => {
    try {
      await deleteMutation.mutateAsync(target);
      toast.success("Connection removed");
      setConfirmDelete(false);
    } catch (error) {
      showErrorToast(resolveIntegrationsError(error, "Failed to remove connection"));
    }
  };

  const isReconnecting =
    reconnectMutation.isPending || mailboxReconnect.pendingUuid === connection.uuid;
  const busy = testMutation.isPending || isReconnecting;
  // The permission family follows the row's scope (organization / company → integration:*).
  const ownerScope = connectionScope(connection);
  const name = connection.label?.trim() || connection.provider_display_name;
  const description = [
    connection.label?.trim() ? connection.provider_display_name : null,
    // "Organization" / "Company · <name>" / "Personal" — on the all-companies view this
    // is what tells two companies' rows apart.
    connectionScopeLabel(connection),
  ]
    .filter(Boolean)
    .join(" · ");

  const indicator = busy ? (
    <IconRefreshCw className="size-4 animate-spin text-label-secondary" />
  ) : state === "connected" ? (
    <IconCheck className="size-4 text-label" />
  ) : (
    <IconInfoCircle
      className={cn("size-4", state === "error" ? "text-accent-red" : "text-label-secondary")}
    />
  );

  const menu = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className={
            layout === "row"
              ? integrationRowIconButtonClass
              : "size-[30px] rounded-full text-label-secondary"
          }
        >
          <IconDotsVertical className="size-4" />
          <span className="sr-only">Manage {connection.provider_display_name}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuItem
          onSelect={(e) => {
            e.preventDefault();
            void runTest();
          }}
          disabled={testMutation.isPending}
        >
          <IconCheckCircle className="mr-2 size-4" />
          Test connection
        </DropdownMenuItem>
        <Can permission={integrationPermissionFor(ownerScope, "update")}>
          {reconnectFlow ? (
            <DropdownMenuItem
              onSelect={(e) => {
                e.preventDefault();
                void runReconnect();
              }}
              disabled={isReconnecting}
            >
              <IconRefreshCw className="mr-2 size-4" />
              Reconnect
            </DropdownMenuItem>
          ) : null}
          {showCredentials ? (
            <DropdownMenuItem onSelect={() => setCredentialsOpen(true)}>
              <IconLock01 className="mr-2 size-4" />
              Update credentials
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem onSelect={() => setRenameOpen(true)}>
            <IconEdit02 className="mr-2 size-4" />
            Rename
          </DropdownMenuItem>
        </Can>
        <Can permission={integrationPermissionFor(ownerScope, "delete")}>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onSelect={() => setConfirmDelete(true)}>
            <IconTrash01 className="mr-2 size-4" />
            Remove
          </DropdownMenuItem>
        </Can>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const dialogs = (
    <>
      {renameOpen ? (
        <RenameConnectionDialog connection={connection} onOpenChange={setRenameOpen} />
      ) : null}

      {credentialsOpen ? (
        <UpdateCredentialsDialog connection={connection} onOpenChange={setCredentialsOpen} />
      ) : null}

      <RemoveConnectionDialog
        connection={connection}
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        isPending={deleteMutation.isPending}
        onConfirm={() => void runDelete()}
      />
    </>
  );

  if (layout === "row") {
    return (
      <IntegrationRowShell
        logoUrl={provider?.logo_url}
        href={href}
        name={name}
        description={
          <>
            {provider ? `${providerDescription(provider)} · ${description}` : description}
            {connection.last_error ? (
              <span className="block truncate text-label-tertiary">{connection.last_error}</span>
            ) : null}
          </>
        }
        badge={
          <IntegrationRowChip className={cn(state === "error" && "text-accent-red")}>
            {stateMeta.label}
          </IntegrationRowChip>
        }
        control={
          <>
            {busy ? (
              <IconRefreshCw
                className="size-4 animate-spin text-label-secondary"
                aria-label="Working…"
              />
            ) : null}
            {href ? (
              <Button asChild variant="outline" className={integrationRowButtonClass}>
                <ScopedLink href={href}>Manage</ScopedLink>
              </Button>
            ) : null}
            {menu}
          </>
        }
      >
        {dialogs}
      </IntegrationRowShell>
    );
  }

  return (
    <IntegrationCardShell
      logoUrl={provider?.logo_url}
      href={href}
      name={name}
      description={provider ? `${providerDescription(provider)} · ${description}` : description}
      className={cn(state === "error" && "border-accent-red/40")}
      status={
        <span className="flex min-w-0 flex-col">
          <span className={cn(state === "error" && "text-accent-red")}>{stateMeta.label}</span>
          {connection.last_error ? (
            <span className="line-clamp-1 text-xs leading-4 font-normal text-label-tertiary">
              {connection.last_error}
            </span>
          ) : null}
        </span>
      }
      indicator={indicator}
      trailing={menu}
    >
      {dialogs}
    </IntegrationCardShell>
  );
}
