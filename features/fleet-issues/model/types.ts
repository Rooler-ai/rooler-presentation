/**
 * Type seam for Fleet Issues. UI imports from here, never from `generated/`
 * directly (adapter boundary — see architecture ADRs).
 */
import type {
  DisplayStatus,
  FleetIssuesListCompanyIssuesParams,
  IssueCounts,
  IssueStatus,
  IssueTaskCreate,
  IssueTaskRead,
  IssueTaskUpdate,
  ProcedureRef,
  TaskStatus,
  TrailerRef,
  WorkOrderRef,
  IssueCreate as GeneratedIssueCreate,
  IssueListRead as GeneratedIssueListRead,
  IssueRead as GeneratedIssueRead,
  IssueUpdate as GeneratedIssueUpdate,
  AppFleetIssuesSchemasIssueDriverRef as DriverRef,
  AppFleetIssuesSchemasIssueTruckRef as TruckRef,
  AppFleetIssuesSchemasIssueProcedureCategoryRef as IssueProcedureCategoryRef,
} from "@/shared/api/generated/models";

/**
 * Service-tracking fields the backend persists on issues but that aren't in the
 * published OpenAPI spec yet (the UI is ahead of backend codegen). Declared here
 * at the adapter seam so the rest of the feature stays decoupled from
 * `generated/`. DELETE these and revert to the plain generated types once the
 * spec at OPENAPI_SPEC_URL includes them and `orval` regenerates the fields.
 */
interface IssueTrackingWriteFields {
  track_by_date?: boolean | null;
  next_expiry_date?: string | null;
  prev_service_at?: string | null;
  date_repeats?: boolean | null;
  date_interval_days?: number | null;
  date_advance_notice_message?: string | null;
  track_by_miles?: boolean | null;
  // Mileage values round-trip as decimal strings (Pydantic `Decimal`).
  next_due_miles?: string | null;
  previous_due_miles?: string | null;
  miles_repeats?: boolean | null;
  odometer_interval_miles?: string | null;
  miles_advance_notice_message?: string | null;
}

/**
 * Read shape: tracking toggles always come back as booleans, value fields are
 * nullable, plus backend-computed read-only values (days/miles remaining, etc.).
 */
interface IssueTrackingReadFields {
  track_by_date: boolean;
  next_expiry_date?: string | null;
  prev_service_at?: string | null;
  date_repeats: boolean;
  date_interval_days?: number | null;
  date_advance_notice_message?: string | null;
  track_by_miles: boolean;
  next_due_miles?: string | null;
  previous_due_miles?: string | null;
  miles_repeats: boolean;
  odometer_interval_miles?: string | null;
  miles_advance_notice_message?: string | null;
  // Computed, read-only.
  days_until_expiry?: number | null;
  current_odometer?: string | null;
  miles_until_due?: string | null;
  is_recurring?: boolean | null;
}

export type IssueRead = GeneratedIssueRead & IssueTrackingReadFields;
export type IssueListRead = GeneratedIssueListRead & IssueTrackingReadFields;
export type IssueCreate = GeneratedIssueCreate & IssueTrackingWriteFields;
export type IssueUpdate = GeneratedIssueUpdate & IssueTrackingWriteFields;

export type {
  DisplayStatus,
  DriverRef,
  FleetIssuesListCompanyIssuesParams,
  IssueCounts,
  IssueProcedureCategoryRef,
  IssueStatus,
  IssueTaskCreate,
  IssueTaskRead,
  IssueTaskUpdate,
  ProcedureRef,
  TaskStatus,
  TrailerRef,
  TruckRef,
  WorkOrderRef,
};

export { DisplayStatus as DisplayStatusEnum } from "@/shared/api/generated/models";
export { IssueStatus as IssueStatusEnum } from "@/shared/api/generated/models";
export { TaskStatus as TaskStatusEnum } from "@/shared/api/generated/models";
