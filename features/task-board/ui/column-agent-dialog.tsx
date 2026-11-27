"use client";

import { useEffect, useMemo, useRef, type ReactNode } from "react";
import { useForm, useWatch, type Control } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { AIAgentAreaOption, TaskColumnRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { formatDateTime, capitalize } from "@/shared/lib/format";
import {
  COLUMN_AGENT_ASSISTANT,
  taskColumnAgentFormSchema,
  type ColumnAgentChangePolicy,
  type TaskColumnAgentFormValues,
} from "@/shared/schemas";
import {
  EditSelectField,
  EditSwitchField,
  EditTextareaField,
  FormModal,
  FormModalFooter,
} from "@/shared/ui";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import { IconStar06 } from "@/shared/ui/icons";

import { useColumnAgentChoices, useUpdateColumnAgentMutation } from "../hooks";
import { columnAgentFormValues, columnAgentPayload } from "../model/column-agent";

const AGENT_FORM_ID = "task-board-column-agent-form";

const CHANGE_POLICIES: readonly {
  value: ColumnAgentChangePolicy;
  label: string;
  hint: string;
}[] = [
  {
    value: "review",
    label: "Ask before changing",
    hint: "It suggests each change; a person approves it.",
  },
  {
    value: "auto_allowed",
    label: "Allowed to change on its own",
    hint: "It changes cards and records without asking.",
  },
];

/** "fleet_maintenance" → "Fleet maintenance". */
const words = (key: string) => {
  const text = key.replace(/[_-]+/g, " ");
  return capitalize(text);
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="px-1 text-xs/4 font-semibold text-label-secondary">{title}</h3>
      {children}
    </section>
  );
}

/** The column's own record of its agent: when it last ran and how that went. */
function LastRun({ column }: { column: TaskColumnRead }) {
  if (!column.agent) return null;
  return (
    <div className="flex flex-col gap-0.5 rounded-xl bg-surface-secondary px-3 py-2 text-xs/4">
      <span className="text-label-secondary">
        {column.last_run_at ? `Last run ${formatDateTime(column.last_run_at)}` : "Has not run yet"}
      </span>
      {column.last_error ? (
        <span className="break-words text-accent-red">{column.last_error}</span>
      ) : null}
    </div>
  );
}

/** "When a card lands here" / "When a card sits here for N hours". */
function TriggerFields({ control }: { control: Control<TaskColumnAgentFormValues> }) {
  const onIdle = useWatch({ control, name: "on_idle" });
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-line bg-surface px-3 py-2.5">
      <FormField
        control={control}
        name="on_entered"
        render={({ field }) => (
          <FormItem className="flex flex-col gap-1">
            <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-label">
              <FormControl>
                <Checkbox
                  checked={field.value}
                  onCheckedChange={(state) => field.onChange(state === true)}
                  className="border-line shadow-none"
                />
              </FormControl>
              When a card lands here
            </label>
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name="on_idle"
        render={({ field }) => (
          <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-label">
            <label className="flex cursor-pointer items-center gap-2">
              <Checkbox
                checked={field.value}
                onCheckedChange={(state) => field.onChange(state === true)}
                className="border-line shadow-none"
              />
              When a card sits here for
            </label>
            <FormField
              control={control}
              name="idle_hours"
              render={({ field: hours }) => (
                <FormItem className="flex items-center gap-2">
                  <FormControl>
                    <Input
                      {...hours}
                      inputMode="decimal"
                      aria-label="Hours a card sits here"
                      disabled={!onIdle}
                      className="h-8 w-20 rounded-lg border-line shadow-none"
                    />
                  </FormControl>
                  <span>hours</span>
                  <FormMessage />
                </FormItem>
              )}
            />
          </div>
        )}
      />
    </div>
  );
}

/** The Rooler tool areas as tiles — none picked = the agent's own areas. */
function ToolAreaTiles({
  control,
  areas,
  isLoading,
  isError,
}: {
  control: Control<TaskColumnAgentFormValues>;
  areas: readonly AIAgentAreaOption[];
  isLoading: boolean;
  isError: boolean;
}) {
  return (
    <FormField
      control={control}
      name="tool_areas"
      render={({ field }) => {
        const selected = new Set(field.value);
        // An area saved earlier that the options no longer list stays visible, so it can be removed.
        const keys = [
          ...areas.map((area) => area.key),
          ...field.value.filter((key) => !areas.some((area) => area.key === key)),
        ];
        const toggle = (key: string) => {
          const next = new Set(selected);
          if (next.has(key)) next.delete(key);
          else next.add(key);
          field.onChange([...next]);
        };
        return (
          <FormItem className="flex flex-col gap-2">
            {isLoading ? (
              <p className="px-1 text-xs text-label-tertiary">Loading areas…</p>
            ) : keys.length === 0 ? (
              <p className="px-1 text-xs text-label-tertiary">
                {isError ? "Could not load the tool areas." : "No areas available."}
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {keys.map((key) => {
                  const on = selected.has(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={on}
                      title={areas.find((area) => area.key === key)?.description}
                      onClick={() => toggle(key)}
                      className={cn(
                        "flex h-9 min-w-0 cursor-pointer items-center rounded-[10px] border px-3 text-left text-sm transition-colors",
                        on
                          ? "border-primary bg-primary/10 text-label"
                          : "border-line bg-surface-secondary text-label-secondary hover:text-label",
                      )}
                    >
                      <span className="truncate">{words(key)}</span>
                    </button>
                  );
                })}
              </div>
            )}
            {selected.size === 0 && keys.length > 0 ? (
              <p className="px-1 text-xs text-label-tertiary">
                None picked — the agent uses its own tool areas.
              </p>
            ) : null}
            <FormMessage />
          </FormItem>
        );
      }}
    />
  );
}

function ChangePolicyField({ control }: { control: Control<TaskColumnAgentFormValues> }) {
  return (
    <FormField
      control={control}
      name="change_policy"
      render={({ field }) => (
        <FormItem className="flex flex-col gap-2">
          <div
            role="radiogroup"
            aria-label="What it may change"
            className="grid gap-2 sm:grid-cols-2"
          >
            {CHANGE_POLICIES.map((policy) => {
              const on = field.value === policy.value;
              return (
                <button
                  key={policy.value}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => field.onChange(policy.value)}
                  className={cn(
                    "flex cursor-pointer flex-col gap-0.5 rounded-xl border px-3 py-2 text-left transition-colors",
                    on
                      ? "border-primary bg-primary/10"
                      : "border-line bg-surface hover:bg-surface-secondary",
                  )}
                >
                  <span className="text-sm font-medium text-label">{policy.label}</span>
                  <span className="text-xs/4 text-label-secondary">{policy.hint}</span>
                </button>
              );
            })}
          </div>
          <p className="px-1 text-xs/4 text-label-secondary">
            Money, anything sent outside the company and deletes always wait for a person&apos;s
            approval.
          </p>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

export interface ColumnAgentDialogProps {
  open: boolean;
  column: TaskColumnRead;
  onClose: () => void;
}

/**
 * A column's AI agent (`PATCH /task-board/columns/{uuid}` → `agent`): on/off,
 * which agent (the Rooler assistant or a custom one), when it runs, what it is
 * told, which tool areas it may use and whether it may change things on its
 * own. It runs as a service identity capped by the permissions of whoever saves
 * it — the caller gates the dialog on `task:update` + `ai:chat`.
 */
export function ColumnAgentDialog({ open, column, onClose }: ColumnAgentDialogProps) {
  const saveAgent = useUpdateColumnAgentMutation();
  const choices = useColumnAgentChoices(open);
  const form = useForm<TaskColumnAgentFormValues>({
    resolver: zodResolver(taskColumnAgentFormSchema),
    defaultValues: columnAgentFormValues(column.agent),
  });
  const enabled = useWatch({ control: form.control, name: "enabled" });
  const pickedAgent = useWatch({ control: form.control, name: "agent" });

  // Each opening starts from the column's saved agent — once: the board refetches
  // (focus, staleness) while the dialog is open, and that must not wipe the edits.
  const agentRef = useRef(column.agent);
  agentRef.current = column.agent;
  useEffect(() => {
    if (open) form.reset(columnAgentFormValues(agentRef.current));
  }, [open, form]);

  const agentOptions = useMemo(() => {
    const options = [
      { value: COLUMN_AGENT_ASSISTANT, label: "Rooler assistant" },
      ...choices.agents.map((agent) => ({ value: agent.uuid, label: agent.name })),
    ];
    // A saved agent the caller cannot see (someone else's, not shared) is kept, not dropped.
    if (pickedAgent && !options.some((option) => option.value === pickedAgent)) {
      options.push({ value: pickedAgent, label: "An agent you cannot see" });
    }
    return options;
  }, [choices.agents, pickedAgent]);

  const onSubmit = form.handleSubmit((values) => {
    saveAgent.mutate(
      { columnUuid: column.uuid, agent: columnAgentPayload(values) },
      { onSuccess: onClose },
    );
  });

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      title={`Agent · ${column.name}`}
      size="md"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={AGENT_FORM_ID}
          onCancel={onClose}
          isPending={saveAgent.isPending}
        />
      }
    >
      <Form {...form}>
        <form id={AGENT_FORM_ID} onSubmit={onSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <EditSwitchField
              control={form.control}
              name="enabled"
              label="Run an agent on this column"
            />
            <LastRun column={column} />
          </div>
          {enabled ? (
            <>
              <EditSelectField
                control={form.control}
                name="agent"
                label="Agent"
                options={agentOptions}
                required
              />
              {choices.isAgentsError ? (
                <p className="-mt-2 px-1 text-xs text-label-tertiary">
                  Could not load your agents — the Rooler assistant is still available.
                </p>
              ) : null}
              <Section title="Runs">
                <TriggerFields control={form.control} />
              </Section>
              <Section title="Instructions">
                <EditTextareaField
                  control={form.control}
                  name="instructions"
                  label="Instructions"
                  placeholder="What should the agent do with a card here?"
                />
              </Section>
              <Section title="Tool areas">
                <ToolAreaTiles
                  control={form.control}
                  areas={choices.areas}
                  isLoading={choices.isAreasLoading}
                  isError={choices.isAreasError}
                />
              </Section>
              <Section title="What it may change">
                <ChangePolicyField control={form.control} />
              </Section>
              <p className="px-1 text-xs/4 text-label-secondary">
                The agent acts with your permissions at most — never more than you can do.
              </p>
            </>
          ) : column.agent ? (
            <p className="px-1 text-xs/4 text-label-secondary">
              Saving turns the agent off and removes this column&apos;s triggers.
            </p>
          ) : null}
        </form>
      </Form>
    </FormModal>
  );
}

/**
 * A small mark on a column's header when it has an agent — its last error, if
 * any, in the tooltip and in red. Renders nothing for a column without one.
 */
export function ColumnAgentBadge({ column }: { column: TaskColumnRead }) {
  if (!column.agent) return null;
  const failed = Boolean(column.last_error);
  const title = failed
    ? `Agent — last run failed: ${column.last_error}`
    : column.last_run_at
      ? `Agent — last run ${formatDateTime(column.last_run_at)}`
      : "Agent — has not run yet";
  return (
    <span
      role="img"
      aria-label={title}
      title={title}
      className={cn(
        "flex size-6 shrink-0 items-center justify-center rounded-lg",
        failed ? "text-accent-red" : "text-label-secondary",
      )}
    >
      <IconStar06 className="size-4" aria-hidden />
    </span>
  );
}
