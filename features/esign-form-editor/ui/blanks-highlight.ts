import { Extension } from "@tiptap/core";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import { Plugin, PluginKey } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";

import { findBlanks } from "../lib/blanks";

const BLANK_CLASS = "rounded-sm bg-accent-orange/15 px-0.5 text-accent-orange";

/**
 * Text nodes only: a `[[…]]` split by a mark change (half of it bold) isn't
 * highlighted. The starters never do that, and the header's count reads the
 * whole text, so it still counts.
 */
function blankDecorations(doc: ProseMirrorNode): DecorationSet {
  const decorations: Decoration[] = [];
  doc.descendants((node, pos) => {
    if (!node.isText || !node.text) return;
    for (const { from, to } of findBlanks(node.text)) {
      decorations.push(Decoration.inline(pos + from, pos + to, { class: BLANK_CLASS }));
    }
  });
  return DecorationSet.create(doc, decorations);
}

const blanksKey = new PluginKey<DecorationSet>("esignBlanks");

/** Paints the `[[bracketed]]` parts the carrier still has to fill in. */
export const BlanksHighlight = Extension.create({
  name: "esignBlanks",
  addProseMirrorPlugins() {
    return [
      new Plugin<DecorationSet>({
        key: blanksKey,
        state: {
          init: (_, state) => blankDecorations(state.doc),
          apply: (tr, previous) => (tr.docChanged ? blankDecorations(tr.doc) : previous),
        },
        props: {
          decorations: (state) => blanksKey.getState(state),
        },
      }),
    ];
  },
});
