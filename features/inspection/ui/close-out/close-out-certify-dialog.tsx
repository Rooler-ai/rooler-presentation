"use client";

import { useEffect, useMemo, useRef } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { useMe } from "@/entities/user";
import type { CloseOutRead, RepairSignerRead } from "@/shared/api/generated/models";
import { formatDate, formatDateTime } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { inspectionCertifyFormSchema, type InspectionCertifyFormValues } from "@/shared/schemas";
import {
  EditSelectField,
  EditTextField,
  FormModal,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Spinner } from "@/shared/ui/components/spinner";

import { useCertifyRepairsMutation, useRepairSignersQuery } from "../../hooks";
import { CloseOutCertifyDefects } from "./close-out-certify-defects";

const FORM_ID = "inspection-certify-repairs-form";

const EMPTY_FORM: InspectionCertifyFormValues = {
  signer_user_uuid: "",
  signer_title: "",
  certify: false,
};

const signerLabel = (signer: RepairSignerRead, meUuid: string | undefined) => {
  const name = signer.full_name?.trim() || signer.email || "Unnamed user";
  return signer.uuid === meUuid ? `${name} (you)` : name;
};

/**
 * Sign the repairs of a roadside inspection (§36, 49 CFR 396.9(d)): what is
 * being certified, the repaired vehicle defects, who signs (the users holding
 * `inspection:certify_repairs` — the current user by default when they may)
 * and their title (prefilled from the title they signed with last), and the
 * certify tick. Signing renders the signed report and files it in the truck's
 * documents; every failure (403 signer, 409 already signed / not repaired,
 * 422, 502 report) is the server's sentence in a toast, the dialog staying open.
 */
export function CloseOutCertifyDialog({
  inspectionUuid,
  closeOut,
  open,
  onOpenChange,
}: {
  inspectionUuid: string;
  closeOut: CloseOutRead;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const canCertify = useCan(PERMISSIONS.INSPECTION_CERTIFY_REPAIRS);
  const { user } = useMe();
  const signersQuery = useRepairSignersQuery(open);
  const certify = useCertifyRepairsMutation(inspectionUuid);
  const signers = useMemo(() => signersQuery.data ?? [], [signersQuery.data]);

  const form = useForm<InspectionCertifyFormValues>({
    resolver: zodResolver(
      inspectionCertifyFormSchema,
    ) as unknown as Resolver<InspectionCertifyFormValues>,
    defaultValues: EMPTY_FORM,
  });

  // Each opening starts fresh, once the signer list is in: the current user
  // signs by default when they're on it, with the title they used last.
  const initialized = useRef(false);
  /** The Title was typed by hand — picking a signer without a last title keeps it. */
  const titleTyped = useRef(false);
  useEffect(() => {
    if (!open) {
      initialized.current = false;
      return;
    }
    if (initialized.current || !signersQuery.isSuccess) return;
    initialized.current = true;
    titleTyped.current = false;
    const me = signers.find((signer) => signer.uuid === user?.uuid);
    form.reset({
      ...EMPTY_FORM,
      signer_user_uuid: me?.uuid ?? "",
      signer_title: me?.last_title ?? "",
    });
  }, [open, signersQuery.isSuccess, signers, user?.uuid, form]);

  // Picking a signer brings their last title along; one without a last title
  // clears the previous signer's — unless the title was typed by hand.
  useEffect(() => {
    const subscription = form.watch((values, { name, type }) => {
      if (name === "signer_title") {
        // `type` is "change" only for the user's own input, never for `setValue`.
        if (type === "change") titleTyped.current = true;
        return;
      }
      if (name !== "signer_user_uuid") return;
      const picked = signers.find((signer) => signer.uuid === values.signer_user_uuid);
      const options = { shouldValidate: form.formState.isSubmitted };
      if (picked?.last_title) {
        titleTyped.current = false;
        form.setValue("signer_title", picked.last_title, options);
      } else if (!titleTyped.current) {
        form.setValue("signer_title", "", options);
      }
    });
    return () => subscription.unsubscribe();
  }, [form, signers]);

  const signerOptions = useMemo(
    () => signers.map((signer) => ({ value: signer.uuid, label: signerLabel(signer, user?.uuid) })),
    [signers, user?.uuid],
  );

  const vehicleViolations = (closeOut.violations ?? []).filter(
    (violation) => violation.needs_repair !== false && violation.unit_slot !== "driver",
  );
  const unrepaired = vehicleViolations.filter((violation) => !violation.repaired_on).length;
  const alreadySigned = Boolean(closeOut.certification?.certified_at);
  const late = Boolean(closeOut.overdue) || (closeOut.days_left ?? 0) < 0;
  const noSigners = signersQuery.isSuccess && signers.length === 0;

  const reportLabel = closeOut.report_number ? ` ${closeOut.report_number}` : "";
  const dateLabel = closeOut.inspection_date ? ` on ${formatDate(closeOut.inspection_date)}` : "";

  const canSubmit =
    canCertify &&
    !alreadySigned &&
    unrepaired === 0 &&
    vehicleViolations.length > 0 &&
    signersQuery.isSuccess &&
    !noSigners &&
    !certify.isPending;

  const onSubmit = (values: InspectionCertifyFormValues) => {
    certify.mutate(
      {
        signer_user_uuid: values.signer_user_uuid,
        signer_title: values.signer_title,
        certify: true,
      },
      {
        onSuccess: () => {
          showSuccessToast(
            "Repairs signed. The signed report is filed in the truck's documents for 12 months.",
          );
          onOpenChange(false);
        },
        onError: (error) => showApiErrorToast(error, "Couldn't sign the repairs."),
      },
    );
  };

  const footer = (
    <>
      <Button
        type="button"
        variant="outline"
        className="h-9 rounded-[10px]"
        onClick={() => onOpenChange(false)}
        disabled={certify.isPending}
      >
        {alreadySigned ? "Close" : "Cancel"}
      </Button>
      {alreadySigned ? null : (
        <Button type="submit" form={FORM_ID} className="h-9 rounded-[10px]" disabled={!canSubmit}>
          {certify.isPending ? <Spinner className="size-4" /> : null}
          {late ? "Sign late" : "Sign the report"}
        </Button>
      )}
    </>
  );

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!certify.isPending) onOpenChange(next);
      }}
      title="Sign the repairs"
      size="md"
      footer={footer}
      keepOnOutsidePress
    >
      <div className="flex flex-col gap-4">
        <section aria-labelledby="certify-statement" className="flex flex-col gap-1.5">
          <h3 id="certify-statement" className="text-sm/5 font-semibold text-label">
            What you&apos;re signing
          </h3>
          <p className="rounded-2xl border border-line bg-surface-secondary p-3 text-sm/5 font-medium text-label">
            I certify that the defects found in roadside inspection{reportLabel}
            {dateLabel} have been repaired.
          </p>
          <p className="text-sm/5 font-medium text-label-tertiary">
            49 CFR 396.9(d): a company official certifies, within 15 days of the inspection, that
            every violation on the report was corrected, and keeps the signed report for 12 months.
          </p>
          {late ? (
            <p role="status" className="text-sm/5 font-semibold text-accent-red">
              Overdue: the deadline was{" "}
              {closeOut.certify_by
                ? formatDate(closeOut.certify_by)
                : "15 days after the inspection"}
              . The signature will be recorded as late.
            </p>
          ) : closeOut.certify_by ? (
            <p className="text-sm/5 font-medium text-label-secondary">
              Sign by {formatDate(closeOut.certify_by)}
              {typeof closeOut.days_left === "number"
                ? closeOut.days_left <= 0
                  ? " · due today"
                  : ` · ${closeOut.days_left === 1 ? "1 day" : `${closeOut.days_left} days`} left`
                : ""}
              .
            </p>
          ) : null}
        </section>

        <section aria-labelledby="certify-defects" className="flex flex-col gap-1.5">
          <h3 id="certify-defects" className="text-sm/5 font-semibold text-label">
            Repaired defects
          </h3>
          <CloseOutCertifyDefects violations={vehicleViolations} />
          {unrepaired > 0 ? (
            <p role="status" className="text-sm/5 font-semibold text-accent-red">
              Every violation must be repaired first —{" "}
              {unrepaired === 1 ? "1 still needs" : `${unrepaired} still need`} a repair.
            </p>
          ) : null}
        </section>

        {alreadySigned ? (
          <p className="text-sm/5 font-medium text-label-secondary">
            Already signed
            {closeOut.certification?.signer_name ? ` by ${closeOut.certification.signer_name}` : ""}
            {closeOut.certification?.signer_title
              ? `, ${closeOut.certification.signer_title}`
              : ""}{" "}
            on {formatDateTime(closeOut.certification?.certified_at)}.
          </p>
        ) : !canCertify ? (
          <p className="text-sm/5 font-medium text-label-tertiary">
            You can&apos;t sign repairs. Signing needs the certify repairs permission
            (inspection:certify_repairs) — ask an admin to add it to your role.
          </p>
        ) : signersQuery.isLoading ? (
          <div className="flex flex-col gap-1.5">
            <Skeleton className="h-[50px] w-full rounded-xl" />
            <Skeleton className="h-[50px] w-full rounded-xl" />
          </div>
        ) : signersQuery.isError ? (
          <p role="alert" className="text-sm/5 font-medium text-accent-red">
            Couldn&apos;t load who can sign. Close this and try again.
          </p>
        ) : noSigners ? (
          <p role="status" className="text-sm/5 font-medium text-label-secondary">
            Nobody can sign repairs yet. Who can sign is set by the certify repairs permission
            (inspection:certify_repairs) — add it to a role in the company&apos;s roles settings,
            then come back.
          </p>
        ) : (
          <Form {...form}>
            <form
              id={FORM_ID}
              onSubmit={form.handleSubmit(onSubmit)}
              className="flex flex-col gap-1.5"
              noValidate
            >
              <EditSelectField
                control={form.control}
                name="signer_user_uuid"
                label="Signed by"
                options={signerOptions}
                required
                disabled={certify.isPending}
              />
              <EditTextField
                control={form.control}
                name="signer_title"
                label="Title"
                placeholder="e.g. Safety manager"
                required
                disabled={certify.isPending}
              />
              <FormField
                control={form.control}
                name="certify"
                render={({ field }) => (
                  <FormItem className="mt-1.5 flex flex-col gap-1">
                    <div className="flex items-start gap-2.5">
                      <FormControl>
                        <Checkbox
                          checked={field.value}
                          onCheckedChange={(checked) => field.onChange(checked === true)}
                          disabled={certify.isPending}
                          className="mt-0.5"
                        />
                      </FormControl>
                      <FormLabel className="block text-sm/5 font-medium text-label">
                        I certify that every defect listed above has been repaired.
                        <span className="text-accent-red"> *</span>
                      </FormLabel>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </form>
          </Form>
        )}
      </div>
    </FormModal>
  );
}
