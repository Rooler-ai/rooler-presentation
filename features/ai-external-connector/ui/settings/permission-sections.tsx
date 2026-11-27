"use client";

import { useId, type ReactNode } from "react";

import type { RiskyWritesEnum } from "@/shared/api/generated/models";
import { RadioGroup, RadioGroupItem } from "@/shared/ui/components/radio-group";
import { HintTooltip } from "@/shared/ui/hint-tooltip";
import { FormFieldset, SettingsSection } from "@/shared/ui/settings-page";

import { useUpdateExternalSettings } from "../../hooks/use-external-settings";
import { TOOLS_REFRESH_HINT } from "./hint-tooltip";

type Option<T extends string> = { value: T; label: string; help: string; hint?: string };

const WRITES_OPTIONS: Option<"write" | "read">[] = [
  {
    value: "write",
    label: "Read and change data",
    help: "ChatGPT/Claude asks the person before every change.",
  },
  {
    value: "read",
    label: "Read only",
    help: "Questions only. Nothing in Rooler can be changed from ChatGPT or Claude.",
    hint: TOOLS_REFRESH_HINT,
  },
];

const RISKY_OPTIONS: Option<RiskyWritesEnum>[] = [
  {
    value: "chat",
    label: "Allow, after the person confirms in ChatGPT/Claude",
    help: "Limited to 10 per person every 10 minutes.",
  },
  { value: "blocked", label: "Block — do these in the Rooler app", help: "" },
];

/** The Tickets page's radio layout: a dot, then the label over its helper. */
function RadioOptions<T extends string>({
  name,
  options,
  value,
  onChange,
  ariaLabel,
}: {
  name: string;
  options: Option<T>[];
  value: T;
  onChange: (next: T) => void;
  ariaLabel: string;
}) {
  return (
    <RadioGroup
      value={value}
      onValueChange={(next) => onChange(next as T)}
      aria-label={ariaLabel}
      className="flex flex-col gap-3"
    >
      {options.map((option) => {
        const id = `${name}-${option.value}`;
        return (
          <div key={option.value} className="flex items-start gap-2.5">
            <RadioGroupItem id={id} value={option.value} className="mt-0.5" />
            <div className="flex min-w-0 items-start gap-1.5">
              <label htmlFor={id} className="flex flex-col gap-0.5">
                <span className="text-sm text-label">{option.label}</span>
                {option.help ? (
                  <span className="text-xs text-label-secondary">{option.help}</span>
                ) : null}
              </label>
              {option.hint ? <HintTooltip text={option.hint} /> : null}
            </div>
          </div>
        );
      })}
    </RadioGroup>
  );
}

function RadioRow({ children }: { children: ReactNode }) {
  return <div className="px-3 py-2.5">{children}</div>;
}

/**
 * Spec §3.1 D (`allow_writes`) and E (`risky_writes`, off while D is "Read only").
 * One mutation instance per control: a pick while that control's save is in
 * flight is ignored, so two answers for the same field can't land out of order.
 */
export function PermissionSections({
  enabled,
  allowWrites,
  riskyWrites,
}: {
  enabled: boolean;
  allowWrites: boolean;
  riskyWrites: RiskyWritesEnum;
}) {
  const id = useId();
  const writes = useUpdateExternalSettings();
  const risky = useUpdateExternalSettings();

  return (
    <>
      <SettingsSection id="external-assistants-writes" title="What it can do">
        <FormFieldset disabled={!enabled}>
          <RadioRow>
            <RadioOptions
              name={`${id}-writes`}
              ariaLabel="What it can do"
              options={WRITES_OPTIONS}
              value={allowWrites ? "write" : "read"}
              onChange={(next) => {
                if (writes.isPending) return;
                writes.mutate({ allow_writes: next === "write" });
              }}
            />
          </RadioRow>
        </FormFieldset>
      </SettingsSection>

      <SettingsSection
        id="external-assistants-risky"
        title="Sensitive actions"
        description="Sensitive actions move money (settlements, payroll, bills, payments), send something outside the company (email, Telegram, calls, EDI, statements) or delete records."
      >
        <FormFieldset disabled={!enabled || !allowWrites}>
          <RadioRow>
            <RadioOptions
              name={`${id}-risky`}
              ariaLabel="Sensitive actions"
              options={RISKY_OPTIONS}
              value={riskyWrites}
              onChange={(next) => {
                if (risky.isPending) return;
                risky.mutate({ risky_writes: next });
              }}
            />
          </RadioRow>
        </FormFieldset>
      </SettingsSection>
    </>
  );
}
