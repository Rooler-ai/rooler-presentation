import { Node } from "@tiptap/core";

import { resolveApiUrl } from "@/shared/api/resolve-api-url";

import { isSafeSopUrl } from "../../model/content-allowlist";

export interface SopImageAttrs {
  src: string;
  alt?: string | null;
  title?: string | null;
}

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    sopImage: {
      /** Insert a picture by its link (`https://…` or a Rooler file path). */
      insertSopImage: (attrs: SopImageAttrs) => ReturnType;
    };
  }
}

/**
 * `image` (id, src, alt, title): a picture by its link. Only what the backend
 * keeps is read — a pasted `data:` / `blob:` picture is dropped rather than
 * stored, since every save would be refused for it. A Rooler file path is
 * shown from the API host, as the reading view does.
 */
export const SopImageNode = Node.create({
  name: "image",
  group: "block",
  atom: true,
  draggable: true,
  selectable: true,

  addAttributes() {
    return {
      src: { default: null },
      alt: { default: null },
      title: { default: null },
    };
  },

  parseHTML() {
    return [
      {
        tag: "img[src]",
        getAttrs: (element) => (isSafeSopUrl(element.getAttribute("src")) ? null : false),
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    const src = String(HTMLAttributes.src ?? "");
    return [
      "img",
      {
        ...HTMLAttributes,
        src: src.startsWith("/api/v1/") ? resolveApiUrl(src) : src,
        class: "max-w-full rounded-lg",
      },
    ];
  },

  addCommands() {
    return {
      insertSopImage:
        (attrs) =>
        ({ commands }) =>
          isSafeSopUrl(attrs.src)
            ? commands.insertContent({
                type: this.name,
                attrs: {
                  src: attrs.src.trim(),
                  alt: attrs.alt || null,
                  title: attrs.title || null,
                },
              })
            : false,
    };
  },
});
