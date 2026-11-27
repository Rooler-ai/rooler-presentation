"use client";

import { ConfirmDialog, showErrorToast, showSuccessToast } from "@/shared/ui";
import { getApiErrorMessage } from "@/shared/lib/errors";

import { useDriverDetailQuery } from "../../hooks/use-driver-detail-query";
import { useResetDriverPasswordMutation } from "../../hooks/use-reset-driver-password-mutation";

export interface ResetDriverPasswordDialogProps {
  driverUuid: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Confirmation for the ⋮ menu's "Reset password". It is worth confirming even
 * though nothing is deleted: the endpoint overwrites the driver's password in
 * WorkOS, so an accidental click leaves them unable to sign in again until they
 * read the email.
 *
 * The copy stays inside what the endpoint documents — a new password, written
 * to WorkOS, sent on the hire-time credentials template. It deliberately does
 * NOT claim the driver is locked out right away: overwriting the password does
 * not end an active session.
 *
 * Mounted by the page rather than by the menu item — see
 * {@link ResetDriverPasswordMenuItem} on why.
 */
export function ResetDriverPasswordDialog({
  driverUuid,
  open,
  onOpenChange,
}: ResetDriverPasswordDialogProps) {
  // Same query key as the page's own driver fetch, so this reads from cache.
  const { data: driver } = useDriverDetailQuery(driverUuid);
  const { mutateAsync, isPending } = useResetDriverPasswordMutation();

  const email = driver?.user.email;

  const handleConfirm = async () => {
    try {
      const result = await mutateAsync(driverUuid);
      onOpenChange(false);
      // The password is already replaced at this point; `queued: false` means
      // only the delivery failed, so saying "sent" would strand the driver.
      if (result.queued) {
        showSuccessToast(`New credentials sent to ${result.email}`);
      } else {
        showErrorToast(
          `The password was reset, but the email to ${result.email} could not be queued.`,
        );
      }
    } catch (error) {
      showErrorToast(getApiErrorMessage(error, "Failed to reset the driver's password"));
    }
  };

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Reset this driver's password?"
      description={
        <>
          A new password is generated and emailed
          {email ? (
            <>
              {" "}
              to <span className="font-medium text-foreground">{email}</span>
            </>
          ) : null}{" "}
          with their sign-in details. It replaces their current password — the next time they sign
          in, only the one in that email will work.
        </>
      }
      confirmLabel="Reset password"
      pendingLabel="Resetting…"
      variant="default"
      isPending={isPending}
      onConfirm={() => {
        void handleConfirm();
      }}
    />
  );
}
