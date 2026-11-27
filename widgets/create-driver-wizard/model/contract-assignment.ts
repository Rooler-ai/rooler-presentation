/**
 * The optional assignment the Contract step patches onto the driver after the
 * contract (or the rehire) is written. It lives on the driver record, not the
 * contract, so it is its own write — shared by the Add-driver wizard and the
 * Hire / Rehire dialog so the two cannot drift.
 */
export interface ContractStepAssignmentValues {
  current_truck_uuid: string;
  current_trailer_uuid: string;
  /** Two slots of one "Dispatcher" control — at most one is non-empty. */
  current_dispatcher_uuid: string;
  managing_team_uuid: string;
}

/**
 * Every assignment field is company-bound: a unit must be AT the company, a
 * dispatcher / team must have access to it. A change of the target company
 * (the Rehire pick) empties all of them.
 */
export const COMPANY_BOUND_ASSIGNMENT_FIELDS = [
  "current_truck_uuid",
  "current_trailer_uuid",
  "current_dispatcher_uuid",
  "managing_team_uuid",
] as const satisfies readonly (keyof ContractStepAssignmentValues)[];

export type DriverAssignmentPatch = Partial<ContractStepAssignmentValues>;

/**
 * The driver PATCH for what was actually picked — an untouched section must
 * not clear an assignment made elsewhere in the meantime. One manager slot
 * only (a team wins): the backend clears the other (explainer #174 §3).
 */
export const contractStepAssignment = (
  values: ContractStepAssignmentValues,
): DriverAssignmentPatch => ({
  ...(values.current_truck_uuid ? { current_truck_uuid: values.current_truck_uuid } : {}),
  ...(values.current_trailer_uuid ? { current_trailer_uuid: values.current_trailer_uuid } : {}),
  ...(values.managing_team_uuid
    ? { managing_team_uuid: values.managing_team_uuid }
    : values.current_dispatcher_uuid
      ? { current_dispatcher_uuid: values.current_dispatcher_uuid }
      : {}),
});
