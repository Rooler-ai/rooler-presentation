"use client";

import { useId, useState } from "react";

import type {
  PreviewDecision,
  PreviewRequestContractType,
  PreviewViolation,
} from "@/shared/api/generated/models";
import { InspectionLevel } from "@/shared/api/generated/models";
import { getApiErrorMessage, getCompanySelectionError, httpStatusOf } from "@/shared/lib";
import { titleCase } from "@/shared/lib/format";
import { CONTRACT_TYPE_LABELS, CONTRACT_TYPE_VALUES } from "@/shared/schemas";
import { showApiErrorToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { IconPlus, IconTrash01 } from "@/shared/ui/icons";
import {
  SettingRow,
  SettingsNumberInput,
  SettingsPillInput,
  SettingsSection,
} from "@/shared/ui/settings-page";

import { usePreviewInspectionPay } from "../hooks/use-inspection-pay-rules";
import { INSPECTION_LEVEL_LABELS, INSPECTION_LEVEL_VALUES } from "../lib/rule-set";
import type { GetUnsavedRules } from "./rule-set-form";

/** The preview answers a raw `status` with no label: a readable word for the known ones, else Title Case. */
const PREVIEW_STATUS_LABELS: Record<string, string> = {
  proposed: "Proposed",
  held: "Held",
  approved: "Approved",
  needs_review: "Needs review",
};

const statusLabelOf = (decision: PreviewDecision): string => {
  const serverLabel = (decision as PreviewDecision & { status_label?: unknown }).status_label;
  if (typeof serverLabel === "string" && serverLabel.trim()) return serverLabel;
  return PREVIEW_STATUS_LABELS[decision.status] ?? titleCase(decision.status);
};

/**
 * "What would this cost?" (handoff §1 `POST …/inspection-pay-rules/preview`) —
 * previews the rules as they stand in the editor above, unsaved edits
 * included (`rules` = the same form → body the Save uses), so it works before
 * the first version is saved.
 */
export function PreviewTool({ getUnsavedRules }: { getUnsavedRules: GetUnsavedRules }) {
  const formId = useId();
  const [level, setLevel] = useState<string>(InspectionLevel.level_1);
  const [contractType, setContractType] = useState<PreviewRequestContractType>(
    CONTRACT_TYPE_VALUES[0],
  );
  const [hoursUntilReport, setHoursUntilReport] = useState<number>(Number.NaN);
  const [violations, setViolations] = useState<PreviewViolation[]>([
    { code: "", out_of_service: false },
  ]);
  const [inlineError, setInlineError] = useState<string | null>(null);
  const preview = usePreviewInspectionPay();

  const hoursInvalid = Number.isFinite(hoursUntilReport) && hoursUntilReport < 0;

  const run = async () => {
    setInlineError(null);
    if (hoursInvalid) return;
    const rules = await getUnsavedRules();
    if (!rules) {
      setInlineError("Fix the highlighted fields in the rules above, then preview again.");
      return;
    }
    preview.mutate(
      {
        level,
        contract_type: contractType,
        violations: violations.filter((violation) => violation.code.trim() !== ""),
        hours_until_report: Number.isFinite(hoursUntilReport) ? hoursUntilReport : null,
        rules,
      },
      {
        onError: (error) => {
          const status = httpStatusOf(error);
          if (status === 409) {
            setInlineError(
              getApiErrorMessage(
                error,
                "There are no saved rules to preview yet. Save the first version, or fill in the rules above.",
              ),
            );
            return;
          }
          if (status === 422 && !getCompanySelectionError(error)) {
            setInlineError(
              getApiErrorMessage(error, "These rules can't be previewed — check the rules above."),
            );
            return;
          }
          showApiErrorToast(error, "Couldn't preview the inspection.");
        },
      },
    );
  };

  return (
    <SettingsSection
      id="inspection-pay-rules-preview"
      title="Preview an inspection"
      description="Shows what the rules above would decide — unsaved edits included — without saving anything."
    >
      <div className="flex flex-col divide-y divide-line">
        <SettingRow label="Level" htmlFor={`${formId}-level`}>
          <Select value={level} onValueChange={setLevel}>
            <SelectTrigger id={`${formId}-level`} className="h-8 w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {INSPECTION_LEVEL_VALUES.map((value) => (
                <SelectItem key={value} value={value}>
                  {INSPECTION_LEVEL_LABELS[value]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </SettingRow>
        <SettingRow label="Contract type" htmlFor={`${formId}-contract-type`}>
          <Select
            value={contractType}
            onValueChange={(value) => setContractType(value as PreviewRequestContractType)}
          >
            <SelectTrigger id={`${formId}-contract-type`} className="h-8 w-56">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CONTRACT_TYPE_VALUES.map((value) => (
                <SelectItem key={value} value={value}>
                  {CONTRACT_TYPE_LABELS[value]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </SettingRow>
        <SettingRow
          label="Hours until report"
          description="Empty = never sent (found on FMCSA first)."
          htmlFor={`${formId}-hours`}
          error={hoursInvalid ? "Enter 0 or more hours, or leave it empty." : undefined}
        >
          <SettingsNumberInput
            id={`${formId}-hours`}
            value={hoursUntilReport}
            onChange={setHoursUntilReport}
            invalid={hoursInvalid}
            suffix="hours"
          />
        </SettingRow>
        <SettingRow label="Violations">
          <ul className="flex flex-col gap-2">
            {violations.map((violation, index) => {
              const checkboxId = `${formId}-oos-${index}`;
              return (
                <li key={index} className="flex flex-wrap items-center gap-2">
                  <SettingsPillInput
                    aria-label={`Violation code ${index + 1}`}
                    placeholder="393.9(a)"
                    value={violation.code}
                    onChange={(code) =>
                      setViolations((rows) =>
                        rows.map((row, i) => (i === index ? { ...row, code } : row)),
                      )
                    }
                    inputClassName="w-28 text-left"
                  />
                  <Checkbox
                    id={checkboxId}
                    checked={Boolean(violation.out_of_service)}
                    onCheckedChange={(checked) =>
                      setViolations((rows) =>
                        rows.map((row, i) =>
                          i === index ? { ...row, out_of_service: checked === true } : row,
                        ),
                      )
                    }
                  />
                  <label htmlFor={checkboxId} className="text-sm text-label">
                    Out of service
                  </label>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-8"
                    aria-label="Remove this violation"
                    onClick={() => setViolations((rows) => rows.filter((_, i) => i !== index))}
                  >
                    <IconTrash01 className="size-4" />
                  </Button>
                </li>
              );
            })}
          </ul>
          <Button
            type="button"
            variant="outline"
            className="mt-2 h-8 w-fit gap-1.5 px-3"
            onClick={() => setViolations((rows) => [...rows, { code: "", out_of_service: false }])}
          >
            <IconPlus className="size-4" />
            Add violation
          </Button>
        </SettingRow>
        <div className="flex flex-col gap-2 px-3 py-2.5">
          <Button
            type="button"
            className="h-8 w-fit px-3"
            disabled={preview.isPending || hoursInvalid}
            onClick={() => void run()}
          >
            {preview.isPending ? "Previewing…" : "Preview"}
          </Button>
          {inlineError ? (
            <p role="alert" className="text-xs text-accent-red">
              {inlineError}
            </p>
          ) : null}
        </div>
        {preview.data && !inlineError ? (
          <div className="flex flex-col gap-2 px-3 py-2.5">
            {preview.data.decisions.length === 0 ? (
              <p className="text-sm text-label-secondary">No decision for this inspection.</p>
            ) : (
              preview.data.decisions.map((decision, index) => (
                <div
                  key={index}
                  className="rounded-xl border border-line bg-surface-secondary p-2.5 text-sm"
                >
                  <p className="font-medium text-label">
                    {decision.kind_label}: {decision.direction === "charge" ? "−" : "+"}$
                    {decision.amount}
                  </p>
                  <p className="text-xs text-label-tertiary">
                    {statusLabelOf(decision)}
                    {decision.review_reason ? ` · ${decision.review_reason}` : ""}
                  </p>
                </div>
              ))
            )}
          </div>
        ) : null}
      </div>
    </SettingsSection>
  );
}
