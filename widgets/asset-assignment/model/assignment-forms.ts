import { z } from "zod";

import type {
  DriverCompanyAssign,
  DriverCompanyTransfer,
  DriverCompanyUnassign,
  DriverEmploymentRead,
  TruckCompanyAssign,
  TruckCompanyTransfer,
  TruckCompanyUnassign,
} from "@/shared/api/generated/models";
import { companySelection, type CompanySelection } from "@/shared/tenancy";

/**
 * Forms of the Assign / Unassign / Transfer dialogs and their request bodies.
 * Dates are date-only `YYYY-MM-DD` (the `DateField` value) — a datetime would
 * be refused; an empty date is omitted and the backend uses today.
 */

const isoDate = z
  .string()
  .refine((value) => value === "" || /^\d{4}-\d{2}-\d{2}$/.test(value), "Pick a date");

/**
 * The six per-stint terms of a driver's employment. Only the ones the user
 * changed are sent (`dirty`): an Assign leaves the rest to the backend's
 * defaults, a Transfer to the current stint's terms (the backend copies them).
 */
export const driverTermsSchema = z.object({
  payment_allocation: z
    .string()
    .refine(
      (value) => value.trim() === "" || (Number(value) >= 0 && Number(value) <= 100),
      "Between 0 and 100",
    ),
  local_driver: z.boolean(),
  show_trip_rates: z.boolean(),
  show_loaded_miles: z.boolean(),
  show_empty_miles: z.boolean(),
  attach_rc_on_dispatch: z.boolean(),
});

export type DriverTermsValues = z.infer<typeof driverTermsSchema>;
export type DriverTermName = keyof DriverTermsValues;

export const DRIVER_TERM_SWITCHES: readonly {
  name: Exclude<DriverTermName, "payment_allocation">;
  label: string;
}[] = [
  { name: "local_driver", label: "Local driver" },
  { name: "show_trip_rates", label: "Driver app shows trip rates" },
  { name: "show_loaded_miles", label: "Driver app shows loaded miles" },
  { name: "show_empty_miles", label: "Driver app shows empty miles" },
  { name: "attach_rc_on_dispatch", label: "Attach the rate confirmation on dispatch" },
];

export const EMPTY_DRIVER_TERMS: DriverTermsValues = {
  payment_allocation: "",
  local_driver: false,
  show_trip_rates: false,
  show_loaded_miles: false,
  show_empty_miles: false,
  attach_rc_on_dispatch: false,
};

/** A stint's terms as form values — the Transfer form starts from the current stint. */
export const driverTermsFromEmployment = (
  employment: DriverEmploymentRead | null | undefined,
): DriverTermsValues =>
  employment
    ? {
        payment_allocation:
          employment.payment_allocation === null || employment.payment_allocation === undefined
            ? ""
            : String(employment.payment_allocation),
        local_driver: employment.local_driver ?? false,
        show_trip_rates: employment.show_trip_rates ?? false,
        show_loaded_miles: employment.show_loaded_miles ?? false,
        show_empty_miles: employment.show_empty_miles ?? false,
        attach_rc_on_dispatch: employment.attach_rc_on_dispatch ?? false,
      }
    : EMPTY_DRIVER_TERMS;

/** RHF's `formState.dirtyFields` for the terms — `true` on a field the user changed. */
export type DirtyTerms = Partial<Record<DriverTermName, boolean | undefined>>;

/** The changed terms only, as the request expects them. */
export const changedDriverTerms = (
  values: DriverTermsValues,
  dirty: DirtyTerms,
): Partial<Pick<DriverCompanyAssign, DriverTermName>> => {
  const body: Partial<Pick<DriverCompanyAssign, DriverTermName>> = {};
  if (dirty.payment_allocation) {
    const raw = values.payment_allocation.trim();
    body.payment_allocation = raw === "" ? null : Number(raw);
  }
  for (const { name } of DRIVER_TERM_SWITCHES) {
    if (dirty[name]) body[name] = values[name];
  }
  return body;
};

const dateOrOmit = (value: string): string | undefined => (value ? value : undefined);
const textOrOmit = (value: string): string | undefined => value.trim() || undefined;

// ── Assign ───────────────────────────────────────────────────────────────────

export const assignFormSchema = driverTermsSchema.extend({
  company_uuid: z.string().min(1, "Choose a company"),
  started_on: isoDate,
});
export type AssignFormValues = z.infer<typeof assignFormSchema>;

export const assignFormDefaults = (companyUuid: string | null): AssignFormValues => ({
  company_uuid: companyUuid ?? "",
  started_on: "",
  ...EMPTY_DRIVER_TERMS,
});

export const assignBody = (values: AssignFormValues): TruckCompanyAssign => ({
  company_uuid: values.company_uuid,
  started_on: dateOrOmit(values.started_on),
});

export const driverAssignBody = (
  values: AssignFormValues,
  dirty: DirtyTerms,
): DriverCompanyAssign => ({ ...assignBody(values), ...changedDriverTerms(values, dirty) });

// ── Unassign ─────────────────────────────────────────────────────────────────

export const unassignFormSchema = z.object({
  ended_on: isoDate,
  end_reason: z.string().max(500, "500 characters at most"),
  /** Drivers only: an offboarding reason of the organization. */
  end_reason_uuid: z.string(),
});
export type UnassignFormValues = z.infer<typeof unassignFormSchema>;

export const UNASSIGN_FORM_DEFAULTS: UnassignFormValues = {
  ended_on: "",
  end_reason: "",
  end_reason_uuid: "",
};

export const unassignBody = (values: UnassignFormValues): TruckCompanyUnassign => ({
  ended_on: dateOrOmit(values.ended_on),
  end_reason: textOrOmit(values.end_reason),
});

export const driverUnassignBody = (values: UnassignFormValues): DriverCompanyUnassign => ({
  ...unassignBody(values),
  end_reason_uuid: values.end_reason_uuid || undefined,
});

// ── Transfer ─────────────────────────────────────────────────────────────────

export const transferFormSchema = driverTermsSchema.extend({
  to_company_uuid: z.string().min(1, "Choose a company"),
  effective_on: isoDate,
  end_reason: z.string().max(500, "500 characters at most"),
});
export type TransferFormValues = z.infer<typeof transferFormSchema>;

export const transferFormDefaults = (terms: DriverTermsValues): TransferFormValues => ({
  to_company_uuid: "",
  effective_on: "",
  end_reason: "",
  ...terms,
});

export const transferBody = (values: TransferFormValues): TruckCompanyTransfer => ({
  to_company_uuid: values.to_company_uuid,
  effective_on: dateOrOmit(values.effective_on),
  end_reason: textOrOmit(values.end_reason),
});

export const driverTransferBody = (
  values: TransferFormValues,
  dirty: DirtyTerms,
): DriverCompanyTransfer => ({ ...transferBody(values), ...changedDriverTerms(values, dirty) });

// ── Selection ────────────────────────────────────────────────────────────────

/**
 * The selection widened by one company — "Show in <B>" after a move: B joins
 * the selected list; under all companies nothing changes (B is already in).
 */
export const selectionWithCompany = (
  selection: CompanySelection,
  companyUuid: string,
): CompanySelection =>
  selection.kind === "all" ? selection : companySelection([...selection.ids, companyUuid]);
