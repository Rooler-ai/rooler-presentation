/**
 * Compensations API — driver/vendor charges or payments raised from a
 * source record, collected by payroll (drivers) or a vendor bill (vendors).
 * Same route shape per source (`/{source}/{uuid}/compensations`), different
 * generated client per source — dispatched here so the rest of the app calls
 * one API regardless of which source it's on.
 *
 * Aliased on import: the generated names (`workOrdersList`, `inspectionsList`, …)
 * are shared with each module's own main-resource CRUD in the same generated
 * file (`workOrdersListWorkOrders`, …) — unaliased, these would misread as
 * the wrong resource.
 */
import {
  workOrdersList as listWorkOrderCompensations,
  workOrdersCreate as createWorkOrderCompensation,
  workOrdersUpdate as updateWorkOrderCompensation,
  workOrdersDelete as deleteWorkOrderCompensation,
} from "@/shared/api/generated/work-orders/work-orders";
import {
  inspectionsList as listInspectionCompensations,
  inspectionsCreate as createInspectionCompensation,
  inspectionsUpdate as updateInspectionCompensation,
  inspectionsDelete as deleteInspectionCompensation,
} from "@/shared/api/generated/inspections/inspections";
import {
  claimsList as listClaimCompensations,
  claimsCreate as createClaimCompensation,
  claimsUpdate as updateClaimCompensation,
  claimsDelete as deleteClaimCompensation,
} from "@/shared/api/generated/claims/claims";
import {
  safetyTicketsList as listCitationCompensations,
  safetyTicketsCreate as createCitationCompensation,
  safetyTicketsUpdate as updateCitationCompensation,
  safetyTicketsDelete as deleteCitationCompensation,
} from "@/shared/api/generated/safety-tickets/safety-tickets";
import type {
  CompensationCreate,
  CompensationRead,
  CompensationUpdate,
} from "@/shared/api/generated/models";

import type { CompensationSource } from "../model/types";

interface SourceClient {
  list: (sourceUuid: string) => Promise<CompensationRead[]>;
  create: (sourceUuid: string, body: CompensationCreate) => Promise<CompensationRead>;
  update: (
    sourceUuid: string,
    compensationUuid: string,
    body: CompensationUpdate,
  ) => Promise<CompensationRead>;
  remove: (sourceUuid: string, compensationUuid: string) => Promise<void>;
}

const CLIENTS: Record<CompensationSource, SourceClient> = {
  work_order: {
    list: listWorkOrderCompensations,
    create: createWorkOrderCompensation,
    update: updateWorkOrderCompensation,
    remove: async (sourceUuid, compensationUuid) => {
      await deleteWorkOrderCompensation(sourceUuid, compensationUuid);
    },
  },
  inspection: {
    list: listInspectionCompensations,
    create: createInspectionCompensation,
    update: updateInspectionCompensation,
    remove: async (sourceUuid, compensationUuid) => {
      await deleteInspectionCompensation(sourceUuid, compensationUuid);
    },
  },
  claim: {
    list: listClaimCompensations,
    create: createClaimCompensation,
    update: updateClaimCompensation,
    remove: async (sourceUuid, compensationUuid) => {
      await deleteClaimCompensation(sourceUuid, compensationUuid);
    },
  },
  // A traffic ticket's fine charged to the driver (handoff safety 14 §1).
  citation: {
    list: listCitationCompensations,
    create: createCitationCompensation,
    update: updateCitationCompensation,
    remove: async (sourceUuid, compensationUuid) => {
      await deleteCitationCompensation(sourceUuid, compensationUuid);
    },
  },
};

export const compensationsApi = {
  list: (source: CompensationSource, sourceUuid: string): Promise<CompensationRead[]> =>
    CLIENTS[source].list(sourceUuid),

  create: (
    source: CompensationSource,
    sourceUuid: string,
    body: CompensationCreate,
  ): Promise<CompensationRead> => CLIENTS[source].create(sourceUuid, body),

  /** Only uncollected rows are editable; direction/mode/party are create-only. */
  update: (
    source: CompensationSource,
    sourceUuid: string,
    compensationUuid: string,
    body: CompensationUpdate,
  ): Promise<CompensationRead> => CLIENTS[source].update(sourceUuid, compensationUuid, body),

  remove: (
    source: CompensationSource,
    sourceUuid: string,
    compensationUuid: string,
  ): Promise<void> => CLIENTS[source].remove(sourceUuid, compensationUuid),
};
