import type { DOMNode } from "html-react-parser";

/** One entry of an SOP's "On this page": the heading's anchor id and its text. */
export interface SopSection {
  id: string;
  title: string;
}

/** The SOP's text split for the Read tab: its own title, the rest, the section headings. */
export interface SopDocumentOutline {
  /** The text's opening `<h1>`, taken out of the body to stand as the document's title. */
  title: string | null;
  nodes: DOMNode[];
  sections: SopSection[];
}

type ElementLike = DOMNode & {
  name: string;
  attribs: Record<string, string>;
  children: DOMNode[];
};

const HEADING = /^h([1-4])$/;

const isElement = (node: DOMNode): node is ElementLike =>
  (node.type === "tag" || node.type === "script" || node.type === "style") && "name" in node;

const isBlankText = (node: DOMNode) =>
  node.type === "text" && !("data" in node && String(node.data).trim());

const headingLevel = (node: DOMNode): number | null => {
  if (!isElement(node)) return null;
  const match = HEADING.exec(node.name);
  return match ? Number(match[1]) : null;
};

/** A node's text, whitespace collapsed. */
export function sopNodeText(node: DOMNode): string {
  const parts: string[] = [];
  const walk = (current: DOMNode) => {
    if (current.type === "text" && "data" in current) parts.push(String(current.data));
    else if (isElement(current)) current.children.forEach(walk);
  };
  walk(node);
  return parts.join("").replace(/\s+/g, " ").trim();
}

/** An anchor id from the block's own id (stable across languages and versions), else its place. */
const sectionId = (node: ElementLike, index: number) => {
  const blockId = (node.attribs["data-block-id"] ?? node.attribs["data-id"] ?? "").replace(
    /[^A-Za-z0-9_-]/g,
    "",
  );
  return `sop-section-${blockId || index + 1}`;
};

/**
 * The parsed text (top-level nodes, as `htmlToDOM` gives them) for the Read
 * tab: an opening `<h1>` becomes the document's title and leaves the body;
 * the headings of the highest level left — the text's sections — become the
 * "On this page" entries and get an `id` to scroll to. Headings inside a
 * rule block or a table are not sections. Mutates the nodes' `id`s.
 */
export function outlineSopDocument(nodes: DOMNode[]): SopDocumentOutline {
  let body = nodes;
  let title: string | null = null;
  const firstIndex = nodes.findIndex((node) => !isBlankText(node));
  const first = firstIndex >= 0 ? nodes[firstIndex] : undefined;
  if (first && headingLevel(first) === 1) {
    const text = sopNodeText(first);
    if (text) {
      title = text;
      body = nodes.slice(firstIndex + 1);
    }
  }

  const headings = body.filter(
    (node): node is ElementLike => headingLevel(node) !== null && Boolean(sopNodeText(node)),
  );
  const level = Math.min(...headings.map((node) => headingLevel(node) ?? 9));
  const used = new Set<string>();
  const sections = headings
    .filter((node) => headingLevel(node) === level)
    .map((node, index) => {
      let id = sectionId(node, index);
      // Two blocks can never share an id, but a pasted copy might: keep anchors unique.
      if (used.has(id)) id = `${id}-${index + 1}`;
      used.add(id);
      node.attribs.id = id;
      return { id, title: sopNodeText(node) };
    });

  return { title, nodes: body, sections };
}
