/**
 * Thin wrappers over the generated hr-candidates / hr-pipeline clients — one
 * adapter file to fix if the backend relocates these tags on a regen.
 */
import {
  hrCandidatesCandidatesQueryConfig,
  hrCandidatesGetCandidatesSummary,
  hrCandidatesGetCompanyCandidateBoard,
  hrCandidatesGetCompanyCandidate,
  hrCandidatesListCompanyCandidates,
  hrCandidatesMoveCompanyCandidate,
  hrCandidatesPreviewCandidateArchive,
  hrCandidatesSnoozeCandidateResurface,
  hrCandidatesStopCandidateResurface,
  hrCandidatesUpdateCompanyCandidate,
} from "@/shared/api/generated/hr-candidates/hr-candidates";
import {
  hrHiringCasesCreateHiringCase,
  hrHiringCasesHiringCaseIntakeForm,
  hrHiringCasesMatchHiringCases,
} from "@/shared/api/generated/hr-hiring-cases/hr-hiring-cases";
import { hrInterviewsListCompanyInterviews } from "@/shared/api/generated/hr-interviews/hr-interviews";
import { companyRequestOptions } from "@/shared/tenancy";

import type {
  ArchiveReason,
  CandidateMove,
  ResurfaceSnoozeMonths,
  CandidateUpdate,
  CaseCreate,
  HrCandidatesGetCandidatesSummaryParams,
  HrCandidatesGetCompanyCandidateBoardParams,
  HrCandidatesListCompanyCandidatesParams,
  HrHiringCasesMatchHiringCasesParams,
  HrInterviewsListCompanyInterviewsParams,
} from "@/shared/api/generated/models";

export const hrCandidatesApi = {
  list: (params: HrCandidatesListCompanyCandidatesParams) =>
    hrCandidatesListCompanyCandidates(params),
  get: (uuid: string) => hrCandidatesGetCompanyCandidate(uuid),
  update: (uuid: string, data: CandidateUpdate) => hrCandidatesUpdateCompanyCandidate(uuid, data),
  queryConfig: () => hrCandidatesCandidatesQueryConfig(),
  /**
   * The kanban in one read (`BoardRead`): every stage with its cards under the
   * list's search / filters, its total and its over-limit count.
   */
  board: (params: HrCandidatesGetCompanyCandidateBoardParams) =>
    hrCandidatesGetCompanyCandidateBoard(params),
  /** The five KPI tiles (`CandidatesSummaryRead`) over the rows the list returns for these params. */
  summary: (params: HrCandidatesGetCandidatesSummaryParams) =>
    hrCandidatesGetCandidatesSummary(params),
  /**
   * "Add candidate" starts a hiring case (`POST /hr/hiring-cases` → `CaseDetailRead`):
   * the person (matched by email / phone), the pinned pipeline and its steps.
   * The case uuid is the candidate uuid. The route, the intake form and the
   * match need ONE company (`requires_company`, 422 under several): the
   * target company goes in the header (`companyRequestOptions`) — not
   * `params`, which would replace match's own query params.
   */
  create: (data: CaseCreate, companyUuid: string | null) =>
    hrHiringCasesCreateHiringCase(data, companyRequestOptions(companyUuid)),
  /** Add candidate: the consent wording (with the carrier's name) + version, and the position list. */
  intakeForm: (companyUuid: string) =>
    hrHiringCasesHiringCaseIntakeForm(companyRequestOptions(companyUuid)),
  /** Add candidate › "Duplicates, checked as you type" — every match by phone/email. */
  match: (params: HrHiringCasesMatchHiringCasesParams, companyUuid: string) =>
    hrHiringCasesMatchHiringCases(params, companyRequestOptions(companyUuid)),
  move: (uuid: string, data: CandidateMove) => hrCandidatesMoveCompanyCandidate(uuid, data),
  /**
   * The archive dialog's "Eligible again on …" for a reason (`ArchivePreviewRead`).
   * Nothing is written; organization-wide (the case's company is found from it).
   */
  archivePreview: (uuid: string, reason: ArchiveReason) =>
    hrCandidatesPreviewCandidateArchive(uuid, { reason }),
  /** Snooze an Eligible again card 3, 6 or 12 months (answers the candidate). */
  snoozeResurface: (uuid: string, months: ResurfaceSnoozeMonths) =>
    hrCandidatesSnoozeCandidateResurface(uuid, { months }),
  /** "Don't resurface": no eligible-again date any more (answers the candidate). */
  stopResurface: (uuid: string) => hrCandidatesStopCandidateResurface(uuid),
  listInterviews: (params: HrInterviewsListCompanyInterviewsParams) =>
    hrInterviewsListCompanyInterviews(params),
};
