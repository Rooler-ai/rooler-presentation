/**
 * Tidy top-to-bottom layout for the org tree — the company on top, each level
 * a row beneath the one that owns it.
 *
 * The tree is at most four levels deep, so a hand-rolled pass is enough — no
 * dagre/elkjs. Each subtree is measured (the width its visible descendants
 * occupy, floored at its own node width), children are laid out inside that
 * width, and every parent is then centred between its first and last child so
 * the edges fan symmetrically. Measurement is memoised because a width is read
 * once by the parent and once by the node itself.
 *
 * People are the exception: a group whose children are all members lays them
 * out as a GRID rather than one long row. A department with 400 teamless
 * drivers would otherwise be a single line ~100,000px wide that no amount of
 * zooming makes readable; the same 400 wrap into a block a few thousand pixels
 * across that actually fits on screen.
 */
import type { Edge, Node } from "@xyflow/react";

import type { OrgNodeKind, OrgTreeNode } from "./org-tree";

export interface OrgNodeData extends Record<string, unknown> {
  kind: OrgNodeKind;
  label: string;
  caption?: string;
  entityUuid?: string;
  isOnline?: boolean;
  childCount: number;
  isExpanded: boolean;
}

export type OrgFlowNode = Node<OrgNodeData, "org">;

/** Rendered box per kind — must match the CSS sizes in `org-chart-node`. */
export const NODE_SIZE: Record<OrgNodeKind, { width: number; height: number }> = {
  company: { width: 232, height: 68 },
  department: { width: 248, height: 68 },
  team: { width: 240, height: 62 },
  bucket: { width: 240, height: 62 },
  member: { width: 240, height: 58 },
};

/** Top edge of each row, by depth. */
const ROW_Y = [0, 148, 296, 438];

/** Breathing room between siblings, tightening as the tree gets deeper. */
const SIBLING_GAP = [0, 48, 28, 14];

/** Spacing inside a member grid. */
const MEMBER_GAP_X = 14;
const MEMBER_GAP_Y = 10;

/**
 * Widest a member grid gets. Past this the block grows downwards instead —
 * a very wide block is as unreadable as a very long row.
 */
const MAX_MEMBER_COLUMNS = 12;

const gapAt = (depth: number) => SIBLING_GAP[depth] ?? SIBLING_GAP[SIBLING_GAP.length - 1] ?? 14;
const rowAt = (depth: number) => ROW_Y[depth] ?? ROW_Y[ROW_Y.length - 1] ?? 0;

/** A group of people — laid out as a block rather than a row. */
const isMemberGrid = (children: readonly OrgTreeNode[]) =>
  children.length > 0 && children.every((child) => child.kind === "member");

/** Roughly square, so the block reads as a block and not as a bar. */
export const gridColumns = (count: number) =>
  Math.min(MAX_MEMBER_COLUMNS, Math.max(1, Math.ceil(Math.sqrt(count))));

const gridWidth = (count: number) => {
  const columns = gridColumns(count);
  return columns * NODE_SIZE.member.width + (columns - 1) * MEMBER_GAP_X;
};

export interface LayoutResult {
  nodes: OrgFlowNode[];
  edges: Edge[];
}

/**
 * Lays the tree out into React Flow nodes and edges, honouring `expanded`:
 * a node not in the set keeps its children out of the graph entirely, so a
 * collapsed branch costs nothing to render.
 */
export function layoutOrgTree(root: OrgTreeNode, expanded: ReadonlySet<string>): LayoutResult {
  const widths = new Map<string, number>();
  const points = new Map<string, { x: number; y: number }>();

  const visibleChildren = (node: OrgTreeNode): OrgTreeNode[] =>
    expanded.has(node.id) ? node.children : [];

  const measure = (node: OrgTreeNode, depth: number): number => {
    const cached = widths.get(node.id);
    if (cached != null) return cached;

    const own = NODE_SIZE[node.kind].width;
    const children = visibleChildren(node);

    let width = own;
    if (isMemberGrid(children)) {
      width = Math.max(own, gridWidth(children.length));
    } else if (children.length > 0) {
      const row = children.reduce((total, child) => total + measure(child, depth + 1), 0);
      width = Math.max(own, row + gapAt(depth + 1) * (children.length - 1));
    }

    widths.set(node.id, width);
    return width;
  };

  /** Positions the subtree inside `[left, left + width]`; returns its centre x. */
  const position = (node: OrgTreeNode, depth: number, left: number): number => {
    const { width } = NODE_SIZE[node.kind];
    const children = visibleChildren(node);
    const y = rowAt(depth);

    /** Clamped so a node wider than its children cannot bleed into the sibling before it. */
    const settle = (centre: number) => {
      points.set(node.id, { x: Math.max(left, centre - width / 2), y });
      return centre;
    };

    if (children.length === 0) return settle(left + width / 2);

    if (isMemberGrid(children)) {
      const columns = gridColumns(children.length);
      const { width: memberWidth, height: memberHeight } = NODE_SIZE.member;

      children.forEach((child, index) => {
        points.set(child.id, {
          x: left + (index % columns) * (memberWidth + MEMBER_GAP_X),
          y: rowAt(depth + 1) + Math.floor(index / columns) * (memberHeight + MEMBER_GAP_Y),
        });
      });

      return settle(left + gridWidth(children.length) / 2);
    }

    let cursor = left;
    let firstCentre = 0;
    let lastCentre = 0;

    children.forEach((child, index) => {
      const centre = position(child, depth + 1, cursor);
      if (index === 0) firstCentre = centre;
      lastCentre = centre;
      cursor += measure(child, depth + 1) + gapAt(depth + 1);
    });

    return settle((firstCentre + lastCentre) / 2);
  };

  measure(root, 0);
  position(root, 0, 0);

  const nodes: OrgFlowNode[] = [];
  const edges: Edge[] = [];

  const emit = (node: OrgTreeNode, depth: number) => {
    const { width, height } = NODE_SIZE[node.kind];
    const point = points.get(node.id) ?? { x: 0, y: rowAt(depth) };

    nodes.push({
      id: node.id,
      type: "org",
      position: point,
      // Declared up front so React Flow can measure without a DOM round-trip,
      // which is what keeps the first paint from flashing an unfitted view.
      width,
      height,
      draggable: false,
      data: {
        kind: node.kind,
        label: node.label,
        caption: node.caption,
        entityUuid: node.entityUuid,
        isOnline: node.isOnline,
        childCount: node.children.length,
        isExpanded: expanded.has(node.id),
      },
    });

    const children = visibleChildren(node);
    const grid = isMemberGrid(children);

    for (const child of children) {
      edges.push({
        id: `${node.id}->${child.id}`,
        source: node.id,
        target: child.id,
        // Inside a grid the orthogonal router would stair-step through the
        // rows above the target; a straight line reads as one bundle instead.
        type: grid ? "straight" : "smoothstep",
        className: grid ? "org-chart__edge--grid" : undefined,
        focusable: false,
      });
      if (!grid) emit(child, depth + 1);
    }

    // Grid children are leaves and were positioned by the parent, so they are
    // emitted here rather than recursed into.
    if (grid) children.forEach((child) => emit(child, depth + 1));
  };

  emit(root, 0);

  return { nodes, edges };
}
