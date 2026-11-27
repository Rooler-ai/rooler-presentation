"use client";

import { useEffect } from "react";
import { InitialConfigType, LexicalComposer } from "@lexical/react/LexicalComposer";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { OnChangePlugin } from "@lexical/react/LexicalOnChangePlugin";
import { EditorState, SerializedEditorState, LexicalEditor } from "lexical";

import { logger } from "@/shared/lib/logger";
import { editorTheme } from "@/shared/ui/editor/themes/editor-theme";
import { TooltipProvider } from "@/shared/ui/components/tooltip";

import { nodes } from "@/shared/ui/editor/blocks/nodes";
import { Plugins } from "@/shared/ui/editor/blocks/plugins";

const editorConfig: InitialConfigType = {
  namespace: "Editor",
  theme: editorTheme,
  nodes,
  onError: (error: Error) => {
    // Lexical routes its own update/reconcile throws and the RichTextPlugin's
    // LexicalErrorBoundary here; without a report they were console-only (F066).
    logger.captureException(error, { source: "lexical" });
  },
};

export function Editor({
  editorState,
  editorSerializedState,
  onChange,
  onSerializedChange,
  editorRef,
  placeholder,
}: {
  editorState?: EditorState;
  editorSerializedState?: SerializedEditorState;
  onChange?: (editorState: EditorState) => void;
  onSerializedChange?: (editorSerializedState: SerializedEditorState) => void;
  editorRef?: React.MutableRefObject<LexicalEditor | null>;
  placeholder?: string;
}) {
  return (
    <div className="bg-background overflow-hidden rounded-lg border shadow">
      <LexicalComposer
        initialConfig={{
          ...editorConfig,
          ...(editorState ? { editorState } : {}),
          ...(editorSerializedState ? { editorState: JSON.stringify(editorSerializedState) } : {}),
        }}
      >
        <TooltipProvider>
          <EditorRefPlugin editorRef={editorRef} />
          <Plugins placeholder={placeholder} />

          <OnChangePlugin
            ignoreSelectionChange={true}
            onChange={(editorState) => {
              onChange?.(editorState);
              onSerializedChange?.(editorState.toJSON());
            }}
          />
        </TooltipProvider>
      </LexicalComposer>
    </div>
  );
}

function EditorRefPlugin({
  editorRef,
}: {
  editorRef?: React.MutableRefObject<LexicalEditor | null>;
}) {
  const [editor] = useLexicalComposerContext();

  useEffect(() => {
    if (editorRef) {
      editorRef.current = editor;
    }
  }, [editor, editorRef]);

  return null;
}
