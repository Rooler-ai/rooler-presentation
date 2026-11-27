export { CandidatesBoard } from "./ui/candidates-board";
export {
  CANDIDATES_TAB_PARAM,
  CANDIDATES_TABS,
  isCandidatesTab,
  type CandidatesTab,
} from "./model/candidates-tabs";
export { CandidatesAddMenu } from "./ui/candidates-add-menu";
export { CandidateDetailView } from "./ui/detail/candidate-detail-view";
// The orientation event's "Record orientation" page (route under the candidate).
export {
  RecordOrientationPage,
  type RecordOrientationPageProps,
} from "./ui/orientation/record-orientation-page";
export { useCandidateDetailQuery } from "./hooks/use-candidate-detail-query";
// For app-layer invalidation of the candidate's interviews list (the meeting
// create dialog lives in features/hr-meetings and can't reach these keys).
export { hrCandidatesKeys } from "./api/query-keys";
export type { CandidateRow } from "./model/candidate-row";
export {
  useCreateCandidateMutation,
  useMoveCandidateMutation,
} from "./hooks/use-candidate-mutations";

// Sources live in entities/hr-pipeline — re-exported here for backwards
// compatibility with existing widget/candidate-form consumers.
export { usePipelineSourcesQuery } from "@/entities/hr-pipeline";
export {
  CreateCandidateDialog,
  type CreateCandidateDialogProps,
} from "./ui/create-candidate-dialog";
