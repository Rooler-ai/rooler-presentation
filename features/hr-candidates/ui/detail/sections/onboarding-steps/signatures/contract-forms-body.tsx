"use client";

import { useState, type ComponentType, type ReactNode } from "react";

import type { FirstDayFormRead, HiringSignaturePackageRead } from "@/shared/api/generated/models";
import { logger } from "@/shared/lib";
import { cn } from "@/shared/lib/cn";
import { formatDate } from "@/shared/lib/format";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  ConfirmDialog,
  copyToClipboardWithToast,
  GridTable,
  gridTableHeadCellClass,
  OutlineStatusBadge,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";
import {
  IconBell,
  IconCopy06,
  IconDownload01,
  IconEdit02,
  IconMail02,
  IconRefreshCw,
  IconSend01,
} from "@/shared/ui/icons";

import { useCandidateHiringCaseQuery } from "../../../../../hooks/use-candidate-hiring-case-query";
import {
  downloadSignedCopies,
  fetchDriverSigningLink,
  openCountersignLink,
  useCandidateSignatureMutations,
  useCandidateSignaturesQuery,
  useSignatureTemplatesQuery,
} from "../../../../../hooks/use-candidate-signatures";
import {
  chooseContractTemplate,
  packageActions,
  packageStatusTone,
  packageSummary,
  pickContractPackage,
  signerStatusTone,
  templateNeedsCarrier,
} from "../../../../../lib/signature-package";
import { StepActionButton } from "../events/step-action-button";
import { StepBodyBlock, StepBodyDivider } from "../step-body-parts";
import { StepReasonDialog } from "../step-reason-dialog";
import { SendPackageDialog } from "./send-package-dialog";

/** 44px body cells, as the step bodies' tables draw them (Figma 5402:98712). */
const CELL_CLASS = "h-11 px-4 text-sm/5 font-medium text-label";

type Icon = ComponentType<{ className?: string; "aria-hidden"?: boolean | "true" }>;

/** One action of the row: the first shown is the primary button. */
interface Action {
  key: string;
  label: string;
  icon?: Icon;
  className?: string;
  /** Off on its own (the shared busy flag still applies). */
  disabled?: boolean;
  onClick: () => void;
}

/** A document's driver / carrier cell: the signer's status in its colour. */
const SignerCell = ({ status }: { status: string | null | undefined }) => {
  if (!status) return <span className="text-label-tertiary">—</span>;
  const tone = signerStatusTone(status);
  return <span className={tone.className}>{tone.label}</span>;
};

/** The package's documents: what each one is and where each signer stands. */
const DocumentsTable = ({ pkg }: { pkg: HiringSignaturePackageRead }) => (
  <GridTable minWidth="min-w-120" className="rounded-[14px] bg-surface">
    <TableHeader className="bg-surface-secondary">
      <TableRow>
        {["Document", "Driver", "Carrier"].map((label, index) => (
          <TableHead
            key={label}
            className={cn(gridTableHeadCellClass, index === 0 ? "w-1/2" : "w-1/4")}
          >
            {label}
          </TableHead>
        ))}
      </TableRow>
    </TableHeader>
    <TableBody>
      {(pkg.documents ?? []).map((doc) => (
        <TableRow key={doc.uuid}>
          <TableCell className={CELL_CLASS}>
            {doc.name}
            {doc.rule_code ? <span className="text-label-tertiary"> · {doc.rule_code}</span> : null}
          </TableCell>
          <TableCell className={CELL_CLASS}>
            <SignerCell status={doc.driver_status} />
          </TableCell>
          <TableCell className={CELL_CLASS}>
            <SignerCell status={doc.needs_carrier ? doc.carrier_status : null} />
          </TableCell>
        </TableRow>
      ))}
    </TableBody>
  </GridTable>
);

/** The lines that need the recruiter's eye: declined, overdue, sent to an old email. */
const PackageFlags = ({ pkg }: { pkg: HiringSignaturePackageRead }) => {
  const lines: { key: string; text: string; className: string }[] = [];
  if (pkg.status === "declined") {
    lines.push({
      key: "declined",
      text: pkg.decline_reason
        ? `Declined ${formatDate(pkg.declined_at)}: ${pkg.decline_reason}`
        : `Declined ${formatDate(pkg.declined_at)}`,
      className: "text-accent-red",
    });
  }
  if (pkg.overdue) {
    lines.push({
      key: "overdue",
      text: "Waiting on the driver for more than 2 days.",
      className: "text-accent-orange",
    });
  }
  if (pkg.old_email_flag) {
    lines.push({
      key: "old-email",
      text: `The driver's email changed since this went to ${pkg.sent_to_email ?? "them"}.`,
      className: "text-accent-orange",
    });
  }
  if (lines.length === 0) return null;
  return (
    <div className="flex flex-col">
      {lines.map((line) => (
        <p key={line.key} className={cn("text-sm/5 font-medium", line.className)}>
          {line.text}
        </p>
      ))}
    </div>
  );
};

/** "First-day form · Scheduled for Oct 26, 2026" — sent by a daily job on the start date. */
const FirstDayLine = ({ form }: { form: FirstDayFormRead }) => (
  <p className="text-sm/5 font-medium text-label-tertiary">
    {form.template_name ?? "First-day form"} ·{" "}
    {form.status === "scheduled"
      ? form.send_on
        ? `Goes out on the start date, ${formatDate(form.send_on)}`
        : "Goes out on the start date"
      : packageStatusTone(form.status).label}
  </p>
);

const zipName = (pkg: HiringSignaturePackageRead) =>
  `${(pkg.title ?? "signed-copies").replace(/[^\w\s.-]+/g, "").trim() || "signed-copies"}.zip`;

/**
 * Expanded "Contract and forms" row (docs/guides/hr/07-signatures.md): the
 * newest contract package — its status, signatures n / total, each document's
 * driver / carrier status, the declined / overdue / old-email lines and the
 * first-day form — then the actions its status allows. Sending a template
 * with the lease asks first who countersigns it for the carrier. No Figma frame draws
 * this body (5402:98566 is the CDL identity check under a pasted header), so
 * it follows that frame's language: heading block, table, dashed rule, button
 * row.
 */
export const ContractFormsBody = ({
  candidateUuid,
  readOnly,
}: {
  candidateUuid: string;
  readOnly: boolean;
}) => {
  const canRead = useCan(PERMISSIONS.SIGNATURE_READ);
  const canSend = useCan(PERMISSIONS.SIGNATURE_SEND);
  const canCountersign = useCan(PERMISSIONS.SIGNATURE_COUNTERSIGN);
  const query = useCandidateSignaturesQuery(candidateUuid);
  const { send, remind, resend, voidPackage } = useCandidateSignatureMutations(candidateUuid);
  const [dialog, setDialog] = useState<"send" | "void" | "new-email" | "fix" | null>(null);
  const [linkBusy, setLinkBusy] = useState(false);

  // The template Send will use — read only while Send is offered — tells
  // whether the lease is in it, and so whether a countersigner is picked.
  const sendOffered =
    !readOnly &&
    canSend &&
    query.isSuccess &&
    packageActions(pickContractPackage(query.data.packages)).send;
  const positionType = useCandidateHiringCaseQuery(candidateUuid).data?.position_type;
  const templates = useSignatureTemplatesQuery(positionType, sendOffered);
  const sendTemplate = templates.data ? chooseContractTemplate(templates.data, positionType) : null;
  const needsCountersigner = sendTemplate !== null && templateNeedsCarrier(sendTemplate);

  if (!canRead) {
    return (
      <StepBodyBlock>
        <p className="text-sm/5 font-medium text-label-tertiary">
          You don&apos;t have access to signature packages.
        </p>
      </StepBodyBlock>
    );
  }
  if (query.isPending) {
    return (
      <StepBodyBlock>
        <p className="text-sm/5 font-medium text-label-tertiary">Loading the package…</p>
      </StepBodyBlock>
    );
  }
  if (query.isError) {
    return (
      <StepBodyBlock>
        <p className="text-sm/5 font-medium text-label-tertiary">
          The signature package couldn&apos;t be loaded.
        </p>
      </StepBodyBlock>
    );
  }

  const pkg = pickContractPackage(query.data.packages);
  const allowed = packageActions(pkg);
  const firstDay = query.data.first_day_form;
  const busy =
    send.isPending || remind.isPending || resend.isPending || voidPackage.isPending || linkBusy;

  const sendPackage = (variables: { countersignerUserUuid?: string }) =>
    send.mutate(variables, {
      onSuccess: () => {
        setDialog(null);
        showSuccessToast("Contract package sent to the driver.");
      },
      onError: (error) => showApiErrorToast(error, "Couldn't send the package."),
    });

  const run = async (task: () => Promise<void>, fallback: string) => {
    setLinkBusy(true);
    try {
      await task();
    } catch (error) {
      logger.captureException(error, { source: "hr-candidates/contract-forms" });
      showApiErrorToast(error, fallback);
    } finally {
      setLinkBusy(false);
    }
  };

  const actions: Action[] = [];
  if (!readOnly) {
    if (canSend && allowed.send) {
      actions.push({
        key: "send",
        label: "Send a package",
        icon: IconSend01,
        // Wait for the template while it loads, so a lease isn't sent without
        // its countersigner; with no position or template, Send goes as is and
        // the backend's message says what to fix.
        disabled: templates.isLoading,
        onClick: () => (needsCountersigner ? setDialog("send") : sendPackage({})),
      });
    }
    if (pkg && canCountersign && allowed.countersign) {
      actions.push({
        key: "countersign",
        label: "Countersign the lease",
        icon: IconEdit02,
        onClick: () =>
          void run(
            () => openCountersignLink(pkg.uuid, pkg.company?.uuid),
            "Couldn't open the countersigning page.",
          ),
      });
    }
    if (pkg && canSend && allowed.fixAndResend) {
      actions.push({
        key: "fix",
        label: "Fix and resend",
        icon: IconRefreshCw,
        onClick: () => setDialog("fix"),
      });
    }
    if (pkg && canSend && allowed.remind) {
      actions.push({
        key: "remind",
        label: "Send a reminder",
        icon: IconBell,
        onClick: () =>
          remind.mutate(
            { packageUuid: pkg.uuid, companyUuid: pkg.company?.uuid },
            {
              onSuccess: (result) =>
                showSuccessToast(
                  result.delivery.length > 0
                    ? `Reminder sent — ${result.delivery.join(" · ")}`
                    : "Reminder sent.",
                ),
              onError: (error) => showApiErrorToast(error, "Couldn't send the reminder."),
            },
          ),
      });
    }
    if (pkg && canSend && allowed.resendToNewEmail) {
      actions.push({
        key: "new-email",
        label: "Resend to new email",
        icon: IconMail02,
        onClick: () => setDialog("new-email"),
      });
    }
    if (pkg && canSend && allowed.copyLink) {
      actions.push({
        key: "copy",
        label: "Copy signing link",
        icon: IconCopy06,
        onClick: () =>
          void run(async () => {
            const url = await fetchDriverSigningLink(pkg.uuid, pkg.company?.uuid);
            await copyToClipboardWithToast(url, "Signing link");
          }, "Couldn't get the signing link."),
      });
    }
  }
  // Signed copies are a read, so they stay on a hired / archived case.
  if (pkg && allowed.download) {
    actions.push({
      key: "download",
      label: "Download signed copies",
      icon: IconDownload01,
      onClick: () =>
        void run(
          () => downloadSignedCopies(pkg.uuid, zipName(pkg), pkg.company?.uuid),
          "Couldn't download the signed copies.",
        ),
    });
  }
  if (!readOnly && pkg && canSend && allowed.void) {
    actions.push({
      key: "void",
      label: "Void package",
      className: "text-accent-red",
      onClick: () => setDialog("void"),
    });
  }

  let body: ReactNode;
  if (pkg) {
    const tone = packageStatusTone(pkg.status);
    body = (
      <StepBodyBlock className="gap-1">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm/5 font-semibold text-label">
              {pkg.template_name ?? pkg.title ?? "Contract package"}
            </p>
            <OutlineStatusBadge label={tone.label} className={tone.className} />
          </div>
          <p className="text-sm/5 font-medium text-label-tertiary">
            {packageSummary(pkg, formatDate)}
          </p>
        </div>
        {(pkg.documents ?? []).length > 0 ? <DocumentsTable pkg={pkg} /> : null}
        <PackageFlags pkg={pkg} />
        {firstDay ? <FirstDayLine form={firstDay} /> : null}
      </StepBodyBlock>
    );
  } else {
    body = (
      <StepBodyBlock>
        <p className="text-sm/5 font-semibold text-label">No package sent yet</p>
        <p className="text-sm/5 font-medium text-label-tertiary">
          The package is picked from the driver&apos;s position — the W-4 for a company driver, the
          W-9 and the lease for an owner-operator.
        </p>
        {firstDay ? <FirstDayLine form={firstDay} /> : null}
      </StepBodyBlock>
    );
  }

  return (
    <>
      {body}
      {actions.length > 0 ? (
        <>
          <StepBodyDivider />
          <StepBodyBlock>
            <div className="flex flex-wrap items-start gap-2">
              {actions.map((action, index) => {
                const ActionIcon = action.icon;
                return (
                  <StepActionButton
                    key={action.key}
                    variant={index === 0 && action.key !== "void" ? "default" : "outline"}
                    className={action.className}
                    disabled={busy || action.disabled}
                    onClick={action.onClick}
                  >
                    {ActionIcon ? <ActionIcon aria-hidden="true" /> : null}
                    {action.label}
                  </StepActionButton>
                );
              })}
            </div>
          </StepBodyBlock>
        </>
      ) : null}

      <SendPackageDialog
        open={dialog === "send"}
        onOpenChange={(open) => setDialog(open ? "send" : null)}
        isPending={send.isPending}
        onConfirm={(countersignerUserUuid) => sendPackage({ countersignerUserUuid })}
      />

      {pkg ? (
        <>
          <StepReasonDialog
            open={dialog === "void"}
            onOpenChange={(open) => setDialog(open ? "void" : null)}
            title="Void package"
            description="The driver can no longer sign it. A voided package is final — send a new one to start over."
            label="Reason (optional)"
            maxLength={500}
            confirmLabel="Void package"
            isPending={voidPackage.isPending}
            onConfirm={(reason) =>
              voidPackage.mutate(
                {
                  packageUuid: pkg.uuid,
                  reason: reason || undefined,
                  companyUuid: pkg.company?.uuid,
                },
                {
                  onSuccess: () => {
                    setDialog(null);
                    showSuccessToast("Package voided.");
                  },
                  onError: (error) => showApiErrorToast(error, "Couldn't void the package."),
                },
              )
            }
          />
          <ConfirmDialog
            open={dialog === "new-email"}
            onOpenChange={(open) => setDialog(open ? "new-email" : null)}
            title="Resend to new email"
            description={`This package is voided and a new one goes to the driver's current email (it went to ${pkg.sent_to_email ?? "an old address"}).`}
            confirmLabel="Resend"
            isPending={resend.isPending}
            onConfirm={() =>
              resend.mutate(
                { packageUuid: pkg.uuid, body: {}, companyUuid: pkg.company?.uuid },
                {
                  onSuccess: (next) => {
                    setDialog(null);
                    showSuccessToast(`Package resent to ${next.sent_to_email ?? "the new email"}.`);
                  },
                  onError: (error) => showApiErrorToast(error, "Couldn't resend the package."),
                },
              )
            }
          />
          <ConfirmDialog
            open={dialog === "fix"}
            onOpenChange={(open) => setDialog(open ? "fix" : null)}
            title="Fix and resend"
            description="A new package goes out from the template as it is now — fix the lease in Settings › Signatures first. The declined one stays on the record."
            confirmLabel="Resend"
            isPending={resend.isPending}
            onConfirm={() =>
              resend.mutate(
                {
                  packageUuid: pkg.uuid,
                  body: { after_decline: true },
                  companyUuid: pkg.company?.uuid,
                },
                {
                  onSuccess: () => {
                    setDialog(null);
                    showSuccessToast("A new package went out to the driver.");
                  },
                  onError: (error) => showApiErrorToast(error, "Couldn't resend the package."),
                },
              )
            }
          />
        </>
      ) : null}
    </>
  );
};
