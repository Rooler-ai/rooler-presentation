"use client";

import { NodeViewWrapper, ReactNodeViewRenderer, type ReactNodeViewProps } from "@tiptap/react";

import { useSopTokensQuery } from "@/entities/sop";
import { cn } from "@/shared/lib/cn";

import { LiveValueNode } from "./extensions";

const UNKNOWN_TITLE =
  "Rooler has no live value with this key: the draft won't save while it's here.";

/**
 * A live value in the editor: the token's label (`GET /core/sop-tokens`,
 * looked up by key). Until the tokens load it shows its key, muted; a key
 * the list doesn't have shows as itself in the warning colour — the backend
 * refuses it on save.
 */
function LiveValueChip({ node, selected }: ReactNodeViewProps) {
  const key = typeof node.attrs.key === "string" ? node.attrs.key : "";
  const tokens = useSopTokensQuery();
  const token = tokens.data?.find((row) => row.key === key);
  const unknown = tokens.isSuccess && !token;

  return (
    <NodeViewWrapper
      as="span"
      data-live-value={key}
      contentEditable={false}
      title={unknown ? UNKNOWN_TITLE : (token?.label ?? key)}
      className={cn(
        "rounded-md px-1 py-px font-medium",
        unknown
          ? "bg-accent-orange/10 text-accent-orange"
          : token
            ? "bg-surface-tertiary text-label"
            : "bg-surface-tertiary text-label-tertiary",
        selected && "ring-2 ring-primary",
      )}
    >
      {token?.label ?? key}
    </NodeViewWrapper>
  );
}

/** `LiveValueNode` with the chip above as its view in the editor; its HTML, text and JSON are unchanged. */
export const LiveValueChipNode = LiveValueNode.extend({
  addNodeView() {
    return ReactNodeViewRenderer(LiveValueChip, { as: "span" });
  },
});
