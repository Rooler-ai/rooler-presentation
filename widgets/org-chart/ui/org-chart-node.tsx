"use client";

import { createContext, memo, useContext } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";

import { getInitials } from "@/shared/lib/format";
import { cn } from "@/shared/lib/cn";
import {
  IconBuilding03,
  IconBuilding07,
  IconChevronDown,
  IconUser02,
  IconUsers01,
} from "@/shared/ui/icons";

import { NODE_SIZE, type OrgFlowNode, type OrgNodeData } from "../lib/org-layout";
import type { OrgNodeKind } from "../lib/org-tree";

/**
 * The collapse handler reaches nodes through context rather than through node
 * `data`: React Flow requires a stable `nodeTypes` identity, and threading a
 * fresh callback into every node's data on each render would re-create the
 * whole node array for no reason.
 */
const OrgChartToggleContext = createContext<(nodeId: string) => void>(() => {});

export const OrgChartToggleProvider = OrgChartToggleContext.Provider;

const KIND_ICON: Record<Exclude<OrgNodeKind, "member">, typeof IconBuilding03> = {
  company: IconBuilding03,
  department: IconBuilding07,
  team: IconUsers01,
  bucket: IconUser02,
};

/** Tint per level, so depth reads at a glance without a legend. */
const KIND_ICON_CLASS: Record<OrgNodeKind, string> = {
  company: "bg-primary/10 text-primary",
  department: "bg-accent-blue/10 text-accent-blue",
  team: "bg-surface-tertiary text-label-secondary",
  bucket: "bg-surface-secondary text-label-tertiary",
  member: "bg-surface-secondary text-label-secondary",
};

function NodeBadge({ data }: { data: OrgNodeData }) {
  if (data.kind === "member") {
    return (
      <span
        className={cn(
          "relative flex size-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
          KIND_ICON_CLASS.member,
        )}
      >
        {getInitials(data.label)}
        {data.isOnline ? (
          <span
            className="absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full border-2 border-surface bg-accent-green"
            aria-label="Online"
          />
        ) : null}
      </span>
    );
  }

  const Icon = KIND_ICON[data.kind];
  return (
    <span
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-full",
        KIND_ICON_CLASS[data.kind],
      )}
    >
      <Icon />
    </span>
  );
}

/**
 * One box on the canvas. Handles exist so edges have an anchor but are never
 * interactive — the chart is a picture of the org, not an editor, so nothing
 * here can be connected or rewired by dragging.
 */
function OrgChartNodeComponent({ id, data }: NodeProps<OrgFlowNode>) {
  const toggle = useContext(OrgChartToggleContext);
  const collapsible = data.childCount > 0;

  return (
    <div
      className={cn(
        "flex h-full w-full items-center gap-3 rounded-[10px] border bg-surface px-3",
        // A bucket is not a record anyone can open — the dashed edge says so.
        data.kind === "bucket" ? "border-dashed border-line" : "border-line",
        data.kind === "company" && "border-primary/30",
      )}
      style={{ minHeight: NODE_SIZE[data.kind].height }}
    >
      {/* Top/bottom anchors — the chart reads downwards, company first. */}
      <Handle type="target" position={Position.Top} isConnectable={false} className="!opacity-0" />

      <NodeBadge data={data} />

      <span className="flex min-w-0 flex-col">
        <span className="truncate text-sm font-semibold text-label" title={data.label}>
          {data.label}
        </span>
        {data.caption ? (
          <span className="truncate text-xs text-label-tertiary" title={data.caption}>
            {data.caption}
          </span>
        ) : null}
      </span>

      {collapsible ? (
        <button
          type="button"
          // `nodrag` keeps the press on the button instead of starting a canvas
          // pan gesture.
          className="nodrag ml-auto flex size-6 shrink-0 items-center justify-center rounded-md text-label-tertiary transition-colors hover:bg-surface-secondary hover:text-label"
          onClick={() => toggle(id)}
          aria-label={`${data.isExpanded ? "Collapse" : "Expand"} ${data.label}`}
          aria-expanded={data.isExpanded}
        >
          <IconChevronDown
            className={cn("transition-transform", !data.isExpanded && "-rotate-90")}
          />
        </button>
      ) : null}

      <Handle
        type="source"
        position={Position.Bottom}
        isConnectable={false}
        className="!opacity-0"
      />
    </div>
  );
}

export const OrgChartNode = memo(OrgChartNodeComponent);
