import { parseOptionalNonNegativeNumber } from "@/shared/lib/quantity-rate-input";
import type { ManualCreateLoadFormValues, AutoCreateLoadFormValues } from "@/shared/schemas";
import type { CreateLoadRequest, CreateLoadAutoRequest } from "@/features/loads/model/types";

/**
 * Maps manual creation form values to API request DTO
 */
export const mapManualFormToRequest = (values: ManualCreateLoadFormValues): CreateLoadRequest => {
  return {
    load_number: values.load_number || null,
    commodity: values.commodity?.trim() || null,
    special_instructions: values.special_instructions?.trim() || null,
    weight: parseOptionalNonNegativeNumber(values.weight),
    rate: parseOptionalNonNegativeNumber(values.rate),
    broker_uuid: values.broker_uuid || null,
    primary_driver_uuid: values.primary_driver_uuid || null,
    waypoints: values.waypoints
      .filter((w) => w.place_uuid)
      .map((w) => ({
        place_uuid: w.place_uuid!,
        type: w.type,
        scheduled_start_date: w.scheduled_start_date || null,
        scheduled_start_time: w.scheduled_start_time || null,
        scheduled_end_date: w.scheduled_end_date || null,
        scheduled_end_time: w.scheduled_end_time || null,
        special_instructions: w.special_instructions?.trim() || null,
      })),
  };
};

/**
 * Maps auto creation form values to API request DTO
 */
export const mapAutoFormToRequest = (values: AutoCreateLoadFormValues): CreateLoadAutoRequest => {
  return {
    broker_uuid: values.broker_uuid,
    driver_uuid: values.primary_driver_uuid || null,
  };
};
