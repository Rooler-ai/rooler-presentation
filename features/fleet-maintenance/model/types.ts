/**
 * Type seam for Fleet Maintenance. UI imports from here, never from `generated/`
 * directly (adapter boundary — see architecture ADRs).
 */
import type {
  DisplayStatus,
  FleetMaintenanceListCompanyMaintenanceParams,
  MaintenanceCounts,
  MaintenanceBulkCreate,
  MaintenanceCreate,
  MaintenanceListRead,
  MaintenanceRead,
  MaintenanceRecordCreate,
  MaintenanceRecordRead,
  MaintenanceTaskCreate,
  MaintenanceTaskRead,
  MaintenanceTaskUpdate,
  MaintenanceUpdate,
  PageMaintenanceListRead,
  ProcedureRef,
  TaskStatus,
  TrailerRef,
  AppCoreSchemasFileManagementUserSummary as UserSummary,
  AppFleetMaintenanceSchemasMaintenanceProcedureCategoryRef as MaintenanceProcedureCategoryRef,
  AppFleetMaintenanceSchemasMaintenanceTruckRef as MaintenanceTruckRef,
  AppFleetMaintenanceSchemasMaintenanceDepartmentRef as DepartmentRef,
} from "@/shared/api/generated/models";

export type {
  DepartmentRef,
  DisplayStatus,
  FleetMaintenanceListCompanyMaintenanceParams,
  MaintenanceCounts,
  MaintenanceBulkCreate,
  MaintenanceCreate,
  MaintenanceListRead,
  MaintenanceProcedureCategoryRef,
  MaintenanceRead,
  MaintenanceRecordCreate,
  MaintenanceRecordRead,
  MaintenanceTaskCreate,
  MaintenanceTaskRead,
  MaintenanceTaskUpdate,
  MaintenanceTruckRef,
  MaintenanceUpdate,
  PageMaintenanceListRead,
  ProcedureRef,
  TaskStatus,
  TrailerRef,
  UserSummary,
};

export { DisplayStatus as DisplayStatusEnum } from "@/shared/api/generated/models";
export { TaskStatus as TaskStatusEnum } from "@/shared/api/generated/models";
