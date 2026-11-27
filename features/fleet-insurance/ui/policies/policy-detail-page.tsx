"use client";

import { useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import type { PolicyRead } from "@/shared/api/generated/models";
import { useBreadcrumbLabel } from "@/shared/hooks/use-breadcrumb-label";
import { formatDate, formatDateTime } from "@/shared/lib/format";
import { isNotFoundError } from "@/shared/lib/errors";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  insurancePolicyEditFormSchema,
  type InsurancePolicyEditFormValues,
} from "@/shared/schemas";
import {
  CompanyBadge,
  ConfirmDialog,
  DetailEditActions,
  DetailSideCard,
  DetailSideCardRow,
  NotInSelectionFallback,
  ScopedLink,
  showApiErrorToast,
  showSuccessToast,
  useScopedRouter,
  useShowCompanyColumn,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { EntitySelect } from "@/shared/ui/entity-select";
import { Form } from "@/shared/ui/components/form";
import { DetailPageSection } from "@/shared/ui/detail";
import { DetailPageHeader } from "@/shared/ui/detail-page-header";
import { DetailSkeleton } from "@/shared/ui/detail-shell";
import { IconAlertTriangle, IconDotsVertical } from "@/shared/ui/icons";

import { useInsurancePolicyQuery, usePolicyMutations } from "../../hooks/use-policies";
import {
  fmcsaCancellationText,
  INSURANCE_POLICIES_HREF,
  POLICY_BASIS_LABEL,
  policyHref,
  policyTermText,
  policyTitle,
  printedInsurerName,
} from "../../lib/policies";
import { policyActions } from "../../lib/policy-actions";
import { policyFormToUpdate, policyToEditForm } from "../../lib/policies-form";
import { PolicyInForcePill, PolicyStatusPill } from "./policies-columns";
import {
  PolicyCancellationDialog,
  PolicyCancellationSection,
  PolicyRenewalSection,
  PolicyRenewDialog,
  PolicyReportingDialog,
  PolicyReportingSummary,
  PolicyWithdrawCancellationDialog,
} from "./lifecycle";
import { PolicyCoveragesSection } from "./policy-coverages-section";
import { PolicyFormFields } from "./policy-form-fields";
import { AddVendorDialog } from "./policy-vendor-field";

const dash = "—";

/** A prefilled policy has no insurer vendor: ask a person to pick one right here. */
function PickInsurerPrompt({ policy }: { policy: PolicyRead }) {
  const { update } = usePolicyMutations();
  const canAddVendor = useCan(PERMISSIONS.VENDOR_CREATE);
  const [vendorUuid, setVendorUuid] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  const save = () => {
    if (!vendorUuid) return;
    update.mutate(
      {
        uuid: policy.uuid,
        // The name read off the document stays; it is what the policy prints.
        body: { insurer_vendor_uuid: vendorUuid, insurer_name: policy.insurer_name },
      },
      {
        onSuccess: () => showSuccessToast("Insurer saved"),
        onError: (error) => showApiErrorToast(error, "Couldn't save the insurer."),
      },
    );
  };

  return (
    <div className="flex flex-col gap-2 bg-surface px-4 py-3">
      <div className="flex items-start gap-2">
        <IconAlertTriangle
          className="mt-0.5 size-4 shrink-0 text-accent-orange"
          aria-hidden="true"
        />
        <p className="text-sm/5 text-label">
          This policy was filled in automatically as &ldquo;{policy.insurer_name}&rdquo;. Pick the
          insurer from your vendors to finish it.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <div className="w-full max-w-[320px]">
          <EntitySelect
            entityType="vendor"
            value={vendorUuid}
            onChange={setVendorUuid}
            placeholder="Pick the insurer"
          />
        </div>
        <Button
          type="button"
          className="h-9 rounded-[10px]"
          disabled={!vendorUuid || update.isPending}
          onClick={save}
        >
          Save insurer
        </Button>
        {canAddVendor ? (
          <Button
            type="button"
            variant="outline"
            className="h-9 rounded-[10px]"
            onClick={() => setAdding(true)}
          >
            Add a vendor
          </Button>
        ) : null}
      </div>
      {canAddVendor ? (
        <AddVendorDialog
          open={adding}
          onOpenChange={setAdding}
          title="Add an insurer"
          onAdded={setVendorUuid}
        />
      ) : null}
    </div>
  );
}

function PolicyDetailsCard({ policy }: { policy: PolicyRead }) {
  const showCompany = useShowCompanyColumn();
  const printed = printedInsurerName(policy);
  return (
    <DetailSideCard title="Details">
      {showCompany ? (
        <DetailSideCardRow label="Company">
          <CompanyBadge company={policy.company} />
        </DetailSideCardRow>
      ) : null}
      <DetailSideCardRow label="Insurer">
        {policy.insurer?.name ?? "Not picked yet"}
      </DetailSideCardRow>
      {printed && policy.insurer ? (
        <DetailSideCardRow label="As printed">{printed}</DetailSideCardRow>
      ) : null}
      <DetailSideCardRow label="Agent or broker">{policy.agent?.name ?? dash}</DetailSideCardRow>
      <DetailSideCardRow label="Policy number">{policy.policy_number ?? dash}</DetailSideCardRow>
      <DetailSideCardRow label="NAIC number">{policy.naic_number ?? dash}</DetailSideCardRow>
      <DetailSideCardRow label="Term">{policyTermText(policy) ?? dash}</DetailSideCardRow>
      <DetailSideCardRow label="How units are covered">
        {policy.basis ? (POLICY_BASIS_LABEL[policy.basis] ?? policy.basis) : dash}
      </DetailSideCardRow>
      <DetailSideCardRow label="Days to report a new unit">
        {policy.newly_acquired_days}
        {policy.newly_acquired_confirmed_at
          ? ` (checked ${formatDate(policy.newly_acquired_confirmed_at)})`
          : " (not checked yet)"}
      </DetailSideCardRow>
      <DetailSideCardRow label="A late new unit">
        {policy.new_unit_block ? "Blocks dispatch" : "Only warns"}
      </DetailSideCardRow>
      <DetailSideCardRow label="Who hears about units">
        {[policy.notice_contact_name, policy.notice_contact_email].filter(Boolean).join(" · ") ||
          dash}
      </DetailSideCardRow>
      {policy.replaces_uuid ? (
        <DetailSideCardRow label="Previous term">
          <ScopedLink className="underline" href={policyHref(policy.replaces_uuid)}>
            Open
          </ScopedLink>
        </DetailSideCardRow>
      ) : null}
      {policy.replaced_by_uuid ? (
        <DetailSideCardRow label="Next term">
          <ScopedLink className="underline" href={policyHref(policy.replaced_by_uuid)}>
            Open
          </ScopedLink>
        </DetailSideCardRow>
      ) : null}
      <DetailSideCardRow label="Updated">{formatDateTime(policy.updated_at)}</DetailSideCardRow>
      {policy.notes ? (
        <p className="pt-2 text-sm/5 whitespace-pre-wrap text-label-secondary">{policy.notes}</p>
      ) : null}
    </DetailSideCard>
  );
}

type LifecycleDialog = "reporting" | "cancellation" | "withdraw" | "renew" | null;

function PolicyDetail({ policy, backHref }: { policy: PolicyRead; backHref: string }) {
  const router = useScopedRouter();
  const canManage = useCan(PERMISSIONS.FLEET_INSURANCE_MANAGE);
  const { update, remove } = usePolicyMutations();
  const actions = policyActions(policy);
  const canEdit = canManage && actions.canEdit;

  const [isEditing, setIsEditing] = useState(false);
  const [dialog, setDialog] = useState<LifecycleDialog>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const form = useForm<InsurancePolicyEditFormValues>({
    resolver: zodResolver(
      insurancePolicyEditFormSchema,
    ) as unknown as Resolver<InsurancePolicyEditFormValues>,
    defaultValues: policyToEditForm(policy),
  });

  const startEditing = () => {
    form.reset(policyToEditForm(policy));
    setIsEditing(true);
  };

  const onSubmit = (values: InsurancePolicyEditFormValues) => {
    update.mutate(
      { uuid: policy.uuid, body: policyFormToUpdate(values, policy) },
      {
        onSuccess: () => {
          showSuccessToast("Policy saved");
          setIsEditing(false);
        },
        onError: (error) => showApiErrorToast(error, "Couldn't save the policy."),
      },
    );
  };

  const confirmDelete = () => {
    remove.mutate(policy.uuid, {
      onSuccess: () => {
        showSuccessToast("Policy deleted");
        router.push(INSURANCE_POLICIES_HREF);
      },
      onError: (error) => showApiErrorToast(error, "Couldn't delete the policy."),
    });
  };

  const menu = canManage
    ? [
        actions.canEditReporting && { key: "reporting", label: "Reporting setup" },
        actions.canRecordCancellation && { key: "cancellation", label: "Record a cancellation" },
        actions.canWithdrawCancellation && { key: "withdraw", label: "Withdraw the cancellation" },
        actions.canRenew && { key: "renew", label: "Renew" },
      ].filter((item): item is { key: Exclude<LifecycleDialog, null>; label: string } =>
        Boolean(item),
      )
    : [];
  const canDelete = canManage && actions.canDelete;
  const fmcsa = fmcsaCancellationText(policy);
  const dialogProps = (name: LifecycleDialog) => ({
    policy,
    open: dialog === name,
    onOpenChange: (open: boolean) => setDialog(open ? name : null),
  });

  return (
    <>
      <DetailPageHeader
        title={policyTitle(policy)}
        backHref={backHref}
        statusSlot={
          <>
            <PolicyStatusPill status={policy.status} />
            <PolicyInForcePill inForce={policy.in_force} />
          </>
        }
      >
        <DetailEditActions
          isEditing={isEditing}
          onStartEdit={canEdit ? startEditing : undefined}
          onCancel={() => setIsEditing(false)}
          onSave={() => void form.handleSubmit(onSubmit)()}
          isSaving={update.isPending}
          editLabel="Edit policy"
        />
        {menu.length > 0 || canDelete ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="size-9 p-0" aria-label="More policy actions">
                <IconDotsVertical className="size-4" aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {menu.map((item) => (
                <DropdownMenuItem key={item.key} onSelect={() => setDialog(item.key)}>
                  {item.label}
                </DropdownMenuItem>
              ))}
              {canDelete ? (
                <>
                  {menu.length > 0 ? <DropdownMenuSeparator /> : null}
                  <DropdownMenuItem variant="destructive" onSelect={() => setDeleteOpen(true)}>
                    Delete
                  </DropdownMenuItem>
                </>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </DetailPageHeader>

      <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto bg-surface-secondary pt-1">
        {fmcsa ? (
          <div className="flex items-center gap-2 bg-surface px-4 py-3" role="status">
            <IconAlertTriangle className="size-4 shrink-0 text-accent-red" aria-hidden="true" />
            <p className="text-sm/5 font-medium text-accent-red">{fmcsa}</p>
          </div>
        ) : null}
        {!policy.insurer && canManage && !isEditing ? <PickInsurerPrompt policy={policy} /> : null}

        <div className="grid min-w-0 grid-cols-1 items-start gap-1 lg:grid-cols-[minmax(0,1fr)_380px]">
          <div className="flex min-w-0 flex-col gap-1">
            {isEditing ? (
              <DetailPageSection title="Policy" className="h-auto">
                <Form {...form}>
                  <form
                    onSubmit={(event) => {
                      event.preventDefault();
                      void form.handleSubmit(onSubmit)(event);
                    }}
                    className="flex max-w-[720px] flex-col gap-1.5"
                  >
                    <PolicyFormFields
                      control={form.control}
                      setValue={form.setValue}
                      policy={policy}
                      companyUuid={policy.company?.uuid ?? null}
                      disabled={update.isPending}
                    />
                  </form>
                </Form>
              </DetailPageSection>
            ) : null}
            <PolicyCoveragesSection policy={policy} canEdit={canEdit} />
            <PolicyCancellationSection policy={policy} />
            <PolicyReportingSummary policy={policy} />
            <PolicyRenewalSection policy={policy} />
          </div>
          {isEditing ? null : (
            <div className="flex min-w-0 flex-col gap-1">
              <PolicyDetailsCard policy={policy} />
            </div>
          )}
        </div>
      </div>

      {canManage ? (
        <>
          <PolicyReportingDialog {...dialogProps("reporting")} />
          <PolicyCancellationDialog {...dialogProps("cancellation")} />
          <PolicyWithdrawCancellationDialog {...dialogProps("withdraw")} />
          <PolicyRenewDialog
            {...dialogProps("renew")}
            onRenewed={(newPolicyUuid) => router.push(policyHref(newPolicyUuid))}
          />
        </>
      ) : null}
      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this policy?"
        description={`${policyTitle(policy)} and its coverages are removed.`}
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        isPending={remove.isPending}
        onConfirm={confirmDelete}
      />
    </>
  );
}

/** Fleet › Insurance › one policy (handoff 17 §1). */
export function PolicyDetailPage({
  policyUuid,
  backHref = INSURANCE_POLICIES_HREF,
}: {
  policyUuid: string;
  backHref?: string;
}) {
  const { data: policy, isLoading, isError, error, refetch } = useInsurancePolicyQuery(policyUuid);
  useBreadcrumbLabel(policyUuid, policy ? policyTitle(policy) : null);

  return (
    <div className="-mx-4 -my-4 flex min-h-0 flex-1 flex-col md:-mx-6 lg:-mx-8 lg:-my-6">
      {policy ? (
        <PolicyDetail key={policy.uuid} policy={policy} backHref={backHref} />
      ) : isError && isNotFoundError(error) ? (
        <NotInSelectionFallback onRetry={() => void refetch()} backHref={backHref} />
      ) : (
        <>
          <DetailPageHeader title="Policy" backHref={backHref} />
          {isError ? (
            <div className="flex h-64 items-center justify-center text-label-secondary">
              Couldn&apos;t load the policy.
            </div>
          ) : isLoading ? (
            <div className="p-4">
              <DetailSkeleton rows={8} />
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
