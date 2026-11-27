import { Node, mergeAttributes } from "@tiptap/core";

import { cn } from "@/shared/lib/cn";

export type RuleBlockKind = "federal_rule" | "company_policy";

export interface RuleBlockAttrs {
  kind: RuleBlockKind;
  /** Required for a federal rule ("49 CFR 392.9"); none for a company policy. */
  citation: string | null;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    ruleBlock: {
      /** Wrap the selected paragraphs / lists in a rule block, or insert an empty one. */
      insertRuleBlock: (attrs: RuleBlockAttrs) => ReturnType;
      /** Change the kind / citation of the rule block around the selection. */
      updateRuleBlock: (attrs: RuleBlockAttrs) => ReturnType;
      /** Unwrap the rule block around the selection: its text stays as ordinary text. */
      removeRuleBlock: () => ReturnType;
    };
  }
}

/** The label above a rule block, as the backend renders it ("Federal rule · 49 CFR 392.9"). */
export const ruleBlockLabel = ({ kind, citation }: RuleBlockAttrs): string =>
  kind === "federal_rule"
    ? `Federal rule · ${citation?.trim() || "citation needed"}`
    : "Company policy";

const toKind = (value: unknown): RuleBlockKind =>
  value === "federal_rule" ? "federal_rule" : "company_policy";

/** `sop-federal-rule` / `sop-company-policy` — the reading view's classes (`SopHtml`). */
const kindClass = (kind: RuleBlockKind) =>
  kind === "federal_rule" ? "sop-federal-rule" : "sop-company-policy";

/** A citation from the backend's rendered label, when the HTML has no `data-citation`. */
const citationFromLabel = (element: HTMLElement): string | null => {
  const label = element.querySelector(":scope > .sop-rule-label")?.textContent ?? "";
  const [, citation] = label.split("·");
  return citation?.trim() || null;
};

const withoutLabel = (element: HTMLElement): HTMLElement => {
  const clone = element.cloneNode(true) as HTMLElement;
  clone.querySelector(":scope > .sop-rule-label")?.remove();
  return clone;
};

/**
 * `ruleBlock` (backend handoff 20, "Editor content"): paragraphs and lists set
 * apart as a federal rule (`kind: "federal_rule"`, a required `citation`) or
 * a company policy (49 CFR 382.601(c)). Its `id` comes from UniqueID. In the
 * editor it is drawn as the reading view draws it — a tinted box, its label
 * above — the label being the node view's, never content. HTML in and out is
 * symmetric (`section[data-rule-kind]`), so cut / paste keeps the block; the
 * backend's own HTML (`section.sop-federal-rule` …) is read too.
 */
export const RuleBlockNode = Node.create({
  name: "ruleBlock",
  group: "block",
  content: "(paragraph | bulletList | orderedList)+",
  defining: true,

  addAttributes() {
    return {
      kind: {
        default: "company_policy",
        parseHTML: (element) =>
          toKind(
            element.getAttribute("data-rule-kind") ??
              (element.classList.contains("sop-federal-rule") ? "federal_rule" : null),
          ),
        renderHTML: (attrs) => ({ "data-rule-kind": attrs.kind }),
      },
      citation: {
        default: null,
        parseHTML: (element) =>
          element.getAttribute("data-citation") ||
          (element.classList.contains("sop-federal-rule") ? citationFromLabel(element) : null),
        renderHTML: (attrs) => (attrs.citation ? { "data-citation": attrs.citation } : {}),
      },
    };
  },

  parseHTML() {
    return [
      { tag: "section[data-rule-kind]", priority: 60 },
      {
        tag: "section.sop-federal-rule",
        priority: 55,
        contentElement: (element) => withoutLabel(element as HTMLElement),
      },
      {
        tag: "section.sop-company-policy",
        priority: 55,
        contentElement: (element) => withoutLabel(element as HTMLElement),
      },
    ];
  },

  renderHTML({ node, HTMLAttributes }) {
    return [
      "section",
      mergeAttributes(HTMLAttributes, { class: kindClass(toKind(node.attrs.kind)) }),
      0,
    ];
  },

  addCommands() {
    return {
      insertRuleBlock:
        (attrs) =>
        ({ commands, can }) => {
          if (can().wrapIn(this.name, attrs)) return commands.wrapIn(this.name, attrs);
          return commands.insertContent({
            type: this.name,
            attrs,
            content: [{ type: "paragraph" }],
          });
        },
      updateRuleBlock:
        (attrs) =>
        ({ commands }) =>
          commands.updateAttributes(this.name, {
            kind: attrs.kind,
            citation: attrs.kind === "federal_rule" ? attrs.citation?.trim() || null : null,
          }),
      removeRuleBlock:
        () =>
        ({ commands }) =>
          commands.lift(this.name),
    };
  },

  addNodeView() {
    return ({ node: initial }) => {
      const dom = document.createElement("section");
      const label = document.createElement("p");
      label.contentEditable = "false";
      const contentDOM = document.createElement("div");
      contentDOM.className = "sop-rule-body";
      dom.append(label, contentDOM);

      const paint = (attrs: RuleBlockAttrs) => {
        dom.className = kindClass(attrs.kind);
        dom.dataset.ruleKind = attrs.kind;
        label.className = cn(
          "sop-rule-label select-none",
          attrs.kind === "federal_rule" && !attrs.citation?.trim() && "text-accent-red!",
        );
        label.textContent = ruleBlockLabel(attrs);
      };
      paint({ kind: toKind(initial.attrs.kind), citation: initial.attrs.citation ?? null });

      return {
        dom,
        contentDOM,
        update: (node) => {
          if (node.type.name !== this.name) return false;
          paint({ kind: toKind(node.attrs.kind), citation: node.attrs.citation ?? null });
          return true;
        },
        // The label is drawn, not typed: ProseMirror leaves its changes alone.
        ignoreMutation: (mutation) =>
          mutation.type !== "selection" && label.contains(mutation.target),
      };
    };
  },
});
