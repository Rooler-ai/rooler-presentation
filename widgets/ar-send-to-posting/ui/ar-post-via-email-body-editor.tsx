"use client";

import { useEffect, useRef } from "react";
import { $generateHtmlFromNodes, $generateNodesFromDOM } from "@lexical/html";
import {
  $createParagraphNode,
  $createTextNode,
  $getRoot,
  $isElementNode,
  type LexicalEditor,
  type LexicalNode,
} from "lexical";

import { Editor } from "@/shared/ui/editor/blocks/editor";

interface ArPostViaEmailBodyEditorProps {
  value: string;
  onChange: (html: string) => void;
  disabled?: boolean;
  placeholder?: string;
}

/**
 * Replace the editor's content with `value`. `value` may be HTML or plain
 * text — `$generateNodesFromDOM` ignores bare text in body, so we buffer text
 * nodes into paragraphs and fall back to splitting plain text by newlines
 * when nothing else lands at the root.
 */
function ingestValue(editor: LexicalEditor, value: string) {
  editor.update(() => {
    const root = $getRoot();
    root.clear();

    const dom = new DOMParser().parseFromString(value, "text/html");
    const nodes = $generateNodesFromDOM(editor, dom);

    let buffer: LexicalNode[] = [];
    const flush = () => {
      if (buffer.length === 0) return;
      const paragraph = $createParagraphNode();
      paragraph.append(...buffer);
      root.append(paragraph);
      buffer = [];
    };

    for (const node of nodes) {
      if ($isElementNode(node)) {
        flush();
        root.append(node);
      } else {
        buffer.push(node);
      }
    }
    flush();

    if (root.getChildrenSize() === 0) {
      for (const line of value.split(/\r?\n/)) {
        const paragraph = $createParagraphNode();
        if (line.length > 0) {
          paragraph.append($createTextNode(line));
        }
        root.append(paragraph);
      }
    }
  });
}

export function ArPostViaEmailBodyEditor({
  value,
  onChange,
  disabled,
  placeholder,
}: ArPostViaEmailBodyEditorProps) {
  const editorRef = useRef<LexicalEditor | null>(null);
  const hasInitializedRef = useRef(false);

  useEffect(() => {
    const editor = editorRef.current;
    if (hasInitializedRef.current || !editor || !value) {
      return;
    }
    ingestValue(editor, value);
    hasInitializedRef.current = true;
  }, [value]);

  return (
    <div
      className={disabled ? "pointer-events-none opacity-60" : undefined}
      aria-disabled={disabled || undefined}
    >
      <Editor
        editorRef={editorRef}
        placeholder={placeholder}
        onChange={() => {
          const editor = editorRef.current;
          if (!editor) return;
          const html = editor
            .getEditorState()
            .read(() => $generateHtmlFromNodes(editor));
          onChange(html);
        }}
      />
    </div>
  );
}
