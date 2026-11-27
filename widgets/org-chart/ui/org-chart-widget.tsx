"use client";

import { useCallback, useMemo, useState } from "react";
import {
  Background,
  BackgroundVariant,
  Controls,
  ReactFlow,
  ReactFlowProvider,
  type NodeTypes,
} from "@xyflow/react";

import { useAllCompanyMembersQuery, useAllDepartmentsQuery } from "@/features/departments";
import { useAllTeamsQuery } from "@/features/teams";
import { useMe } from "@/entities/user";
import { cn } from "@/shared/lib/cn";
import { useSingleCompanyId } from "@/shared/tenancy";
import { Button } from "@/shared/ui/components/button";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/shared/ui/components/empty";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconBuilding07 } from "@/shared/ui/icons";

import "@xyflow/react/dist/style.css";
import "./org-chart.css";

import { layoutOrgTree } from "../lib/org-layout";
import { buildOrgTree, collapsibleIds, type OrgTreeNode } from "../lib/org-tree";
import { OrgChartNode, OrgChartToggleProvider } from "./org-chart-node";

/** Defined once — React Flow warns and re-mounts nodes on an unstable map. */
const NODE_TYPES: NodeTypes = { org: OrgChartNode };

/**
 * Departments and teams open by default, people folded away: a mid-size company
 * has a few dozen departments and teams but hundreds of members, and expanding
 * everything at once produces a canvas nobody can read.
 */
const defaultExpanded = (root: OrgTreeNode): Set<string> => {
  const expanded = new Set<string>([root.id]);
  for (const department of root.children) expanded.add(department.id);
  return expanded;
};

function OrgChartCanvas({ root }: { root: OrgTreeNode }) {
  const [expanded, setExpanded] = useState(() => defaultExpanded(root));

  const toggle = useCallback((nodeId: string) => {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(nodeId)) next.delete(nodeId);
      else next.add(nodeId);
      return next;
    });
  }, []);

  const { nodes, edges } = useMemo(() => layoutOrgTree(root, expanded), [root, expanded]);

  const expandAll = useCallback(() => setExpanded(new Set(collapsibleIds(root))), [root]);
  const collapseAll = useCallback(() => setExpanded(new Set([root.id])), [root]);

  return (
    <div className="org-chart relative w-full min-h-0 flex-1">
      <div className="absolute top-3 right-3 z-10 flex gap-2">
        <Button variant="outline" size="sm" onClick={expandAll}>
          Expand all
        </Button>
        <Button variant="outline" size="sm" onClick={collapseAll}>
          Collapse all
        </Button>
      </div>

      <OrgChartToggleProvider value={toggle}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={NODE_TYPES}
          fitView
          fitViewOptions={{ padding: 0.12, maxZoom: 1 }}
          // Low enough that "the whole chart" is reachable on a big org: a
          // floor of 0.2 left fitView unable to frame a company with hundreds
          // of people, so it landed mid-graph with the root off-screen.
          minZoom={0.03}
          maxZoom={1.5}
          // A picture of the org, not an editor: nothing is draggable,
          // connectable or deletable on this canvas.
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={false}
          edgesFocusable={false}
          proOptions={{ hideAttribution: false }}
        >
          <Background variant={BackgroundVariant.Dots} gap={20} size={1} />
          <Controls showInteractive={false} />
        </ReactFlow>
      </OrgChartToggleProvider>
    </div>
  );
}

export interface OrgChartWidgetProps {
  className?: string;
}

/**
 * Org structure as a pan/zoom canvas: Department → Team → Member.
 *
 * Three drained reads feed it — departments, teams and the member directory —
 * because each level needs its whole set at once. See `lib/org-tree.ts` for
 * why membership comes from the directory rather than per-team detail calls.
 */
export function OrgChartWidget({ className }: OrgChartWidgetProps) {
  const { companies, organization } = useMe();
  const companyUuid = useSingleCompanyId();
  const departments = useAllDepartmentsQuery();
  const teams = useAllTeamsQuery();
  const members = useAllCompanyMembersQuery();

  // Departments, teams and members are organization-owned, so the chart is the
  // organization's structure whatever is selected: the root is titled with the
  // one selected company, else with the organization itself.
  const companyName =
    companies.find((company) => company.uuid === companyUuid)?.name ??
    organization?.name ??
    "Organization";

  const isError = departments.isError || teams.isError || members.isError;
  // Gated on the data itself rather than on `isLoading`: a query that is
  // disabled or resolves from cache is not "loading", and mounting the canvas
  // on a hollow tree would seed the collapse state from an empty root — the
  // user would then get a lone company node once the real data arrived.
  const isReady = Boolean(departments.data && teams.data && members.data);

  const root = useMemo(
    () =>
      buildOrgTree({
        companyName,
        departments: departments.data ?? [],
        teams: teams.data ?? [],
        members: members.data ?? [],
      }),
    [companyName, departments.data, teams.data, members.data],
  );

  const hasDepartments = (departments.data ?? []).some((department) => department.is_active);

  const shell = (children: React.ReactNode) => (
    <div
      className={cn(
        // `flex flex-col` + `flex-1` children rather than `h-full`: this shell
        // is itself a flex item (DataGridTable's `bodyOverride` slot), and a
        // percentage height on a child of a flex item has no definite parent
        // height to resolve against — React Flow would paint 0x0 and `fitView`
        // would have no bounds to fit.
        "flex min-h-0 flex-1 flex-col overflow-hidden rounded-[10px] border border-line bg-surface-secondary",
        className,
      )}
    >
      {children}
    </div>
  );

  if (isError) {
    // The failure itself is already reported by the axios interceptor and the
    // query cache; this only decides what the user sees.
    return shell(
      <Empty className="min-h-0 flex-1">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <IconBuilding07 />
          </EmptyMedia>
          <EmptyTitle>Could not load the org structure</EmptyTitle>
          <EmptyDescription>
            Departments, teams or the member directory failed to load. Try refreshing the page.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>,
    );
  }

  if (!isReady) {
    return shell(
      <div className="flex min-h-0 flex-1 items-center justify-center gap-2 text-sm text-label-secondary">
        <Spinner /> Loading org structure…
      </div>,
    );
  }

  // Keyed on active departments rather than on the tree being empty: members
  // with no department still produce a "No department" bucket, so an empty
  // tree is not the same state as "this company has no departments".
  if (!hasDepartments) {
    return shell(
      <Empty className="min-h-0 flex-1">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <IconBuilding07 />
          </EmptyMedia>
          <EmptyTitle>No departments yet</EmptyTitle>
          <EmptyDescription>
            Create a department to start mapping out your org structure.
          </EmptyDescription>
        </EmptyHeader>
      </Empty>,
    );
  }

  return shell(
    <ReactFlowProvider>
      <OrgChartCanvas root={root} />
    </ReactFlowProvider>,
  );
}
