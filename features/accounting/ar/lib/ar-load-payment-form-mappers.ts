import type {
  ArLoadPaymentCreate,
  ArLoadPaymentRead,
  ArLoadPaymentUpdate,
} from "@/shared/api/generated/models";

import type { ArLoadPaymentFormValues } from "./ar-load-payment-form.schema";

const toPaymentDate = (value: string) => value.trim();

const toOptionalText = (value: string | undefined) => {
  const trimmed = value?.trim() ?? "";
  return trimmed.length > 0 ? trimmed : null;
};

export const arLoadPaymentReadToFormValues = (
  payment: ArLoadPaymentRead,
): ArLoadPaymentFormValues => ({
  amount: payment.amount?.trim() ?? "",
  paymentDate: payment.payment_date?.slice(0, 10) ?? "",
  referenceNumber: payment.reference_number?.trim() ?? "",
  note: payment.note?.trim() ?? "",
});

export const arLoadPaymentFormValuesToCreate = (
  values: ArLoadPaymentFormValues,
): ArLoadPaymentCreate => ({
  amount: values.amount.trim(),
  payment_date: toPaymentDate(values.paymentDate),
  reference_number: toOptionalText(values.referenceNumber),
  note: toOptionalText(values.note),
});

export const arLoadPaymentFormValuesToUpdate = (
  values: ArLoadPaymentFormValues,
): ArLoadPaymentUpdate => ({
  amount: values.amount.trim(),
  payment_date: toPaymentDate(values.paymentDate),
  reference_number: toOptionalText(values.referenceNumber),
  note: toOptionalText(values.note),
});
