"use client";

import { openUpgradePrompt, PLAN_LABELS, type PlanKey } from "@/shared/feature-access";
import { cn } from "@/shared/lib/cn";
import { useCan } from "@/shared/rbac";
import { IconCheck, IconLock01, IconPlus, IconRefreshCw } from "@/shared/ui/icons";

import type { ProviderRead } from "../api/integrations-requests";
import { providerDescription } from "../lib/job-categories";
import { integrationPermissionFor } from "../lib/scope-permissions";
import type { OwnerScope } from "../model/types";
import { Button } from "@/shared/ui/components/button";

import { IntegrationCardShell } from "./integration-card-shell";
import {
  IntegrationRowChip,
  IntegrationRowShell,
  integrationRowButtonClass,
} from "./integration-row-shell";

interface ProviderCardProps {
  provider: ProviderRead;
  /** The scope this card would connect INTO (already provider-resolved) — picks the permission family. */
  scope: OwnerScope;
  connectedCount: number;
  onConnect: (provider: ProviderRead) => void;
  isConnecting: boolean;
  /**
   * Keep the card clickable after connecting ("Manage"): an `external_flow`
   * provider adds another mailbox, or switches Telegram accounts, in its own
   * dialog.
   */
  manageWhenConnected?: boolean;
  /**
   * Plan-locked (ADR 0005): the tile stays visible — the customer can act on
   * it — but clicking opens the upgrade prompt instead of connecting.
   */
  locked?: { requiredPlan: PlanKey | null };
  /** `card` = the grid tile (default); `row` = a settings row with the action as a button. */
  layout?: "card" | "row";
}

/** Catalog tile on "More to connect" (Figma 3011:79181 card shell). */
export function ProviderCard({
  provider,
  scope,
  connectedCount,
  onConnect,
  isConnecting,
  manageWhenConnected = false,
  locked,
  layout = "card",
}: ProviderCardProps) {
  const canConnect = useCan(integrationPermissionFor(scope, "create"));
  const alreadyConnected = connectedCount > 0;
  // Only a `single_connection` provider (Relay, factoring) stops at one; the
  // rest take another account, and the backend 409s if the flag is ever wrong.
  const blockedWhenConnected =
    alreadyConnected && !manageWhenConnected && provider.meta?.single_connection === true;
  const disabled = isConnecting || blockedWhenConnected || !canConnect;

  const description = providerDescription(provider);

  const openUpgrade = (requiredPlan: PlanKey | null) =>
    openUpgradePrompt({
      kind: "plan_required",
      feature: `integration-${provider.key}`,
      requiredPlan,
    });

  if (locked) {
    const plan = locked.requiredPlan ? PLAN_LABELS[locked.requiredPlan] : null;
    if (layout === "row") {
      return (
        <IntegrationRowShell
          logoUrl={provider.logo_url}
          name={provider.display_name}
          description={description}
          control={
            <Button
              type="button"
              variant="outline"
              className={cn(integrationRowButtonClass, "gap-1.5 [&_svg]:size-4")}
              onClick={() => openUpgrade(locked.requiredPlan)}
            >
              <IconLock01 aria-hidden className="text-label-tertiary" />
              {plan ? `Available on ${plan}` : "Not in your plan"}
            </Button>
          }
        />
      );
    }
    return (
      <button
        type="button"
        onClick={() => openUpgrade(locked.requiredPlan)}
        className="group w-full rounded-xl text-left focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:outline-none"
      >
        <IntegrationCardShell
          logoUrl={provider.logo_url}
          name={provider.display_name}
          description={description}
          className="h-full transition-colors group-hover:border-primary"
          status={plan ? `Available on ${plan}` : "Not in your plan"}
          indicator={<IconLock01 className="size-4 text-label-tertiary" />}
        />
      </button>
    );
  }

  const status = isConnecting
    ? "Opening…"
    : alreadyConnected
      ? manageWhenConnected
        ? `Manage${connectedCount > 1 ? ` (${connectedCount})` : ""}`
        : blockedWhenConnected
          ? "Already connected"
          : `Add another (${connectedCount} connected)`
      : "Connect";

  if (layout === "row") {
    return (
      <IntegrationRowShell
        logoUrl={provider.logo_url}
        name={provider.display_name}
        description={description}
        badge={alreadyConnected ? <IntegrationRowChip>Connected</IntegrationRowChip> : null}
        control={
          <Button
            type="button"
            variant="outline"
            className={cn(integrationRowButtonClass, isConnecting && "cursor-wait")}
            onClick={() => onConnect(provider)}
            disabled={disabled}
            title={
              blockedWhenConnected
                ? "Already connected — manage it under Your connections."
                : undefined
            }
          >
            {status}
          </Button>
        }
      />
    );
  }

  return (
    <button
      type="button"
      onClick={() => onConnect(provider)}
      disabled={disabled}
      aria-disabled={disabled}
      title={
        blockedWhenConnected ? "Already connected — manage it under Your connections." : undefined
      }
      className={cn(
        "group w-full rounded-xl text-left transition-opacity",
        "focus-visible:ring-2 focus-visible:ring-primary/30 focus-visible:outline-none",
        isConnecting && "cursor-wait opacity-70",
        blockedWhenConnected && "cursor-not-allowed",
      )}
    >
      <IntegrationCardShell
        logoUrl={provider.logo_url}
        name={provider.display_name}
        description={description}
        className={cn(
          "h-full transition-colors",
          !disabled && "group-hover:border-primary",
          blockedWhenConnected && "opacity-70",
        )}
        status={status}
        indicator={
          isConnecting ? (
            <IconRefreshCw className="size-4 animate-spin text-label-secondary" />
          ) : alreadyConnected && (blockedWhenConnected || manageWhenConnected) ? (
            <IconCheck className="size-4 text-label" />
          ) : (
            <IconPlus className="size-4 text-label" />
          )
        }
      />
    </button>
  );
}
