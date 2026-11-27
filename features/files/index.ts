/**
 * Files feature — public API.
 * Import from `@/features/files` only; avoid deep imports.
 */
export {
  AttachmentTree,
  type AttachmentTreeProps,
  FileUploadDialog,
  type FileUploadDialogProps,
  FilesSection,
  type FilesSectionProps,
  OwnerFilesSection,
  type OwnerFilesSectionProps,
  type OwnerFilesSectionLayout,
  type OwnerFilesSectionVariant,
} from "./ui";
export {
  useFilesQuery,
  useUploadFilesMutation,
  useDeleteFileMutation,
  useCreateFolderMutation,
} from "./hooks";
export { filesApi, filesKeys } from "./api";
export type { File, Folder, OwnerType } from "./api";
export { foldersToAttachments } from "./lib";
