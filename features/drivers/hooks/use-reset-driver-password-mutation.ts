import { useMutation } from "@tanstack/react-query";

import { driversResetDriverPassword } from "@/shared/api/generated/drivers/drivers";

/**
 * Admin-triggered password reset: the backend mints a new password, overwrites
 * it in WorkOS and emails it to the driver with the same template used at hire.
 *
 * Nothing to invalidate — no driver field changes, and the password itself is
 * never in the response (it only ever goes out over email). The result carries
 * the address it was sent to and whether delivery was queued.
 */
export function useResetDriverPasswordMutation() {
  return useMutation({
    mutationFn: (driverUuid: string) => driversResetDriverPassword(driverUuid),
  });
}
