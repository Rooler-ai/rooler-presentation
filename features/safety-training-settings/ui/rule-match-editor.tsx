"use client";

import { useId, useState } from "react";
import { Controller, useFormContext, useWatch } from "react-hook-form";

import type { RuleOptions } from "@/shared/api/generated/models";
import type {
  TrainingRuleMatchFormValues,
  TrainingRulesFormValues,
  TrainingRuleTrigger,
} from "@/shared/schemas";
import { ChipsInput } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { IconPlus, IconXClose } from "@/shared/ui/icons";

import {
  FAULT_OPTIONS,
  MATCH_KEY_LABELS,
  MATCH_KEYS_BY_TRIGGER,
  dictOptions,
  matchKeysInUse,
  smsGroupOptions,
} from "../model/rules";
import { OptionsMultiSelect } from "./options-multi-select";

type InspectionKey = (typeof MATCH_KEYS_BY_TRIGGER)["inspection_violation"][number];

/**
 * What a rule matches, per trigger: an inspection violation by BASIC, SMS
 * group, exact code or code prefix (any of them — only the conditions in use
 * are on screen, the rest come from "Add a condition"); an accident by fault;
 * a ladder warning by behavior; a coached safety event by event type; a new
 * hire by nothing.
 */
export function RuleMatchEditor({
  index,
  trigger,
  options,
  locked,
}: {
  index: number;
  trigger: TrainingRuleTrigger;
  options: RuleOptions;
  locked: boolean;
}) {
  const baseId = useId();
  const form = useFormContext<TrainingRulesFormValues>();
  const path = `rules.${index}.match` as const;

  if (trigger === "onboarding") {
    return <p className="text-sm text-label-secondary">Every new hire and rehire.</p>;
  }

  if (trigger === "incident_file") {
    return (
      <Controller
        control={form.control}
        name={`${path}.fault`}
        render={({ field }) => (
          <div className="flex flex-wrap gap-x-6 gap-y-2" role="group" aria-label="Fault">
            {FAULT_OPTIONS.map((option) => {
              const id = `${baseId}-fault-${option.value}`;
              return (
                <div key={option.value} className="flex items-center gap-2">
                  <Checkbox
                    id={id}
                    checked={field.value.includes(option.value)}
                    disabled={locked}
                    onCheckedChange={(checked) =>
                      field.onChange(
                        checked === true
                          ? FAULT_OPTIONS.map((o) => o.value).filter(
                              (v) => v === option.value || field.value.includes(v),
                            )
                          : field.value.filter((v) => v !== option.value),
                      )
                    }
                  />
                  <label htmlFor={id} className="text-sm text-label">
                    {option.label}
                  </label>
                </div>
              );
            })}
          </div>
        )}
      />
    );
  }

  if (trigger === "discipline_step" || trigger === "safety_event") {
    const key = trigger === "discipline_step" ? "behaviors" : "event_types";
    const dict = trigger === "discipline_step" ? options.behaviors : options.event_types;
    const label = MATCH_KEY_LABELS[key];
    return (
      <Controller
        control={form.control}
        name={`${path}.${key}`}
        render={({ field }) => (
          <MatchField label={label}>
            <OptionsMultiSelect
              options={dictOptions(dict, field.value)}
              value={field.value}
              onChange={field.onChange}
              placeholder={
                trigger === "discipline_step" ? "Pick the behaviors" : "Pick the event types"
              }
              ariaLabel={label}
              disabled={locked}
            />
          </MatchField>
        )}
      />
    );
  }

  return <InspectionMatch index={index} options={options} locked={locked} />;
}

/**
 * The inspection rule's conditions: the lists that carry something are
 * on screen, the empty ones wait behind "Add a condition" — a rule on the
 * speeding groups shouldn't be four boxes, three of them blank.
 */
function InspectionMatch({
  index,
  options,
  locked,
}: {
  index: number;
  options: RuleOptions;
  locked: boolean;
}) {
  const form = useFormContext<TrainingRulesFormValues>();
  const path = `rules.${index}.match` as const;
  const match = useWatch({ control: form.control, name: path });
  const [added, setAdded] = useState<InspectionKey[]>([]);
  const inUse = matchKeysInUse("inspection_violation", match) as InspectionKey[];
  const shown = MATCH_KEYS_BY_TRIGGER.inspection_violation.filter(
    (key) => inUse.includes(key) || added.includes(key),
  );
  const hidden = MATCH_KEYS_BY_TRIGGER.inspection_violation.filter((key) => !shown.includes(key));

  const clear = (key: InspectionKey) => {
    form.setValue(`${path}.${key}`, [], { shouldDirty: true });
    setAdded((prev) => prev.filter((k) => k !== key));
  };

  return (
    <div className="flex flex-col gap-3">
      {shown.length === 0 ? (
        <p className="text-sm text-label-secondary">
          Matches every violation. Add a condition to narrow it down.
        </p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {shown.map((key) => (
            <Controller
              key={key}
              control={form.control}
              name={`${path}.${key}`}
              render={({ field }) => (
                <MatchField
                  label={MATCH_KEY_LABELS[key]}
                  help={
                    key === "codes"
                      ? "Type a code, like 392.2FC, and press Enter."
                      : key === "code_prefixes"
                        ? "Every code that starts with it, like 395."
                        : undefined
                  }
                  onClear={locked ? undefined : () => clear(key)}
                >
                  {key === "basics" ? (
                    <OptionsMultiSelect
                      options={dictOptions(options.basics, field.value)}
                      value={field.value}
                      onChange={field.onChange}
                      placeholder="Any BASIC"
                      ariaLabel={MATCH_KEY_LABELS.basics}
                      disabled={locked}
                    />
                  ) : key === "sms_groups" ? (
                    <OptionsMultiSelect
                      options={smsGroupOptions(options, field.value)}
                      value={field.value}
                      onChange={field.onChange}
                      placeholder="Pick groups, like Speeding 2"
                      ariaLabel={MATCH_KEY_LABELS.sms_groups}
                      disabled={locked}
                    />
                  ) : (
                    <ChipsInput
                      tags={field.value.map((text: string) => ({ id: text, text }))}
                      onChange={(tags) => field.onChange(tags.map((tag) => tag.text))}
                      placeholder={key === "codes" ? "Add a code" : "Add a prefix"}
                      disabled={locked}
                    />
                  )}
                </MatchField>
              )}
            />
          ))}
        </div>
      )}
      {!locked && hidden.length > 0 ? (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="outline"
              className="h-8 gap-1.5 self-start rounded-[10px] border-line px-3 shadow-none"
            >
              <IconPlus className="size-4" aria-hidden />
              Add a condition
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            {hidden.map((key) => (
              <DropdownMenuItem key={key} onSelect={() => setAdded((prev) => [...prev, key])}>
                {MATCH_KEY_LABELS[key]}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : null}
    </div>
  );
}

function MatchField({
  label,
  help,
  onClear,
  children,
}: {
  label: string;
  help?: string;
  /** Drops the condition: its list is emptied and the box goes. */
  onClear?: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-label-secondary">{label}</span>
        {onClear ? (
          <button
            type="button"
            onClick={onClear}
            aria-label={`Remove the ${label} condition`}
            className="inline-flex size-5 cursor-pointer items-center justify-center rounded text-label-tertiary hover:text-label"
          >
            <IconXClose className="size-3.5" aria-hidden />
          </button>
        ) : null}
      </div>
      {children}
      {help ? <span className="text-xs text-label-tertiary">{help}</span> : null}
    </div>
  );
}

export type { TrainingRuleMatchFormValues };
