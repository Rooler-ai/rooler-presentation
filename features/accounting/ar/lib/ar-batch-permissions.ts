import type { ArBatchStatus } from "@/shared/api/generated/models";

/**
 * Status-gating rules for row-level actions on a batch's loads.
 *
 * Each gate takes the batch status as `undefined`-able on purpose: the panel may render
 * before the batch record has loaded, and the gates must reproduce the pre-extraction
 * `batch?.status` comparisons exactly (an unknown status passes `!==` gates and fails
 * `===` ones).
 */

/**
 * Recording money against the batch's lines — the selection bar's "Add Partial
 * Payment" and "Mark as paid", and the toolbar's batch-level "Mark as paid".
 *
 * Only once the packet is actually with the factor. Before `posted` nothing has
 * been billed, so there is nothing to pay against; on `delivery_failed` some
 * invoices never landed, and the fix is Resend / Mark delivered (or a recall),
 * not recording a payment; on `paid` the batch is settled and the bulk endpoint
 * refuses the write anyway. Offering these earlier is what made them fail at
 * the API instead of at the button.
 */
export const canRegisterPayment = (status: ArBatchStatus | undefined): boolean =>
  status === "posted";

/**
 * Detach (`DELETE …/loads/{uuid}`) — allowed at every non-terminal status.
 *
 * Deliberately asymmetric with attach, and that asymmetry is the backend's:
 * *removing* a line from a posted batch is safe (the line simply leaves, and it
 * resets to a clean pending state with its batch-stamped PDF discarded), while
 * *adding* one still requires a recall, because posting is what renders and
 * sends. Only `paid` refuses — the same terminal check every other line edit
 * uses. An unloaded batch offers nothing rather than risking that refusal.
 */
export const canRemoveLoads = (status: ArBatchStatus | undefined): boolean =>
  status !== undefined && status !== "paid";

/**
 * Recovery (Resend / Mark delivered) only applies once transport has actually run.
 * A batch closed via "Mark as Invoiced" ends with its lines delivered, so neither
 * action offers itself there — recall and post for real instead.
 */
export const canRecoverDelivery = (status: ArBatchStatus | undefined): boolean =>
  status === "posted" || status === "delivery_failed";
