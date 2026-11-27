/**
 * Tag entity — public API for the generic owner-based tagging system.
 * Import only from `@/entities/tag` (keeps features free of `generated/`).
 */
export * from "./model";
export * from "./lib";
export * from "./ui";
export { tagsApi, tagKeys } from "./api";
export {
  useTagsListQuery,
  type TagsListQueryParams,
  useOwnerTagsQuery,
  useTagDetailQuery,
  useTagItemsQuery,
  useAttachTag,
  useDetachTag,
  useCreateTag,
  useUpdateTag,
  useDeleteTag,
} from "./hooks";
