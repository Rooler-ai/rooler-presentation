import { Node } from "@tiptap/core";

/**
 * `liveValue` (key): a number from Rooler's settings, filled in for the
 * reader's company when read (backend handoff 25). An atom: inserted whole
 * from the toolbar's "Live value" picker, saved as `{type, attrs: {key}}`.
 * As HTML and text it is its key; the editor shows the token's label through
 * `LiveValueChipNode`'s node view.
 */
export const LiveValueNode = Node.create({
  name: "liveValue",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,

  addAttributes() {
    return {
      key: {
        default: null,
        parseHTML: (element) => element.getAttribute("data-live-value"),
        renderHTML: (attrs) => ({ "data-live-value": attrs.key }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "span[data-live-value]" }];
  },

  renderHTML({ node, HTMLAttributes }) {
    return ["span", { ...HTMLAttributes, class: "sop-live-value" }, `{{${node.attrs.key ?? ""}}}`];
  },

  renderText({ node }) {
    return `{{${node.attrs.key ?? ""}}}`;
  },
});
