"use client";

import type { LoadSyncProviderRead } from "@/shared/api/generated/models";
import { formatDateTime, titleCase } from "@/shared/lib/format";
import { ScopedLink } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/shared/ui/components/empty";
import { Spinner } from "@/shared/ui/components/spinner";
import { OutlineStatusBadge } from "@/shared/ui/outline-status-badge";

import { useLoadSyncQuery, usePushLoadMutation } from "../../hooks";

export interface LoadSyncDialogProps {
  loadUuid: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

type SyncState = "not_connected" | "never" | "synced" | "failed" | "in_progress";

const STATE_ACCENT: Partial<Record<SyncState, string>> = {
  synced: "text-accent-green",
  failed: "text-destructive",
  in_progress: "text-accent-orange",
};

/* `LoadSyncRead.status` is a free string in the spec, so the state is read off
   the fields that can't be misnamed: `synced_at` / `external_id` mean the load
   exists in that TMS, `last_error` without them means the last push failed.
   The raw status is still what the badge says. */
function syncStateOf(provider: LoadSyncProviderRead): SyncState {
  if (!provider.connected) return "not_connected";
  const sync = provider.sync;
  if (!sync) return "never";
  if (sync.synced_at || sync.external_id) return "synced";
  if (sync.last_error || sync.status === "failed" || sync.status === "error") return "failed";
  return "in_progress";
}

/**
 * "Sync" from the load header ⋮ — lists every TMS this deployment can push a
 * load to and sends it to the one picked.
 *
 * A provider the company has not connected links to company integrations
 * instead of offering a push (the endpoint would 409). An already-synced load
 * shows no button: these APIs create and never update, so a second push is a
 * no-op. A failed one offers "Retry" with the provider's last error.
 */
export function LoadSyncDialog({ loadUuid, open, onOpenChange }: LoadSyncDialogProps) {
  const syncQuery = useLoadSyncQuery(loadUuid, open);
  const pushMutation = usePushLoadMutation(loadUuid);

  const providers = syncQuery.data?.providers ?? [];
  const pendingKey = pushMutation.isPending ? pushMutation.variables?.providerKey : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Sync load</DialogTitle>
          <DialogDescription>
            Send this load to another platform. A load already there is never sent twice.
          </DialogDescription>
        </DialogHeader>

        {syncQuery.isPending ? (
          <div className="flex justify-center py-8">
            <Spinner className="size-5" />
          </div>
        ) : syncQuery.isError ? (
          <p className="py-6 text-center text-sm text-label-secondary">
            Couldn&apos;t load the platforms. Close and try again.
          </p>
        ) : providers.length === 0 ? (
          <Empty className="py-6">
            <EmptyHeader>
              <EmptyTitle>No platforms available</EmptyTitle>
              <EmptyDescription>
                Load sync isn&apos;t offered for any platform on this account yet.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <ul className="flex flex-col divide-y divide-line rounded-lg border border-line">
            {providers.map((provider) => {
              const state = syncStateOf(provider);
              const sync = provider.sync;
              const isPushing = pendingKey === provider.provider_key;

              return (
                <li key={provider.provider_key} className="flex items-center gap-3 p-3">
                  <div
                    aria-hidden
                    className="flex size-9 shrink-0 items-center justify-center rounded-md border border-line bg-surface-secondary text-base font-medium uppercase text-label-secondary"
                  >
                    {provider.display_name.slice(0, 1)}
                  </div>

                  <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium text-label">
                        {provider.display_name}
                      </span>
                      {sync ? (
                        <OutlineStatusBadge
                          label={titleCase(sync.status)}
                          className={STATE_ACCENT[state] ?? "text-label-secondary"}
                          showCheck={state === "synced"}
                        />
                      ) : null}
                    </div>
                    <span className="truncate text-xs text-label-secondary">
                      {state === "not_connected"
                        ? "Not connected"
                        : state === "never"
                          ? "Not synced yet"
                          : state === "failed" && sync?.last_error
                            ? sync.last_error
                            : sync?.synced_at
                              ? `${sync.external_id ? `#${sync.external_id} · ` : ""}${formatDateTime(sync.synced_at)}`
                              : formatDateTime(sync?.last_attempt_at ?? sync?.created_at)}
                    </span>
                  </div>

                  {state === "not_connected" ? (
                    <Button asChild size="sm" variant="outline">
                      <ScopedLink href="/company-settings/integrations">Connect</ScopedLink>
                    </Button>
                  ) : state !== "synced" ? (
                    <Button
                      size="sm"
                      variant={state === "failed" ? "outline" : "default"}
                      disabled={pushMutation.isPending}
                      onClick={() =>
                        pushMutation.mutate({
                          providerKey: provider.provider_key,
                          displayName: provider.display_name,
                        })
                      }
                    >
                      {isPushing ? <Spinner className="mr-1.5 size-3.5" /> : null}
                      {state === "failed" ? "Retry" : "Sync"}
                    </Button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
