"use client";

import type { Editor } from "@tiptap/core";
import { EditorContent, useEditor } from "@tiptap/react";
import { useEffect, useRef, useState } from "react";

import type { SopDraft, SopLiveValueHint } from "@/entities/sop";
import { logger } from "@/shared/lib";
import { cn } from "@/shared/lib/cn";
import { showApiErrorToast, showErrorToast } from "@/shared/ui";
import { IconAlertTriangle } from "@/shared/ui/icons";

import type { SopDocSnapshot } from "../hooks/use-draft-session";
import { useUploadSopImageMutation } from "../hooks/use-upload-sop-image";
import { imageFilesOf, sopImageAltFromFileName, sopImageFileProblem } from "../lib/image-file";
import { openableSopContent, type SopContentNode } from "../model/content-allowlist";
import { sopEditorExtensions } from "./extensions";
import { LiveValueChipNode } from "./live-value-chip";
import { LiveValueHints } from "./live-value-hints";
import { SopEditorToolbar } from "./sop-editor-toolbar";

/**
 * The reading view's typography (`SopHtml`) for the editable text, plus what
 * only an editor needs: table cell selection, the empty-document hint, the
 * rule blocks' label above their body.
 */
const contentClassName = cn(
  "min-h-[50vh] text-sm leading-6 break-words text-label outline-none",
  "[&>*+*]:mt-3 [&_li]:my-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5",
  "[&_h1]:text-xl [&_h1]:font-semibold [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:text-base [&_h3]:font-semibold [&_h4]:text-sm [&_h4]:font-semibold",
  "[&_h1]:mt-6 [&_h2]:mt-5 [&_h3]:mt-4 [&_h4]:mt-4 [&>*:first-child]:mt-0",
  "[&_a]:text-link [&_a]:underline [&_strong]:font-semibold [&_hr]:border-line",
  "[&_blockquote]:border-l-2 [&_blockquote]:border-line [&_blockquote]:pl-3 [&_blockquote]:text-label-secondary",
  "[&_code]:rounded [&_code]:bg-surface-secondary [&_code]:px-1 [&_img]:max-w-full [&_img]:rounded-lg",
  "[&_img.ProseMirror-selectednode]:ring-2 [&_img.ProseMirror-selectednode]:ring-primary",
  "[&_table]:w-full [&_table]:table-fixed [&_table]:border-collapse [&_td]:border [&_td]:border-line [&_td]:px-2 [&_td]:py-1 [&_td]:align-top [&_th]:border [&_th]:border-line [&_th]:bg-surface-secondary [&_th]:px-2 [&_th]:py-1 [&_th]:text-left [&_th]:align-top [&_th]:font-medium",
  "[&_.selectedCell]:bg-primary/10",
  "[&_.sop-federal-rule]:rounded-xl [&_.sop-federal-rule]:border-l-4 [&_.sop-federal-rule]:border-accent-blue [&_.sop-federal-rule]:bg-accent-blue/5 [&_.sop-federal-rule]:px-4 [&_.sop-federal-rule]:py-3",
  "[&_.sop-company-policy]:rounded-xl [&_.sop-company-policy]:border-l-4 [&_.sop-company-policy]:border-accent-violet [&_.sop-company-policy]:bg-accent-violet/5 [&_.sop-company-policy]:px-4 [&_.sop-company-policy]:py-3",
  "[&_.sop-rule-body]:mt-2 [&_.sop-rule-body>*+*]:mt-2",
  "[&_.sop-rule-label]:text-xs [&_.sop-rule-label]:font-semibold [&_.sop-rule-label]:tracking-wide [&_.sop-rule-label]:uppercase",
  "[&_.sop-federal-rule_.sop-rule-label]:text-accent-blue [&_.sop-company-policy_.sop-rule-label]:text-accent-violet",
  "[&_.sop-live-value]:rounded-md [&_.sop-live-value]:bg-surface-tertiary [&_.sop-live-value]:px-1 [&_.sop-live-value]:py-px [&_.sop-live-value]:font-medium",
);

export interface SopDraftEditorProps {
  draft: SopDraft;
  /** Typing allowed: the lock is held and nothing stopped the autosave. */
  editable: boolean;
  /** The document on open and after the editor's own changes (block ids) — not an edit. Never called for content it couldn't read. */
  onBaseline?: (doc: SopDocSnapshot) => void;
  /** A user edit, with the document after it. */
  onEdit?: (doc: SopDocSnapshot) => void;
  /** Why "Insert live value" is off (a Part 382 SOP); `null` = offered. */
  liveValueDisabledReason?: string | null;
  /** A translation: the live values of the version it translates, the only ones it may use; `null` = any. */
  liveValueKeys?: ReadonlySet<string> | null;
  /** Typed amounts that match a live value (`SopDetail.live_value_hints`), offered while editable. */
  liveValueHints?: readonly SopLiveValueHint[];
  /** The SOP being edited: a pasted or dropped picture file is uploaded to it. Without it, pictures by link only. */
  sopUuid?: string;
}

/**
 * Upload pasted / dropped picture files to the SOP and insert each at the
 * selection once it is stored (a `data:` / `blob:` picture can't be kept).
 * Failures have no popover to say them in, so they toast.
 */
function useImageFileInsert(sopUuid: string | undefined) {
  const upload = useUploadSopImageMutation();
  const insertFiles = (editor: Editor, files: readonly File[]) => {
    if (!sopUuid) return;
    for (const file of files) {
      const problem = sopImageFileProblem(file);
      if (problem) {
        showErrorToast(`${file.name}: ${problem}`);
        continue;
      }
      upload.mutate(
        { sopUuid, file },
        {
          onSuccess: (image) => {
            if (editor.isDestroyed || !editor.isEditable) return;
            editor
              .chain()
              .focus()
              .insertSopImage({
                src: image.src,
                alt: sopImageAltFromFileName(image.file_name || file.name),
              })
              .run();
          },
          onError: (error) => showApiErrorToast(error, "Couldn't upload the picture."),
        },
      );
    }
  };
  // Read from the editor's handlers, which are set once at creation.
  const ref = useRef(insertFiles);
  useEffect(() => {
    ref.current = insertFiles;
  });
  return ref;
}

/**
 * A paste is taken as pictures only when it is nothing but pictures: Word,
 * Google Docs and some browsers put a picture of copied text next to its
 * HTML, which must paste as text.
 */
const isPictureOnlyPaste = (data: DataTransfer): boolean => {
  const html = data.getData("text/html").trim();
  if (!html) return !data.getData("text/plain").trim();
  return /^(<meta[^>]*>\s*)?(<img\b[^>]*>\s*)+$/i.test(
    html.replace(/<\/?(html|body)[^>]*>/gi, "").trim(),
  );
};

/**
 * The SOP's TipTap editor over a draft's JSON (never HTML): the toolbar when
 * editable (with "Insert live value" and picture upload; a pasted or dropped
 * picture file is uploaded too), the typed-amount hints under it, the
 * text below — live values as chips with their labels. Mounted once per load (`key`): a reload opens the
 * fresh draft in a new editor rather than swapping the content under it.
 * Content the schema can't read (a type this editor doesn't know) is not
 * opened at all — saving what is left of it would lose the rest.
 */
export function SopDraftEditor({
  draft,
  editable,
  onBaseline,
  onEdit,
  liveValueDisabledReason = null,
  liveValueKeys = null,
  liveValueHints = [],
  sopUuid,
}: SopDraftEditorProps) {
  const insertImageFiles = useImageFileInsert(editable ? sopUuid : undefined);
  const editorRef = useRef<Editor | null>(null);
  const [contentError, setContentError] = useState(false);
  // Set during creation (before `onCreate`), so unreadable content is never handed over.
  const unreadable = useRef(false);
  // The schema is fixed per mount; read-only mounts don't assign block ids.
  const [extensions] = useState(() =>
    sopEditorExtensions({ editable, liveValueNode: LiveValueChipNode }),
  );

  const editor = useEditor({
    immediatelyRender: false,
    editable,
    content: openableSopContent(draft.content as SopContentNode),
    extensions,
    enableContentCheck: true,
    onContentError: ({ error }) => {
      unreadable.current = true;
      setContentError(true);
      logger.captureException(error, { source: "sop-editor.content" });
    },
    editorProps: {
      attributes: { class: contentClassName, "aria-label": "SOP text" },
      handlePaste: (view, event) => {
        const files = imageFilesOf(event.clipboardData?.files);
        const current = editorRef.current;
        if (!view.editable || !current || files.length === 0) return false;
        if (!event.clipboardData || !isPictureOnlyPaste(event.clipboardData)) return false;
        insertImageFiles.current(current, files);
        return true;
      },
      handleDrop: (view, event, _slice, moved) => {
        const files = imageFilesOf(event.dataTransfer?.files);
        const current = editorRef.current;
        if (moved || !view.editable || !current || files.length === 0) return false;
        event.preventDefault();
        const at = view.posAtCoords({ left: event.clientX, top: event.clientY });
        if (at) current.commands.setTextSelection(at.pos);
        insertImageFiles.current(current, files);
        return true;
      },
    },
    onCreate: ({ editor: created }) => {
      if (!unreadable.current) onBaseline?.(created.state.doc);
    },
    onUpdate: ({ editor: updated, transaction }) => {
      if (unreadable.current) return;
      // UniqueID's own id pass is not an edit; it only moves the baseline.
      if (transaction.getMeta("addToHistory") === false) {
        onBaseline?.(updated.state.doc);
        return;
      }
      onEdit?.(updated.state.doc);
    },
  });

  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);

  useEffect(() => {
    if (!editor) return;
    editor.setEditable(editable && !contentError, false);
  }, [editor, editable, contentError]);

  if (contentError) {
    return (
      <p
        role="alert"
        className="m-6 flex items-start gap-2 rounded-lg bg-accent-red/10 px-3 py-2 text-sm text-accent-red"
      >
        <IconAlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
        This draft holds content the editor can&apos;t open yet, so it is not opened for editing.
        Nothing was changed.
      </p>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {editable && editor ? (
        <SopEditorToolbar
          editor={editor}
          liveValueDisabledReason={liveValueDisabledReason}
          liveValueKeys={liveValueKeys}
          sopUuid={sopUuid}
        />
      ) : null}
      {editable && editor && liveValueHints.length > 0 ? (
        <LiveValueHints editor={editor} hints={liveValueHints} />
      ) : null}
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-3xl px-6 py-5">
          <EditorContent editor={editor} />
        </div>
      </div>
    </div>
  );
}
