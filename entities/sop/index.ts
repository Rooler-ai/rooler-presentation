/**
 * SOP entity — the SOP library's read primitives (spec Part 3 S16, backend
 * handoff 20): types, labels, keys, read hooks, the shared PATCH, and
 * `SopHtml` (sanitized server HTML with the rule-block styling); from phase 3
 * (handoff 22) the reads in a language, the translation / attachment / link
 * calls (`sopExtrasApi`) and their labels; from phase 4 (handoff 25) the
 * live values (`useSopTokensQuery`) and the recurring duties
 * (`useSopDutiesQuery`, `sopPhase4Api`). The library
 * screens live in `features/sop-library`, the editor in `features/sop-editor`.
 * Import from `@/entities/sop` only.
 */
export { sopApi, sopExtrasApi, sopKeys, sopPhase4Api } from "./api";
export {
  SOP_ATTACHMENT_KINDS,
  SOP_ATTACHMENT_KIND_LABELS,
  SOP_LINK_TARGET_LABELS,
  SOP_LINK_TARGET_TYPES,
  SOP_REGULATORY_KINDS,
  SOP_REGULATORY_KIND_LABELS,
  sopAttachmentKindLabel,
  sopLinkTargetLabel,
  toSopLinkTargetType,
  toSopRegulatoryKind,
  type SopAttachment,
  type SopAttachmentKind,
  type SopLink,
  type SopLinkTargetType,
  type SopLinkWrite,
  type SopRegulatoryKind,
  type SopTranslationNote,
  type SopTranslationRow,
  SOP_CATEGORIES,
  SOP_CATEGORY_LABELS,
  SOP_CATEGORY_OPTIONS,
  SOP_DIFF_CHANGE_LABELS,
  SOP_STATUSES,
  SOP_STATUS_DOT_COLOR,
  SOP_STATUS_LABELS,
  SOP_STATUS_TEXT_CLASS,
  sopCategoryLabel,
  sopStatusLabel,
  toSopCategory,
  type Sop,
  type SopCategory,
  type SopCreate,
  type SopDetail,
  type SopDiff,
  type SopDiffBlock,
  type SopDiffChange,
  type SopDraftBrief,
  type SopDuty,
  type SopDutyCadence,
  type SopDutyWrite,
  type SopLiveValueHint,
  type SopStatus,
  type SopToken,
  type SopTokenValue,
  type SopUpdate,
  type SopVersion,
  type SopVersionBrief,
} from "./model";
export {
  SOP_COMMON_TRANSLATION_LANGUAGES,
  SOP_EDIT_LANGUAGE_PARAM,
  SOP_LANGUAGE_RE,
  SOP_READ_LANGUAGE_PARAM,
  isSopTranslatedRead,
  sopDraftIn,
  sopLanguageLabel,
  sopReadKeyFor,
  sopRequestedLanguage,
  SOP_LIBRARY_PATH,
  countSopDiffChanges,
  groupSopDiffBlocks,
  sopDiffParams,
  sopEditHref,
  sopHref,
  sopReadState,
  sopSourceDraft,
  sopVersionLabel,
  toggleSopVersionPick,
  type SopDiffGroup,
  type SopReadState,
  type SopSection,
} from "./lib";
export {
  SOPS_PAGE_SIZE,
  useApplySopDetail,
  useSopDiffQuery,
  useSopDutiesQuery,
  useSopQuery,
  useSopTokensQuery,
  useSopVersionQuery,
  useSopVersionsQuery,
  useSopsListQuery,
  useSopsQueryConfig,
  useUpdateSopMutation,
} from "./hooks";
export {
  SopDocumentBody,
  SopHtml,
  SopStatusBadge,
  SopStatusPill,
  useSopDocument,
  type SopDocument,
  type SopHtmlProps,
} from "./ui";
export { sopAckApi } from "./api/ack-requests";
export {
  sopDraftApi,
  type SopContentAllowlist,
  type SopDraft,
  type SopDraftSave,
  type SopImage,
  type SopPublishBody,
} from "./api/draft-requests";
export { useSopDraftQuery } from "./hooks/use-sop-draft";
