"use client";

/**
 * Attachment outbox — the queue behind "pick files, hit send".
 *
 * The API takes exactly one file per message, so N staged files become N POSTs
 * and N messages; the typed caption rides on the first one only (Telegram's
 * behaviour), the rest go up with an invisible caption.
 *
 * Deliberately NOT persisted: `File` handles and object URLs do not survive a
 * reload, and a half-sent multipart body cannot be resumed. A failed upload
 * stays in the list for the session and is retried by clicking it.
 */
import { create } from "zustand";

import { kindFromMime, type AttachmentKind } from "../lib/attachments";

export interface AttachmentDraft {
  file: File;
  name: string;
  type: string;
  kind: AttachmentKind;
  size: number;
  /** Local preview, valid until it is revoked. */
  previewUrl: string;
}

export type UploadStatus = "uploading" | "failed";

export interface PendingUpload {
  id: string;
  channelUuid: string;
  /** Empty for every file after the first. */
  caption: string;
  draft: AttachmentDraft;
  status: UploadStatus;
  /** 0..1; stays at 0 when the browser reports no total. */
  progress: number;
  createdAt: string;
}

export function toDraft(file: File): AttachmentDraft {
  return {
    file,
    name: file.name,
    // Browsers report no MIME for some exotic containers; the extension-less
    // fallback keeps such a pick renderable as a plain file.
    type: file.type || "application/octet-stream",
    kind: kindFromMime(file.type),
    size: file.size,
    previewUrl: URL.createObjectURL(file),
  };
}

function newId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `upload-${Math.random().toString(36).slice(2)}`;
}

interface AttachmentOutboxState {
  uploads: PendingUpload[];
  enqueue: (channelUuid: string, caption: string, drafts: AttachmentDraft[]) => PendingUpload[];
  setStatus: (id: string, status: UploadStatus) => void;
  setProgress: (id: string, progress: number) => void;
  remove: (id: string) => void;
  get: (id: string) => PendingUpload | undefined;
}

export const useAttachmentOutbox = create<AttachmentOutboxState>((set, get) => ({
  uploads: [],

  enqueue: (channelUuid, caption, drafts) => {
    const createdAt = new Date().toISOString();
    const queued: PendingUpload[] = drafts.map((draft, index) => ({
      id: newId(),
      channelUuid,
      caption: index === 0 ? caption : "",
      draft,
      status: "uploading",
      progress: 0,
      createdAt,
    }));
    set((state) => ({ uploads: [...state.uploads, ...queued] }));
    return queued;
  },

  setStatus: (id, status) =>
    set((state) => ({
      uploads: state.uploads.map((upload) => (upload.id === id ? { ...upload, status } : upload)),
    })),

  setProgress: (id, progress) =>
    set((state) => ({
      uploads: state.uploads.map((upload) => (upload.id === id ? { ...upload, progress } : upload)),
    })),

  remove: (id) =>
    set((state) => {
      const target = state.uploads.find((upload) => upload.id === id);
      // The bubble is gone — its local preview can go with it.
      if (target) URL.revokeObjectURL(target.draft.previewUrl);
      return { uploads: state.uploads.filter((upload) => upload.id !== id) };
    }),

  get: (id) => get().uploads.find((upload) => upload.id === id),
}));
