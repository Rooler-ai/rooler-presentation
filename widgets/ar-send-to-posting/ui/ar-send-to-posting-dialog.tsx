"use client";

import { showErrorToast } from "@/shared/ui/toast-helpers";

import * as React from "react";
import { ArrowLeft, Loader2, Mail, Plug } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/shared/ui/components/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/shared/ui/components/dialog";
import { EmailConnect, EmailExpiredGrant, useEmailGrantsListQuery } from "@/features/email";
import { isGrantStale } from "@/entities/email";
import { getApiErrorMessage } from "@/shared/lib/errors";
import { cn } from "@/shared/lib/cn";
import { MethodChoiceCard, ScopedLink } from "@/shared/ui";

import {
  useArPostViaEmailPosting,
  useArPostViaIntegrationPosting,
} from "../lib/ar-post-via-email-posting-context";
import { ArPostViaEmailComposeForm } from "./ar-post-via-email-compose-form";

export interface ArSendToPostingDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Pending AR batch UUID — required for post-via-email on the compose step and for Integration `/post`. */
  batchUuid: string | null;
  /**
   * The batch's company. The integrations settings page is per company, so the
   * "Connect Integration" link pins the selection to it; without it the link
   * inherits the page's selection (the single-company guard then asks).
   */
  companyUuid?: string | null;
  /** From batches list `company_factor.uuid` / `company_factor_uuid` — scopes factor email contacts. */
  factorUuid: string | null;
  /** From batches list `company_factor.is_connected` when the dialog was opened. */
  integrationConnected: boolean;
  /**
   * Batch left the pending interstitial and async posting has started (email or Integration);
   * parent should drive list/detail refetch sync the same way as after direct `/post`.
   */
  onPostingStarted: (batchUuid: string) => void;
}

type Step = "menu" | "email";

const INTEGRATION_NOT_CONNECTED_TOOLTIP = "Integration is not connected";

export function ArSendToPostingDialog({
  open,
  onOpenChange,
  batchUuid,
  companyUuid = null,
  factorUuid,
  integrationConnected,
  onPostingStarted,
}: ArSendToPostingDialogProps) {
  const [step, setStep] = React.useState<Step>("menu");
  const { mutateAsync: postArBatchViaEmail, isPending: isPostViaEmailPending } =
    useArPostViaEmailPosting();
  const {
    mutate: postArBatchDirect,
    isPending: isPostDirectPending,
    variables: postDirectBatchUuid,
  } = useArPostViaIntegrationPosting();
  const grantsQuery = useEmailGrantsListQuery({
    enabled: open,
  });

  React.useEffect(() => {
    if (!open) setStep("menu");
  }, [open]);

  const activeGrants = React.useMemo(
    () => grantsQuery.data?.grants.filter((g) => !isGrantStale(g)) ?? [],
    [grantsQuery.data?.grants],
  );

  const showCompose =
    step === "email" &&
    Boolean(batchUuid) &&
    activeGrants.length > 0 &&
    grantsQuery.data?.hasActiveGrant;

  const isWideDialog = step === "menu" || showCompose;

  const isMenuPostingPending = isPostViaEmailPending || isPostDirectPending;

  const isIntegrationDisabled = isMenuPostingPending || !integrationConnected;
  const showConnectIntegrationLink = !integrationConnected && !isMenuPostingPending;

  const handleIntegrationClick = () => {
    if (!integrationConnected) return;
    if (!batchUuid) {
      showErrorToast("No batch selected.");
      return;
    }
    postArBatchDirect(batchUuid, {
      onSuccess: () => {
        toast.success("Posting started");
        onPostingStarted(batchUuid);
      },
      onError: (error) => {
        showErrorToast(getApiErrorMessage(error, "Failed to send batch to posting"));
      },
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn("gap-0 overflow-hidden p-0", isWideDialog ? "sm:max-w-2xl" : "sm:max-w-md")}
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
                disabled={isMenuPostingPending}
              >
                <ArrowLeft className="h-4 w-4" />
              </Button>
              <DialogTitle className="text-base font-semibold">Email</DialogTitle>
            </>
          ) : (
            <DialogTitle className="text-base font-semibold">Send to Posting</DialogTitle>
          )}
        </DialogHeader>

        {step === "menu" ? (
          <div className="p-5">
            <p className="mb-4 text-sm text-muted-foreground">
              Choose how to send this batch to posting.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
              <div className="flex min-w-0 flex-1">
                <MethodChoiceCard
                  className="w-full"
                  title="Email"
                  sublabel="Mailbox"
                  description="Compose an email with batch documents and start posting."
                  icon={Mail}
                  disabled={isMenuPostingPending}
                  onClick={() => setStep("email")}
                />
              </div>
              <div className="flex min-w-0 flex-1">
                <MethodChoiceCard
                  className="w-full"
                  title="Integration"
                  sublabel="Connected system"
                  description="Post through a connected TMS or accounting system."
                  icon={Plug}
                  disabled={isIntegrationDisabled}
                  disabledTooltip={
                    !integrationConnected && !isMenuPostingPending
                      ? INTEGRATION_NOT_CONNECTED_TOOLTIP
                      : undefined
                  }
                  pending={Boolean(
                    batchUuid && isPostDirectPending && postDirectBatchUuid === batchUuid,
                  )}
                  onClick={handleIntegrationClick}
                  footer={
                    showConnectIntegrationLink ? (
                      <Button variant="link" asChild className="h-auto p-0 text-xs font-normal">
                        <ScopedLink
                          href="/company-settings/integrations"
                          company={
                            companyUuid ? { kind: "companies", ids: [companyUuid] } : undefined
                          }
                          onClick={() => onOpenChange(false)}
                        >
                          Connect Integration
                        </ScopedLink>
                      </Button>
                    ) : undefined
                  }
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
            ) : activeGrants.length > 0 && !batchUuid ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No batch selected. Close this dialog and use Send to Posting from a pending batch.
              </p>
            ) : activeGrants.length > 0 && batchUuid ? (
              <ArPostViaEmailComposeForm
                batchUuid={batchUuid}
                factorUuid={factorUuid}
                activeGrants={activeGrants}
                onSend={(body) => postArBatchViaEmail({ batchUuid, body })}
                isPending={isPostViaEmailPending}
                onSent={onPostingStarted}
                onCancel={() => setStep("menu")}
              />
            ) : null}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
