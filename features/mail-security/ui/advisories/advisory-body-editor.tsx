"use client";

import { $generateHtmlFromNodes, $generateNodesFromDOM } from "@lexical/html";
import {
  $createParagraphNode,
  $getRoot,
  $isElementNode,
  type LexicalEditor,
  type LexicalNode,
} from "lexical";
import { useEffect, useRef } from "react";

import { Editor } from "@/shared/ui/editor/blocks/editor";

/** Load `html` into the editor (bare text nodes are wrapped in paragraphs). */
function ingestHtml(editor: LexicalEditor, html: string) {
  editor.update(() => {
    const root = $getRoot();
    root.clear();
    const dom = new DOMParser().parseFromString(html, "text/html");
    let buffer: LexicalNode[] = [];
    const flush = () => {
      if (buffer.length === 0) return;
      const paragraph = $createParagraphNode();
      paragraph.append(...buffer);
      root.append(paragraph);
      buffer = [];
    };
    for (const node of $generateNodesFromDOM(editor, dom)) {
      if ($isElementNode(node)) {
        flush();
        root.append(node);
      } else {
        buffer.push(node);
      }
    }
    flush();
  });
}

/**
 * The advisory body in the shared Lexical editor, as HTML in and out (the AR
 * email body editor's adapter; that one lives in a widget this feature cannot
 * import). `initialHtml` is read once on mount — remount with a `key` to load
 * another advisory.
 */
export function AdvisoryBodyEditor({
  initialHtml,
  onChange,
  placeholder,
}: {
  initialHtml: string;
  onChange: (html: string) => void;
  placeholder?: string;
}) {
  const editorRef = useRef<LexicalEditor | null>(null);
  const seededRef = useRef(false);

  useEffect(() => {
    const editor = editorRef.current;
    if (seededRef.current || !editor) return;
    seededRef.current = true;
    if (initialHtml) ingestHtml(editor, initialHtml);
  }, [initialHtml]);

  return (
    <Editor
      editorRef={editorRef}
      placeholder={placeholder}
      onChange={() => {
        const editor = editorRef.current;
        if (!editor) return;
        onChange(editor.getEditorState().read(() => $generateHtmlFromNodes(editor)));
      }}
    />
  );
}
