/**
 * Thin wrappers over the generated `hr-leave-requests` client — one adapter
 * file to fix if the backend relocates the tag on a regen.
 */
import {
  hrLeaveRequestsApproveCompanyLeaveRequest,
  hrLeaveRequestsConvertCompanyLeaveRequest,
  hrLeaveRequestsCreateCompanyLeaveRequest,
  hrLeaveRequestsEndCompanyLeaveRequest,
  hrLeaveRequestsGetLeaveSettings,
  hrLeaveRequestsLeaveRequestsQueryConfig,
  hrLeaveRequestsListCompanyLeaveRequests,
  hrLeaveRequestsPutLeaveSettings,
  hrLeaveRequestsRejectCompanyLeaveRequest,
  hrLeaveRequestsUpdateCompanyLeaveRequest,
} from "@/shared/api/generated/hr-leave-requests/hr-leave-requests";
import {
  hrOffboardingTemplatesListOffboardingReasonsRoute,
  hrOffboardingTemplatesListOffboardingTemplatesRoute,
} from "@/shared/api/generated/hr-offboarding-templates/hr-offboarding-templates";
import type { LeaveDecision, LeaveRequestCreate } from "@/shared/api/generated/models";

import type {
  HrLeaveRequestsListCompanyLeaveRequestsParams,
  LeaveConvert,
  LeaveEnd,
  LeaveRequestUpdate,
  LeaveSettingsWrite,
} from "../model/types";

export const hrLeaveRequestsApi = {
  list: (params: HrLeaveRequestsListCompanyLeaveRequestsParams) =>
    hrLeaveRequestsListCompanyLeaveRequests(params),
  create: (data: LeaveRequestCreate) => hrLeaveRequestsCreateCompanyLeaveRequest(data),
  approve: (uuid: string, decision?: LeaveDecision) =>
    hrLeaveRequestsApproveCompanyLeaveRequest(uuid, decision),
  reject: (uuid: string, decision?: LeaveDecision) =>
    hrLeaveRequestsRejectCompanyLeaveRequest(uuid, decision),
  update: (uuid: string, data: LeaveRequestUpdate) =>
    hrLeaveRequestsUpdateCompanyLeaveRequest(uuid, data),
  end: (uuid: string, data: LeaveEnd) => hrLeaveRequestsEndCompanyLeaveRequest(uuid, data),
  convert: (uuid: string, data: LeaveConvert) =>
    hrLeaveRequestsConvertCompanyLeaveRequest(uuid, data),
  getSettings: () => hrLeaveRequestsGetLeaveSettings(),
  putSettings: (data: LeaveSettingsWrite) => hrLeaveRequestsPutLeaveSettings(data),
  offboardingReasons: () => hrOffboardingTemplatesListOffboardingReasonsRoute(),
  offboardingTemplates: () => hrOffboardingTemplatesListOffboardingTemplatesRoute({ limit: 100 }),
  queryConfig: () => hrLeaveRequestsLeaveRequestsQueryConfig(),
};
