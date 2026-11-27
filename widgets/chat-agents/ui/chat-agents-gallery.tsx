"use client";

/**
 * `/agents/chat` — the person's chat agents as cards, "Create agent" first, and the
 * chat template library under them, grouped by category. A template opens a new agent
 * prefilled from it (`/agents/chat/new?template=`). Create and "Use" only with
 * `options.can_create`.
 */
import { useAgentOptionsQuery, useAgentTemplatesQuery, useAgentsQuery } from "@/features/ai-agents";
import { Skeleton } from "@/shared/ui/components/skeleton";

import { useProviderLogos } from "../lib/use-provider-logos";
import { AgentCard, CARD_GRID } from "./agent-card";
import { AgentGlyph, AgentIconTile, categoryIcon, CreateGlyph } from "./agent-icon";

const CATEGORY_LABEL: Record<string, string> = {
  dispatching: "Dispatching",
  safety: "Safety",
  hr: "HR",
  accounting: "Accounting",
  fleet: "Fleet",
  fuel: "Fuel",
};

const configConnectors = (config: unknown): string[] => {
  const list = (config as { connectors?: unknown } | undefined)?.connectors;
  return Array.isArray(list) ? list.filter((key): key is string => typeof key === "string") : [];
};

export function ChatAgentsGallery() {
  // App-relative: the card links (`agent-card`) go through ScopedLink.
  const base = "/agents/chat";
  const options = useAgentOptionsQuery();
  const agents = useAgentsQuery();
  const templates = useAgentTemplatesQuery("chat");
  const logos = useProviderLogos();
  const canCreate = options.data?.can_create === true;

  const byCategory = new Map<string, NonNullable<typeof templates.data>>();
  for (const template of templates.data ?? []) {
    const group = byCategory.get(template.category) ?? [];
    group.push(template);
    byCategory.set(template.category, group);
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
      <h1 className="text-xl font-semibold text-label">Agents</h1>

      <div className={`mt-5 ${CARD_GRID}`}>
        {canCreate && (
          <AgentCard
            href={`${base}/new`}
            dashed
            tile={<AgentIconTile icon={CreateGlyph} tone="green" />}
            title="Create agent"
            text="Describe the tasks you want the agent to perform when it runs"
          />
        )}
        {agents.isPending
          ? Array.from({ length: 2 }, (_, i) => (
              <Skeleton key={i} className="h-[124px] rounded-xl" />
            ))
          : (agents.data?.items ?? []).map((agent) => (
              <AgentCard
                key={agent.uuid}
                href={`${base}/${agent.uuid}`}
                tile={<AgentIconTile icon={AgentGlyph} tone="green" />}
                trailing={
                  agent.visibility === "company" ? (
                    <span className="text-xs text-label-tertiary">Shared</span>
                  ) : null
                }
                title={agent.name}
                text={agent.description || agent.instructions}
              />
            ))}
      </div>

      <h2 className="mt-10 text-base font-semibold text-label">Templates</h2>
      {templates.isPending ? (
        <div className={`mt-4 ${CARD_GRID}`}>
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-[124px] rounded-xl" />
          ))}
        </div>
      ) : byCategory.size === 0 ? (
        <p className="mt-3 text-sm text-label-secondary">No templates yet.</p>
      ) : (
        [...byCategory].map(([category, group]) => (
          <section key={category} className="mt-5">
            <h3 className="text-xs font-medium tracking-wide text-label-tertiary uppercase">
              {CATEGORY_LABEL[category] ?? category}
            </h3>
            <div className={`mt-2 ${CARD_GRID}`}>
              {group.map((template) => {
                const apps = configConnectors(template.config)
                  .map((key) => logos.get(key))
                  .filter((app) => app?.logoUrl);
                return (
                  <AgentCard
                    key={template.key}
                    href={canCreate ? `${base}/new?template=${template.key}` : undefined}
                    dashed
                    tile={<AgentIconTile icon={categoryIcon(template.category)} tone="blue" />}
                    trailing={
                      apps.length > 0 ? (
                        <span className="flex items-center gap-1.5">
                          {apps.slice(0, 3).map((app) => (
                            // eslint-disable-next-line @next/next/no-img-element -- remote catalogue logos
                            <img
                              key={app!.name}
                              src={app!.logoUrl!}
                              alt={app!.name}
                              title={app!.name}
                              className="size-4"
                            />
                          ))}
                        </span>
                      ) : null
                    }
                    title={template.name}
                    text={template.description}
                  />
                );
              })}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
