"use client";

import { showErrorToast } from "@/shared/ui/toast-helpers";

import * as React from "react";
import { ArrowLeft, Loader2, Mail, RefreshCw } from "lucide-react";

import { Button } from "@/shared/ui/components/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/shared/ui/components/dialog";
import { EmailConnect, EmailExpiredGrant, useEmailGrantsListQuery } from "@/features/email";
import { isGrantStale } from "@/entities/email";
import {
  useResendArBatchLoadsMutation,
  useResendArBatchLoadsViaEmailMutation,
} from "@/features/accounting/ar";
import { getApiErrorMessage } from "@/shared/lib/errors";
import { cn } from "@/shared/lib/cn";
import { MethodChoiceCard } from "@/shared/ui";

import { ArPostViaEmailComposeForm } from "./ar-post-via-email-compose-form";

export interface ArResendInvoicesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Batch the failed lines belong to. */
  batchUuid: string | null;
  /** From the batch's `company_factor` — scopes the recipient suggestions. */
  factorUuid: string | null;
  /**
   * Load uuids of the undelivered lines in the selection. Both methods send
   * exactly these, and the email preview is rendered for exactly these, so the
   * figures in the message can't disagree with what is attached.
   */
  loadUuids: string[];
  /** A resend was dispatched — host closes the dialog and drops its selection. */
  onResendStarted: () => void;
}

type Step = "menu" | "email";

/**
 * What "Resend" opens on a `delivery_failed` batch.
 *
 * Two ways to recover the lines that didn't land: re-run the batch's own
 * transport (`POST .../loads/resend`), or compose a fresh email carrying just
 * those invoices (`POST .../loads/resend-via-email`). Email is the reason this
 * dialog exists — a recovery message usually deserves different text than the
 * original send, and until the line-scoped endpoint shipped the only way to
 * email was to re-post the whole batch, re-sending invoices that already
 * arrived. Deliberately the same two-card menu as `ArSendToPostingDialog`, so
 * the choice reads the same on both sides of a failed delivery.
 */
export function ArResendInvoicesDialog({
  open,
  onOpenChange,
  batchUuid,
  factorUuid,
  loadUuids,
  onResendStarted,
}: ArResendInvoicesDialogProps) {
  const [step, setStep] = React.useState<Step>("menu");
  const { mutateAsync: resendViaTransport, isPending: isTransportPending } =
    useResendArBatchLoadsMutation();
  const { mutateAsync: resendViaEmail, isPending: isEmailPending } =
    useResendArBatchLoadsViaEmailMutation();

  const grantsQuery = useEmailGrantsListQuery({ enabled: open });

  React.useEffect(() => {
    if (!open) setStep("menu");
  }, [open]);

  const activeGrants = React.useMemo(
    () => grantsQuery.data?.grants.filter((g) => !isGrantStale(g)) ?? [],
    [grantsQuery.data?.grants],
  );

  const invoiceLabel = `${loadUuids.length} invoice${loadUuids.length === 1 ? "" : "s"}`;
  const busy = isTransportPending || isEmailPending;

  const handleTransportClick = async () => {
    if (!batchUuid || !loadUuids.length) return;
    try {
      await resendViaTransport({ batchUuid, data: { load_uuids: loadUuids } });
      onResendStarted();
    } catch (error) {
      showErrorToast(getApiErrorMessage(error, "Failed to resend invoices"));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="gap-0 overflow-hidden p-0 sm:max-w-2xl"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <DialogHeader
          className={cn(
            "flex flex-row items-center gap-2 border-b px-5 py-3 text-left",
            step === "email" && "justify-start",
          )}
        >
          {step === "email" ? (
            <>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-8 w-8 shrink-0"
                aria-label="Back"
                onClick={() => setStep("menu")}
                disabled={busy}
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <DialogTitle className="text-base font-semibold">Email</DialogTitle>
            </>
          ) : (
            <DialogTitle className="text-base font-semibold">Resend invoices</DialogTitle>
          )}
        </DialogHeader>

        {step === "menu" ? (
          <div className="p-5">
            <p className="mb-4 text-sm text-muted-foreground">
              Choose how to resend the {invoiceLabel} that didn&apos;t reach the factor.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
              <div className="flex min-w-0 flex-1">
                <MethodChoiceCard
                  className="w-full"
                  title="Email"
                  sublabel="Mailbox"
                  description={`Compose an email carrying just the ${invoiceLabel}.`}
                  icon={Mail}
                  disabled={busy}
                  onClick={() => setStep("email")}
                />
              </div>
              <div className="flex min-w-0 flex-1">
                <MethodChoiceCard
                  className="w-full"
                  title="Transport"
                  sublabel="Same route as the batch"
                  description={`Deliver the ${invoiceLabel} again through the route this batch was posted with.`}
                  icon={RefreshCw}
                  disabled={busy}
                  pending={isTransportPending}
                  onClick={() => void handleTransportClick()}
                />
              </div>
            </div>
          </div>
        ) : null}

        {step === "email" ? (
          <div className="max-h-[min(80vh,560px)] overflow-y-auto px-5 pb-5 pt-3">
            {grantsQuery.isLoading ? (
              <div className="flex justify-center py-10">
                <Loader2
                  className="h-6 w-6 animate-spin text-muted-foreground"
                  aria-label="Loading"
                />
              </div>
            ) : grantsQuery.isError ? (
              <div className="space-y-3 py-4 text-center">
                <p className="text-sm text-destructive">Could not verify email connection.</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => void grantsQuery.refetch()}
                >
                  Retry
                </Button>
              </div>
            ) : !grantsQuery.data?.hasAnyGrant ? (
              <EmailConnect compact />
            ) : !grantsQuery.data.hasActiveGrant ? (
              <EmailExpiredGrant
                grantUuid={grantsQuery.data.fallbackGrant?.uuid}
                authenticatedEmail={grantsQuery.data.fallbackGrant?.authenticated_email}
                provider={grantsQuery.data.fallbackGrant?.provider}
                onClose={() => setStep("menu")}
              />
            ) : activeGrants.length > 0 && batchUuid ? (
              <ArPostViaEmailComposeForm
                batchUuid={batchUuid}
                factorUuid={factorUuid}
                activeGrants={activeGrants}
                loadUuids={loadUuids}
                onSend={(body) =>
                  resendViaEmail({ batchUuid, data: { ...body, load_uuids: loadUuids } })
                }
                isPending={isEmailPending}
                successMessage="Email sent — resending started"
                errorMessage="Failed to resend invoices by email"
                onSent={onResendStarted}
                onCancel={() => setStep("menu")}
              />
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No batch selected. Close this dialog and start the resend from the batch&apos;s
                failed lines.
              </p>
            )}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
