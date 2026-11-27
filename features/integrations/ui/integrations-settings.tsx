"use client";

import { showErrorToast } from "@/shared/ui/toast-helpers";

import { useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { logger } from "@/shared/lib";
import { useFeatureAccessLookup, type PlanKey } from "@/shared/feature-access";
import { useTargetCompanyUuid } from "@/shared/tenancy";
import { PillTabs, showApiErrorToast } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { SettingsSection } from "@/shared/ui/settings-page";

import type { ProviderRead } from "../api/integrations-requests";
import {
  useConnectionsQuery,
  useCreateConnectSessionMutation,
  useInvalidateConnections,
  useProvidersQuery,
} from "../hooks";
import {
  connectMethodOf,
  externalFlowOf,
  externalOpenerFor,
  type ExternalFlowOpeners,
} from "../lib/connect-method";
import { integrationDetailHref } from "../lib/detail-href";
import { JOBS, JOB_ORDER, jobKeyForCategory, type JobKey } from "../lib/job-categories";
import { resolveIntegrationsError } from "../lib/errors";
import { openNangoConnect, waitForNewConnection } from "../lib/nango";
import {
  companyPickRequired,
  isAvailableInScope,
  isListedInScope,
  isSharedScope,
  resolveScope,
} from "../lib/scope";
import type { OwnerScope, SharedOwnerScope } from "../model/types";
import { ConnectCompanyDialog } from "./connect-company-dialog";
import { ConnectionCard } from "./connection-card";
import { InHouseConnectDialog } from "./in-house-connect-dialog";
import { ProviderCard } from "./provider-card";
import { providerFeatureKey } from "../lib/provider-feature-key";

type GatedProvider = { provider: ProviderRead; locked?: { requiredPlan: PlanKey | null } };

export type IntegrationsTab = "connections" | "catalog";

const TAB_ITEMS = [
  { value: "connections", label: "Your connections" },
  { value: "catalog", label: "More to connect" },
] as const satisfies readonly { value: IntegrationsTab; label: string }[];

interface IntegrationsTabsProps {
  value: IntegrationsTab;
  onChange: (tab: IntegrationsTab) => void;
}

/** Figma 3002:78724 TapBar for the Integrations section header. */
/**
 * The company page's per-connect choice (product decision 2026-10-13): a new
 * shared connection is the whole organization's (the backend's default) or
 * one company's. A provider that pins its scope overrides it (`resolveScope`).
 */
const CONNECT_SCOPE_ITEMS = [
  { value: "organization", label: "Whole organization" },
  { value: "company", label: "This company" },
] as const satisfies readonly { value: SharedOwnerScope; label: string }[];

export function IntegrationsTabs({ value, onChange }: IntegrationsTabsProps) {
  return (
    <PillTabs
      items={TAB_ITEMS}
      value={value}
      onChange={onChange}
      itemClassName="w-[140px]"
      // The section header is a flex column; without this the switcher
      // stretches to the full header width instead of hugging its two tabs.
      className="self-start"
    />
  );
}

interface IntegrationsSettingsProps {
  /**
   * The page: `user` = the personal integrations, anything else = the company
   * page, which lists the organization's and the selected companies' rows and
   * connects into `organization` (the default) or `company` by its toggle —
   * the value passed here is the toggle's starting position.
   */
  scope: OwnerScope;
  /**
   * Controlled tab. When omitted the component owns the tab state and renders
   * `<IntegrationsTabs>` itself above the grid; the company page passes it so
   * the switcher can sit in the `CompanySettingsSection` header instead.
   */
  tab?: IntegrationsTab;
  onTabChange?: (tab: IntegrationsTab) => void;
  /**
   * Openers for `external_flow` providers (email OAuth, Telegram's phone → OTP
   * → 2FA, the Rooler bot's t.me link), keyed by the flow their `connect.path`
   * points at. Such a provider's catalog card stays clickable when connected
   * ("Manage": another mailbox, the Telegram accounts dialog, the bot's link). A
   * page without an opener for a flow tells the user where it connects instead.
   */
  externalFlows?: ExternalFlowOpeners;
  /**
   * This list's own URL. When given, each connection card links to its detail
   * page underneath it (`<detailBasePath>/<provider_key>?connection=<uuid>`).
   */
  detailBasePath?: string;
  /**
   * Provider keys left out of "More to connect" although the catalog lists them
   * — the personal page hides the Rooler bot this way while `GET
   * /telegram-bot/me` says it is off here (`enabled: false`). "Your connections"
   * still shows their rows.
   */
  hiddenProviderKeys?: readonly string[];
  /**
   * `grid` (default) = the card tiles of the company page; `rows` = the settings
   * page design (Account settings): each tab as `SettingsSection`s with one row per
   * connection / provider, and a failed read as an error with Retry.
   */
  layout?: "grid" | "rows";
}

const COPY: Record<"shared" | "user", { empty: string }> = {
  shared: {
    empty:
      "Nothing's wired up yet. Pick something below — an accounting connection sends invoices to your ledger, ELDs feed live positions, factors send loads for advance.",
  },
  user: {
    empty:
      "Nothing personal wired up yet. Pick something below — Slack routes alerts, a calendar keeps interviews in sync.",
  },
};

export function IntegrationsSettings({
  scope,
  tab: controlledTab,
  onTabChange,
  externalFlows,
  detailBasePath,
  hiddenProviderKeys,
  layout = "grid",
}: IntegrationsSettingsProps) {
  const [localTab, setLocalTab] = useState<IntegrationsTab>("connections");
  const tab = controlledTab ?? localTab;
  const setTab = onTabChange ?? setLocalTab;

  const providersQuery = useProvidersQuery();
  const connectionsQuery = useConnectionsQuery();

  const [inHouseTarget, setInHouseTarget] = useState<ProviderRead | null>(null);
  /* A hosted company connect waiting for its company (several selected). */
  const [companyPickTarget, setCompanyPickTarget] = useState<ProviderRead | null>(null);
  const [openingKey, setOpeningKey] = useState<string | null>(null);
  // The company a company-scope connect is for: the one selected company (or
  // the `?target_company=` hint); `null` = several are possible, ask first.
  const targetCompanyUuid = useTargetCompanyUuid();

  const createSession = useCreateConnectSessionMutation();
  const invalidateConnections = useInvalidateConnections();

  const shared = isSharedScope(scope);
  const copy = COPY[shared ? "shared" : "user"];
  // What a new connection on the company page is for; the personal page connects as the user.
  const [sharedConnectScope, setSharedConnectScope] = useState<SharedOwnerScope>(
    scope === "company" ? "company" : "organization",
  );
  const connectScope: OwnerScope = shared ? sharedConnectScope : "user";

  const providers = useMemo<ProviderRead[]>(() => providersQuery.data ?? [], [providersQuery.data]);
  const allConnections = useMemo(
    () => connectionsQuery.data?.items ?? [],
    [connectionsQuery.data?.items],
  );

  // The company page lists the organization's rows and the selected companies'
  // (tagged on each card); the personal page the user's own.
  const connections = useMemo(
    () => allConnections.filter((c) => isListedInScope(c, scope)),
    [allConnections, scope],
  );

  const providersByKey = useMemo(() => {
    const m = new Map<string, ProviderRead>();
    for (const p of providers) m.set(p.key, p);
    return m;
  }, [providers]);

  const connectedCountByKey = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of connections) m.set(c.provider_key, (m.get(c.provider_key) ?? 0) + 1);
    return m;
  }, [connections]);

  /* Feature access on top of the backend's provider list (ADR 0005): a
     provider whose `integration-<key>` feature is hidden from this company
     drops out; a plan-locked one stays as a locked tile that opens the
     upgrade prompt. Providers without a registered key are not gated here. */
  const featureAccess = useFeatureAccessLookup();
  const visibleProviders = useMemo(() => {
    const hidden = new Set(hiddenProviderKeys);
    const result: GatedProvider[] = [];
    for (const p of providers) {
      if (!isAvailableInScope(p, connectScope) || hidden.has(p.key)) continue;
      const key = providerFeatureKey(p.key);
      const access = key ? featureAccess(key) : null;
      if (access?.status === "hidden" || access?.status === "error" || access?.status === "loading")
        continue;
      result.push(
        access?.status === "locked"
          ? { provider: p, locked: { requiredPlan: access.requiredPlan ?? null } }
          : { provider: p },
      );
    }
    return result;
  }, [providers, connectScope, featureAccess, hiddenProviderKeys]);

  const lockedByKey = useMemo(() => {
    const m = new Map<string, { requiredPlan: PlanKey | null }>();
    for (const { provider, locked } of visibleProviders) if (locked) m.set(provider.key, locked);
    return m;
  }, [visibleProviders]);

  const groupedProviders = useMemo(() => {
    const groups = new Map<JobKey, ProviderRead[]>();
    for (const { provider: p } of visibleProviders) {
      const job = jobKeyForCategory(p.category);
      const arr = groups.get(job) ?? [];
      arr.push(p);
      groups.set(job, arr);
    }
    for (const arr of groups.values()) {
      arr.sort((a, b) => a.display_name.localeCompare(b.display_name));
    }
    return groups;
  }, [visibleProviders]);

  const handleConnect = async (provider: ProviderRead) => {
    const method = connectMethodOf(provider);
    if (method === "external_flow") {
      const open = externalOpenerFor(provider, externalFlows);
      if (open) {
        open(provider);
      } else {
        showErrorToast(
          externalFlowOf(provider)
            ? `Connect ${provider.display_name} from your personal integrations.`
            : `${provider.display_name} can't be connected from here yet.`,
        );
      }
      return;
    }
    if (method === "credentials_form") {
      setInHouseTarget(provider);
      return;
    }
    if (method !== "nango_session") {
      showErrorToast(`${provider.display_name} can't be connected from here yet.`);
      return;
    }
    const effectiveScope = resolveScope(provider, connectScope);
    if (companyPickRequired(effectiveScope, targetCompanyUuid)) {
      setCompanyPickTarget(provider);
      return;
    }
    await startHostedConnect(provider, effectiveScope, targetCompanyUuid);
  };

  /**
   * The Nango consent window and the wait for its row. `companyUuid` is the
   * company a company-scope connection belongs to (sent only under several
   * selected companies — `withCompanyUuid` in the mutation applies the rule).
   */
  const startHostedConnect = async (
    provider: ProviderRead,
    effectiveScope: OwnerScope,
    companyUuid: string | null,
  ) => {
    try {
      setOpeningKey(provider.key);
      const session = await createSession.mutateAsync({
        scope: effectiveScope,
        companyUuid,
        payload: { provider_key: provider.key },
      });
      // Every row the refetch below can return, not just this scope's — a row
      // from the other scope would otherwise read as the new one.
      const seen = new Set(allConnections.map((c) => c.uuid));
      const result = await openNangoConnect(session.token);
      if (!result) return;

      // Nango fires `connect` before its webhook reaches our backend, so a
      // single refetch usually races ahead of the created row. Poll until a
      // new connection uuid shows up, then stop.
      const appeared = await waitForNewConnection(seen, () =>
        connectionsQuery.refetch().then((r) => r.data?.items ?? []),
      );
      void invalidateConnections().catch(logger.captureException);
      if (appeared) {
        toast.success(`Connected ${provider.display_name}`);
      } else {
        toast.info(`${provider.display_name} authorized — it should appear in a moment.`);
      }
    } catch (error) {
      // The shared toast maps a company-selection refusal (choose one / lost
      // access) to its action; the Nango-shaped payloads keep their reader.
      showApiErrorToast(
        error,
        resolveIntegrationsError(error, `Couldn't open ${provider.display_name}`),
      );
    } finally {
      setOpeningKey(null);
    }
  };

  const isLoading = providersQuery.isLoading || connectionsQuery.isLoading;

  const dialogs = (
    <>
      <InHouseConnectDialog
        provider={inHouseTarget}
        scope={connectScope}
        onOpenChange={(open) => {
          if (!open) setInHouseTarget(null);
        }}
      />
      <ConnectCompanyDialog
        provider={companyPickTarget}
        onPick={(provider, companyUuid) => {
          setCompanyPickTarget(null);
          void startHostedConnect(provider, resolveScope(provider, connectScope), companyUuid);
        }}
        onOpenChange={(open) => {
          if (!open) setCompanyPickTarget(null);
        }}
      />
    </>
  );

  if (layout === "rows") {
    const isError = providersQuery.isError || connectionsQuery.isError;
    const retry = () => {
      if (providersQuery.isError) void providersQuery.refetch();
      if (connectionsQuery.isError) void connectionsQuery.refetch();
    };
    return (
      <div className="flex flex-col gap-3">
        {controlledTab === undefined ? <IntegrationsTabs value={tab} onChange={setTab} /> : null}
        {isLoading ? (
          <Skeleton className="h-48 rounded-2xl" aria-busy />
        ) : isError ? (
          <CompactErrorFallback message="Couldn't load the integrations." onRetry={retry} />
        ) : tab === "connections" ? (
          <SettingsSection id="integrations-connections" title="Your connections">
            {connections.length > 0 ? (
              connections.map((conn) => (
                <ConnectionCard
                  key={conn.uuid}
                  layout="row"
                  connection={conn}
                  provider={providersByKey.get(conn.provider_key)}
                  href={detailBasePath ? integrationDetailHref(detailBasePath, conn) : undefined}
                  externalFlows={externalFlows}
                />
              ))
            ) : (
              <p className="px-3 py-2.5 text-sm leading-5 text-label-secondary">{copy.empty}</p>
            )}
          </SettingsSection>
        ) : (
          <>
            {shared ? (
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-sm/5 font-medium text-label-secondary">
                  New connections for
                </span>
                <PillTabs
                  items={CONNECT_SCOPE_ITEMS}
                  value={sharedConnectScope}
                  onChange={setSharedConnectScope}
                  ariaLabel="New connections for"
                  className="self-start"
                />
              </div>
            ) : null}
            {providers.length === 0 || visibleProviders.length === 0 ? (
              <SettingsSection id="integrations-catalog" title="More to connect">
                <p className="px-3 py-2.5 text-sm leading-5 text-label-secondary">
                  {providers.length === 0
                    ? "No providers enabled yet. Ask your admin to turn on integrations for this tenant."
                    : "No providers available for this scope."}
                </p>
              </SettingsSection>
            ) : (
              JOB_ORDER.map((jobKey) => {
                const list = groupedProviders.get(jobKey);
                if (!list?.length) return null;
                const job = JOBS[jobKey];
                return (
                  <SettingsSection
                    key={jobKey}
                    id={`integrations-${jobKey}`}
                    title={job.label}
                    description={job.blurb}
                  >
                    {list.map((provider) => (
                      <ProviderCard
                        key={provider.uuid}
                        layout="row"
                        provider={provider}
                        scope={resolveScope(provider, connectScope)}
                        connectedCount={connectedCountByKey.get(provider.key) ?? 0}
                        onConnect={handleConnect}
                        isConnecting={openingKey === provider.key}
                        manageWhenConnected={externalOpenerFor(provider, externalFlows) !== null}
                        locked={lockedByKey.get(provider.key)}
                      />
                    ))}
                  </SettingsSection>
                );
              })
            )}
          </>
        )}
        {dialogs}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {controlledTab === undefined ? <IntegrationsTabs value={tab} onChange={setTab} /> : null}

      {tab === "connections" ? (
        isLoading ? (
          <CardGrid>
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-[126px] rounded-xl" />
            ))}
          </CardGrid>
        ) : connections.length > 0 ? (
          <CardGrid>
            {connections.map((conn) => (
              <ConnectionCard
                key={conn.uuid}
                connection={conn}
                provider={providersByKey.get(conn.provider_key)}
                href={detailBasePath ? integrationDetailHref(detailBasePath, conn) : undefined}
                externalFlows={externalFlows}
              />
            ))}
          </CardGrid>
        ) : (
          <EmptyNote>{copy.empty}</EmptyNote>
        )
      ) : (
        <div className="flex flex-col gap-6">
          {shared ? (
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-sm/5 font-medium text-label-secondary">
                New connections for
              </span>
              <PillTabs
                items={CONNECT_SCOPE_ITEMS}
                value={sharedConnectScope}
                onChange={setSharedConnectScope}
                ariaLabel="New connections for"
                className="self-start"
              />
            </div>
          ) : null}
          {isLoading ? (
            <CardGrid>
              {Array.from({ length: 6 }).map((_, i) => (
                <Skeleton key={i} className="h-[126px] rounded-xl" />
              ))}
            </CardGrid>
          ) : providers.length === 0 ? (
            <EmptyNote>
              No providers enabled yet. Ask your admin to turn on integrations for this tenant.
            </EmptyNote>
          ) : visibleProviders.length === 0 ? (
            <EmptyNote>No providers available for this scope.</EmptyNote>
          ) : (
            JOB_ORDER.map((jobKey) => {
              const list = groupedProviders.get(jobKey);
              if (!list?.length) return null;
              const job = JOBS[jobKey];
              return (
                <div key={jobKey} className="flex flex-col gap-3">
                  <JobHeader eyebrow={job.eyebrow} label={job.label} />
                  <CardGrid>
                    {list.map((provider) => (
                      <ProviderCard
                        key={provider.uuid}
                        provider={provider}
                        scope={resolveScope(provider, connectScope)}
                        connectedCount={connectedCountByKey.get(provider.key) ?? 0}
                        onConnect={handleConnect}
                        isConnecting={openingKey === provider.key}
                        manageWhenConnected={externalOpenerFor(provider, externalFlows) !== null}
                        locked={lockedByKey.get(provider.key)}
                      />
                    ))}
                  </CardGrid>
                </div>
              );
            })
          )}
        </div>
      )}

      {dialogs}
    </div>
  );
}

/** Figma: row of 341px cards with gap-2 → responsive auto-fill grid. */
function CardGrid({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-[repeat(auto-fill,minmax(320px,1fr))] gap-2">{children}</div>
  );
}

function EmptyNote({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-line p-6 text-sm text-label-secondary">
      {children}
    </div>
  );
}

interface JobHeaderProps {
  eyebrow: string;
  label: string;
}

function JobHeader({ eyebrow, label }: JobHeaderProps) {
  return (
    <div className="flex items-baseline gap-3 border-b border-line pb-2">
      <span className="shrink-0 text-[10px] font-medium tracking-[0.18em] text-primary uppercase">
        {eyebrow}
      </span>
      <h3 className="text-sm leading-5 font-medium text-label">{label}</h3>
    </div>
  );
}
