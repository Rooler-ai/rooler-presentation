"use client";

import { TagBadgeList } from "@/entities/tag";

import type { LoadRowTag } from "../../model/load";

/** Tags embedded on the list row — same badge the AR picker and detail view use. */
export const TagsCell = ({ tags }: { tags: LoadRowTag[] }) => <TagBadgeList tags={tags} />;
