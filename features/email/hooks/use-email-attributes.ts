"use client";

import { useMemo } from "react";

import {
  useCreateEmailAttribute,
  useDeleteEmailAttribute,
  useEmailAttributesList,
  useEmailAttributesSnapshot,
  type EmailAttribute,
} from "@/entities/email";

/**
 * The tracked-thread list as `features/email` reads it. A thin layer over
 * `entities/email` — the data itself is cross-feature and lives there.
 */

export {
  useEmailAttributesList,
  useIsEmailAttributesLoading,
  useEmailAttributesError,
  useEmailAttributesLastFetched,
  useHasReceivedEmailAttributes,
} from "@/entities/email";

export function useEmailAttributesTotalCount(): number {
  return useEmailAttributesSnapshot().totalCount;
}

/** Unread threads that are not linked to a load. */
export function useEmailUntrackedUnreadCount(): number {
  return useEmailAttributesSnapshot().untrackedUnreadCount;
}

/** A stable lookup by Nylas thread id. */
export function useGetAttributeByThreadId() {
  const attributes = useEmailAttributesList();
  return useMemo(
    () => (threadId: string) => attributes.find((a) => a.nylas_thread_id === threadId) ?? null,
    [attributes],
  );
}

export function useGetAttributesByLoadId() {
  const attributes = useEmailAttributesList();
  return useMemo(
    () => (loadId: string) => attributes.filter((a) => a.load?.uuid === loadId),
    [attributes],
  );
}

/** The tracked threads attached to one load. */
export function useEmailAttributesForLoad(loadUuid: string): EmailAttribute[] {
  const attributes = useEmailAttributesList();
  return useMemo(
    () => attributes.filter((attr) => attr.load?.uuid === loadUuid),
    [attributes, loadUuid],
  );
}

export function useUnreadEmailAttributes(): EmailAttribute[] {
  const attributes = useEmailAttributesList();
  return useMemo(() => attributes.filter((a) => a.is_unread), [attributes]);
}

/**
 * The bundle the panel components take. Mutations come back as their
 * `mutateAsync`, so the call sites keep reading like plain async functions.
 */
export function useEmailAttributes() {
  const snapshot = useEmailAttributesSnapshot();
  const { mutateAsync: createAttribute } = useCreateEmailAttribute();
  const { mutateAsync: deleteAttribute } = useDeleteEmailAttribute();
  const getAttributeByThreadId = useGetAttributeByThreadId();
  const getAttributesByLoadId = useGetAttributesByLoadId();
  const attributes = snapshot.attributes;
  const getUnreadAttributes = useMemo(
    () => () => attributes.filter((a) => a.is_unread),
    [attributes],
  );

  return {
    attributes,
    totalCount: snapshot.totalCount,
    untrackedUnreadCount: snapshot.untrackedUnreadCount,
    createAttribute,
    deleteAttribute,
    getAttributeByThreadId,
    getAttributesByLoadId,
    getUnreadAttributes,
  };
}
