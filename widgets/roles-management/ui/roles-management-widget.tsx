"use client";

import { useCallback, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";

import {
  DEFAULT_ROLE_KIND,
  ROLE_KIND_PARAM,
  isRoleKind,
  newRoleHref,
  roleHref,
  useCompanyRolesQuery,
  type RoleKind,
  type RoleView,
} from "@/entities/role";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ScopedLink, SegmentedControl, type SegmentedControlOption } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconArrowRight, IconPlus } from "@/shared/ui/icons";
import { QueryFilterError } from "@/shared/ui/query-filters";

const KIND_OPTIONS: readonly SegmentedControlOption<RoleKind>[] = [
  { value: "system", label: "System" },
  { value: "custom", label: "Custom" },
];

/**
 * The Roles tab of Administration › Users (Figma 4222:65884): a System /
 * Custom switch over one list card — name, permission count, description and
 * an arrow to the role's page. The list only navigates; editing and deleting
 * live on the role page. The active kind rides on `?kind=` so a return from
 * the editor (and browser back) lands on the same list.
 */
export function RolesManagementWidget() {
  const router = useRouter();
  const params = useSearchParams();
  const query = useCompanyRolesQuery();
  const canCreate = useCan(PERMISSIONS.ROLE_CREATE);

  const raw = params.get(ROLE_KIND_PARAM);
  const kind: RoleKind = isRoleKind(raw) ? raw : DEFAULT_ROLE_KIND;

  const setKind = useCallback(
    (next: RoleKind) => {
      // The whole current query is kept — `?company=` included — so the kind
      // switch never resets the selection; only `kind` is touched.
      const url = new URL(window.location.href);
      // The default kind carries no param — same convention as `?tab=`.
      if (next === DEFAULT_ROLE_KIND) url.searchParams.delete(ROLE_KIND_PARAM);
      else url.searchParams.set(ROLE_KIND_PARAM, next);
      router.replace(url.pathname + url.search, { scroll: false });
    },
    [router],
  );

  const roles = kind === "custom" ? query.custom : query.system;

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-2.5">
        <h2 className="text-lg leading-6 font-semibold text-label">Roles</h2>
        <div className="flex items-center gap-2.5">
          {/* `sm` is the app-wide 36px TapBar (80×28 segments, rounded-10 track);
              its shadow / inactive-label treatment is the primitive's, not this
              screen's. */}
          <SegmentedControl
            value={kind}
            onValueChange={setKind}
            options={KIND_OPTIONS}
            ariaLabel="Filter roles by kind"
          />
          {canCreate ? (
            <Button asChild className="h-9 gap-1.5 rounded-[10px] px-4 shadow-none">
              <ScopedLink href={newRoleHref()} prefetch={false}>
                <IconPlus className="size-4" aria-hidden />
                Add role
              </ScopedLink>
            </Button>
          ) : null}
        </div>
      </div>

      {query.isLoading ? (
        <RolesListSkeleton />
      ) : query.isError ? (
        <QueryFilterError
          isError
          error={query.error}
          fallback="Failed to load roles."
          onRetry={() => void query.refetch()}
          isRetrying={query.isFetching}
        />
      ) : roles.length === 0 ? (
        <EmptyNote>
          {kind === "custom"
            ? canCreate
              ? "No custom roles yet. Add one to compose the exact permission set your team needs."
              : "No custom roles yet."
            : "No system roles."}
        </EmptyNote>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">
          {roles.map((role) => (
            <RoleRow key={role.uuid} role={role} href={roleHref(role.uuid)} />
          ))}
        </ul>
      )}
    </div>
  );
}

/** One list row (Figma 4222:66131): name + permission-count chip, description, arrow. */
function RoleRow({ role, href }: { role: RoleView; href: string }) {
  return (
    // The divider is absorbed into the row (11px + 1px), so every row is 68px.
    <li className="flex items-center justify-between gap-4 py-3 pr-4 pl-3 [&:not(:last-child)]:pb-[11px]">
      {/* Two text lines tall (24 + 20) even without a description, so every
          row keeps the card's 68px rhythm. */}
      <div className="flex min-h-11 min-w-0 flex-col">
        <div className="flex items-center gap-1">
          <span className="truncate text-base leading-6 font-semibold text-label">{role.name}</span>
          <span className="flex h-5 shrink-0 items-center justify-center rounded-full bg-surface-card px-1 text-[10px]/3.5 font-semibold text-primary tabular-nums">
            {role.permission_count}
            <span className="sr-only"> permissions</span>
          </span>
        </div>
        {role.description ? (
          <p
            className="truncate text-sm leading-5 font-medium text-label-secondary"
            title={role.description}
          >
            {role.description}
          </p>
        ) : null}
      </div>
      <Button
        asChild
        variant="outline"
        size="icon"
        className="size-9 shrink-0 rounded-[10px]"
        aria-label={`Open role ${role.name}`}
      >
        <ScopedLink href={href} prefetch={false}>
          <IconArrowRight className="size-4" aria-hidden />
        </ScopedLink>
      </Button>
    </li>
  );
}

function RolesListSkeleton() {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-2">
      <span className="sr-only">Loading roles…</span>
      {Array.from({ length: 4 }).map((_, i) => (
        <Skeleton key={i} className="h-[68px] rounded-xl" />
      ))}
    </div>
  );
}

function EmptyNote({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-line p-6 text-sm text-label-secondary">
      {children}
    </div>
  );
}
