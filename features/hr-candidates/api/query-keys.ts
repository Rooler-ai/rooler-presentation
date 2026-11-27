/** Query-key factory for HR Candidates (company-scoped). */
import { createQueryKeys, type QueryScope } from "@/shared/api/create-query-keys";

const base = createQueryKeys("hr-candidates");

export const hrCandidatesKeys = {
  ...base,
  /** Every board read, whatever its filters — what a board refetch invalidates. */
  boards: (scopeKey: QueryScope) => base.sub(scopeKey, "board"),
  /** The kanban's board (`BoardRead`), by the toolbar's search / filters. */
  board: (scopeKey: QueryScope, params: { search?: string; filters?: string }) =>
    base.sub(scopeKey, "board", params),
  /** Every KPI summary read, whatever its filters. */
  summaries: (scopeKey: QueryScope) => base.sub(scopeKey, "summary"),
  /** The KPI tiles (`CandidatesSummaryRead`), by the toolbar's search / filters. */
  summary: (scopeKey: QueryScope, params: { search?: string; filters?: string }) =>
    base.sub(scopeKey, "summary", params),
  /** Add candidate's consent wording/version + position list (`IntakeFormRead`), per target company. */
  intakeForm: (scopeKey: QueryScope, companyUuid: string) =>
    base.sub(scopeKey, "intake-form", companyUuid),
  /** Add candidate's duplicate check (`CaseMatchRead[]`) in the target company, by what's typed so far. */
  match: (scopeKey: QueryScope, companyUuid: string, phone: string, email: string) =>
    base.sub(scopeKey, "match", { companyUuid, phone, email }),
  interviews: (scopeKey: QueryScope, uuid: string) => base.sub(scopeKey, "interviews", uuid),
  /** The candidate's hiring case (`CaseDetailRead`) — steps, blockers, duplicates. */
  hiringCase: (scopeKey: QueryScope, uuid: string) => base.sub(scopeKey, "hiring-case", uuid),
  application: (scopeKey: QueryScope, uuid: string) => base.sub(scopeKey, "application", uuid),
  /** The person behind a case (`GET /hr/hiring/persons/{uuid}` → `PersonRead`), by person uuid. */
  person: (scopeKey: QueryScope, personUuid: string) => base.sub(scopeKey, "person", personUuid),
  activity: (scopeKey: QueryScope, uuid: string) => base.sub(scopeKey, "activity", uuid),
  /** One AI call's turns, for an Activity call card's transcript. */
  callTranscript: (scopeKey: QueryScope, callUuid: string) =>
    base.sub(scopeKey, "call-transcript", callUuid),
  documentsGrid: (scopeKey: QueryScope, uuid: string) => base.sub(scopeKey, "documents-grid", uuid),
  pev: (scopeKey: QueryScope, uuid: string) => base.sub(scopeKey, "pev", uuid),
  /** The archive dialog's eligible-again preview (`ArchivePreviewRead`) for one reason. */
  archivePreview: (scopeKey: QueryScope, uuid: string, reason: string) =>
    base.sub(scopeKey, "archive-preview", { uuid, reason }),
  /** What still blocks Move to Active (`HireGateRead`). */
  hireGate: (scopeKey: QueryScope, uuid: string) => base.sub(scopeKey, "hire-gate", uuid),
};
