import type {
  ArLoadFeeCreate,
  ArLoadFeeRead,
  ArLoadFeeUpdate,
} from "@/shared/api/generated/models";

import type { ArLoadFeeFormValues } from "./ar-load-fee-form.schema";

export const arLoadFeeReadToFormValues = (fee: ArLoadFeeRead): ArLoadFeeFormValues => ({
  name: fee.name,
  description: fee.description?.trim() ?? "",
  amount: fee.amount?.trim() ?? "",
  include_on_invoice: fee.include_on_invoice,
});

export const arLoadFeeFormValuesToCreate = (values: ArLoadFeeFormValues): ArLoadFeeCreate => ({
  name: values.name.trim(),
  description: values.description.trim() || null,
  amount: values.amount.trim(),
  include_on_invoice: values.include_on_invoice,
});

export const arLoadFeeFormValuesToUpdate = (values: ArLoadFeeFormValues): ArLoadFeeUpdate => ({
  name: values.name.trim(),
  description: values.description.trim() || null,
  amount: values.amount.trim(),
  include_on_invoice: values.include_on_invoice,
});
