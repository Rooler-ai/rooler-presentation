import { getErrorMessage } from "@/shared/lib/errors";
import { httpStatusOf } from "@/shared/lib/monitoring";

/** The bulk create's vehicle sentences name a truck / trailer / vehicle. */
const VEHICLE_SENTENCE = /\b(vehicles?|trucks?|trailers?|truck_uuids|trailer_uuids)\b/i;

/**
 * The 400 `POST /fleet/maintenance/bulk` answers about the PICKED VEHICLES —
 * "The picked vehicles are assigned to different companies — schedule each
 * company's vehicles in its own request" or "<field> not found or not assigned
 * to a company: … — assign the vehicle to a company first" — as the sentence
 * to show under the vehicle pickers, where the user fixes it (nothing was
 * created: the endpoint is all-or-nothing). `null` for any other error, which
 * stays a toast.
 */
export const getVehiclePickError = (error: unknown): string | null => {
  if (httpStatusOf(error) !== 400) return null;
  const message = getErrorMessage(error).trim();
  return message && VEHICLE_SENTENCE.test(message) ? message : null;
};
