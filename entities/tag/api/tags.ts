/**
 * Tag API facade over the generated `/tags` client.
 * Keeps callers inside the slice independent from `shared/api/generated`.
 */
import {
  tagsAttachTagEndpoint,
  tagsCreateTagEndpoint,
  tagsDeleteTagEndpoint,
  tagsDetachTagEndpoint,
  tagsGetTagEndpoint,
  tagsListTagsEndpoint,
  tagsListItemsWithTag,
  tagsListTagsForOwner,
  tagsUpdateTagEndpoint,
} from "@/shared/api/generated/tags/tags";
import type {
  TagAssignByName,
  TagCreate,
  TagUpdate,
  TagsListTagsEndpointParams,
} from "@/shared/api/generated/models";

export const tagsApi = {
  list: (params?: TagsListTagsEndpointParams) => tagsListTagsEndpoint(params),
  detail: (uuid: string) => tagsGetTagEndpoint(uuid),
  create: (body: TagCreate) => tagsCreateTagEndpoint(body),
  update: (uuid: string, body: TagUpdate) => tagsUpdateTagEndpoint(uuid, body),
  delete: (uuid: string) => tagsDeleteTagEndpoint(uuid),
  attach: (body: TagAssignByName) => tagsAttachTagEndpoint(body),
  detach: (tagUuid: string, ownerType: string, ownerUuid: string) =>
    tagsDetachTagEndpoint(tagUuid, ownerType, ownerUuid),
  listForOwner: (ownerType: string, ownerUuid: string) =>
    tagsListTagsForOwner(ownerType, ownerUuid),
  itemsWithTag: (tagUuid: string, ownerType?: string) =>
    tagsListItemsWithTag(tagUuid, ownerType ? { owner_type: ownerType } : undefined),
};
