import type {
  AttachmentCreateKind,
  AttachmentRead,
  DiffBlock,
  DiffBlockChange,
  DiffRead,
  DraftBrief,
  DutyRead,
  DutyWrite,
  DutyWriteCadence,
  LiveValueHint,
  LinkRead,
  LinkWrite,
  LinkWriteTargetType,
  SopCreate,
  SopCreateCategory,
  SopDetail,
  SopRead,
  SopReadStatus,
  SopToken,
  SopTokenValue,
  SopUpdate,
  TranslationNote,
  TranslationRow,
  VersionBrief,
  VersionRead,
} from "@/shared/api/generated/models";

/** A library row (`GET /core/sops`). */
export type Sop = SopRead;
/** One SOP's page read (`GET /core/sops/{uuid}`): the row plus `current_html` and the rest. */
export type { SopDetail };
/** A version in the history and on the read (`current_version`, `upcoming_version`). */
export type SopVersionBrief = VersionBrief;
/** One version with its content, `html`, `markdown`. */
export type SopVersion = VersionRead;
export type SopDraftBrief = DraftBrief;
export type SopDiff = DiffRead;
export type SopDiffBlock = DiffBlock;
export type SopDiffChange = DiffBlockChange;
export type SopStatus = SopReadStatus;
export type SopCategory = SopCreateCategory;
export type { SopCreate, SopUpdate };
/** An attachment of a version (`attachments`) or of the next one (`pending_attachments`). */
export type SopAttachment = AttachmentRead;
export type SopAttachmentKind = AttachmentCreateKind;
/** What the SOP links to, as read (`links`) and as written (`PUT …/links`). */
export type SopLink = LinkRead;
export type SopLinkWrite = LinkWrite;
export type SopLinkTargetType = LinkWriteTargetType;
/** The read's `translation` (the text is a translation) and an editor's `translations` row. */
export type SopTranslationNote = TranslationNote;
export type SopTranslationRow = TranslationRow;
/** A live value an SOP can show (`GET /core/sop-tokens`) and its value in one company. */
export type { SopToken, SopTokenValue };
/** An amount typed in the draft that equals a live value (`live_value_hints`). */
export type SopLiveValueHint = LiveValueHint;
/** A recurring duty as read (`schedule`, `next_on`, …) and as written (`PUT …/duties`). */
export type SopDuty = DutyRead;
export type SopDutyWrite = DutyWrite;
export type SopDutyCadence = DutyWriteCadence;
