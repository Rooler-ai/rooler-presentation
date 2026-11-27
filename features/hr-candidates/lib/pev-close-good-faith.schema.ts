import { z } from "zod";

/** The backend's floor for a good-faith reason (`CLOSE_REASON_MIN`). */
const REASON_MIN = 10;

/**
 * "Close with good-faith effort" (Figma 5602:84103): why the request is closed
 * without an answer, so the investigation file explains the gap.
 */
export const pevCloseGoodFaithSchema = z.object({
  reason: z.string().trim().min(REASON_MIN, "Say briefly why, so the file explains the gap."),
});

export type PevCloseGoodFaithValues = z.infer<typeof pevCloseGoodFaithSchema>;

export const PEV_CLOSE_GOOD_FAITH_DEFAULTS: PevCloseGoodFaithValues = { reason: "" };
