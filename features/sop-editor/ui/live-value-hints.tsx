"use client";

import type { Editor } from "@tiptap/core";
import { useEditorState } from "@tiptap/react";
import { useState } from "react";

import type { SopLiveValueHint } from "@/entities/sop";
import { Button } from "@/shared/ui/components/button";
import { IconInfoCircle, IconXClose } from "@/shared/ui/icons";

import { findTypedAmount, sopHintId, sopHintSentence } from "../lib/live-values";

/**
 * Amounts typed in the draft that equal a live value (`live_value_hints`):
 * one dismissible notice each — "$250 matches the clean inspection bonus.
 * Insert it as a live value?" — whose action replaces the first standalone
 * occurrence of that text with the live value. When the text can't be found
 * in the open document (edited since, split by formatting) the action is not
 * offered. A dismissed or applied hint stays hidden for the session.
 */
export function LiveValueHints({
  editor,
  hints,
}: {
  editor: Editor;
  hints: readonly SopLiveValueHint[];
}) {
  const [hidden, setHidden] = useState<ReadonlySet<string>>(() => new Set());
  const shown = hints.filter((hint) => !hidden.has(sopHintId(hint)));
  // Which hints' text is in the document now: recomputed as it changes.
  const findable = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      shown.map((hint) => findTypedAmount(e.state.doc, hint.typed) !== null).join(","),
  });
  const findableAt = (index: number) => findable.split(",")[index] === "true";

  if (shown.length === 0) return null;

  const hide = (hint: SopLiveValueHint) =>
    setHidden((current) => new Set(current).add(sopHintId(hint)));

  const apply = (hint: SopLiveValueHint) => {
    const range = findTypedAmount(editor.state.doc, hint.typed);
    if (range) {
      editor
        .chain()
        .focus()
        .insertContentAt(range, { type: "liveValue", attrs: { key: hint.key } })
        .run();
    }
    hide(hint);
  };

  return (
    <div className="flex shrink-0 flex-col gap-1.5 border-b border-line px-3 py-2">
      {shown.map((hint, index) => (
        <div
          key={sopHintId(hint)}
          role="status"
          className="flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg bg-accent-blue/10 px-3 py-1.5 text-sm text-accent-blue"
        >
          <IconInfoCircle className="size-4 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1">{sopHintSentence(hint)}</span>
          {findableAt(index) ? (
            <Button type="button" size="sm" variant="outline" onClick={() => apply(hint)}>
              Insert as live value
            </Button>
          ) : null}
          <Button
            type="button"
            size="icon-sm"
            variant="ghost"
            aria-label="Dismiss"
            className="size-7"
            onClick={() => hide(hint)}
          >
            <IconXClose className="size-4" aria-hidden />
          </Button>
        </div>
      ))}
    </div>
  );
}
