"use client";

import { useMemo, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useForm, useWatch, type Control, type Resolver } from "react-hook-form";

import { useOffboardingReasonsQuery } from "@/entities/offboarding-reason";
import type { ContractRequestRead } from "@/shared/api/generated/models";
import { useEntityDetailUrlOpeners } from "@/shared/hooks";
import { formatDate } from "@/shared/lib/format";
import { httpStatusOf } from "@/shared/lib/monitoring";
import {
  CONTRACT_TYPE_LABELS,
  CONTRACT_TYPE_VALUES,
  RATE_TYPE_LABELS,
  RATE_TYPE_VALUES,
} from "@/shared/schemas";
import { useScopeKey } from "@/shared/tenancy";
import {
  DateField,
  FormModal,
  FormModalFooter,
  ScopedLink,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Textarea } from "@/shared/ui/components/textarea";

import {
  invalidateContractRequests,
  useApproveContractRequestMutation,
} from "../hooks/use-contract-request-mutations";
import { useOffboardingTemplatesQuery } from "../hooks/use-contract-requests-query";
import {
  KEEP_CURRENT,
  approveContractRequestSchema,
  approveFormDefaults,
  toApprovePayload,
  type ApproveContractRequestFormValues,
} from "../lib/approve-form";
import { CONTRACT_REQUEST_KIND_LABELS, OWNER_PAY_BASE_LABELS } from "../model/labels";

const FORM_ID = "approve-contract-request";
const DEFAULT_TEMPLATE = "__default__";

type Values = ApproveContractRequestFormValues;

/** What approving does, per kind — said before the reviewer presses the button. */
function approvalEffect(request: ContractRequestRead): string {
  const number = request.contract.contract_number ?? "the contract";
  switch (request.kind) {
    case "extension":
      return `${number} keeps going until the new end date.`;
    case "new_terms":
      return `${number} becomes inactive today and a new contract with these terms starts today.`;
    case "termination":
      return request.contract_kind === "driver"
        ? "Offboarding starts for the driver; the contract ends after the last day."
        : `${number} ends on the last day.`;
    default:
      return "";
  }
}

interface ApproveResult {
  warnings: string[];
  link: { href: string; label: string } | null;
}

/**
 * Approve a pending request — it is applied in the same step. Every field
 * starts at what was asked; a change overrides it. Then the backend's
 * `warnings` (the notice period, an owner contract that stays active) and a
 * way to what the approval made.
 */
export function ApproveContractRequestDialog({
  request,
  onClose,
}: {
  request: ContractRequestRead;
  onClose: () => void;
}) {
  const [result, setResult] = useState<ApproveResult | null>(null);
  const title = `Approve ${CONTRACT_REQUEST_KIND_LABELS[request.kind].toLowerCase()}`;

  if (result) {
    return (
      <FormModal
        open
        onOpenChange={(open) => (!open ? onClose() : undefined)}
        title="Request approved"
        footer={
          <>
            <Button
              variant="outline"
              className="h-9 rounded-xl border-line shadow-none"
              onClick={onClose}
            >
              Close
            </Button>
            {result.link ? (
              <Button asChild className="h-9 rounded-xl px-4 shadow-none">
                <ScopedLink href={result.link.href}>{result.link.label}</ScopedLink>
              </Button>
            ) : null}
          </>
        }
      >
        {result.warnings.length > 0 ? (
          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium text-label">Worth a second look</p>
            <ul className="flex list-disc flex-col gap-1 pl-5 text-sm text-label-secondary">
              {result.warnings.map((warning) => (
                <li key={warning}>{warning}</li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="text-sm text-label-secondary">{approvalEffect(request)}</p>
        )}
      </FormModal>
    );
  }

  return <ApproveForm request={request} title={title} onClose={onClose} onDone={setResult} />;
}

function ApproveForm({
  request,
  title,
  onClose,
  onDone,
}: {
  request: ContractRequestRead;
  title: string;
  onClose: () => void;
  onDone: (result: ApproveResult) => void;
}) {
  const mutation = useApproveContractRequestMutation();
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const { driverContractPageHref, vendorPageHref } = useEntityDetailUrlOpeners();
  const defaults = useMemo(() => approveFormDefaults(request), [request]);
  const form = useForm<Values>({
    resolver: zodResolver(approveContractRequestSchema) as unknown as Resolver<Values>,
    defaultValues: defaults,
  });

  const isDriver = request.contract_kind === "driver";
  const who = (isDriver ? request.driver?.name : request.vendor?.name)?.trim() || "—";

  const linkFor = (read: ContractRequestRead): ApproveResult["link"] => {
    if (read.offboarding_process_uuid) {
      return {
        href: `/hr/boarding/offboarding/${read.offboarding_process_uuid}`,
        label: "Open the offboarding",
      };
    }
    if (read.kind === "new_terms" && read.result_contract) {
      // No contract page of our own: a driver's sits on their HR tab, an
      // owner's on the vendor page.
      if (isDriver && request.driver?.uuid) {
        return {
          href: driverContractPageHref(request.driver.uuid),
          label: "Open the new contract",
        };
      }
      if (!isDriver && request.vendor?.uuid) {
        return { href: vendorPageHref(request.vendor.uuid), label: "Open the owner" };
      }
    }
    return null;
  };

  const submit = form.handleSubmit(async (values) => {
    try {
      const read = await mutation.mutateAsync({
        uuid: request.uuid,
        data: toApprovePayload(values, request),
      });
      showSuccessToast("Request approved.");
      const warnings = read.warnings ?? [];
      const link = linkFor(read);
      if (warnings.length === 0 && !link) onClose();
      else onDone({ warnings, link });
    } catch (error: unknown) {
      showApiErrorToast(error, "Could not approve the request.");
      // Decided, withdrawn or the contract changed meanwhile: nothing was
      // applied — show the list as it is now.
      if (httpStatusOf(error) === 409) {
        invalidateContractRequests(queryClient, scopeKey);
        onClose();
      }
    }
  });

  return (
    <FormModal
      open
      onOpenChange={(open) => {
        if (!open && !mutation.isPending) onClose();
      }}
      title={title}
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={FORM_ID}
          onCancel={onClose}
          submitLabel="Approve"
          pendingLabel="Approving…"
          isPending={mutation.isPending}
        />
      }
    >
      <Form {...form}>
        <form id={FORM_ID} onSubmit={submit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1 text-sm">
            <p className="text-label">
              <span className="font-medium">{who}</span> · contract{" "}
              {request.contract.contract_number ?? "—"}
              {request.contract.contract_end_date
                ? `, ends ${formatDate(request.contract.contract_end_date)}`
                : ""}
            </p>
            {request.reason?.trim() ? (
              <p className="text-label-secondary">“{request.reason.trim()}”</p>
            ) : null}
            <p className="text-label-tertiary">{approvalEffect(request)}</p>
          </div>

          {request.kind === "extension" ? (
            <DateInput control={form.control} name="new_end_date" label="New end date" required />
          ) : null}

          {request.kind === "termination" ? (
            <>
              <DateInput control={form.control} name="last_day" label="Last day" required />
              {isDriver ? <OffboardingFields control={form.control} /> : null}
            </>
          ) : null}

          {request.kind === "new_terms" ? (
            <>
              <FormField
                control={form.control}
                name="contract_number"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>New contract number</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="e.g. DC-1043" />
                    </FormControl>
                    <FormDescription>
                      {request.contract.contract_number
                        ? `${request.contract.contract_number} stays on the old contract.`
                        : "The old number stays on the old contract."}
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
              {isDriver ? (
                <DriverTermsFields control={form.control} />
              ) : (
                <OwnerTermsFields control={form.control} />
              )}
              <DateInput
                control={form.control}
                name="contract_end_date"
                label="Contract end date"
              />
            </>
          ) : null}

          <FormField
            control={form.control}
            name="decision_note"
            render={({ field }) => (
              <FormItem>
                <FormLabel>Note</FormLabel>
                <FormControl>
                  <Textarea {...field} rows={2} maxLength={2000} />
                </FormControl>
                <FormDescription>
                  Optional — the {isDriver ? "driver" : "owner"} sees it.
                </FormDescription>
                <FormMessage />
              </FormItem>
            )}
          />
        </form>
      </Form>
    </FormModal>
  );
}

function DateInput({
  control,
  name,
  label,
  required = false,
}: {
  control: Control<Values>;
  name: "new_end_date" | "last_day" | "contract_end_date";
  label: string;
  required?: boolean;
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>
            {label}
            {required ? <span className="text-destructive"> *</span> : null}
          </FormLabel>
          <FormControl>
            <DateField id={`approve_${name}`} value={field.value} onChange={field.onChange} />
          </FormControl>
          {!required ? <FormDescription>Empty keeps the current one.</FormDescription> : null}
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

function TextInput({
  control,
  name,
  label,
  placeholder,
}: {
  control: Control<Values>;
  name: "cpm_loaded" | "cpm_deadhead" | "rate_percent" | "share_percentage";
  label: string;
  placeholder: string;
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <FormControl>
            <Input {...field} inputMode="decimal" placeholder={placeholder} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

function ChoiceInput({
  control,
  name,
  label,
  options,
}: {
  control: Control<Values>;
  name: "contract_type" | "rate_type" | "driver_pay_base";
  label: string;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <FormField
      control={control}
      name={name}
      render={({ field }) => (
        <FormItem>
          <FormLabel>{label}</FormLabel>
          <Select value={field.value} onValueChange={field.onChange}>
            <FormControl>
              <SelectTrigger id={`approve_${name}`}>
                <SelectValue />
              </SelectTrigger>
            </FormControl>
            <SelectContent>
              <SelectItem value={KEEP_CURRENT}>Keep current</SelectItem>
              {options.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <FormMessage />
        </FormItem>
      )}
    />
  );
}

/** Driver terms: CPM legs in DOLLARS per mile, percentage pay as a percent. */
function DriverTermsFields({ control }: { control: Control<Values> }) {
  const rateType = useWatch({ control, name: "rate_type" });
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <ChoiceInput
          control={control}
          name="contract_type"
          label="Contract type"
          options={CONTRACT_TYPE_VALUES.map((value) => ({
            value,
            label: CONTRACT_TYPE_LABELS[value],
          }))}
        />
        <ChoiceInput
          control={control}
          name="rate_type"
          label="Pay method"
          options={RATE_TYPE_VALUES.map((value) => ({ value, label: RATE_TYPE_LABELS[value] }))}
        />
      </div>
      {rateType !== "percentage" ? (
        <div className="grid grid-cols-2 gap-3">
          <TextInput
            control={control}
            name="cpm_loaded"
            label="Loaded, $/mile"
            placeholder="e.g. 0.65"
          />
          <TextInput
            control={control}
            name="cpm_deadhead"
            label="Deadhead, $/mile"
            placeholder="e.g. 0.50"
          />
        </div>
      ) : null}
      {/* Only under Percentage: elsewhere `rate_value` is cents. */}
      {rateType === "percentage" ? (
        <TextInput control={control} name="rate_percent" label="Percent" placeholder="e.g. 27" />
      ) : null}
    </>
  );
}

function OwnerTermsFields({ control }: { control: Control<Values> }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <TextInput
        control={control}
        name="share_percentage"
        label="Owner's share, %"
        placeholder="e.g. 88"
      />
      <ChoiceInput
        control={control}
        name="driver_pay_base"
        label="Driver paid on"
        options={Object.entries(OWNER_PAY_BASE_LABELS).map(([value, label]) => ({
          value,
          label,
        }))}
      />
    </div>
  );
}

/** A driver's termination starts offboarding: its reason (required) and template. */
function OffboardingFields({ control }: { control: Control<Values> }) {
  const reasonsQuery = useOffboardingReasonsQuery();
  const templatesQuery = useOffboardingTemplatesQuery();
  const reasons = (reasonsQuery.data ?? []).filter((reason) => reason.is_active);
  const templates = templatesQuery.data ?? [];

  return (
    <>
      <FormField
        control={control}
        name="reason_uuid"
        render={({ field }) => (
          <FormItem>
            <FormLabel>
              Offboarding reason <span className="text-destructive">*</span>
            </FormLabel>
            <Select value={field.value} onValueChange={field.onChange}>
              <FormControl>
                <SelectTrigger id="approve_reason_uuid">
                  <SelectValue
                    placeholder={reasonsQuery.isPending ? "Loading…" : "Select a reason"}
                  />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                {reasons.map((reason) => (
                  <SelectItem key={reason.uuid} value={reason.uuid}>
                    {reason.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {reasonsQuery.isError ? (
              <FormDescription className="text-destructive">
                Couldn&apos;t load the reasons. You may not have access to them.
              </FormDescription>
            ) : null}
            <FormMessage />
          </FormItem>
        )}
      />
      <FormField
        control={control}
        name="template_uuid"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Offboarding template</FormLabel>
            <Select
              value={field.value || DEFAULT_TEMPLATE}
              onValueChange={(v) => field.onChange(v === DEFAULT_TEMPLATE ? "" : v)}
            >
              <FormControl>
                <SelectTrigger id="approve_template_uuid">
                  <SelectValue />
                </SelectTrigger>
              </FormControl>
              <SelectContent>
                <SelectItem value={DEFAULT_TEMPLATE}>Company default</SelectItem>
                {templates.map((template) => (
                  <SelectItem key={template.uuid} value={template.uuid}>
                    {template.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <FormMessage />
          </FormItem>
        )}
      />
    </>
  );
}
