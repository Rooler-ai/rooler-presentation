"use client";

import { ScopedLink } from "@/shared/ui";

/**
 * A chat agent's Setup panel (pics/ai/agent_in.png — like OpenAI's Agents page):
 * collapsible sections of label-left rows — the definition (name, description,
 * instructions), the model, helpers, the tools it may use (Rooler areas and connected
 * apps as tiles, web search / knowledge / memory / code), and who can use it.
 *
 * An agent only narrows what its user can do — permissions, approval cards and the
 * chat's connector switches still apply. Read-only without `can_edit`.
 */
import { useEffect, useState } from "react";
import { useForm, useWatch, type Control, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ChevronDown, Plus } from "lucide-react";

import { DEFAULT_MODEL, type AgentOptions } from "@/features/ai-agents";
import { cn } from "@/shared/lib/cn";
import { aiAgentFormSchema, type AiAgentFormValues } from "@/shared/schemas";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/shared/ui/components/collapsible";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Switch } from "@/shared/ui/components/switch";
import { Textarea } from "@/shared/ui/components/textarea";

import { useProviderLogos } from "../lib/use-provider-logos";
import { capitalize } from "@/shared/lib/format";

const words = (key: string) => {
  const text = key.replace(/[_-]+/g, " ");
  return capitalize(text);
};

const REASONING_LABEL: Record<string, string> = { none: "Off" };

type Values = AiAgentFormValues;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(true);
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="border-b border-line">
      <CollapsibleTrigger className="flex w-full items-center justify-between px-5 py-4 text-left">
        <span className="text-sm font-semibold text-label">{title}</span>
        <ChevronDown
          className={cn("size-4 text-label-secondary transition-transform", open && "rotate-180")}
        />
      </CollapsibleTrigger>
      <CollapsibleContent className="flex flex-col gap-3 px-5 pb-5">{children}</CollapsibleContent>
    </Collapsible>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-[120px] shrink-0 text-sm text-label-secondary">{label}</span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

const FIELD = "h-9 rounded-[10px] border-line bg-surface text-sm text-label shadow-none";

function SelectRow({
  control,
  name,
  label,
  options,
  disabled,
}: {
  control: Control<Values>;
  name: FieldPath<Values>;
  label: string;
  options: { value: string; label: string }[];
  disabled: boolean;
}) {
  return (
    <Row label={label}>
      <FormField
        control={control}
        name={name}
        render={({ field }) => (
          <Select value={String(field.value)} onValueChange={field.onChange} disabled={disabled}>
            <SelectTrigger aria-label={label} className={cn(FIELD, "w-full")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {options.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      />
    </Row>
  );
}

function ToggleRow({
  control,
  name,
  label,
  hint,
  disabled,
}: {
  control: Control<Values>;
  name: FieldPath<Values>;
  label: string;
  hint?: string;
  disabled: boolean;
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <div className="flex items-start justify-between gap-3">
          <span className="flex min-w-0 flex-col">
            <span className="text-sm text-label">{label}</span>
            {hint && <span className="text-xs text-label-tertiary">{hint}</span>}
          </span>
          <Switch
            checked={Boolean(field.value)}
            onCheckedChange={field.onChange}
            disabled={disabled}
            aria-label={label}
          />
        </div>
      )}
    />
  );
}

/**
 * Tiles to pick from, with an "all" switch above them — the backend's `["*"]`, a
 * list, or `[]` (none). With the switch on, every tile shows as on.
 */
function TilePicker({
  control,
  allName,
  listName,
  allLabel,
  items,
  extraTile,
  disabled,
  emptyText,
}: {
  control: Control<Values>;
  allName: "all_areas" | "all_connectors";
  listName: "tool_areas" | "connectors";
  allLabel: string;
  items: { key: string; label: string; logoUrl?: string | null; title?: string }[];
  extraTile?: React.ReactNode;
  disabled: boolean;
  emptyText: string;
}) {
  const all = useWatch({ control, name: allName });
  return (
    <>
      <ToggleRow control={control} name={allName} label={allLabel} disabled={disabled} />
      <FormField
        control={control}
        name={listName}
        render={({ field }) => {
          const selected = new Set(field.value);
          const toggle = (key: string) => {
            const next = new Set(selected);
            if (next.has(key)) next.delete(key);
            else next.add(key);
            field.onChange([...next]);
          };
          return (
            <FormItem>
              {items.length === 0 && !extraTile ? (
                <p className="text-xs text-label-tertiary">{emptyText}</p>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {items.map((item) => {
                    const on = all || selected.has(item.key);
                    return (
                      <button
                        key={item.key}
                        type="button"
                        title={item.title}
                        aria-pressed={on}
                        disabled={disabled || all}
                        onClick={() => toggle(item.key)}
                        className={cn(
                          "flex h-10 min-w-0 items-center gap-2 rounded-[10px] border px-3 text-left text-sm transition-colors",
                          on
                            ? "border-primary bg-primary/10 text-label"
                            : "border-line bg-surface-secondary text-label-secondary hover:text-label",
                          (disabled || all) && "cursor-default",
                        )}
                      >
                        {item.logoUrl && (
                          // eslint-disable-next-line @next/next/no-img-element -- remote catalogue logos
                          <img src={item.logoUrl} alt="" className="size-4 shrink-0" />
                        )}
                        <span className="truncate">{item.label}</span>
                      </button>
                    );
                  })}
                  {extraTile}
                </div>
              )}
              {!all && selected.size === 0 && items.length > 0 && (
                <p className="text-xs text-label-tertiary">None picked — the agent gets none.</p>
              )}
            </FormItem>
          );
        }}
      />
    </>
  );
}

export function AgentSetupForm({
  formId,
  values,
  options,
  readOnly,
  onSubmit,
  onDirtyChange,
}: {
  /** The panel's footer button submits through this id. */
  formId: string;
  values: Values;
  options: AgentOptions;
  readOnly: boolean;
  onSubmit: (values: Values) => void;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const logos = useProviderLogos();
  const form = useForm<Values>({ resolver: zodResolver(aiAgentFormSchema), values });
  const { isDirty } = form.formState;
  useEffect(() => onDirtyChange?.(isDirty), [isDirty, onDirtyChange]);

  const modelOptions =
    options.models.options ?? (options.models.allowed ?? []).map((id) => ({ id, label: id }));
  const models = [
    { value: DEFAULT_MODEL, label: "Company default" },
    ...modelOptions.map((model) => ({ value: model.id, label: model.label })),
  ];
  const reasoning = (options.reasoning_efforts ?? ["none", "low", "medium", "high"]).map(
    (value) => ({ value, label: REASONING_LABEL[value] ?? words(value) }),
  );
  const verbosity = (options.verbosities ?? ["concise", "balanced", "detailed"]).map((value) => ({
    value,
    label: words(value),
  }));
  const visibility = (options.visibilities ?? ["private", "company"]).map((value) => ({
    value,
    label: value === "company" ? "Everyone in the company" : "Only me",
  }));

  return (
    <Form {...form}>
      <form id={formId} onSubmit={form.handleSubmit(onSubmit)}>
        <Section title="Agent definition">
          <Row label="Name">
            <FormField
              control={form.control}
              name="name"
              render={({ field }) => (
                <FormItem>
                  <FormControl>
                    <Input {...field} disabled={readOnly} aria-label="Name" className={FIELD} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          </Row>
          <Row label="Description">
            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <Input
                  {...field}
                  disabled={readOnly}
                  aria-label="Description"
                  placeholder="What it is for"
                  className={FIELD}
                />
              )}
            />
          </Row>
          <FormField
            control={form.control}
            name="instructions"
            render={({ field }) => (
              <FormItem>
                <FormControl>
                  <Textarea
                    {...field}
                    disabled={readOnly}
                    aria-label="Instructions"
                    placeholder="Describe the agent's behaviour — its job, tone, which tools to use and how to answer"
                    className="min-h-44 resize-y rounded-[10px] border-line bg-surface p-3 text-sm text-label shadow-none placeholder:text-label-tertiary"
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </Section>

        <Section title="Model">
          <SelectRow
            control={form.control}
            name="model"
            label="Model"
            options={models}
            disabled={readOnly}
          />
          <SelectRow
            control={form.control}
            name="reasoning_effort"
            label="Reasoning effort"
            options={reasoning}
            disabled={readOnly}
          />
          <SelectRow
            control={form.control}
            name="verbosity"
            label="Verbosity"
            options={verbosity}
            disabled={readOnly}
          />
          <ToggleRow
            control={form.control}
            name="show_reasoning"
            label="Show reasoning"
            hint="Send the model's thinking along with the reply."
            disabled={readOnly}
          />
        </Section>

        <Section title="Subagents">
          <ToggleRow
            control={form.control}
            name="subagents"
            label="Allow subagents"
            hint="Let this agent hand parts of a task to a helper."
            disabled={readOnly}
          />
        </Section>

        <Section title="Rooler tools">
          <TilePicker
            control={form.control}
            allName="all_areas"
            listName="tool_areas"
            allLabel="All areas"
            items={options.areas.map((area) => ({
              key: area.key,
              label: words(area.key),
              title: area.description,
            }))}
            disabled={readOnly}
            emptyText="No areas available."
          />
        </Section>

        <Section title="Connected apps">
          <TilePicker
            control={form.control}
            allName="all_connectors"
            listName="connectors"
            allLabel="Every connected app"
            items={options.connectors.map((connector) => ({
              key: connector.key,
              label: connector.name,
              logoUrl: logos.get(connector.key)?.logoUrl,
            }))}
            extraTile={
              <ScopedLink
                href="/settings/integrations"
                className="flex h-10 items-center gap-2 rounded-[10px] border border-dashed border-line px-3 text-sm text-label-secondary hover:text-label"
              >
                <Plus className="size-4" />
                Add connector
              </ScopedLink>
            }
            disabled={readOnly}
            emptyText="No connected apps."
          />
          <ToggleRow
            control={form.control}
            name="web_search"
            label="Web search"
            hint="Search the public web, with sources."
            disabled={readOnly}
          />
          <ToggleRow
            control={form.control}
            name="knowledge"
            label="Knowledge base"
            hint="Search the company's documents."
            disabled={readOnly}
          />
          <ToggleRow
            control={form.control}
            name="memory"
            label="Memory"
            hint="Remember things about each person it talks to."
            disabled={readOnly}
          />
          <ToggleRow
            control={form.control}
            name="code_execution"
            label="Code runner"
            hint="Run code — also needs the person's code permission."
            disabled={readOnly}
          />
        </Section>

        {options.can_share !== false && (
          <Section title="Sharing">
            <SelectRow
              control={form.control}
              name="visibility"
              label="Available to"
              options={visibility}
              disabled={readOnly}
            />
          </Section>
        )}
      </form>
    </Form>
  );
}
