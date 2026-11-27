"use client";

/**
 * One chat agent (pics/ai/agent_in.png): a 400px panel on the left — breadcrumb, Setup /
 * Sessions, "Generate agent" and "Templates" to fill the form, the Setup sections and a
 * footer Save — and the live chat with the agent on the right (the AI chat's own
 * conversation, `agent_uuid` on its first message). Sessions lists the agent's
 * conversations; picking one opens it on the right.
 *
 * `/agents/chat/new` (optionally `?template=`) is the same page with an unsaved agent:
 * the chat waits until it is created. Who may do what: `options.can_create`,
 * `agent.can_edit`.
 */
import { useMemo, useState } from "react";
import { ChevronRight, LayoutTemplate, MessageSquarePlus, WandSparkles } from "lucide-react";

import {
  agentToForm,
  draftToSource,
  formToPayload,
  templateToSource,
  useAgentOptionsQuery,
  useAgentQuery,
  useAgentTemplatesQuery,
  useCreateAgentMutation,
  useDeleteAgentMutation,
  useGenerateAgentMutation,
  useUpdateAgentMutation,
  type AgentTemplate,
} from "@/features/ai-agents";
import { useDeepConversationsQuery } from "@/features/deep-agent";
import { useUrlParam } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import type { AiAgentFormValues } from "@/shared/schemas";
import {
  ConfirmDialog,
  FormModal,
  ScopedLink,
  showApiErrorToast,
  showSuccessToast,
  useScopedRouter,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { Textarea } from "@/shared/ui/components/textarea";
import { AssistantConversation } from "@/widgets/deep-agent-chat";

import { AgentGlyph, AgentIconTile, categoryIcon } from "./agent-icon";
import { AgentSetupForm } from "./agent-setup-form";

const FORM_ID = "chat-agent-setup";
const PREVIEW_LAYOUT_GROUP = "ai-agent-preview-composer";

type Tab = "setup" | "sessions";

export interface ChatAgentEditorProps {
  /** From the route segment — `null` on `/agents/chat/new`. */
  agentUuid: string | null;
}

export function ChatAgentEditor({ agentUuid }: ChatAgentEditorProps) {
  const router = useScopedRouter();
  // App-relative: ScopedLink / useScopedRouter add the organization and the selection.
  const base = "/agents/chat";
  const isNew = agentUuid === null;

  const options = useAgentOptionsQuery();
  const agent = useAgentQuery(agentUuid);
  const templates = useAgentTemplatesQuery("chat");
  const createMutation = useCreateAgentMutation();
  const updateMutation = useUpdateAgentMutation();
  const deleteMutation = useDeleteAgentMutation();

  const [tab, setTab] = useState<Tab>("setup");
  const [dirty, setDirty] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [generateOpen, setGenerateOpen] = useState(false);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [conversationUuid, setConversationUuid] = useState<string | null>(null);

  // What the form shows: the saved agent, a `?template=`, or a fill from Generate /
  // Templates (`seed`, which remounts the form so its values land as unsaved edits).
  const [templateKey] = useUrlParam("template");
  const [seed, setSeed] = useState<{ values: AiAgentFormValues; version: number } | null>(null);
  const baseValues = useMemo(() => {
    if (!options.data) return null;
    if (!isNew) return agent.data ? agentToForm(agent.data, options.data) : null;
    const template = templates.data?.find((t) => t.key === templateKey);
    return agentToForm(template ? templateToSource(template) : null, options.data);
  }, [agent.data, isNew, options.data, templateKey, templates.data]);
  const values = seed?.values ?? baseValues;

  const canEdit = isNew ? options.data?.can_create === true : agent.data?.can_edit === true;
  const title = isNew ? "New agent" : (agent.data?.name ?? "Agent");

  const fill = (next: AiAgentFormValues) =>
    setSeed((previous) => ({ values: next, version: (previous?.version ?? 0) + 1 }));

  const handleSubmit = (formValues: AiAgentFormValues) => {
    if (isNew) {
      createMutation.mutate(formToPayload(formValues), {
        onSuccess: (created) => {
          showSuccessToast(`${created.name} is ready`);
          router.replace(`${base}/${created.uuid}`);
        },
        onError: (error) => showApiErrorToast(error, "Couldn't create the agent."),
      });
      return;
    }
    updateMutation.mutate(
      { uuid: agentUuid, data: formToPayload(formValues) },
      {
        onSuccess: () => {
          setSeed(null);
          showSuccessToast("Saved");
        },
        onError: (error) => showApiErrorToast(error, "Couldn't save the agent."),
      },
    );
  };

  const handleDelete = () => {
    if (!agentUuid) return;
    deleteMutation.mutate(agentUuid, {
      onSuccess: () => router.replace(base),
      onError: (error) => showApiErrorToast(error, "Couldn't delete the agent."),
    });
  };

  if (!options.data || !values || (!isNew && agent.isPending)) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <Spinner />
      </div>
    );
  }

  const saving = createMutation.isPending || updateMutation.isPending;

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden">
      <aside className="flex h-full w-[400px] shrink-0 flex-col border-r border-line bg-surface">
        <div className="shrink-0 px-5 pt-4">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-lg">
            <ScopedLink href={base} className="text-label-secondary hover:text-label">
              Agents
            </ScopedLink>
            <ChevronRight className="size-4 text-label-tertiary" />
            <span className="truncate font-semibold text-label">{title}</span>
          </nav>
          <div role="tablist" className="mt-3 flex gap-5 border-b border-line">
            {(["setup", "sessions"] as const).map((id) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                disabled={id === "sessions" && isNew}
                onClick={() => setTab(id)}
                className={cn(
                  "-mb-px border-b-2 pb-2 text-sm font-medium transition-colors disabled:opacity-40",
                  tab === id
                    ? "border-label text-label"
                    : "border-transparent text-label-secondary hover:text-label",
                )}
              >
                {id === "setup" ? "Setup" : "Sessions"}
              </button>
            ))}
          </div>
        </div>

        {tab === "setup" ? (
          <>
            <div className="min-h-0 flex-1 overflow-y-auto">
              {canEdit && (
                <div className="grid grid-cols-2 gap-2 border-b border-line px-5 py-4">
                  {options.data.can_create && (
                    <Button variant="outline" onClick={() => setGenerateOpen(true)}>
                      <WandSparkles className="size-4" />
                      Generate agent
                    </Button>
                  )}
                  <Button variant="outline" onClick={() => setTemplatesOpen(true)}>
                    <LayoutTemplate className="size-4" />
                    Templates
                  </Button>
                </div>
              )}
              <AgentSetupForm
                key={`${agentUuid ?? "new"}-${templateKey ?? ""}-${seed?.version ?? 0}`}
                formId={FORM_ID}
                values={values}
                options={options.data}
                readOnly={!canEdit}
                onSubmit={handleSubmit}
                onDirtyChange={setDirty}
              />
              {!isNew && agent.data?.can_edit && (
                <div className="px-5 py-4">
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="text-sm font-medium text-destructive hover:underline"
                  >
                    Delete agent
                  </button>
                </div>
              )}
            </div>
            {canEdit && (
              <div className="shrink-0 border-t border-line px-5 py-3">
                <Button
                  type="submit"
                  form={FORM_ID}
                  className="w-full"
                  disabled={saving || (!isNew && !dirty && !seed)}
                >
                  {isNew ? "Create agent" : "Save"}
                </Button>
              </div>
            )}
          </>
        ) : (
          agentUuid && (
            <Sessions
              agentUuid={agentUuid}
              activeUuid={conversationUuid}
              onSelect={setConversationUuid}
            />
          )
        )}
      </aside>

      <section className="relative flex min-w-0 flex-1 flex-col bg-surface">
        {isNew || !agent.data ? (
          <div className="flex flex-1 flex-col items-center justify-center px-6 text-center">
            <AgentIconTile icon={AgentGlyph} tone="green" className="size-12 rounded-xl" />
            <p className="mt-4 text-sm font-medium text-label">Try your agent here</p>
            <p className="mt-1 max-w-sm text-sm text-label-secondary">
              Create the agent, then chat with it on this side — every conversation shows up under
              Sessions.
            </p>
          </div>
        ) : (
          <AssistantConversation
            key={agent.data.uuid}
            conversationUuid={conversationUuid}
            onConversationChange={setConversationUuid}
            // A session that cannot be shown (deleted, another company) → a new chat.
            onNewChat={() => setConversationUuid(null)}
            variant="page"
            layoutGroup={PREVIEW_LAYOUT_GROUP}
            agent={{ uuid: agent.data.uuid, name: agent.data.name }}
          />
        )}
      </section>

      <GenerateDialog
        open={generateOpen}
        onOpenChange={setGenerateOpen}
        onDraft={(draft) => {
          fill(agentToForm(draftToSource(draft), options.data));
          setGenerateOpen(false);
        }}
      />
      <TemplatesDialog
        open={templatesOpen}
        onOpenChange={setTemplatesOpen}
        templates={templates.data ?? []}
        onPick={(template) => {
          fill(agentToForm(templateToSource(template), options.data));
          setTemplatesOpen(false);
        }}
      />
      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete this agent?"
        description="Its conversations stay readable, but they can't continue, and no one can start a new one with it."
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        isPending={deleteMutation.isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}

/** The agent's conversations (the person's own), newest first; "New session" clears the chat. */
function Sessions({
  agentUuid,
  activeUuid,
  onSelect,
}: {
  agentUuid: string;
  activeUuid: string | null;
  onSelect: (uuid: string | null) => void;
}) {
  const sessions = useDeepConversationsQuery({ agent_uuid: agentUuid, limit: 100 });
  const rows = sessions.data?.items ?? [];
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="shrink-0 px-5 py-4">
        <Button variant="outline" className="w-full" onClick={() => onSelect(null)}>
          <MessageSquarePlus className="size-4" />
          New session
        </Button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-3 pb-3">
        {sessions.isPending ? (
          <div className="flex justify-center py-8">
            <Spinner />
          </div>
        ) : rows.length === 0 ? (
          <p className="px-2 py-6 text-center text-sm text-label-secondary">No sessions yet.</p>
        ) : (
          <ul className="flex flex-col gap-0.5">
            {rows.map((row) => (
              <li key={row.uuid}>
                <button
                  type="button"
                  onClick={() => onSelect(row.uuid)}
                  className={cn(
                    "w-full truncate rounded-lg px-3 py-2 text-left text-sm transition-colors",
                    row.uuid === activeUuid
                      ? "bg-surface-secondary font-medium text-label"
                      : "text-label-secondary hover:bg-surface-secondary hover:text-label",
                  )}
                >
                  {row.title || "New conversation"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/** "Generate agent": describe it, get a draft to review (not saved). */
function GenerateDialog({
  open,
  onOpenChange,
  onDraft,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDraft: (draft: NonNullable<ReturnType<typeof useGenerateAgentMutation>["data"]>) => void;
}) {
  const [description, setDescription] = useState("");
  const generate = useGenerateAgentMutation();
  const tooShort = description.trim().length < 3;
  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title="Generate agent"
      footer={
        <Button
          disabled={tooShort || generate.isPending}
          onClick={() =>
            generate.mutate(description.trim(), {
              onSuccess: onDraft,
              onError: (error) => showApiErrorToast(error, "Couldn't draft it, try again."),
            })
          }
        >
          {generate.isPending ? "Drafting…" : "Generate"}
        </Button>
      }
    >
      <p className="mb-3 text-sm text-label-secondary">
        Describe what the agent should do. You get a draft to review — nothing is saved until you
        do.
      </p>
      <Textarea
        value={description}
        onChange={(event) => setDescription(event.target.value.slice(0, 4000))}
        placeholder="An agent that chases overdue broker invoices and drafts the follow-up emails…"
        className="min-h-36 rounded-[10px] border-line text-sm shadow-none"
      />
    </FormModal>
  );
}

/** Templates: pick one to fill the form. */
function TemplatesDialog({
  open,
  onOpenChange,
  templates,
  onPick,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  templates: AgentTemplate[];
  onPick: (template: AgentTemplate) => void;
}) {
  return (
    <FormModal open={open} onOpenChange={onOpenChange} title="Templates" size="lg">
      {templates.length === 0 ? (
        <p className="text-sm text-label-secondary">No templates yet.</p>
      ) : (
        <ul className="flex flex-col gap-1">
          {templates.map((template) => (
            <li key={template.key}>
              <button
                type="button"
                onClick={() => onPick(template)}
                className="flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left hover:bg-surface-secondary"
              >
                <AgentIconTile icon={categoryIcon(template.category)} tone="blue" />
                <span className="flex min-w-0 flex-col">
                  <span className="text-sm font-medium text-label">{template.name}</span>
                  {template.description && (
                    <span className="line-clamp-2 text-xs text-label-secondary">
                      {template.description}
                    </span>
                  )}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </FormModal>
  );
}
