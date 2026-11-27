import { showComplianceWarnings } from "@/shared/ui/compliance-warnings-toast";

import {
  accountingDriverContractsCreateContract,
  accountingDriverContractsUpdateContract,
} from "@/shared/api/generated/accounting-driver-contracts/accounting-driver-contracts";
import {
  contactsCreateContact,
  contactsUpdateContact,
} from "@/shared/api/generated/contacts/contacts";
import {
  driverComplianceCreateNewDriverCompliance,
  driverComplianceUpdateExistingDriverCompliance,
} from "@/shared/api/generated/driver-compliance/driver-compliance";
import {
  driversPairTwoDrivers,
  driversUnpairDriverFromTeam,
  driversUpdateExistingDriver,
} from "@/shared/api/generated/drivers/drivers";
import { fuelCardsUpdate } from "@/shared/api/generated/fuel-cards/fuel-cards";
import type {
  DriverComplianceUpdate,
  DriverContractCreate,
  DriverContractUpdate,
  DriverUpdate,
  FuelCardUpdate,
  PersonContactCreate,
  PersonContactUpdate,
} from "@/shared/api/generated/models";

import type { CoDriverChange } from "./driver-edit-forms";

export interface SaveDriverEditsVars {
  driverUuid: string;
  /** Merged personal + assignment fields; null when nothing changed. */
  driverPatch: DriverUpdate | null;
  coDriver: CoDriverChange | null;
  contract:
    | { action: "update"; contractUuid: string; patch: DriverContractUpdate }
    | { action: "create"; data: DriverContractCreate }
    | null;
  /** `complianceUuid: null` = the driver has no record yet — create one. */
  compliance: { complianceUuid: string | null; patch: DriverComplianceUpdate } | null;
  contact:
    | { action: "update"; contactUuid: string; patch: PersonContactUpdate }
    | { action: "create"; data: PersonContactCreate }
    | null;
  fuelCard: { cardUuid: string; patch: FuelCardUpdate } | null;
  /**
   * Sends the driver PATCH (`useReassignConfirm`'s `reassign`): a truck /
   * trailer held by another driver is confirmed before it is taken. Resolves
   * `false` when the operator keeps the current holder.
   */
  reassign: (send: (override: boolean) => Promise<unknown>) => Promise<boolean>;
}

/**
 * The requests of one Save on the driver detail page (the body of
 * `useSaveDriverEditsMutation`): only the endpoints whose card changed. The
 * driver's own PATCH runs first and alone — it is the one write the operator
 * may still turn down (equipment held by another driver), and declining must
 * leave every card unsaved. Pair/unpair follow it (both touch the driver row);
 * the unrelated resources go in parallel. Resolves `false` when that
 * reassignment was declined; rejects when any request is refused (the others
 * may already be saved — the hook refetches).
 */
export async function saveDriverEdits(vars: SaveDriverEditsVars): Promise<boolean> {
  if (vars.driverPatch) {
    const patch = vars.driverPatch;
    const saved = await vars.reassign((override) =>
      driversUpdateExistingDriver(vars.driverUuid, { ...patch, override }),
    );
    if (!saved) return false;
  }

  const pairing = async () => {
    if (vars.coDriver?.action === "pair") {
      const paired = await driversPairTwoDrivers({
        primary_driver_uuid: vars.driverUuid,
        secondary_driver_uuid: vars.coDriver.secondaryUuid,
      });
      // The pair is saved; the toast says if compliance would block either driver.
      showComplianceWarnings(paired);
    } else if (vars.coDriver?.action === "unpair") {
      await driversUnpairDriverFromTeam({ driver_uuid: vars.driverUuid });
    }
  };

  await Promise.all([
    pairing(),
    vars.contract
      ? vars.contract.action === "update"
        ? accountingDriverContractsUpdateContract(vars.contract.contractUuid, vars.contract.patch)
        : accountingDriverContractsCreateContract(vars.contract.data)
      : null,
    vars.compliance
      ? vars.compliance.complianceUuid
        ? driverComplianceUpdateExistingDriverCompliance(
            vars.compliance.complianceUuid,
            vars.compliance.patch,
          )
        : driverComplianceCreateNewDriverCompliance(vars.driverUuid, {
            ...vars.compliance.patch,
            // Create's endorsement_list is `string[]`, update's is nullable.
            endorsement_list: vars.compliance.patch.endorsement_list ?? undefined,
          })
      : null,
    vars.contact
      ? vars.contact.action === "update"
        ? // `kind` rides along as the union discriminator the endpoint expects.
          contactsUpdateContact(vars.contact.contactUuid, {
            kind: "person",
            ...vars.contact.patch,
          })
        : contactsCreateContact(vars.contact.data)
      : null,
    vars.fuelCard ? fuelCardsUpdate(vars.fuelCard.cardUuid, vars.fuelCard.patch) : null,
  ]);
  return true;
}
