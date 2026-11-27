"use client";

import {
  DriverAssignmentsEditCard,
  DriverComplianceEditCard,
  DriverContactEditCard,
  DriverContractEditCard,
  DriverFuelCardEditCard,
} from "./driver-edit-cards";
import type { DriverEditMode } from "./use-driver-edit-mode";

/**
 * Edit-mode body of the Main tab (Figma 1660:118751): the six info cards as
 * forms in the same 3-per-row grid. The stats strip and the profit chart are
 * hidden — edit mode is about the records, not the analytics. The Mobile app
 * card is deliberately absent (block pending redesign), its slot stays empty.
 */
export function DriverEditMain({ edit }: { edit: DriverEditMode }) {
  return (
    /* Cards stretch to their row and the second row takes the leftover column
       height, so the white card surfaces always reach the bottom of the page. */
    <div className="grid flex-1 grid-cols-1 gap-1 md:grid-cols-3 md:grid-rows-[auto_1fr]">
      <DriverAssignmentsEditCard
        form={edit.forms.assignments}
        isPool={edit.isPool}
        companyUuid={edit.companyUuid}
      />
      <DriverContractEditCard
        form={edit.forms.contract}
        preferencesForm={edit.forms.preferences}
        contract={edit.records.contract}
        isPool={edit.isPool}
      />
      <DriverFuelCardEditCard form={edit.forms.fuelCard} card={edit.records.fuelCard} />
      <DriverComplianceEditCard
        form={edit.forms.compliance}
        isPool={edit.isPool}
        hasRecord={edit.records.compliance !== null}
      />
      <DriverContactEditCard form={edit.forms.contact} hasContact={edit.records.contact !== null} />
    </div>
  );
}
