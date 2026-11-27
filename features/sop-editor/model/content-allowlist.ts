/**
 * What the backend keeps of an SOP's TipTap JSON (backend handoff 20, "Editor
 * content"; `app/core/services/sop_content.py` NODES / MARKS). Any other node
 * or mark type, or any other non-null attribute, is refused with 422 — so the
 * editor's schema is held to this list by a test (`sop-extensions.test.ts`),
 * and the content is pruned to it before every save. The live list is
 * `GET /core/sops/content/allowlist`; in development a drift is logged.
 */
export const SOP_CONTENT_ALLOWLIST = {
  nodes: {
    doc: [],
    paragraph: ["id", "textAlign"],
    text: [],
    hardBreak: [],
    horizontalRule: ["id"],
    heading: ["id", "level", "textAlign"],
    bulletList: ["id"],
    orderedList: ["id", "start"],
    listItem: [],
    blockquote: ["id"],
    image: ["id", "src", "alt", "title"],
    table: ["id"],
    tableRow: [],
    tableHeader: ["colspan", "rowspan", "colwidth"],
    tableCell: ["colspan", "rowspan", "colwidth"],
    ruleBlock: ["id", "kind", "citation"],
    liveValue: ["key"],
  },
  marks: {
    bold: [],
    italic: [],
    underline: [],
    strike: [],
    code: [],
    link: ["href", "target", "rel"],
  },
  rule_kinds: ["federal_rule", "company_policy"],
} as const satisfies {
  nodes: Record<string, readonly string[]>;
  marks: Record<string, readonly string[]>;
  rule_kinds: readonly string[];
};

/** The node types that carry the block `id` (TipTap's UniqueID runs on these). */
export const SOP_BLOCK_ID_TYPES = Object.entries(SOP_CONTENT_ALLOWLIST.nodes)
  .filter(([, attrs]) => (attrs as readonly string[]).includes("id"))
  .map(([type]) => type);

/** A link or a picture: a web link, `mailto:`, or a Rooler file path — the backend's `_SAFE_URL`. */
const SAFE_URL = /^(https:\/\/|http:\/\/|mailto:|\/api\/v1\/)/i;

export const isSafeSopUrl = (url: unknown): boolean =>
  typeof url === "string" && SAFE_URL.test(url.trim());

/** TipTap / ProseMirror JSON, loosely: what `editor.getJSON()` answers. */
export interface SopContentNode {
  type?: string;
  attrs?: Record<string, unknown>;
  content?: SopContentNode[];
  marks?: { type: string; attrs?: Record<string, unknown> }[];
  text?: string;
  [key: string]: unknown;
}

const pickAttrs = (
  attrs: Record<string, unknown> | undefined,
  allowed: readonly string[] | undefined,
): Record<string, unknown> | undefined => {
  if (!attrs || !allowed) return undefined;
  const kept = Object.fromEntries(
    Object.entries(attrs).filter(([key, value]) => value != null && allowed.includes(key)),
  );
  return Object.keys(kept).length ? kept : undefined;
};

/**
 * The content as the backend keeps it: on every node and mark only the
 * allowlisted, non-null attributes. Types are left as they are — the schema
 * cannot hold another one, and the backend's 422 names it if it ever does.
 */
export function pruneSopContent(node: SopContentNode): SopContentNode {
  const nodes = SOP_CONTENT_ALLOWLIST.nodes as Record<string, readonly string[]>;
  const marks = SOP_CONTENT_ALLOWLIST.marks as Record<string, readonly string[]>;
  const out: SopContentNode = { type: node.type };
  const attrs = pickAttrs(node.attrs, node.type ? nodes[node.type] : undefined);
  if (attrs) out.attrs = attrs;
  if (typeof node.text === "string") out.text = node.text;
  if (node.marks?.length) {
    out.marks = node.marks.map((mark) => {
      const markAttrs = pickAttrs(mark.attrs, marks[mark.type]);
      return markAttrs ? { type: mark.type, attrs: markAttrs } : { type: mark.type };
    });
  }
  if (Array.isArray(node.content)) out.content = node.content.map(pruneSopContent);
  return out;
}

/** What the live allowlist has that this editor doesn't, and the other way round ("" when they agree). */
export function sopAllowlistDrift(server: {
  nodes?: Record<string, readonly string[]>;
  marks?: Record<string, readonly string[]>;
}): string {
  const lines: string[] = [];
  const compare = (
    what: "node" | "mark",
    local: Record<string, readonly string[]>,
    remote: Record<string, readonly string[]> | undefined,
  ) => {
    if (!remote) return;
    for (const type of new Set([...Object.keys(local), ...Object.keys(remote)])) {
      const mine = local[type];
      const theirs = remote[type];
      if (!mine) lines.push(`the backend keeps the ${what} "${type}"; the editor doesn't`);
      else if (!theirs)
        lines.push(`the editor has the ${what} "${type}"; the backend doesn't keep it`);
      else {
        const missing = theirs.filter((attr) => !mine.includes(attr));
        const extra = mine.filter((attr) => !theirs.includes(attr));
        if (missing.length || extra.length) {
          lines.push(
            `${what} "${type}": backend [${theirs.join(", ")}], editor [${mine.join(", ")}]`,
          );
        }
      }
    }
  };
  compare("node", SOP_CONTENT_ALLOWLIST.nodes, server.nodes);
  compare("mark", SOP_CONTENT_ALLOWLIST.marks, server.marks);
  return lines.join("; ");
}

/**
 * The draft's content as the editor can open it: a document with no block
 * (`content: []`, or none) gets one empty paragraph — the schema needs a
 * block, and its content check would otherwise refuse to open it. Anything
 * else is left as it is.
 */
export function openableSopContent(content: SopContentNode | null | undefined): SopContentNode {
  if (!content) return { type: "doc", content: [{ type: "paragraph" }] };
  if (content.type !== "doc" || content.content?.length) return content;
  return { ...content, content: [{ type: "paragraph" }] };
}
