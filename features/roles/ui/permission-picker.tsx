"use client";

import { useId, useMemo, useState, type ReactNode } from "react";

import type { PermissionGroup } from "@/entities/role";
import type { PermissionRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { SearchField } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Empty, EmptyDescription, EmptyMedia } from "@/shared/ui/components/empty";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { IconChevronDown, IconSearchLg } from "@/shared/ui/icons";

import { PERMISSION_DOMAIN_ORDER, domainOfResource } from "../lib/permission-domains";

/** Canonical chip order; catalog actions outside this list follow after. */
const ACTION_ORDER = ["read", "create", "update", "delete", "write"] as const;

const actionOf = (name: string): string => name.split(":")[1] ?? "";

const pretty = (value: string): string => value.replace(/_/g, " ");

/** Header sweeps read as columns ("creates"); a multi-word verb stays as is. */
const plural = (verb: string): string => (verb.includes(" ") ? verb : `${verb}s`);

const actionRank = (action: string): number => {
  const index = (ACTION_ORDER as readonly string[]).indexOf(action);
  return index === -1 ? ACTION_ORDER.length : index;
};

/* Row checkboxes (domain / resource, Figma 4256:69965) sit on the quaternary
   label; the chip checkboxes (4256:70620) on the lighter hairline. 6px radius
   as drawn. */
const ROW_CHECKBOX_CLASS = "rounded-[6px] border-label-quaternary shadow-none";
const CHIP_CHECKBOX_CLASS = "rounded-[6px] border-line shadow-none";

type TriState = boolean | "indeterminate";

const triState = (checked: number, total: number): TriState =>
  total > 0 && checked === total ? true : checked > 0 ? "indeterminate" : false;

interface ResourceGroup {
  resource: string;
  permissions: PermissionRead[];
}

interface DomainSection {
  domain: string;
  groups: ResourceGroup[];
}

export interface PermissionPickerProps {
  groups: PermissionGroup[];
  selected: Set<string>;
  /** Batch toggle — one state write per interaction (chip / resource / domain / select-all). */
  onToggleMany: (names: string[], checked: boolean) => void;
  readOnly?: boolean;
}

/**
 * The permission matrix of the role page (Figma 4256:69951): a search + bulk
 * actions row over one card of collapsible product domains (Dispatch, Fleet,
 * …). A domain header carries a master checkbox, per-action chips that sweep
 * that action across the whole domain, and a `checked/total` count; each
 * resource row carries its own master checkbox and one chip per action.
 * Descriptions show on hover; an active search expands every matching domain
 * and scopes the bulk actions to what is visible.
 */
export function PermissionPicker({
  groups,
  selected,
  onToggleMany,
  readOnly = false,
}: PermissionPickerProps) {
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState<Set<string>>(
    () => new Set([PERMISSION_DOMAIN_ORDER[0]]),
  );

  const sections = useMemo<DomainSection[]>(() => {
    const byDomain = new Map<string, ResourceGroup[]>();
    for (const group of groups) {
      const domain = domainOfResource(group.resource);
      const bucket = byDomain.get(domain) ?? [];
      bucket.push({
        resource: group.resource,
        permissions: [...group.permissions].sort(
          (a, b) => actionRank(actionOf(a.name)) - actionRank(actionOf(b.name)),
        ),
      });
      byDomain.set(domain, bucket);
    }
    return PERMISSION_DOMAIN_ORDER.filter((domain) => byDomain.has(domain)).map((domain) => ({
      domain,
      groups: byDomain.get(domain) ?? [],
    }));
  }, [groups]);

  /* Match what the matrix shows: "work order" and "work_order" both find
     `work_order:*`, "approve status" finds `load:approve_status`. */
  const q = query
    .trim()
    .toLowerCase()
    .replace(/[_\s]+/g, " ");
  const visibleSections = useMemo(() => {
    if (!q) return sections;
    return sections
      .map((section) => ({
        ...section,
        groups: section.groups.filter(
          (group) =>
            pretty(group.resource).toLowerCase().includes(q) ||
            group.permissions.some((p) => pretty(p.name).toLowerCase().includes(q)),
        ),
      }))
      .filter((section) => section.groups.length > 0);
  }, [sections, q]);

  const allNames = useMemo(() => groups.flatMap((g) => g.permissions.map((p) => p.name)), [groups]);
  /* Bulk actions respect the active search — "Select all" on a filtered view
     must not silently grant permissions the user never saw. */
  const visibleNames = useMemo(
    () => visibleSections.flatMap((s) => s.groups.flatMap((g) => g.permissions.map((p) => p.name))),
    [visibleSections],
  );
  const visibleSelectedCount = useMemo(
    () => visibleNames.filter((name) => selected.has(name)).length,
    [visibleNames, selected],
  );

  const toggleExpanded = (domain: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(domain)) next.delete(domain);
      else next.add(domain);
      return next;
    });
  };

  return (
    <div className="flex flex-col gap-4">
      {/* The picker sits outside the name/description <form>, so Enter in the
          search box filters and never submits the role. */}
      <div className="flex flex-wrap items-center justify-end gap-2">
        <SearchField
          value={query}
          onChange={setQuery}
          aria-label="Search permissions"
          className="w-full sm:w-[240px]"
        />
        {!readOnly ? (
          <>
            <Button
              type="button"
              variant="outline"
              className="h-9 min-w-[120px] rounded-xl px-3"
              disabled={visibleNames.length === 0}
              onClick={() => onToggleMany(visibleNames, true)}
            >
              {q ? `Select shown (${visibleNames.length})` : `Select all (${allNames.length})`}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="h-9 min-w-20 rounded-xl px-3 text-accent-red hover:text-accent-red"
              disabled={visibleSelectedCount === 0}
              onClick={() => onToggleMany(visibleNames, false)}
            >
              {q ? "Clear shown" : "Clear"}
            </Button>
          </>
        ) : null}
      </div>

      {/* `overflow-clip`, not hidden: the body scrolls, and clip keeps the
          rounded corners without turning the card into a scroll container —
          so the domain headers can stay sticky against the body. */}
      <div className="overflow-clip rounded-xl border border-line bg-surface">
        {visibleSections.length === 0 ? (
          <Empty role="status" className="gap-2 p-6 md:p-10">
            <EmptyMedia>
              <IconSearchLg className="size-5 text-label-tertiary" aria-hidden />
            </EmptyMedia>
            <EmptyDescription className="text-label-secondary">
              No permissions match “{query}”. Try a resource name like “load” or “driver”.
            </EmptyDescription>
          </Empty>
        ) : (
          visibleSections.map((section) => (
            <DomainSectionBlock
              key={section.domain}
              section={section}
              /* Searching auto-expands matches — collapse state applies only
                 to the unfiltered view. */
              isOpen={q ? true : expanded.has(section.domain)}
              onToggleOpen={() => toggleExpanded(section.domain)}
              selected={selected}
              onToggleMany={onToggleMany}
              readOnly={readOnly}
            />
          ))
        )}
      </div>
    </div>
  );
}

/** One product domain (Figma 4256:69960): grey header row (4256:69961) + dashed resource rows. */
function DomainSectionBlock({
  section,
  isOpen,
  onToggleOpen,
  selected,
  onToggleMany,
  readOnly,
}: {
  section: DomainSection;
  isOpen: boolean;
  onToggleOpen: () => void;
  selected: Set<string>;
  onToggleMany: (names: string[], checked: boolean) => void;
  readOnly: boolean;
}) {
  /* Names within the FILTERED section — the domain master checkbox and the
     per-action sweeps must not grab permissions hidden by the active search. */
  const names = section.groups.flatMap((g) => g.permissions.map((p) => p.name));
  const checkedCount = names.filter((n) => selected.has(n)).length;

  /* Per-action sweep chips ("creates" on the Dispatch header toggles
     `<resource>:create` for every resource in the domain). Only verbs shared
     by two or more resources earn a sweep — a one-off like `trip:dispatch`
     stays on its row, as drawn (Figma 4256:70616). */
  const actionSweeps = useMemo(() => {
    const byAction = new Map<string, string[]>();
    for (const group of section.groups) {
      for (const permission of group.permissions) {
        const action = actionOf(permission.name);
        byAction.set(action, [...(byAction.get(action) ?? []), permission.name]);
      }
    }
    return [...byAction.entries()]
      .filter(([, actionNames]) => actionNames.length > 1)
      .sort(([a], [b]) => actionRank(a) - actionRank(b))
      .map(([action, actionNames]) => ({ action, names: actionNames }));
  }, [section.groups]);

  return (
    <section className="border-b border-line last:border-b-0">
      {/* The hairline lives on the header (not the list) so it travels with
          the header while it is stuck. */}
      <div
        className={cn(
          "sticky top-0 z-10 flex flex-wrap items-center justify-between gap-x-1 gap-y-2 bg-surface-card py-2 pr-4 pl-3",
          isOpen && "border-b border-line",
        )}
      >
        <div className="flex min-w-0 flex-wrap items-center gap-x-1 gap-y-2">
          <div className="flex w-[260px] max-w-full items-center gap-2">
            <button
              type="button"
              onClick={onToggleOpen}
              aria-expanded={isOpen}
              aria-label={`${section.domain} resources`}
              className="flex size-5 shrink-0 cursor-pointer items-center justify-center rounded-sm text-label outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              <IconChevronDown
                className={cn("size-5 transition-transform", !isOpen && "-rotate-90")}
                aria-hidden
              />
            </button>
            <label className="flex min-w-0 cursor-pointer items-center gap-2">
              <Checkbox
                checked={triState(checkedCount, names.length)}
                onCheckedChange={(v) => onToggleMany(names, v === true)}
                disabled={readOnly}
                aria-label={`Toggle all ${section.domain} permissions`}
                className={ROW_CHECKBOX_CLASS}
              />
              <span className="truncate text-sm leading-6 font-bold text-label">
                {section.domain}
              </span>
            </label>
          </div>
          {isOpen && actionSweeps.length > 0 ? (
            <ChipGroup>
              {actionSweeps.map((sweep) => (
                <ActionChip
                  key={sweep.action}
                  label={plural(pretty(sweep.action))}
                  checked={triState(
                    sweep.names.filter((n) => selected.has(n)).length,
                    sweep.names.length,
                  )}
                  onToggle={(checked) => onToggleMany(sweep.names, checked)}
                  readOnly={readOnly}
                  ariaLabel={`${section.domain}: ${pretty(sweep.action)} on every resource`}
                />
              ))}
            </ChipGroup>
          ) : null}
        </div>
        <span className="text-sm leading-5 font-medium text-label-secondary tabular-nums">
          {checkedCount}/{names.length}
          <span className="sr-only"> selected</span>
        </span>
      </div>

      {isOpen ? (
        <ul className="divide-y divide-dashed divide-line">
          {section.groups.map((group) => (
            <ResourceRow
              key={group.resource}
              group={group}
              selected={selected}
              onToggleMany={onToggleMany}
              readOnly={readOnly}
            />
          ))}
        </ul>
      ) : null}
    </section>
  );
}

/** One resource (Figma 4256:69968): indented master checkbox + one chip per action. */
function ResourceRow({
  group,
  selected,
  onToggleMany,
  readOnly,
}: {
  group: ResourceGroup;
  selected: Set<string>;
  onToggleMany: (names: string[], checked: boolean) => void;
  readOnly: boolean;
}) {
  const names = group.permissions.map((p) => p.name);
  const checkedCount = names.filter((n) => selected.has(n)).length;

  return (
    <li className="flex flex-wrap items-center gap-x-1 gap-y-2 py-2 pr-4 pl-3">
      <label className="flex w-[260px] max-w-full cursor-pointer items-center gap-2">
        {/* Indent under the domain's chevron. */}
        <span className="size-5 shrink-0" aria-hidden />
        <Checkbox
          checked={triState(checkedCount, names.length)}
          onCheckedChange={(v) => onToggleMany(names, v === true)}
          disabled={readOnly}
          aria-label={`Toggle all ${pretty(group.resource)} permissions`}
          className={ROW_CHECKBOX_CLASS}
        />
        <span className="truncate text-sm leading-5 font-medium text-label">
          {pretty(group.resource)}
        </span>
      </label>

      <ChipGroup>
        {group.permissions.map((permission) => (
          <ActionChip
            key={permission.name}
            label={pretty(actionOf(permission.name))}
            checked={selected.has(permission.name)}
            onToggle={(checked) => onToggleMany([permission.name], checked)}
            readOnly={readOnly}
            ariaLabel={`${pretty(group.resource)}: ${pretty(actionOf(permission.name))}`}
            description={permission.description}
          />
        ))}
      </ChipGroup>
    </li>
  );
}

/**
 * Joined chip strip (Figma 4256:70388): one 28px bordered pill, hairlines
 * between chips. It never wraps — a strip wider than its row scrolls
 * sideways inside the pill instead of breaking into a second line.
 */
function ChipGroup({ children }: { children: ReactNode }) {
  return (
    <div className="flex max-w-full items-center overflow-x-auto rounded-xl border border-line bg-surface">
      {children}
    </div>
  );
}

/** Labeled checkbox chip for one action (or one action across a domain). */
function ActionChip({
  label,
  checked,
  onToggle,
  readOnly,
  ariaLabel,
  description,
}: {
  label: string;
  checked: TriState;
  onToggle: (checked: boolean) => void;
  readOnly: boolean;
  ariaLabel: string;
  description?: string | null;
}) {
  /* The hover tooltip never reaches a screen reader (it describes the
     unfocusable label, not the checkbox) — the same text is wired to the
     checkbox as its description. */
  const descriptionId = useId();
  const chip = (
    /* 26px + the strip's own border = the 28px pill of Figma 4256:70388. */
    <label
      className={cn(
        "flex h-[26px] min-w-[88px] shrink-0 items-center gap-1.5 border-r border-line px-3.5 text-xs leading-5 font-medium whitespace-nowrap transition-colors last:border-r-0",
        checked ? "bg-primary/5 text-label" : "text-label-secondary",
        readOnly ? "cursor-default opacity-80" : "cursor-pointer hover:bg-surface-secondary",
      )}
    >
      <Checkbox
        checked={checked}
        onCheckedChange={(v) => onToggle(v === true)}
        disabled={readOnly}
        aria-label={ariaLabel}
        aria-describedby={description ? descriptionId : undefined}
        className={CHIP_CHECKBOX_CLASS}
      />
      {label}
      {description ? (
        <span id={descriptionId} className="sr-only">
          {description}
        </span>
      ) : null}
    </label>
  );
  if (!description) return chip;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{chip}</TooltipTrigger>
      <TooltipContent className="max-w-xs">{description}</TooltipContent>
    </Tooltip>
  );
}
