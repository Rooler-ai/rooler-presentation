import type { SopLiveValueHint, SopToken } from "@/entities/sop/model/types"; // Deep: the barrel pulls the UI into vitest graphs.

/** Why a Part 382 SOP can't hold live values — the backend's own sentence on publish. */
export const PART382_LIVE_VALUE_REASON =
  "The drug and alcohol policy materials can't hold live values. Type the amount instead.";

/** One `section` of the picker, its tokens in the order the backend lists them. */
export interface SopTokenGroup {
  section: string;
  tokens: SopToken[];
}

/** The tokens by `section`, sections in the order they first appear. */
export function groupSopTokens(tokens: readonly SopToken[]): SopTokenGroup[] {
  const groups = new Map<string, SopToken[]>();
  for (const token of tokens) {
    const section = token.section.trim() || "Other";
    const group = groups.get(section);
    if (group) group.push(token);
    else groups.set(section, [token]);
  }
  return [...groups].map(([section, rows]) => ({ section, tokens: rows }));
}

/**
 * Today's values of a token, for the picker: "$250 (Acme), $300 (Beta)";
 * "not set" when no selected company has set it (or none is listed).
 */
export function sopTokenValuesText(token: Pick<SopToken, "values">): string {
  const values = token.values ?? [];
  if (values.every((value) => value.text.trim().toLowerCase() === "not set")) return "not set";
  return values.map((value) => `${value.text} (${value.company})`).join(", ");
}

/**
 * "$250 matches the clean inspection bonus, …. Insert it as a live value?" —
 * the label's first letter lowered unless it starts an abbreviation ("CDL").
 */
export function sopHintSentence(hint: Pick<SopLiveValueHint, "typed" | "label">): string {
  const label = hint.label.trim();
  const lowered = /^[A-Z][a-z]/.test(label)
    ? label.charAt(0).toLowerCase() + label.slice(1)
    : label;
  return `${hint.typed} matches the ${lowered}. Insert it as a live value?`;
}

/** The part of a ProseMirror node the search reads. */
interface TextLikeNode {
  isText: boolean;
  text?: string | null;
}

/** A ProseMirror document, as far as the search needs it. */
export interface SearchableDoc {
  descendants: (visit: (node: TextLikeNode, pos: number) => boolean) => void;
}

/** A digit, a letter or a decimal / thousands separator glued to the amount makes it another amount. */
const GLUED_BEFORE = /[\p{L}\p{N}]$/u;
const GLUED_AFTER = /^(?:[\p{L}\p{N}]|[.,]\p{N})/u;

/**
 * Where the first occurrence of `typed` stands in the document, as a range
 * to replace; `null` when it isn't there as such. It must stand on its own —
 * "$250" in "$2500" or "$250.50" doesn't count — and within one text run (an
 * amount split by a mark isn't found).
 */
export function findTypedAmount(
  doc: SearchableDoc,
  typed: string,
): { from: number; to: number } | null {
  const needle = typed.trim();
  if (!needle) return null;
  let found: { from: number; to: number } | null = null;
  doc.descendants((node, pos) => {
    if (found) return false;
    if (!node.isText || !node.text) return true;
    const text = node.text;
    let index = text.indexOf(needle);
    while (index !== -1) {
      const before = text.slice(0, index);
      const after = text.slice(index + needle.length);
      if (!GLUED_BEFORE.test(before) && !GLUED_AFTER.test(after)) {
        found = { from: pos + index, to: pos + index + needle.length };
        return false;
      }
      index = text.indexOf(needle, index + 1);
    }
    return true;
  });
  return found;
}

/** A hint's identity across reads: the same amount matching the same value. */
export const sopHintId = (hint: Pick<SopLiveValueHint, "typed" | "key">): string =>
  `${hint.typed}|${hint.key}`;

/**
 * Every live value key a document holds (its stored JSON) — for a
 * translation, the keys it may use: those of the version it translates.
 */
export function collectLiveValueKeys(content: unknown): Set<string> {
  const keys = new Set<string>();
  const visit = (node: unknown) => {
    if (typeof node !== "object" || node === null) return;
    const {
      type,
      attrs,
      content: children,
    } = node as {
      type?: unknown;
      attrs?: { key?: unknown } | null;
      content?: unknown;
    };
    if (type === "liveValue" && typeof attrs?.key === "string" && attrs.key) keys.add(attrs.key);
    if (Array.isArray(children)) children.forEach(visit);
  };
  visit(content);
  return keys;
}
