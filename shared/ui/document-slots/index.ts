/**
 * Document slots — a fixed list of documents a record must hold (a
 * candidate's driver qualification file, a truck's binder), drawn as a tile
 * grid, a rail checklist with status pills, and the slot modal (the file,
 * View / Download, the upload well). Presentational: each domain feeds its
 * slots and decides what an upload does.
 */
export {
  DOCUMENT_SLOT_STATUS_PILL,
  DOCUMENT_SLOT_TONE_CLASS,
  type DocumentSlotPill,
  type DocumentSlotStatus,
  type DocumentSlotTone,
} from "./document-slot-status";
export {
  DocumentSlotStatusPill,
  type DocumentSlotStatusPillProps,
} from "./document-slot-status-pill";
export { DocumentSlotTile, type DocumentSlotTileProps } from "./document-slot-tile";
export {
  DocumentSlotsGridCard,
  type DocumentSlotGridItem,
  type DocumentSlotsGridCardProps,
} from "./document-slots-grid-card";
export {
  DocumentSlotsRailCard,
  type DocumentSlotRailItem,
  type DocumentSlotsRailCardProps,
} from "./document-slots-rail-card";
export {
  DocumentSlotModal,
  type DocumentSlotModalFile,
  type DocumentSlotModalFileAction,
  type DocumentSlotModalProps,
  type DocumentSlotModalUpload,
} from "./document-slot-modal";
export { useDocumentSlotPicker, type DocumentSlotPicker } from "./use-document-slot-picker";
