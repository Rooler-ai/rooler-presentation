/**
 * HR Leave Requests — type seam over the generated `hr-leave-requests` client.
 * Features import from here, not from `shared/api/generated/*` directly.
 */
export type {
  LeaveConvert,
  LeaveEnd,
  LeaveRequestRead,
  LeaveRequestUpdate,
  LeaveSettingsRead,
  LeaveSettingsWrite,
  OffboardingReasonRead,
  ReturnCheck,
  PageLeaveRequestRead,
  HrLeaveRequestsListCompanyLeaveRequestsParams,
} from "@/shared/api/generated/models";

export { LeaveRequestStatus, LeaveType } from "@/shared/api/generated/models";
