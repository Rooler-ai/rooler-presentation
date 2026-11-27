/**
 * Thin wrapper over the generated hr-interviews client — one adapter file to fix
 * if the backend relocates this tag on a regen. The meetings calendar reads the
 * company-wide interview feed (`GET /api/v1/hr/interviews`), a single interview
 * (`GET /api/v1/hr/interviews/{uuid}`), and edits it (`PATCH …/{uuid}`).
 */
import {
  hrInterviewsCreateCompanyInterview,
  hrInterviewsDeleteCompanyInterview,
  hrInterviewsGetCompanyInterview,
  hrInterviewsListCompanyInterviews,
  hrInterviewsUpdateCompanyInterview,
} from "@/shared/api/generated/hr-interviews/hr-interviews";
import { hrCandidatesListCompanyCandidates } from "@/shared/api/generated/hr-candidates/hr-candidates";
import { usersGetUsers } from "@/shared/api/generated/users/users";
import { integrationsListConnections } from "@/shared/api/generated/integrations/integrations";

import type {
  HrCandidatesListCompanyCandidatesParams,
  HrInterviewsListCompanyInterviewsParams,
  InterviewCreate,
  InterviewUpdate,
} from "@/shared/api/generated/models";

export const hrMeetingsApi = {
  listInterviews: (params: HrInterviewsListCompanyInterviewsParams) =>
    hrInterviewsListCompanyInterviews(params),
  getInterview: (uuid: string) => hrInterviewsGetCompanyInterview(uuid),
  updateInterview: (uuid: string, data: InterviewUpdate) =>
    hrInterviewsUpdateCompanyInterview(uuid, data),
  deleteInterview: (uuid: string) => hrInterviewsDeleteCompanyInterview(uuid),
  createInterview: (data: InterviewCreate) => hrInterviewsCreateCompanyInterview(data),
  // Candidate options for the "new meeting" picker.
  listCandidates: (params: HrCandidatesListCompanyCandidatesParams) =>
    hrCandidatesListCompanyCandidates(params),
  // Company users (`GET /api/v1/core/users`) for the interviewer picker.
  listUsers: (page: number, limit: number) => usersGetUsers({ page, limit }),
  // The caller's usable integration connections (`GET /api/v1/integrations/connections`) —
  // used to tell which calendars (Google / Outlook) and meeting types (Zoom) are connected.
  listConnections: () => integrationsListConnections(),
};
