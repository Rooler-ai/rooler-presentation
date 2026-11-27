"use client";

import { createContext, useContext } from "react";

/**
 * Actions one panel of the claim page asks another to run — e.g. "Add a
 * stakeholder first" in the Add activity dialog opens the Stakeholders card's
 * Add a person. The claim screen provides them; outside it they do nothing.
 */
export interface ClaimPageActions {
  /** Opens the Stakeholders card's Add a person, with `role` already picked when given. */
  requestAddPerson: (role?: string) => void;
}

export const ClaimPageActionsContext = createContext<ClaimPageActions>({
  requestAddPerson: () => undefined,
});

export const useClaimPageActions = () => useContext(ClaimPageActionsContext);
