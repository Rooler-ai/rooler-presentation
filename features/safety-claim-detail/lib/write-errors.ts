import { reportWriteError as reportSafetyWriteError } from "@/entities/safety";
import { getApiErrorMessage } from "@/shared/lib/errors";
import { showErrorToast } from "@/shared/ui";

import { unitRefusalMessage } from "../ui/sidebar/claim-units";

/** The claim page's delete error reporter is the Safety kit's. */
export { reportDeleteError } from "@/entities/safety";
export { httpStatusOf } from "@/shared/lib";

/**
 * A claim write failed. The backend's refusal of a truck, trailer, driver or
 * load from another company (`truck_uuid '…' not found or not assigned to
 * this company — …`) is put in plain words — inline under the form when it
 * has one, else a toast; anything else is the Safety kit's (a 422 inline,
 * the rest a toast).
 */
export const reportWriteError = (
  error: unknown,
  fallback: string,
  setInline?: (message: string) => void,
) => {
  const refusal = unitRefusalMessage(getApiErrorMessage(error, ""));
  if (!refusal) {
    reportSafetyWriteError(error, fallback, setInline);
    return;
  }
  if (setInline) setInline(refusal);
  else showErrorToast(refusal);
};
