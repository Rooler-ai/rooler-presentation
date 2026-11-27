import { z } from "zod";

import type { SopDetail, SopUpdate } from "@/entities/sop";
import type { ContractType } from "@/shared/api/generated/models";
import {
  CONTRACT_TYPE_LABELS,
  CONTRACT_TYPE_VALUES,
} from "@/shared/schemas/driver-contract-form.schema";

/** How an SOP asks for acknowledgments (`ack_mode`), in the backend's order. */
export const SOP_ACK_MODES = ["none", "on_publish", "on_material_change"] as const;
export type SopAckMode = (typeof SOP_ACK_MODES)[number];

/** The backend's default: version 1 and every version published as a material change. */
export const SOP_DEFAULT_ACK_MODE: SopAckMode = "on_material_change";
/** Days a person has once they owe it (backend default and bounds). */
export const SOP_DEFAULT_ACK_DUE_DAYS = 7;
export const SOP_ACK_DUE_DAYS_MIN = 1;
export const SOP_ACK_DUE_DAYS_MAX = 90;

export const SOP_ACK_MODE_LABELS: Record<SopAckMode, string> = {
  none: "Nobody is asked to acknowledge it",
  on_publish: "Ask again on every new version",
  on_material_change: "Ask on the first version and on every material change",
};

export const SOP_ACK_MODE_OPTIONS = SOP_ACK_MODES.map((value) => ({
  value,
  label: SOP_ACK_MODE_LABELS[value],
}));

export const toSopAckMode = (value: unknown): SopAckMode =>
  typeof value === "string" && (SOP_ACK_MODES as readonly string[]).includes(value)
    ? (value as SopAckMode)
    : SOP_DEFAULT_ACK_MODE;

/**
 * Whether a driver owes the SOP again when one of its live values changes for
 * their company (`reack_on_value_change`, backend handoff 25), in the
 * backend's order.
 */
export const SOP_REACK_MODES = ["always", "unfavorable_only", "never"] as const;
export type SopReackMode = (typeof SOP_REACK_MODES)[number];

/** The backend's default. */
export const SOP_DEFAULT_REACK_MODE: SopReackMode = "always";

export const SOP_REACK_MODE_LABELS: Record<SopReackMode, string> = {
  always: "Ask drivers again when an amount changes",
  unfavorable_only: "Only when the change is worse for the driver",
  never: "Never — just tell them by the bot",
};

export const SOP_REACK_MODE_OPTIONS = SOP_REACK_MODES.map((value) => ({
  value,
  label: SOP_REACK_MODE_LABELS[value],
}));

export const toSopReackMode = (value: unknown): SopReackMode =>
  typeof value === "string" && (SOP_REACK_MODES as readonly string[]).includes(value)
    ? (value as SopReackMode)
    : SOP_DEFAULT_REACK_MODE;

const isContractType = (value: unknown): value is ContractType =>
  typeof value === "string" && (CONTRACT_TYPE_VALUES as readonly string[]).includes(value);

/** A contract type's label; an unknown key as itself. */
export const contractTypeLabel = (value: string): string =>
  isContractType(value) ? CONTRACT_TYPE_LABELS[value] : value;

/** A `{uuid, name}` the read names. */
export interface SopAudienceRef {
  uuid: string;
  name: string;
}

/** The read's audience (`GET /core/sops/{uuid}` → `audience`), narrowed. */
export interface SopAudienceView {
  drivers: { all: boolean; contractTypes: ContractType[]; companies: SopAudienceRef[] };
  staff: { departments: SopAudienceRef[]; roles: SopAudienceRef[] };
  people: SopAudienceRef[];
  driversNamed: SopAudienceRef[];
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const refs = (value: unknown): SopAudienceRef[] =>
  Array.isArray(value)
    ? value.flatMap((row) =>
        isRecord(row) && typeof row.uuid === "string"
          ? [{ uuid: row.uuid, name: typeof row.name === "string" && row.name ? row.name : "—" }]
          : [],
      )
    : [];

/**
 * The read's `audience` as typed lists. `drivers` / `staff` come as loose
 * objects in the spec, so each field is checked; a missing audience is an
 * empty one (the backend reads it so too).
 */
export function readSopAudience(audience: SopDetail["audience"]): SopAudienceView {
  const drivers = isRecord(audience?.drivers) ? audience.drivers : {};
  const staff = isRecord(audience?.staff) ? audience.staff : {};
  return {
    drivers: {
      all: drivers.all === true,
      contractTypes: Array.isArray(drivers.contract_types)
        ? drivers.contract_types.filter(isContractType)
        : [],
      companies: refs(drivers.companies),
    },
    staff: { departments: refs(staff.departments), roles: refs(staff.roles) },
    people: refs(audience?.people),
    driversNamed: refs(audience?.drivers_named),
  };
}

/** Nobody named and no rule: every staff member sees it, nobody owes it (the backend's "no audience yet"). */
export const isSopAudienceEmpty = (view: SopAudienceView): boolean =>
  !view.drivers.all &&
  view.drivers.companies.length === 0 &&
  view.drivers.contractTypes.length === 0 &&
  view.staff.departments.length === 0 &&
  view.staff.roles.length === 0 &&
  view.people.length === 0 &&
  view.driversNamed.length === 0;

/** Drivers are reached by rule: all of them, or some companies, or some contract types. */
export const sopAudienceHasDriverRule = (view: SopAudienceView): boolean =>
  view.drivers.all || view.drivers.companies.length > 0 || view.drivers.contractTypes.length > 0;

const plural = (count: number, one: string, many: string) => (count === 1 ? one : many);

/**
 * The audience in one line, for the Read tab's Details card: "All drivers ·
 * Safety department · 2 staff members". Drivers by rule read "All drivers"
 * or "Drivers of {companies}", their contract types in brackets; then the
 * departments, roles, and how many people are named. An empty audience is
 * "No audience yet" (every staff member reads it, nobody owes it).
 */
export function sopAudienceLine(view: SopAudienceView): string {
  if (isSopAudienceEmpty(view)) return "No audience yet";
  const names = (rows: SopAudienceRef[]) => rows.map((row) => row.name).join(", ");
  const parts: string[] = [];
  if (sopAudienceHasDriverRule(view)) {
    const { companies, contractTypes } = view.drivers;
    const who = companies.length > 0 ? `Drivers of ${names(companies)}` : "All drivers";
    parts.push(
      contractTypes.length > 0
        ? `${who} (${contractTypes.map(contractTypeLabel).join(", ")})`
        : who,
    );
  }
  const { departments, roles } = view.staff;
  if (departments.length > 0) {
    parts.push(`${names(departments)} ${plural(departments.length, "department", "departments")}`);
  }
  if (roles.length > 0) parts.push(`${names(roles)} ${plural(roles.length, "role", "roles")}`);
  if (view.people.length > 0) {
    parts.push(
      `${view.people.length} ${plural(view.people.length, "staff member", "staff members")}`,
    );
  }
  if (view.driversNamed.length > 0) {
    parts.push(
      `${view.driversNamed.length} ${plural(view.driversNamed.length, "named driver", "named drivers")}`,
    );
  }
  return parts.join(" · ");
}

export const sopAudienceFormSchema = z.object({
  drivers_all: z.boolean(),
  company_uuids: z.array(z.string()),
  contract_types: z.array(z.enum(CONTRACT_TYPE_VALUES)),
  department_uuids: z.array(z.string()),
  role_uuids: z.array(z.string()),
  user_uuids: z.array(z.string()),
  driver_uuids: z.array(z.string()),
  ack_mode: z.enum(SOP_ACK_MODES),
  reack_on_value_change: z.enum(SOP_REACK_MODES),
  ack_due_days: z
    .number({
      error: `Enter a number of days from ${SOP_ACK_DUE_DAYS_MIN} to ${SOP_ACK_DUE_DAYS_MAX}.`,
    })
    .int("Enter a whole number of days.")
    .min(SOP_ACK_DUE_DAYS_MIN, `At least ${SOP_ACK_DUE_DAYS_MIN} day.`)
    .max(SOP_ACK_DUE_DAYS_MAX, `At most ${SOP_ACK_DUE_DAYS_MAX} days.`),
});

export type SopAudienceFormValues = z.infer<typeof sopAudienceFormSchema>;

const uuids = (rows: SopAudienceRef[]) => rows.map((row) => row.uuid);

/** The form from the read: the names the read gives become the uuids the PATCH takes. */
export function sopAudienceFormDefaults(
  sop: Pick<SopDetail, "audience" | "ack_mode" | "ack_due_days" | "reack_on_value_change">,
): SopAudienceFormValues {
  const view = readSopAudience(sop.audience);
  const dueDays = sop.ack_due_days;
  return {
    drivers_all: view.drivers.all,
    company_uuids: uuids(view.drivers.companies),
    contract_types: view.drivers.contractTypes,
    department_uuids: uuids(view.staff.departments),
    role_uuids: uuids(view.staff.roles),
    user_uuids: uuids(view.people),
    driver_uuids: uuids(view.driversNamed),
    ack_mode: toSopAckMode(sop.ack_mode),
    reack_on_value_change: toSopReackMode(sop.reack_on_value_change),
    ack_due_days:
      typeof dueDays === "number" && Number.isInteger(dueDays) ? dueDays : SOP_DEFAULT_ACK_DUE_DAYS,
  };
}

/** The PATCH: the audience as a whole (the backend replaces it), the modes and the days. */
export function sopAudienceFormToBody(values: SopAudienceFormValues): SopUpdate {
  return {
    audience: {
      drivers: {
        all: values.drivers_all,
        company_uuids: values.company_uuids,
        contract_types: values.contract_types,
      },
      staff: { department_uuids: values.department_uuids, role_uuids: values.role_uuids },
      user_uuids: values.user_uuids,
      driver_uuids: values.driver_uuids,
    },
    ack_mode: values.ack_mode,
    ack_due_days: values.ack_due_days,
    reack_on_value_change: values.reack_on_value_change,
  };
}
