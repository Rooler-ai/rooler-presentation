"use client";

import { Fragment, useCallback, useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { CheckIcon, ChevronDownIcon, Loader2, UserCircle2, Users, XIcon } from "lucide-react";

import { cn } from "@/shared/lib/cn";
import { Badge } from "@/shared/ui/components/badge";
import { Button } from "@/shared/ui/components/button";
import {
  Command,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/shared/ui/components/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import {
  departmentsListCompanyDepartments,
  departmentsListCompanyMemberDirectory,
} from "@/shared/api/generated/departments/departments";
import type { CompanyMemberRead } from "@/shared/api/generated/models/companyMemberRead";
import type { DepartmentsListCompanyMemberDirectoryParams } from "@/shared/api/generated/models/departmentsListCompanyMemberDirectoryParams";
import { usersGetUser } from "@/shared/api/generated/users/users";
import { DRIVER_ROLE } from "@/shared/auth/driver-role";
import { useTeamOptionsQuery } from "@/entities/team";
import {
  companySelection,
  scopeHeader,
  useScopeKey,
  useSelectedCompanyUuids,
} from "@/shared/tenancy";

const PAGE_LIMIT = 20;
const SEARCH_DEBOUNCE_MS = 250;
const DEPARTMENT_OPTIONS_LIMIT = 100;

interface AssigneeSelectBaseProps {
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  triggerId?: string;
  allowNone?: boolean;
  noneLabel?: string;
  /**
   * Trigger appearance:
   * - `outline` (default): bordered, full-padding — for forms and panels.
   * - `ghost`: borderless, compact, hover-only chrome — for dense cards
   *   (kanban / table rows) where the trigger should read as inline text.
   */
  variant?: "outline" | "ghost";
  /**
   * A custom trigger — one element that takes a ref (a `<button>`) — in place
   * of the built-in one; `variant`, `className`, `placeholder` and `disabled`
   * then do not apply. The caller already shows who is assigned its own way
   * (a kanban card's avatar + name), so the picker skips resolving the
   * selected user's label: a board of cards would otherwise fire one user
   * read per card.
   */
  children?: ReactNode;
  /** The popover opened or closed — e.g. to save a multi-pick in one go on close. */
  onOpenChange?: (open: boolean) => void;
  /**
   * Office staff only: the list leaves out members with the driver role — for
   * work that never reaches the drivers' app (the company task board).
   */
  staffOnly?: boolean;
  /**
   * The company of the row being assigned (a task's, a load's, an issue's
   * `company.uuid`): only people with access to it are offered — a
   * company-owned write refuses anyone else (422 "assignees must have access
   * to that company"). The directory is read under that one company's scope
   * header. Absent / `null` = the page's `?company=` selection (the
   * directory follows the header: one company is already exact, several is
   * their union, all is everyone).
   */
  companyUuid?: string | null;
  /**
   * Names of people already picked — the fallback label of a picked person the
   * directory does not return (no access to the current scope), so they still
   * show at the top of the list and can be unticked.
   */
  knownPeople?: readonly { uuid: string; full_name?: string | null }[];
  /**
   * People never offered, whoever they are — the signed-in user in a form the
   * backend refuses for one's own record (a loan or a recurring charge on your
   * own pay answers 403 `self_pay`). Pass a stable array.
   */
  excludeUuids?: readonly string[];
}

interface SingleAssigneeProps extends AssigneeSelectBaseProps {
  multiple?: false;
  value: string | null;
  /**
   * `label` is the picked person's display name (absent on unassign) — for a
   * custom trigger that shows who was picked before any task row has it.
   */
  onChange: (userUuid: string | null, label?: string) => void;
}

/**
 * Several people: a row toggles its person in or out and the list stays open;
 * the "none" row clears them all. Takes a custom trigger only — the built-in
 * one shows a single person.
 */
interface MultipleAssigneeProps extends AssigneeSelectBaseProps {
  multiple: true;
  value: string[];
  /** `picked` names the person just added (absent when one was removed). */
  onChange: (userUuids: string[], picked?: { uuid: string; label: string }) => void;
  children: ReactNode;
  /**
   * A Cancel / Save footer: the picks are a draft, `onSave` commits it, `onCancel`
   * drops it; either closes the list. `canSave` = the draft differs from what is saved.
   */
  footer?: { onSave: () => void; onCancel: () => void; canSave: boolean };
}

export type AssigneeSelectProps = SingleAssigneeProps | MultipleAssigneeProps;

interface MemberOption {
  uuid: string;
  fullName: string;
  email: string | null;
  role: string | null;
  isOnline: boolean;
  departments: { uuid: string; name: string }[];
}

interface DepartmentOption {
  uuid: string;
  name: string;
}

/**
 * Display label — name when available; falls back to email only when there is
 * literally no other identifier (matches how the trigger renders the selected
 * value). Email is NEVER shown inside the list rows.
 */
const memberLabel = (m: MemberOption): string => m.fullName || m.email || m.uuid;

const toMemberOption = (m: CompanyMemberRead): MemberOption => ({
  uuid: m.uuid,
  fullName: m.full_name?.trim() || "",
  email: m.email ?? null,
  role: m.role?.name ?? null,
  isOnline: Boolean(m.is_online),
  departments: (m.departments ?? []).map((d) => ({ uuid: d.uuid, name: d.name })),
});

/** A picked person the directory did not return: just the name the caller knows. */
const fallbackMember = (uuid: string, name: string | null | undefined): MemberOption => ({
  uuid,
  fullName: name?.trim() || "Unknown user",
  email: null,
  role: null,
  isOnline: false,
  departments: [],
});

const chipClass = (isActive: boolean) =>
  cn(
    "inline-flex h-6 cursor-pointer items-center gap-1 rounded-full border px-2.5 text-[11px] font-medium transition-all active:scale-[0.97]",
    isActive
      ? "border-primary bg-primary text-primary-foreground shadow-sm"
      : "border-border bg-background text-foreground hover:border-foreground/30 hover:bg-muted",
  );

const initialsOf = (m: MemberOption): string => {
  if (m.fullName) {
    const parts = m.fullName.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      const first = parts[0]?.[0] ?? "";
      const last = parts[parts.length - 1]?.[0] ?? "";
      return `${first}${last}`.toUpperCase();
    }
    return parts[0]?.slice(0, 2).toUpperCase() ?? "";
  }
  if (m.email) return m.email.slice(0, 2).toUpperCase();
  return m.uuid.slice(0, 2).toUpperCase();
};

/**
 * Assignee picker — one user (or several with `multiple`), with department
 * chips at the top as filters.
 *
 * The dropdown lists company members from `GET /departments/members` (returns
 * each member's departments inline + online state), and the chip strip lets the
 * user narrow the list to a single department and then, inside it, to one of
 * that department's teams (BAC-383) before picking. The chosen value is the
 * user uuid.
 *
 * Both chips are server filters on the same paged read: a department through
 * `department_uuid`, a team through the `teams.uuid` filterable field (BAC-428).
 * `staffOnly` adds a third — `role_obj.slug` is not the driver role.
 *
 * Lives at the `entities/member` layer so any feature (HR, Fleet, Accounting…)
 * can reuse it without dragging in a widget; the department-options query is
 * inlined here to keep the entity self-contained.
 */
export function AssigneeSelect(props: AssigneeSelectProps) {
  const {
    placeholder = "Assign to…",
    disabled,
    className,
    triggerId,
    allowNone = true,
    noneLabel = "Unassigned",
    variant = "outline",
    children,
    onOpenChange,
    staffOnly = false,
    companyUuid = null,
    knownPeople,
    excludeUuids,
  } = props;
  /* The single pick drives the built-in trigger; `selectedUuids` the list's checks. */
  const value = props.multiple ? null : props.value;
  const selectedUuids = props.multiple ? props.value : props.value ? [props.value] : [];
  const isGhost = variant === "ghost";
  const autoId = useId();
  const buttonId = triggerId ?? autoId;
  const scopeKey = useScopeKey();
  // The team chips follow the same company rule as the people list: the row's
  // company, else the selected companies (`null` = all → every team).
  const selectedCompanyUuids = useSelectedCompanyUuids();
  const teamCompanyUuids = useMemo(
    () => (companyUuid ? [companyUuid] : selectedCompanyUuids),
    [companyUuid, selectedCompanyUuids],
  );

  const [open, setOpenState] = useState(false);
  /* Who was picked when the list opened: they lead the list, in this order, for as
     long as it stays open — ticking or unticking never makes rows jump. */
  const [pinned, setPinned] = useState<string[]>([]);
  const setOpen = (next: boolean) => {
    if (next) setPinned(selectedUuids);
    setOpenState(next);
    onOpenChange?.(next);
  };
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");
  const [activeDepartment, setActiveDepartment] = useState<string | null>(null);
  const [activeTeam, setActiveTeam] = useState<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebounced(search), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [search]);

  // Reset filter + search when the popover closes so reopening starts clean.
  useEffect(() => {
    if (!open) {
      setSearch("");
      setDebounced("");
      setActiveDepartment(null);
      setActiveTeam(null);
    }
  }, [open]);

  // Active departments — small finite list, fetched once per scope.
  const departmentsQuery = useQuery({
    queryKey: ["assignee-select", "departments", scopeKey ?? "none"],
    queryFn: () => departmentsListCompanyDepartments({ page: 1, limit: DEPARTMENT_OPTIONS_LIMIT }),
    enabled: Boolean(scopeKey) && open,
    staleTime: 60_000,
  });

  const departmentOptions = useMemo<DepartmentOption[]>(
    () =>
      (departmentsQuery.data?.items ?? [])
        .filter((d) => d.is_active)
        .map((d) => ({ uuid: d.uuid, name: d.name })),
    [departmentsQuery.data?.items],
  );
  const isDepartmentsLoading = departmentsQuery.isLoading;

  // Active teams — the second chip family, fetched once the popover opens.
  const { options: teamOptions, isLoading: isTeamsLoading } = useTeamOptionsQuery({
    enabled: open,
    companyUuids: teamCompanyUuids,
  });

  const trimmedSearch = debounced.trim();
  const isSearching = trimmedSearch.length > 0;

  const membersQuery = useInfiniteQuery({
    queryKey: [
      "assignee-select",
      "members",
      scopeKey ?? "none",
      companyUuid ?? "selection",
      trimmedSearch,
      activeDepartment,
      activeTeam,
      staffOnly,
    ],
    queryFn: async ({ pageParam = 1 }) => {
      // Both are server filters, so a page is always a full page of people to pick.
      const filters = {
        ...(activeTeam ? { "teams.uuid": { $eq: activeTeam } } : {}),
        ...(staffOnly ? { "role_obj.slug": { $ne: DRIVER_ROLE } } : {}),
      };
      const params: DepartmentsListCompanyMemberDirectoryParams = {
        page: pageParam as number,
        limit: PAGE_LIMIT,
        search: trimmedSearch || undefined,
        ...(activeDepartment ? { department_uuid: activeDepartment } : {}),
        ...(Object.keys(filters).length > 0 ? { filters: JSON.stringify(filters) } : {}),
      };
      // The directory spans the request's scope header, so the row's company
      // as the header IS the access filter (the directory has no
      // `companies.*` filter field).
      const res = await departmentsListCompanyMemberDirectory(
        params,
        companyUuid ? { headers: scopeHeader(companySelection([companyUuid])) } : undefined,
      );
      return {
        items: res.items ?? [],
        hasNext: res.meta?.has_next ?? false,
      };
    },
    initialPageParam: 1,
    getNextPageParam: (last, all) => (last.hasNext ? all.length + 1 : undefined),
    enabled: open,
  });

  const loadedMembers = useMemo<MemberOption[]>(() => {
    const excluded = new Set(excludeUuids ?? []);
    return (membersQuery.data?.pages ?? [])
      .flatMap((page) => page.items.map(toMemberOption))
      .filter((member) => !excluded.has(member.uuid));
  }, [membersQuery.data, excludeUuids]);

  // The people picked when the list opened, read in one go — they may sit on a later
  // page (or outside the list's filters), and they lead the list.
  const pinnedQuery = useQuery({
    queryKey: ["assignee-select", "pinned", scopeKey ?? "none", companyUuid ?? "selection", pinned],
    queryFn: async () => {
      const res = await departmentsListCompanyMemberDirectory(
        { page: 1, limit: 50, filters: JSON.stringify({ "user.uuid": { $in: pinned } }) },
        companyUuid ? { headers: scopeHeader(companySelection([companyUuid])) } : undefined,
      );
      return (res.items ?? []).map(toMemberOption);
    },
    enabled: open && pinned.length > 0,
    staleTime: 30_000,
  });

  const isListLoading = membersQuery.isLoading;

  // Resolve the selected value's label when it isn't in the loaded page (so the
  // trigger never shows a bare uuid).
  const needsResolve = Boolean(value) && !loadedMembers.some((m) => m.uuid === value);
  const resolvedUser = useQuery({
    queryKey: ["assignee-select", "resolve-user", scopeKey ?? "none", value],
    queryFn: async () => {
      const u = await usersGetUser(value as string);
      const fullName = [u.first_name, u.last_name].filter(Boolean).join(" ").trim();
      return {
        uuid: u.uuid,
        label: fullName || u.email || u.uuid,
        initials: (
          (fullName ? fullName.split(/\s+/) : [u.email ?? u.uuid])
            .slice(0, 2)
            .map((s) => s[0] ?? "")
            .join("") || u.uuid.slice(0, 2)
        ).toUpperCase(),
      };
    },
    enabled: needsResolve && !children,
  });

  const triggerSelection = useMemo(() => {
    if (!value) return null;
    const local = loadedMembers.find((m) => m.uuid === value);
    if (local) return { label: memberLabel(local), initials: initialsOf(local) };
    if (resolvedUser.data)
      return { label: resolvedUser.data.label, initials: resolvedUser.data.initials };
    return null;
  }, [value, loadedMembers, resolvedUser.data]);

  const handleScroll = useCallback(
    (e: React.UIEvent<HTMLDivElement>) => {
      if (!membersQuery.hasNextPage || membersQuery.isFetchingNextPage) return;
      const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
      if (scrollHeight - scrollTop - clientHeight < 80) {
        void membersQuery.fetchNextPage();
      }
    },
    [membersQuery],
  );

  // Teams are offered only inside the chosen department — a second chip row
  // under the first, never mixed into it.
  const departmentTeams = useMemo(
    () =>
      activeDepartment ? teamOptions.filter((t) => t.department.uuid === activeDepartment) : [],
    [teamOptions, activeDepartment],
  );
  const activeDepartmentName = activeDepartment
    ? departmentOptions.find((d) => d.uuid === activeDepartment)?.name
    : null;
  const activeChipName = activeTeam
    ? teamOptions.find((t) => t.uuid === activeTeam)?.name
    : activeDepartmentName;
  const hasActiveChip = Boolean(activeDepartment || activeTeam);

  /* The list: the people picked at opening first (in their order), then everyone
     else. Unfiltered, every pinned person shows — read on their own if not on a
     loaded page, else under the name the caller knows. Searching or narrowed by a
     chip, the pinned ones that match lead the results. */
  const { listMembers, pinnedCount } = useMemo(() => {
    const pinnedSet = new Set(pinned);
    const rest = loadedMembers.filter((m) => !pinnedSet.has(m.uuid));
    const byUuid = new Map<string, MemberOption>();
    for (const m of pinnedQuery.data ?? []) byUuid.set(m.uuid, m);
    for (const m of loadedMembers) byUuid.set(m.uuid, m);
    const narrowed = isSearching || hasActiveChip;
    const lead = narrowed
      ? pinned.flatMap((uuid) => loadedMembers.filter((m) => m.uuid === uuid))
      : pinned.map(
          (uuid) =>
            byUuid.get(uuid) ??
            fallbackMember(uuid, knownPeople?.find((p) => p.uuid === uuid)?.full_name),
        );
    return { listMembers: [...lead, ...rest], pinnedCount: lead.length };
  }, [pinned, loadedMembers, pinnedQuery.data, isSearching, hasActiveChip, knownPeople]);
  const hasChips = isDepartmentsLoading || departmentOptions.length > 0;

  const emptyMessage = (() => {
    if (isListLoading) return null; // loading skeleton handles it
    if (isSearching) return `No matches for "${trimmedSearch}".`;
    if (activeChipName) return `Nobody in “${activeChipName}” yet.`;
    return null; // No filter + empty list → don't shout; spinner already implied.
  })();

  return (
    <Popover open={open} onOpenChange={setOpen} modal>
      <PopoverTrigger asChild>
        {children ?? (
          <Button
            id={buttonId}
            variant={isGhost ? "ghost" : "outline"}
            role="combobox"
            aria-expanded={open}
            disabled={disabled}
            className={cn(
              "font-normal outline-offset-0 outline-none focus-visible:outline-[3px]",
              isGhost
                ? // Ghost: blends into the card. No border at rest; subtle
                  // ring on hover/focus so users still know it's clickable.
                  // Negative inline padding so the trigger sits flush with
                  // sibling text but expands its hit area to a comfortable
                  // tap target.
                  "h-auto min-w-0 max-w-full justify-start gap-1.5 rounded-md bg-transparent px-1 py-0.5 text-muted-foreground/80 hover:bg-muted hover:text-foreground data-[state=open]:bg-muted data-[state=open]:text-foreground"
                : "w-full justify-between gap-2 border-input bg-background px-2.5 hover:bg-background",
              disabled && "cursor-not-allowed opacity-50",
              className,
            )}
          >
            <span className="flex min-w-0 items-center gap-1.5">
              {triggerSelection ? (
                <span
                  className={cn(
                    "flex shrink-0 items-center justify-center rounded-full bg-primary/15 font-semibold uppercase tracking-tight text-primary",
                    isGhost ? "size-4 text-[9px]" : "size-5 text-[10px]",
                  )}
                >
                  {triggerSelection.initials}
                </span>
              ) : placeholder ? (
                // The empty-state icon stands in for the missing avatar beside
                // the placeholder text. With no placeholder there is nothing to
                // decorate, and drawing it anyway collides with the floating
                // label of the field this sits in — see `EditEntityField`, whose
                // `EntitySelect` renders nothing at all when empty.
                <UserCircle2
                  size={isGhost ? 14 : 16}
                  className="shrink-0 text-muted-foreground/70"
                  aria-hidden
                />
              ) : null}
              <span
                className={cn(
                  "truncate",
                  isGhost ? "text-[11px]" : "text-sm",
                  !triggerSelection && "text-muted-foreground",
                )}
              >
                {triggerSelection?.label ?? placeholder}
              </span>
            </span>
            {isGhost ? null : (
              <ChevronDownIcon
                size={16}
                className="shrink-0 text-muted-foreground/80"
                aria-hidden
              />
            )}
          </Button>
        )}
      </PopoverTrigger>

      <PopoverContent
        className="flex max-h-[var(--radix-popover-content-available-height)] w-full min-w-[var(--radix-popper-anchor-width)] flex-col overflow-hidden border-input p-0 shadow-lg"
        align="start"
      >
        {/* Chip rail — only show if there's anything to filter by. Departments
            first; the chosen department's teams appear as a second row. */}
        {hasChips && (
          <div className="border-b border-border bg-muted/30 px-3 py-2.5">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[10px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                Filter by department
              </span>
              {hasActiveChip ? (
                <button
                  type="button"
                  onClick={() => {
                    setActiveDepartment(null);
                    setActiveTeam(null);
                  }}
                  className="text-[10px] font-medium text-muted-foreground transition-colors hover:text-foreground"
                >
                  Clear
                </button>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {isDepartmentsLoading ? (
                <span className="text-xs text-muted-foreground">Loading…</span>
              ) : (
                departmentOptions.map((d) => {
                  const isActive = activeDepartment === d.uuid;
                  return (
                    <button
                      key={d.uuid}
                      type="button"
                      onClick={() => {
                        // A new department drops the team chosen in the old one.
                        setActiveTeam(null);
                        setActiveDepartment(isActive ? null : d.uuid);
                      }}
                      aria-pressed={isActive}
                      className={chipClass(isActive)}
                    >
                      {d.name}
                      {isActive ? <XIcon size={10} aria-hidden /> : null}
                    </button>
                  );
                })
              )}
            </div>
            {activeDepartment && (isTeamsLoading || departmentTeams.length > 0) ? (
              <div className="mt-2 border-t border-border/60 pt-2">
                <span className="mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                  Teams in {activeDepartmentName}
                  {activeChipName && !activeTeam
                    ? activeChipName
                    : departmentOptions.find((d) => d.uuid === activeDepartment)?.name}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {isTeamsLoading ? (
                    <span className="text-xs text-muted-foreground">Loading…</span>
                  ) : (
                    departmentTeams.map((t) => {
                      const isActive = activeTeam === t.uuid;
                      return (
                        <button
                          key={t.uuid}
                          type="button"
                          onClick={() => setActiveTeam(isActive ? null : t.uuid)}
                          aria-pressed={isActive}
                          className={chipClass(isActive)}
                        >
                          <Users size={10} aria-hidden />
                          {t.name}
                          {isActive ? <XIcon size={10} aria-hidden /> : null}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            ) : null}
          </div>
        )}

        <Command
          shouldFilter={false}
          className="flex h-auto max-h-none min-h-0 w-full flex-1 flex-col overflow-hidden"
        >
          <CommandInput placeholder="Search people…" value={search} onValueChange={setSearch} />
          <CommandList
            className="max-h-72 min-h-0 flex-1 overflow-y-auto overscroll-contain py-0"
            onScroll={handleScroll}
          >
            {allowNone && (
              <>
                <CommandItem
                  value="__assignee_none"
                  onSelect={() => {
                    if (props.multiple) {
                      props.onChange([]);
                      return;
                    }
                    props.onChange(null);
                    setOpen(false);
                  }}
                  className="cursor-pointer gap-2 px-3 py-2"
                >
                  <span
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-dashed border-muted-foreground/40 text-muted-foreground"
                    aria-hidden
                  >
                    <UserCircle2 size={14} />
                  </span>
                  <span className="flex flex-1 items-center justify-between gap-2 text-sm italic text-muted-foreground">
                    {noneLabel}
                    {selectedUuids.length === 0 ? (
                      <CheckIcon size={14} className="text-primary" />
                    ) : null}
                  </span>
                </CommandItem>
                <CommandSeparator />
              </>
            )}

            {/* Loading skeleton — three placeholder rows match the row layout. */}
            {isListLoading && loadedMembers.length === 0 ? (
              <div className="space-y-1 px-3 py-2">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="flex animate-pulse items-center gap-2 py-1.5">
                    <span className="h-7 w-7 shrink-0 rounded-full bg-muted" />
                    <span className="flex-1 space-y-1.5">
                      <span className="block h-3 w-2/3 rounded bg-muted" />
                      <span className="block h-2.5 w-1/2 rounded bg-muted/70" />
                    </span>
                  </div>
                ))}
              </div>
            ) : null}

            {listMembers.map((m, index) => {
              const selected = selectedUuids.includes(m.uuid);
              const initials = initialsOf(m);
              const visibleDepts = m.departments.slice(0, 2);
              const overflowDepts = m.departments.length - visibleDepts.length;

              return (
                <Fragment key={m.uuid}>
                  {index === pinnedCount && pinnedCount > 0 ? <CommandSeparator /> : null}
                  <CommandItem
                    value={`${m.uuid} ${m.fullName}`}
                    onSelect={() => {
                      if (props.multiple) {
                        if (selected) props.onChange(props.value.filter((uuid) => uuid !== m.uuid));
                        else
                          props.onChange([...props.value, m.uuid], {
                            uuid: m.uuid,
                            label: memberLabel(m),
                          });
                        return;
                      }
                      if (selected) props.onChange(null);
                      else props.onChange(m.uuid, memberLabel(m));
                      setOpen(false);
                    }}
                    className={cn(
                      "cursor-pointer items-start gap-2.5 px-3 py-2",
                      selected && "bg-accent/60",
                    )}
                  >
                    <span className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary/12 text-[10px] font-semibold uppercase tracking-tight text-primary">
                      {initials}
                      <span
                        aria-hidden
                        className={cn(
                          "absolute -bottom-0.5 -right-0.5 h-2 w-2 rounded-full border-2 border-background transition-colors",
                          m.isOnline ? "bg-emerald-500" : "bg-muted-foreground/30",
                        )}
                      />
                    </span>

                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="flex items-center gap-2">
                        <span className="truncate text-sm font-medium leading-tight">
                          {memberLabel(m)}
                        </span>
                        {selected ? (
                          <CheckIcon size={14} className="ml-auto shrink-0 text-primary" />
                        ) : null}
                      </span>
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-[11px] uppercase tracking-[0.04em] text-muted-foreground">
                          {m.role ?? ""}
                        </span>
                        {visibleDepts.length > 0 ? (
                          <span className="flex shrink-0 items-center gap-1">
                            {visibleDepts.map((d) => (
                              <Badge
                                key={d.uuid}
                                variant="secondary"
                                className="h-4 px-1.5 text-[10px] font-medium leading-none"
                              >
                                {d.name}
                              </Badge>
                            ))}
                            {overflowDepts > 0 ? (
                              <span className="text-[10px] text-muted-foreground">
                                +{overflowDepts}
                              </span>
                            ) : null}
                          </span>
                        ) : null}
                      </span>
                    </span>
                  </CommandItem>
                </Fragment>
              );
            })}

            {/* Bottom: page-loading spinner OR contextual empty message. */}
            {membersQuery.isFetchingNextPage ? (
              <div className="flex justify-center py-2">
                <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
              </div>
            ) : null}

            {!isListLoading && listMembers.length === 0 && emptyMessage ? (
              <div className="px-3 py-6 text-center text-xs text-muted-foreground">
                {emptyMessage}
              </div>
            ) : null}
          </CommandList>
        </Command>
        {props.multiple && props.footer ? (
          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-line px-3 py-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 rounded-lg border-line"
              onClick={() => {
                props.footer?.onCancel();
                setOpen(false);
              }}
            >
              Cancel
            </Button>
            <Button
              type="button"
              size="sm"
              className="h-8 rounded-lg"
              disabled={!props.footer.canSave}
              onClick={() => {
                props.footer?.onSave();
                setOpen(false);
              }}
            >
              Save
            </Button>
          </div>
        ) : null}
      </PopoverContent>
    </Popover>
  );
}
