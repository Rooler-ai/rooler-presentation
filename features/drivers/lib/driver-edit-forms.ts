/**
 * Record ⇄ form-values mappers and Save-time diff builders for the driver
 * detail page's edit mode. Each card diffs against its source record so Save
 * only touches endpoints whose data actually changed — same convention as
 * features/loads/lib/load-details-forms.ts.
 */

import type {
  DriverComplianceRead,
  DriverComplianceUpdate,
  DriverContractRead,
  DriverRead,
  DriverUpdate,
  FuelCardRead,
  FuelCardUpdate,
  Gender,
  MaritalStatus,
  OrgContactRead,
  PersonContactCreate,
  PersonContactRead,
  PersonContactUpdate,
} from "@/shared/api/generated/models";
import { usStateCodeOf } from "@/shared/lib/us-state-options";
import type {
  EditDriverAssignmentsFormValues,
  EditDriverComplianceFormValues,
  EditDriverContactFormValues,
  EditDriverFuelCardFormValues,
  EditDriverPersonalFormValues,
  EditDriverPreferencesFormValues,
} from "@/shared/schemas";

const orNull = (value: string): string | null => (value === "" ? null : value);

/** `""` ⇄ null-ish source comparison: both empty means unchanged. */
const changed = (current: string | null | undefined, next: string) => (current ?? "") !== next;

// ── Personal Details (sidebar) ────────────────────────────────────────────────

export const toPersonalFormValues = (driver: DriverRead): EditDriverPersonalFormValues => ({
  first_name: driver.user.first_name ?? "",
  last_name: driver.user.last_name ?? "",
  date_of_birth: driver.user.date_of_birth ?? "",
  gender: driver.gender ?? "",
  marital_status: driver.marital_status ?? "",
  local_driver: driver.local_driver == null ? "" : driver.local_driver ? "yes" : "no",
  phone: driver.user.phone ?? "",
  secondary_phone: driver.user.secondary_phone ?? "",
  rating: driver.rating ?? 0,
  home_address_line1: driver.home_address_line1 ?? "",
  home_address_line2: driver.home_address_line2 ?? "",
  home_city: driver.home_city ?? "",
  home_state: driver.home_state ?? "",
  home_postal_code: driver.home_postal_code ?? "",
});

export const diffPersonalValues = (
  driver: DriverRead,
  values: EditDriverPersonalFormValues,
): DriverUpdate => {
  const patch: DriverUpdate = {};
  if (changed(driver.user.first_name, values.first_name)) patch.first_name = values.first_name;
  if (changed(driver.user.last_name, values.last_name)) patch.last_name = values.last_name;
  if (changed(driver.user.date_of_birth, values.date_of_birth)) {
    patch.date_of_birth = orNull(values.date_of_birth);
  }
  if (changed(driver.gender, values.gender)) {
    patch.gender = (orNull(values.gender) as Gender | null) ?? null;
  }
  if (changed(driver.marital_status, values.marital_status)) {
    patch.marital_status = (orNull(values.marital_status) as MaritalStatus | null) ?? null;
  }
  const localDriverCurrent = driver.local_driver == null ? "" : driver.local_driver ? "yes" : "no";
  if (values.local_driver !== "" && values.local_driver !== localDriverCurrent) {
    patch.local_driver = values.local_driver === "yes";
  }
  if (changed(driver.user.phone, values.phone)) patch.phone = orNull(values.phone);
  if (changed(driver.user.secondary_phone, values.secondary_phone)) {
    patch.secondary_phone = orNull(values.secondary_phone);
  }
  if ((driver.rating ?? 0) !== values.rating) patch.rating = values.rating || null;
  if (changed(driver.home_address_line1, values.home_address_line1)) {
    patch.home_address_line1 = orNull(values.home_address_line1);
  }
  if (changed(driver.home_address_line2, values.home_address_line2)) {
    patch.home_address_line2 = orNull(values.home_address_line2);
  }
  if (changed(driver.home_city, values.home_city)) patch.home_city = orNull(values.home_city);
  if (changed(driver.home_state, values.home_state)) patch.home_state = orNull(values.home_state);
  if (changed(driver.home_postal_code, values.home_postal_code)) {
    patch.home_postal_code = orNull(values.home_postal_code);
  }
  return patch;
};

/**
 * The `DriverUpdate` keys that are company work (ADR 0007): the six terms are
 * views of the OPEN EMPLOYMENT (a pool driver's PATCH of them is a 409), the
 * five pointers name equipment and people AT a company (400 in the pool). A
 * pool driver's Save drops them, whatever a form still held.
 */
export const EMPLOYMENT_TERM_KEYS = [
  "payment_allocation",
  "local_driver",
  "show_trip_rates",
  "show_loaded_miles",
  "show_empty_miles",
  "attach_rc_on_dispatch",
  "current_truck_uuid",
  "current_trailer_uuid",
  "current_dispatcher_uuid",
  "managing_team_uuid",
  "tracking_team_uuid",
] as const satisfies readonly (keyof DriverUpdate)[];

const EMPLOYMENT_TERM_KEY_SET: ReadonlySet<string> = new Set(EMPLOYMENT_TERM_KEYS);

/** `patch` without the employment terms and pointers — what a pool driver may still PATCH. */
export const stripEmploymentTerms = (patch: DriverUpdate): DriverUpdate =>
  Object.fromEntries(
    Object.entries(patch).filter(([key]) => !EMPLOYMENT_TERM_KEY_SET.has(key)),
  ) as DriverUpdate;

// ── Current assignments ───────────────────────────────────────────────────────

export const toAssignmentsFormValues = (driver: DriverRead): EditDriverAssignmentsFormValues => ({
  current_truck_uuid: driver.current_truck?.uuid ?? "",
  current_trailer_uuid: driver.current_trailer?.uuid ?? "",
  current_dispatcher_uuid: driver.current_dispatcher?.uuid ?? "",
  managing_team_uuid: driver.managing_team?.uuid ?? "",
  co_driver_uuid: driver.co_driver?.co_driver_uuid ?? "",
  payment_allocation: driver.payment_allocation == null ? "" : String(driver.payment_allocation),
});

export type CoDriverChange = { action: "pair"; secondaryUuid: string } | { action: "unpair" };

export const diffAssignmentsValues = (
  driver: DriverRead,
  values: EditDriverAssignmentsFormValues,
): { patch: DriverUpdate; coDriver: CoDriverChange | null } => {
  const patch: DriverUpdate = {};
  if (changed(driver.current_truck?.uuid, values.current_truck_uuid)) {
    patch.current_truck_uuid = orNull(values.current_truck_uuid);
  }
  if (changed(driver.current_trailer?.uuid, values.current_trailer_uuid)) {
    patch.current_trailer_uuid = orNull(values.current_trailer_uuid);
  }
  Object.assign(patch, diffManagerValues(driver, values));
  const currentPaymentAllocation =
    driver.payment_allocation == null ? "" : String(driver.payment_allocation);
  if (values.payment_allocation !== currentPaymentAllocation) {
    patch.payment_allocation =
      values.payment_allocation === "" ? null : Number(values.payment_allocation);
  }

  let coDriver: CoDriverChange | null = null;
  const currentCoDriver = driver.co_driver?.co_driver_uuid ?? "";
  if (values.co_driver_uuid !== currentCoDriver) {
    coDriver =
      values.co_driver_uuid === ""
        ? { action: "unpair" }
        : { action: "pair", secondaryUuid: values.co_driver_uuid };
  }
  return { patch, coDriver };
};

/**
 * The "Dispatcher" control's two slots on the wire. The backend clears the
 * other slot itself when one is set, and the explainer (#174) documents the
 * behaviour only for that shape — so a change sends exactly the slot that is
 * now filled, and both explicit `null`s when the driver is left unmanaged.
 */
export const diffManagerValues = (
  driver: Pick<DriverRead, "current_dispatcher" | "managing_team">,
  values: Pick<EditDriverAssignmentsFormValues, "current_dispatcher_uuid" | "managing_team_uuid">,
): Pick<DriverUpdate, "current_dispatcher_uuid" | "managing_team_uuid"> => {
  const dispatcherChanged = changed(
    driver.current_dispatcher?.uuid,
    values.current_dispatcher_uuid,
  );
  const teamChanged = changed(driver.managing_team?.uuid, values.managing_team_uuid);
  if (!dispatcherChanged && !teamChanged) return {};
  if (values.managing_team_uuid) return { managing_team_uuid: values.managing_team_uuid };
  if (values.current_dispatcher_uuid) {
    return { current_dispatcher_uuid: values.current_dispatcher_uuid };
  }
  return { current_dispatcher_uuid: null, managing_team_uuid: null };
};

// ── Dispatch-visibility preferences (Contract card, stored on the driver) ─────

const DRIVER_PREFERENCE_FLAGS = [
  "show_trip_rates",
  "show_loaded_miles",
  "show_empty_miles",
  "attach_rc_on_dispatch",
] as const;

const boolToYesNo = (value: boolean | null | undefined): string =>
  value == null ? "" : value ? "yes" : "no";

export const toPreferencesFormValues = (driver: DriverRead): EditDriverPreferencesFormValues => ({
  show_trip_rates: boolToYesNo(driver.show_trip_rates),
  show_loaded_miles: boolToYesNo(driver.show_loaded_miles),
  show_empty_miles: boolToYesNo(driver.show_empty_miles),
  attach_rc_on_dispatch: boolToYesNo(driver.attach_rc_on_dispatch),
});

export const diffPreferencesValues = (
  driver: DriverRead,
  values: EditDriverPreferencesFormValues,
): DriverUpdate => {
  const source = toPreferencesFormValues(driver);
  const patch: DriverUpdate = {};
  for (const flag of DRIVER_PREFERENCE_FLAGS) {
    if (values[flag] !== "" && values[flag] !== source[flag]) {
      patch[flag] = values[flag] === "yes";
    }
  }
  return patch;
};

// ── Compliance record ─────────────────────────────────────────────────────────

const licenseStateOf = (record: DriverComplianceRead | null | undefined): string =>
  usStateCodeOf(record?.license_state) ?? record?.license_state ?? "";

export const toComplianceFormValues = (
  record: DriverComplianceRead | null | undefined,
): EditDriverComplianceFormValues => ({
  driver_license: record?.driver_license ?? "",
  // Read back as a name ("Texas"), taken as a code ("TX"): the form holds the
  // code, which is what its select offers and what a save may send. A value
  // that is no US state is kept as it is — the field then shows it as unknown
  // rather than silently dropping it.
  license_state: licenseStateOf(record),
  license_issue_date: record?.license_issue_date ?? "",
  license_expiration: record?.license_expiration ?? "",
  med_card_issue_date: record?.med_card_issue_date ?? "",
  med_card_expiration_date: record?.med_card_expiration_date ?? "",
  total_experience: record?.total_experience == null ? "" : String(record.total_experience),
  endorsement_list: record?.endorsement_list ?? [],
});

export const diffComplianceValues = (
  record: DriverComplianceRead | null | undefined,
  values: EditDriverComplianceFormValues,
): DriverComplianceUpdate => {
  const patch: DriverComplianceUpdate = {};
  if (changed(record?.driver_license, values.driver_license)) {
    patch.driver_license = orNull(values.driver_license);
  }
  // Compared code to code, or the name the backend answers with would read as
  // a change on every save.
  if (changed(licenseStateOf(record), values.license_state)) {
    patch.license_state = orNull(values.license_state);
  }
  if (changed(record?.license_issue_date, values.license_issue_date)) {
    patch.license_issue_date = orNull(values.license_issue_date);
  }
  if (changed(record?.license_expiration, values.license_expiration)) {
    patch.license_expiration = orNull(values.license_expiration);
  }
  if (changed(record?.med_card_issue_date, values.med_card_issue_date)) {
    patch.med_card_issue_date = orNull(values.med_card_issue_date);
  }
  if (changed(record?.med_card_expiration_date, values.med_card_expiration_date)) {
    patch.med_card_expiration_date = orNull(values.med_card_expiration_date);
  }
  const currentExperience = record?.total_experience == null ? "" : String(record.total_experience);
  if (values.total_experience !== currentExperience) {
    patch.total_experience =
      values.total_experience === "" ? null : Number(values.total_experience);
  }
  const currentEndorsements = record?.endorsement_list ?? [];
  if (values.endorsement_list.join(" ") !== currentEndorsements.join(" ")) {
    patch.endorsement_list = values.endorsement_list;
  }
  return patch;
};

// ── Emergency contact ─────────────────────────────────────────────────────────

type EmergencyContact = PersonContactRead | OrgContactRead;

const isPersonContact = (contact: EmergencyContact): contact is PersonContactRead =>
  contact.kind !== "org";

export const toContactFormValues = (
  contact: EmergencyContact | null | undefined,
): EditDriverContactFormValues => {
  const person = contact && isPersonContact(contact) ? contact : null;
  return {
    first_name: person?.first_name ?? "",
    last_name: person?.last_name ?? "",
    phone: contact?.phone ?? "",
    relationship: person?.relationship ?? "",
    email: contact?.email ?? "",
    address_line1: contact?.address_line1 ?? "",
    address_line2: contact?.address_line2 ?? "",
    city: contact?.city ?? "",
    state: contact?.state ?? "",
    postal_code: contact?.postal_code ?? "",
    country: person?.country ?? "",
  };
};

export const diffContactValues = (
  contact: EmergencyContact,
  values: EditDriverContactFormValues,
): PersonContactUpdate => {
  const source = toContactFormValues(contact);
  const patch: PersonContactUpdate = {};
  if (values.first_name !== source.first_name) patch.first_name = orNull(values.first_name);
  if (values.last_name !== source.last_name) patch.last_name = orNull(values.last_name);
  if (values.phone !== source.phone) patch.phone = orNull(values.phone);
  if (values.relationship !== source.relationship) {
    patch.relationship = orNull(values.relationship);
  }
  if (values.email !== source.email) patch.email = orNull(values.email);
  if (values.address_line1 !== source.address_line1) {
    patch.address_line1 = orNull(values.address_line1);
  }
  if (values.address_line2 !== source.address_line2) {
    patch.address_line2 = orNull(values.address_line2);
  }
  if (values.city !== source.city) patch.city = orNull(values.city);
  if (values.state !== source.state) patch.state = orNull(values.state);
  if (values.postal_code !== source.postal_code) patch.postal_code = orNull(values.postal_code);
  if (values.country !== source.country) patch.country = orNull(values.country);
  return patch;
};

/**
 * Fresh emergency contact for a driver with none on file (BAC-298): the owner
 * pair links it to the driver; `contact_type: "emergency"` is convention, the
 * link is what makes it theirs. The API wants at least one identity field
 * (name/email/phone) — enforced by the edit controller before dispatch.
 */
export const contactFormValuesToCreate = (
  values: EditDriverContactFormValues,
  driverUuid: string,
): PersonContactCreate => ({
  kind: "person",
  contact_type: "emergency",
  is_primary: true,
  owner_type: "drivers",
  owner_uuid: driverUuid,
  first_name: orNull(values.first_name),
  last_name: orNull(values.last_name),
  phone: orNull(values.phone),
  relationship: orNull(values.relationship),
  email: orNull(values.email),
  address_line1: orNull(values.address_line1),
  address_line2: orNull(values.address_line2),
  city: orNull(values.city),
  state: orNull(values.state),
  postal_code: orNull(values.postal_code),
  country: orNull(values.country),
});

// ── Fuel card (attributes only) ───────────────────────────────────────────────

export const toFuelCardFormValues = (
  card: FuelCardRead | null | undefined,
): EditDriverFuelCardFormValues => ({
  nickname: card?.nickname ?? "",
  billable: card == null ? "" : card.billable ? "true" : "false",
  auto_calculate: card == null ? "" : card.auto_calculate ? "true" : "false",
});

export const diffFuelCardValues = (
  card: FuelCardRead,
  values: EditDriverFuelCardFormValues,
): FuelCardUpdate => {
  const source = toFuelCardFormValues(card);
  const patch: FuelCardUpdate = {};
  if (values.nickname !== source.nickname) patch.nickname = orNull(values.nickname);
  if (values.billable !== "" && values.billable !== source.billable) {
    patch.billable = values.billable === "true";
  }
  if (values.auto_calculate !== "" && values.auto_calculate !== source.auto_calculate) {
    patch.auto_calculate = values.auto_calculate === "true";
  }
  return patch;
};

// ── Contract (reuses shared driver-contract schema) ───────────────────────────

export const hasContractChanges = (
  contract: DriverContractRead,
  values: Record<string, string>,
  toFormValues: (contract: DriverContractRead | null) => Record<string, string>,
): boolean => {
  const source = toFormValues(contract);
  return Object.keys(source).some((key) => source[key] !== values[key]);
};

export const isEmptyPatch = (patch: object): boolean => Object.keys(patch).length === 0;
