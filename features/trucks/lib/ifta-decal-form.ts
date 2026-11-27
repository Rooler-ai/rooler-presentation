import type { IftaDecalCreate, IftaDecalRead } from "@/shared/api/generated/models";
import type { IftaDecalFormValues } from "@/shared/schemas";

const orNull = (value: string) => (value.trim() === "" ? null : value.trim());

/**
 * A new record starts on the license year the decals are most likely for:
 * from October on that is next year (the compliance row then says "Order
 * {next year}"), before it this year.
 */
export const defaultIftaDecalYear = (today: Date = new Date()): number =>
  today.getMonth() >= 9 ? today.getFullYear() + 1 : today.getFullYear();

export const emptyIftaDecalForm = (today?: Date): IftaDecalFormValues => ({
  year: String(defaultIftaDecalYear(today)),
  decal_numbers: "",
  base_jurisdiction: "",
  ordered_on: "",
  received_on: "",
  applied_on: "",
  note: "",
});

export const iftaDecalToForm = (decal: IftaDecalRead): IftaDecalFormValues => ({
  year: String(decal.year),
  decal_numbers: decal.decal_numbers ?? "",
  base_jurisdiction: decal.base_jurisdiction ?? "",
  ordered_on: decal.ordered_on ?? "",
  received_on: decal.received_on ?? "",
  applied_on: decal.applied_on ?? "",
  note: decal.note ?? "",
});

/**
 * The form → the create body. The update takes the same body: every field is
 * sent, so clearing one in the form clears it on the record.
 */
export const iftaDecalFormToRequest = (values: IftaDecalFormValues): IftaDecalCreate => ({
  year: Number(values.year),
  decal_numbers: orNull(values.decal_numbers),
  base_jurisdiction: orNull(values.base_jurisdiction)?.toUpperCase() ?? null,
  ordered_on: orNull(values.ordered_on),
  received_on: orNull(values.received_on),
  applied_on: orNull(values.applied_on),
  note: orNull(values.note),
});
