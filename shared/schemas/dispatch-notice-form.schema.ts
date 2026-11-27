import { z } from "zod";

/**
 * "Tell dispatch" on the Drivers list (docs/guides/hr/15-drivers-list.md,
 * `POST /drivers/dispatch-notices`): which of the blocked drivers to tell
 * dispatch about. The reason keys are derived from the ticked drivers when the
 * request is built, so the form holds only the selection.
 */
export const dispatchNoticeFormSchema = z.object({
  driver_uuids: z.array(z.guid()).min(1, "Pick at least one driver."),
});

export type DispatchNoticeFormValues = z.infer<typeof dispatchNoticeFormSchema>;
