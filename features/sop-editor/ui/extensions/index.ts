import type { Extensions, Node } from "@tiptap/core";
import { OrderedList } from "@tiptap/extension-list";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import TextAlign from "@tiptap/extension-text-align";
import UniqueID from "@tiptap/extension-unique-id";
import StarterKit from "@tiptap/starter-kit";

import { SOP_BLOCK_ID_TYPES, isSafeSopUrl } from "../../model/content-allowlist";
import { LiveValueNode } from "./live-value-node";
import { RuleBlockNode } from "./rule-block-node";
import { SopImageNode } from "./sop-image-node";

export {
  RuleBlockNode,
  ruleBlockLabel,
  type RuleBlockAttrs,
  type RuleBlockKind,
} from "./rule-block-node";
export type { SopImageAttrs } from "./sop-image-node";
export { LiveValueNode } from "./live-value-node";

/** The alignments the toolbar offers; `textAlign` is kept on paragraphs and headings only. */
export const SOP_TEXT_ALIGNMENTS = ["left", "center", "right", "justify"] as const;
export type SopTextAlignment = (typeof SOP_TEXT_ALIGNMENTS)[number];

/** `orderedList` keeps `start` only: a pasted `<ol type="a">` would be refused. */
const SopOrderedList = OrderedList.extend({
  addAttributes() {
    const { type: _type, ...rest } = (this.parent?.() ?? {}) as Record<string, unknown>;
    return rest;
  },
});

/** Table cells keep `colspan` / `rowspan` / `colwidth`: the cell's `align` is not kept. */
const withoutAlign = (parent: (() => unknown) | undefined) => {
  const { align: _align, ...rest } = (parent?.() ?? {}) as Record<string, unknown>;
  return rest;
};
const SopTableHeader = TableHeader.extend({
  addAttributes() {
    return withoutAlign(this.parent);
  },
});
const SopTableCell = TableCell.extend({
  addAttributes() {
    return withoutAlign(this.parent);
  },
});

/**
 * The SOP editor's schema — exactly what the backend keeps (handoff 20,
 * "Editor content"; held to `SOP_CONTENT_ALLOWLIST` by a test): StarterKit
 * without code blocks, headings 1–4, links only to web / `mailto:` / Rooler
 * file addresses; tables; pictures by link; rule blocks; live values; block
 * ids from UniqueID. `editable: false` (the read-only view) assigns no ids.
 * `liveValueNode` swaps in the same node with the editor's chip
 * (`LiveValueChipNode`, which reads the tokens' labels) — kept out of here so
 * the schema stays free of React and the entity barrel.
 */
export function sopEditorExtensions({
  editable,
  liveValueNode = LiveValueNode,
}: {
  editable: boolean;
  liveValueNode?: Node;
}): Extensions {
  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3, 4] },
      codeBlock: false,
      orderedList: false,
      link: {
        openOnClick: false,
        autolink: true,
        defaultProtocol: "https",
        protocols: ["mailto"],
        isAllowedUri: (url) => isSafeSopUrl(url),
        HTMLAttributes: { target: "_blank", rel: "noopener noreferrer nofollow", class: null },
      },
    }),
    SopOrderedList,
    // No default: an unaligned block stays `textAlign: null`, as stored.
    TextAlign.configure({
      types: ["paragraph", "heading"],
      alignments: [...SOP_TEXT_ALIGNMENTS],
      defaultAlignment: null,
    }),
    Table.configure({ resizable: false }),
    TableRow,
    SopTableHeader,
    SopTableCell,
    SopImageNode,
    RuleBlockNode,
    liveValueNode,
    UniqueID.configure({ types: SOP_BLOCK_ID_TYPES, updateDocument: editable }),
  ];
}
