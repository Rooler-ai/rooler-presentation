import type { BrokerCreate } from "@/shared/api/generated/models";
import type { CreateBrokerFormValues } from "@/shared/schemas";

/** Maps validated form values to the create payload (same semantics as legacy partial submit + defaults). */
export function createBrokerFormValuesToRequest(values: CreateBrokerFormValues): BrokerCreate {
  const payload: Record<string, unknown> = {
    name: values.name.trim(),
    status: "active",
    warnings: {},
    tags: [] as string[],
  };
  if (values.email) payload.email = values.email;
  if (values.phone) payload.phone = values.phone;
  if (values.mc_number) payload.mc_number = values.mc_number;
  return payload as unknown as BrokerCreate;
}
