import { Node } from "@tiptap/core";

import type { EsignFieldRead } from "@/shared/api/generated/models";
import { ESIGN_TONE_CLASS, type EsignTone } from "@/entities/esign";
import { cn } from "@/shared/lib/cn";

import {
  fieldAttrsFromHtml,
  fieldAttrsToHtml,
  fieldChipLabel,
  fieldGroupOf,
  type EsignFieldAttrs,
  type EsignFieldGroup,
} from "../lib/field-attrs";

export const ESIGN_FIELD_GROUP_TONE: Record<EsignFieldGroup, EsignTone> = {
  rooler: "blue",
  driver: "green",
  carrier: "violet",
};

/** A solid swatch per group (the Insert menu's dots). */
export const ESIGN_FIELD_GROUP_DOT_CLASS: Record<EsignFieldGroup, string> = {
  rooler: "bg-accent-blue",
  driver: "bg-accent-green",
  carrier: "bg-accent-violet",
};

export interface EsignFieldNodeOptions {
  /** `GET /esign/forms/fields` by key — the chip's name and colour. */
  fieldsByKey: ReadonlyMap<string, EsignFieldRead>;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    esignField: {
      /** Insert a field placeholder at the selection. */
      insertEsignField: (attrs: EsignFieldAttrs) => ReturnType;
    };
  }
}

/**
 * A field placeholder: an inline atom stored exactly as the backend reads it
 * (`<span data-field data-label data-required data-size></span>`, see
 * `fieldAttrsToHtml`). `renderHTML` writes only those attributes — the
 * coloured chip is the node view's, so none of it reaches `content_html`.
 */
export const EsignFieldNode = Node.create<EsignFieldNodeOptions>({
  name: "esignField",
  group: "inline",
  inline: true,
  atom: true,
  selectable: true,
  draggable: true,

  addOptions() {
    return { fieldsByKey: new Map() };
  },

  addAttributes() {
    return {
      key: { default: "", rendered: false },
      label: { default: null, rendered: false },
      required: { default: false, rendered: false },
      size: { default: null, rendered: false },
    };
  },

  parseHTML() {
    return [
      {
        tag: "span[data-field]",
        priority: 60,
        getAttrs: (element) =>
          fieldAttrsFromHtml((name) => (element as HTMLElement).getAttribute(name)) ?? false,
      },
    ];
  },

  renderHTML({ node }) {
    return ["span", fieldAttrsToHtml(node.attrs as EsignFieldAttrs)];
  },

  renderText() {
    return "";
  },

  addCommands() {
    return {
      insertEsignField:
        (attrs) =>
        ({ commands }) =>
          commands.insertContent({ type: this.name, attrs }),
    };
  },

  addNodeView() {
    return ({ node }) => {
      const attrs = node.attrs as EsignFieldAttrs;
      const { fieldsByKey } = this.options;
      const tone = ESIGN_FIELD_GROUP_TONE[fieldGroupOf(attrs.key, fieldsByKey)];
      const label = fieldChipLabel(attrs, fieldsByKey);

      const dom = document.createElement("span");
      dom.contentEditable = "false";
      dom.dataset.esignFieldChip = attrs.key;
      dom.title = attrs.label ? `${attrs.key}: ${attrs.label}` : attrs.key;
      dom.className = cn(
        "mx-0.5 inline-flex cursor-grab items-center gap-1 rounded-md px-1.5 align-baseline text-xs leading-5 font-medium",
        ESIGN_TONE_CLASS[tone],
      );
      dom.textContent = attrs.required ? `${label} *` : label;
      if (attrs.size) {
        const size = document.createElement("span");
        size.className = "opacity-70";
        size.textContent = `· ${attrs.size}`;
        dom.append(size);
      }

      return {
        dom,
        selectNode: () => dom.classList.add("ring-2", "ring-primary"),
        deselectNode: () => dom.classList.remove("ring-2", "ring-primary"),
      };
    };
  },
});
