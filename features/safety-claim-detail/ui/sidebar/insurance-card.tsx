"use client";

import { useEffect, useId, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";

import { claimsCreateInsurancePolicy } from "@/shared/api/generated/claims/claims";
import type {
  ClaimDetailRead,
  ClaimUpdate,
  InsurancePolicyCreate,
} from "@/shared/api/generated/models";
import { logger } from "@/shared/lib";
import { cn } from "@/shared/lib/cn";
import { formatMoney } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  DetailSideCard,
  EditDateField,
  EditSelectField,
  EditTextField,
  FormModal,
  FormModalFooter,
  OutlineStatusBadge,
  showSuccessToast,
} from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import { IconPlus } from "@/shared/ui/icons";

import { claimDetailKeys } from "../../api/query-keys";
import { useInsurancePoliciesQuery } from "../../hooks/use-claim-detail-queries";
import { usePatchClaim } from "../../hooks/use-claim-mutation";
import { POLICY_KIND_LABELS, policyKindLabel } from "../../lib/claim-labels";
import { dayToTimestamp, formatLongDate, timestampToDay } from "../../lib/dates";
import { reportWriteError } from "../../lib/write-errors";
import { amountToApi, policySchema, type PolicyValues } from "../../model/schemas";
import {
  ChoiceSelect,
  Field,
  FormErrors,
  inputClass,
  linkButtonClass,
  RailHeaderButton,
  railBoxClass,
} from "../primitives";
import { useInlineForm } from "../use-inline-form";
import { useScopeKey } from "@/shared/tenancy";

const NO_POLICY = "__none__";

/**
 * The rail's Insurance card (Figma 5847:89934): the claim's policy (its own,
 * else the company's for this kind) as one grey box — kind, deductible with
 * the backend's `deductible_line`, insurer · policy number and the insurer's
 * claim number — with the backend's `chip` ("Reported {date}" / "Not filed")
 * on the right. With no policy the backend's `policy_line` says so. A driver
 * injury shows whose cover applies (`coverage`): workers' comp for a company
 * driver, with occupational accident "Not used"; an owner-operator's own
 * occupational accident cover. + adds a company policy; pressing the box (or
 * "Choose a policy" when there is nothing) opens the claim's insurance dialog.
 */
export function InsuranceCard({ claim }: { claim: ClaimDetailRead }) {
  const canUpdate = useCan(PERMISSIONS.CLAIM_UPDATE);
  const insurance = claim.insurance;
  const policy = insurance?.policy ?? null;
  const [editOpen, setEditOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const injuryCoverage =
    claim.claim_type === "driver_injury" ? (insurance?.coverage ?? null) : null;
  const deductible = insurance?.deductible
    ? [`Deductible ${formatMoney(insurance.deductible)}`, insurance.deductible_line]
        .filter(Boolean)
        .join(". ")
    : null;
  const insurer = policy
    ? [policy.insurer_name, policy.policy_number].filter(Boolean).join(" · ")
    : "";
  const noPolicyLine =
    insurance?.policy_line ??
    (injuryCoverage === "occupational_accident"
      ? "The driver's own occupational accident policy, not on file"
      : "No policy on file for this kind of claim");
  const chip =
    insurance?.chip ||
    (insurance?.filed_at ? `Reported ${formatLongDate(insurance.filed_at)}` : "Not filed");
  // The insurer's claim number and filing date live on the claim, so they show
  // even when no policy covers its kind.
  const filed = Boolean(policy || insurance?.insurer_claim_number || insurance?.filed_at);

  const box = filed ? (
    <>
      <div className="flex min-w-0 flex-col gap-1.5">
        <div className="flex flex-col">
          {policy ? (
            <span className="text-sm/5 font-semibold text-label">
              {policyKindLabel(policy.kind)}
            </span>
          ) : (
            <span className="text-sm/5 font-semibold text-label-tertiary">{noPolicyLine}</span>
          )}
          {deductible ? (
            <span className="text-xs/4 font-medium text-label-secondary">{deductible}</span>
          ) : null}
        </div>
        {insurer || insurance?.insurer_claim_number ? (
          <>
            <span className="h-px self-stretch bg-line" aria-hidden />
            <span className="flex flex-col text-xs/4 font-medium text-label-tertiary">
              {insurer ? <span>{insurer}</span> : null}
              {insurance?.insurer_claim_number ? (
                <span>Insurer’s claim number {insurance.insurer_claim_number}</span>
              ) : null}
            </span>
          </>
        ) : null}
      </div>
      <OutlineStatusBadge
        label={chip}
        wide
        className={cn(
          "shrink-0 rounded-md",
          insurance?.filed_at ? "text-accent-green" : "text-accent-orange",
        )}
      />
    </>
  ) : null;
  const boxClass = cn(railBoxClass, "flex w-full items-start justify-between gap-3 px-3 py-2");

  return (
    <DetailSideCard
      title="Insurance"
      divider={false}
      action={
        canUpdate ? (
          <RailHeaderButton icon={IconPlus} label="Add a policy" onClick={() => setAddOpen(true)} />
        ) : null
      }
    >
      {box ? (
        canUpdate ? (
          <button
            type="button"
            aria-label="Edit the claim’s insurance"
            className={cn(boxClass, "cursor-pointer text-left hover:border-label-quaternary")}
            onClick={() => setEditOpen(true)}
          >
            {box}
          </button>
        ) : (
          <div className={boxClass}>{box}</div>
        )
      ) : (
        <div className="flex flex-col items-start gap-1 text-sm/5 font-medium">
          <p className="text-label-tertiary">{noPolicyLine}.</p>
          {canUpdate ? (
            <button
              type="button"
              className="cursor-pointer text-primary hover:underline"
              onClick={() => setEditOpen(true)}
            >
              Choose a policy
            </button>
          ) : null}
        </div>
      )}
      {injuryCoverage === "workers_comp" ? (
        // A company driver is covered by workers' comp; occupational accident doesn't apply.
        <div className={cn(boxClass, "items-center")}>
          <span className="text-sm/5 font-semibold text-label-tertiary">
            {policyKindLabel("occupational_accident")}
          </span>
          <OutlineStatusBadge
            label="Not used"
            wide
            className="shrink-0 rounded-md text-label-secondary"
          />
        </div>
      ) : null}
      <EditInsuranceDialog claim={claim} open={editOpen} onOpenChange={setEditOpen} />
      <AddPolicyDialog claim={claim} open={addOpen} onOpenChange={setAddOpen} />
    </DetailSideCard>
  );
}

const editInsuranceSchema = z
  .object({
    policyUuid: z.string(),
    claimNumber: z.string(),
    filedOn: z.string(),
    /** Why it isn't filed with our insurer (BAC-473); shown while unfiled, 255 at most. */
    notFiledReason: z.string().trim(),
  })
  // The reason's limit holds only while it is shown: once a filed date is
  // picked the field is gone and nothing of it is sent, so a long text left
  // in it must not block Save with an error nobody can see.
  .superRefine((values, ctx) => {
    if (!values.filedOn && values.notFiledReason.length > 255) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["notFiledReason"],
        message: "Keep the reason under 255 characters.",
      });
    }
  });
type EditInsuranceValues = z.infer<typeof editInsuranceSchema>;

function EditInsuranceDialog({
  claim,
  open,
  onOpenChange,
}: {
  claim: ClaimDetailRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const formId = useId();
  const policies = useInsurancePoliciesQuery(open);
  const ownPolicy = claim.insurance?.policy?.uuid ?? "";
  const [error, setError] = useState<string | null>(null);
  const patch = usePatchClaim(claim.uuid);

  const form = useForm<EditInsuranceValues>({
    resolver: zodResolver(editInsuranceSchema),
    defaultValues: {
      policyUuid: ownPolicy || NO_POLICY,
      claimNumber: "",
      filedOn: "",
      notFiledReason: "",
    },
  });
  const filedOn = form.watch("filedOn");

  useEffect(() => {
    if (!open) return;
    form.reset({
      policyUuid: ownPolicy || NO_POLICY,
      claimNumber: claim.insurance?.insurer_claim_number ?? "",
      filedOn: timestampToDay(claim.insurance?.filed_at),
      // The typed reason, else the one Rooler worked out — saving it unchanged sends nothing.
      notFiledReason: claim.insurance?.not_filed_reason ?? "",
    });
    setError(null);
  }, [open, ownPolicy, claim.insurance, form]);

  const options = [
    { value: NO_POLICY, label: "The company’s policy for this kind" },
    ...(policies.data ?? [])
      .filter((p) => p.active || p.uuid === ownPolicy)
      .map((p) => ({
        value: p.uuid,
        label: `${POLICY_KIND_LABELS[p.kind] ?? p.kind} · ${p.insurer_name}${p.policy_number ? ` · ${p.policy_number}` : ""}`,
      })),
  ];

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.stopPropagation();
    void form.handleSubmit((values) => {
      const policyUuid = values.policyUuid === NO_POLICY ? "" : values.policyUuid;
      const body: ClaimUpdate = {};
      if (policyUuid !== ownPolicy) body.insurance_policy_uuid = policyUuid || null;
      if (values.claimNumber.trim() !== (claim.insurance?.insurer_claim_number ?? ""))
        body.insurer_claim_number = values.claimNumber.trim() || null;
      if (values.filedOn !== timestampToDay(claim.insurance?.filed_at))
        body.insurer_filed_at = values.filedOn ? dayToTimestamp(values.filedOn) : null;
      // The reason belongs to an unfiled claim; a filed date picked in the same
      // edit hides the field, and what it still holds is not sent.
      if (
        !values.filedOn &&
        values.notFiledReason.trim() !== (claim.insurance?.not_filed_reason ?? "")
      )
        body.insurer_not_filed_reason = values.notFiledReason.trim() || null;
      if (Object.keys(body).length === 0) {
        onOpenChange(false);
        return;
      }
      patch.mutate(body, {
        onSuccess: () => {
          showSuccessToast("Insurance saved");
          onOpenChange(false);
        },
        onError: (e) => reportWriteError(e, "Couldn't save the insurance", setError),
      });
    })(event);
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!patch.isPending) onOpenChange(next);
      }}
      title="Insurance"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={formId}
          onCancel={() => onOpenChange(false)}
          isPending={patch.isPending}
        />
      }
    >
      <Form {...form}>
        <form id={formId} onSubmit={submit} noValidate className="flex flex-col gap-3">
          <EditSelectField
            control={form.control}
            name="policyUuid"
            label="Policy"
            options={options}
          />
          <EditTextField control={form.control} name="claimNumber" label="Insurer’s claim number" />
          <EditDateField control={form.control} name="filedOn" label="Filed with the insurer on" />
          {filedOn ? null : (
            <EditTextField
              control={form.control}
              name="notFiledReason"
              label="Why it isn’t filed"
            />
          )}
          {filedOn ? (
            <button
              type="button"
              className={`${linkButtonClass} self-start`}
              onClick={() => form.setValue("filedOn", "")}
            >
              Not filed yet
            </button>
          ) : null}
          <FormErrors errors={[error]} />
        </form>
      </Form>
    </FormModal>
  );
}

const KIND_OPTIONS = Object.entries(POLICY_KIND_LABELS).map(([value, label]) => ({ value, label }));

/** Add a company policy (`POST /claims/insurance-policies`) and file this claim under it. */
function AddPolicyDialog({
  claim,
  open,
  onOpenChange,
}: {
  claim: ClaimDetailRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const queryClient = useQueryClient();
  const scopeKey = useScopeKey();
  const { form, errors, setServerError } = useInlineForm<PolicyValues>(policySchema, {
    kind: "",
    insurer_name: "",
    policy_number: "",
    claims_email: "",
    deductible: "",
  });
  const create = useMutation({
    mutationFn: (body: InsurancePolicyCreate) => claimsCreateInsurancePolicy(body),
  });
  const patch = usePatchClaim(claim.uuid);

  useEffect(() => {
    if (open) form.reset();
  }, [open, form]);

  const submit = form.handleSubmit((v) => {
    if (!v.kind) return;
    create.mutate(
      {
        kind: v.kind,
        insurer_name: v.insurer_name.trim(),
        policy_number: v.policy_number?.trim() || null,
        claims_email: v.claims_email?.trim() || null,
        deductible: v.deductible.trim() ? amountToApi(v.deductible) : null,
      },
      {
        onSuccess: (policy) => {
          void queryClient
            .invalidateQueries({ queryKey: claimDetailKeys.policies(scopeKey) })
            .catch(logger.captureException);
          patch.mutate(
            { insurance_policy_uuid: policy.uuid },
            {
              onSuccess: () => showSuccessToast("Policy added"),
              onError: (e) =>
                reportWriteError(e, "Added the policy, but couldn't file the claim under it"),
            },
          );
          onOpenChange(false);
        },
        onError: (e) => reportWriteError(e, "Couldn't add the policy", setServerError),
      },
    );
  });

  return (
    <FormModal
      open={open}
      onOpenChange={onOpenChange}
      title="Add a policy"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId="claim-add-policy"
          onCancel={() => onOpenChange(false)}
          submitLabel="Add policy"
          pendingLabel="Adding…"
          isPending={create.isPending}
        />
      }
    >
      <form id="claim-add-policy" className="flex flex-col gap-3" onSubmit={submit} noValidate>
        <Field label="Kind">
          <Controller
            control={form.control}
            name="kind"
            render={({ field }) => (
              <ChoiceSelect
                ariaLabel="Kind"
                value={field.value}
                onChange={field.onChange}
                options={KIND_OPTIONS}
              />
            )}
          />
        </Field>
        <Field label="Insurer" htmlFor="policy-insurer">
          <Input id="policy-insurer" className={inputClass} {...form.register("insurer_name")} />
        </Field>
        <Field label="Policy number (optional)" htmlFor="policy-number">
          <Input id="policy-number" className={inputClass} {...form.register("policy_number")} />
        </Field>
        <Field label="Claims email (optional)" htmlFor="policy-email">
          <Input
            id="policy-email"
            type="email"
            className={inputClass}
            {...form.register("claims_email")}
          />
        </Field>
        <Field label="Deductible ($, optional)" htmlFor="policy-deductible">
          <Input
            id="policy-deductible"
            inputMode="decimal"
            className={inputClass}
            {...form.register("deductible")}
          />
        </Field>
        <p className="text-[13px] text-label-secondary">
          This claim is filed under the new policy.
        </p>
        <FormErrors errors={errors} />
      </form>
    </FormModal>
  );
}
