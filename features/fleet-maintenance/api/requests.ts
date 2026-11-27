/**
 * Thin wrappers over the generated fleet-maintenance client — one adapter file to
 * fix if the backend relocates the tag on a regen.
 */
import {
  fleetMaintenanceArchiveCompanyMaintenance,
  fleetMaintenanceCompleteCompanyMaintenance,
  fleetMaintenanceCreateCompanyMaintenance,
  fleetMaintenanceCreateMaintenanceTask,
  fleetMaintenanceDeleteCompanyMaintenance,
  fleetMaintenanceDeleteMaintenanceTask,
  fleetMaintenanceGetCompanyMaintenance,
  fleetMaintenanceListCompanyMaintenance,
  fleetMaintenanceBulkCreateCompanyMaintenance,
  fleetMaintenanceListMaintenanceRecords,
  fleetMaintenanceListMaintenanceTasks,
  fleetMaintenanceMaintenanceCounts,
  fleetMaintenanceUnarchiveCompanyMaintenance,
  fleetMaintenanceUpdateCompanyMaintenance,
  fleetMaintenanceUpdateMaintenanceTask,
} from "@/shared/api/generated/fleet-maintenance/fleet-maintenance";

import type {
  FleetMaintenanceListCompanyMaintenanceParams,
  MaintenanceBulkCreate,
  MaintenanceCreate,
  MaintenanceRecordCreate,
  MaintenanceTaskCreate,
  MaintenanceTaskUpdate,
  MaintenanceUpdate,
} from "../model/types";

export const fleetMaintenanceApi = {
  list: (params: FleetMaintenanceListCompanyMaintenanceParams) =>
    fleetMaintenanceListCompanyMaintenance(params),
  counts: (params: FleetMaintenanceListCompanyMaintenanceParams) =>
    fleetMaintenanceMaintenanceCounts(params),
  get: (uuid: string) => fleetMaintenanceGetCompanyMaintenance(uuid),
  create: (data: MaintenanceCreate) => fleetMaintenanceCreateCompanyMaintenance(data),
  /** One item per vehicle in `truck_uuids` / `trailer_uuids`; all-or-nothing. */
  bulkCreate: (data: MaintenanceBulkCreate) => fleetMaintenanceBulkCreateCompanyMaintenance(data),
  update: (uuid: string, data: MaintenanceUpdate) =>
    fleetMaintenanceUpdateCompanyMaintenance(uuid, data),
  remove: (uuid: string) => fleetMaintenanceDeleteCompanyMaintenance(uuid),
  archive: (uuid: string) => fleetMaintenanceArchiveCompanyMaintenance(uuid),
  unarchive: (uuid: string) => fleetMaintenanceUnarchiveCompanyMaintenance(uuid),
  complete: (uuid: string, data: MaintenanceRecordCreate) =>
    fleetMaintenanceCompleteCompanyMaintenance(uuid, data),
  records: (uuid: string) => fleetMaintenanceListMaintenanceRecords(uuid),

  listTasks: (uuid: string) => fleetMaintenanceListMaintenanceTasks(uuid),
  createTask: (uuid: string, data: MaintenanceTaskCreate) =>
    fleetMaintenanceCreateMaintenanceTask(uuid, data),
  updateTask: (uuid: string, taskUuid: string, data: MaintenanceTaskUpdate) =>
    fleetMaintenanceUpdateMaintenanceTask(uuid, taskUuid, data),
  removeTask: (uuid: string, taskUuid: string) =>
    fleetMaintenanceDeleteMaintenanceTask(uuid, taskUuid),
};
