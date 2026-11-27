"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import {
  DEFAULT_ROLE_KIND,
  roleEntityKeys,
  rolesListHref,
  usePermissionsCatalogQuery,
  useRoleDetailQuery,
  type RoleKind,
} from "@/entities/role";
import type { RoleListItem } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { PERMISSIONS, usePermissions } from "@/shared/rbac";
import { useScopeKey } from "@/shared/tenancy";
import {
  ConfirmDialog,
  FloatingLabel,
  floatingFieldFloatedPadding,
  floatingFieldInputClassName,
  showApiErrorToast,
  showSuccessToast,
  useScopedRouter,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconArrowNarrowLeft } from "@/shared/ui/icons";
import { QueryFilterError } from "@/shared/ui/query-filters";

import {
  emptyRoleFormValues,
  roleDetailToFormValues,
  roleFormSchema,
  type RoleFormValues,
} from "../lib/role-form-schema";
import {
  useCreateRoleMutation,
  useDeleteRoleMutation,
  useUpdateRoleMutation,
} from "../hooks/use-role-mutations";
import { PermissionPicker } from "./permission-picker";

export interface RoleEditorPageProps {
  /** Role to edit/view; omit to create a new custom role. */
  roleUuid?: string | null;
}

/**
 * Only the name / description strip is the `<form>`; the footer's Save is
 * associated through this id, so the permission search (a text box outside
 * the form) can never submit the role on Enter.
 */
const ROLE_FORM_ID = "role-editor-form";

/** The backend caches resolved permissions; say so where the user expects an instant effect. */
const PROPAGATION_NOTE = "Members pick the change up on their next login or within ~15 minutes.";

/* The Figma fields sit on the card surface (4256:69948); the shared float-label
   input defaults to white for the grey wizard cards. */
const fieldClass = cn(floatingFieldInputClassName, "bg-surface-card");

/**
 * Full-page role editor (`/company-settings/users/roles/new` and
 * `/roles/{uuid}`, Figma 4256:69938): back-arrow header, a name / description
 * strip with the selected count, the permission matrix as the scrolling body,
 * Cancel / Save pinned in the footer. System roles and users without
 * `role:update` get the same page read-only — the matrix stays browsable,
 * nothing saves. A custom role is also deleted from here (`role:delete`) —
 * the roles list only navigates.
 */
export function RoleEditorPage({ roleUuid = null }: RoleEditorPageProps) {
  const router = useScopedRouter();
  const scopeKey = useScopeKey();

  /* `undefined` = auth/me still loading — stay permissive to avoid a
     read-only flash on deep links (same convention as the settings layout). */
  const permissions = usePermissions();
  const permissionsResolved = permissions !== undefined;
  const canRead = !permissionsResolved || permissions.includes(PERMISSIONS.ROLE_READ);
  const canCreate = !permissionsResolved || permissions.includes(PERMISSIONS.ROLE_CREATE);
  const canUpdate = !permissionsResolved || permissions.includes(PERMISSIONS.ROLE_UPDATE);
  /* Destructive: appears once the grant is confirmed rather than flashing away. */
  const canDelete = permissionsResolved && permissions.includes(PERMISSIONS.ROLE_DELETE);

  const isEdit = Boolean(roleUuid);
  const canWrite = isEdit ? canUpdate : canCreate;

  const deleteMutation = useDeleteRoleMutation();
  /* Set once the role is gone (stays set through the push to the list). */
  const [deleted, setDeleted] = useState(false);
  /* Off while deleting and after: the delete's list-wide invalidation would
     otherwise refetch this detail into a 404 — and flash the error banner —
     before the navigation lands. The cached data stays readable. */
  const detailQuery = useRoleDetailQuery(roleUuid, {
    enabled: !deleteMutation.isPending && !deleted,
  });
  const catalogQuery = usePermissionsCatalogQuery();
  const queryClient = useQueryClient();

  /* `is_system` from the detail, else from the list the user just left (still
     cached) — so the back arrow knows which list to return to before the
     detail has loaded. */
  const cachedListItem = isEdit
    ? queryClient
        .getQueryData<RoleListItem[]>(roleEntityKeys.list(scopeKey))
        ?.find((role) => role.uuid === roleUuid)
    : undefined;
  const knownIsSystem = detailQuery.data?.is_system ?? cachedListItem?.is_system;
  const isSystemRole = Boolean(knownIsSystem);
  const readOnly = !canWrite || isSystemRole;

  const createMutation = useCreateRoleMutation();
  const updateMutation = useUpdateRoleMutation();
  const isSaving = createMutation.isPending || updateMutation.isPending;

  /* Land back on the list this role belongs to: a new role is custom; an
     existing one whose kind is still unknown falls back to the default list. */
  const listKind: RoleKind = !isEdit
    ? "custom"
    : knownIsSystem === undefined
      ? DEFAULT_ROLE_KIND
      : knownIsSystem
        ? "system"
        : "custom";
  const goToRolesList = useCallback(() => {
    router.push(rolesListHref(listKind));
  }, [listKind, router]);

  /* Route guard: viewing needs role:read; creating needs role:create. */
  const isAllowed = isEdit ? canRead : canWrite;
  useEffect(() => {
    if (!isAllowed) {
      router.replace(rolesListHref());
    }
  }, [isAllowed, router]);

  const form = useForm<RoleFormValues>({
    resolver: zodResolver(roleFormSchema),
    defaultValues: emptyRoleFormValues,
  });

  /* Fill the form when the detail arrives — but never clobber unsaved edits
     (background refetches re-deliver `data` after e.g. a window refocus).
     `hydrated` flips one commit after the data: until then the matrix and
     the counter would show the empty defaults for a frame. */
  const [hydrated, setHydrated] = useState(!isEdit);
  useEffect(() => {
    if (detailQuery.data && !form.formState.isDirty) {
      form.reset(roleDetailToFormValues(detailQuery.data));
      setHydrated(true);
    }
  }, [detailQuery.data, form]);

  const selected = form.watch("permissions");
  const selectedSet = useMemo(() => new Set(selected), [selected]);

  /* "N of M selected" counts only catalog names — a role seeded before a
     catalog change may carry stale names the matrix cannot show. */
  const catalogNames = useMemo(
    () => (catalogQuery.data ?? []).map((permission) => permission.name),
    [catalogQuery.data],
  );
  const selectedCount = useMemo(
    () => catalogNames.filter((name) => selectedSet.has(name)).length,
    [catalogNames, selectedSet],
  );

  const handleToggleMany = useCallback(
    (names: string[], checked: boolean) => {
      const next = new Set(form.getValues("permissions"));
      names.forEach((name) => (checked ? next.add(name) : next.delete(name)));
      form.setValue("permissions", [...next], { shouldDirty: true });
    },
    [form],
  );

  const catalogReady = !catalogQuery.isLoading && !catalogQuery.isError;

  const handleSubmit = form.handleSubmit(async (values) => {
    if (readOnly || !catalogReady) return;
    /* The catalog is closed: names outside it 422 on save. Stale names are
       dropped (PATCH replaces the whole set, so this doubles as cleanup). */
    const known = new Set(catalogNames);
    const payload = {
      name: values.name,
      description: values.description || null,
      permissions: values.permissions.filter((name) => known.has(name)),
    };
    try {
      if (isEdit && roleUuid) {
        await updateMutation.mutateAsync({ roleUuid, data: payload });
        showSuccessToast(`Role "${values.name}" updated. ${PROPAGATION_NOTE}`);
      } else {
        await createMutation.mutateAsync(payload);
        showSuccessToast(`Role "${values.name}" created. ${PROPAGATION_NOTE}`);
      }
      goToRolesList();
    } catch (error) {
      // 409 = duplicate name / system role; 422 = permission not in the catalog.
      showApiErrorToast(
        error,
        isEdit ? "Could not update the role." : "Could not create the role.",
      );
    }
  });

  /* Leaving with unsaved edits asks first. */
  const [confirmLeave, setConfirmLeave] = useState(false);
  const handleLeave = useCallback(() => {
    if (!readOnly && form.formState.isDirty) setConfirmLeave(true);
    else goToRolesList();
  }, [readOnly, form.formState.isDirty, goToRolesList]);

  const isDetailLoading = isEdit && (detailQuery.isLoading || !detailQuery.data || !hydrated);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const canDeleteThisRole = isEdit && canDelete && !isDetailLoading && !isSystemRole;

  /* The confirm stays open through the request so the backend 409 ("N
     user(s) still have this role…") is read in context and can be retried. */
  const handleDelete = async () => {
    const role = detailQuery.data;
    if (!roleUuid || !role || deleteMutation.isPending) return;
    try {
      await deleteMutation.mutateAsync(roleUuid);
      setDeleted(true);
      setDeleteOpen(false);
      showSuccessToast(`Role "${role.name}" deleted.`);
      router.push(rolesListHref("custom"));
    } catch (error) {
      showApiErrorToast(error, "Could not delete the role.");
    }
  };
  const canSave = !readOnly && !isDetailLoading;

  const title = isEdit
    ? isDetailLoading
      ? "Role"
      : readOnly
        ? (detailQuery.data?.name ?? "Role")
        : "Edit role"
    : "Create role";

  /* Why nothing here saves — shown where the design keeps the header clear. */
  const readOnlyNote = !isEdit
    ? null
    : isSystemRole
      ? "System role · read-only"
      : !canWrite
        ? "Read-only"
        : null;

  if (!isAllowed) return null;

  /* Not `DetailPageHeader`: this bar is the 48px / 18px-semibold variant of
     Figma 4256:69939, not the 54px / 20px detail-page bar. */
  const header = (
    <header className="flex shrink-0 items-center justify-between gap-4 border-b border-line bg-surface px-4 py-3">
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          onClick={handleLeave}
          aria-label="Back to roles"
          className="flex size-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-label outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <IconArrowNarrowLeft className="size-6" aria-hidden />
        </button>
        <h2 className="truncate text-lg leading-6 font-semibold text-label">{title}</h2>
      </div>
      {readOnlyNote ? (
        <span className="shrink-0 text-sm leading-5 font-medium text-label-secondary">
          {readOnlyNote}
        </span>
      ) : null}
    </header>
  );

  if (isEdit && detailQuery.isError && !deleted) {
    return (
      <div className="flex min-h-0 flex-1 flex-col bg-surface">
        {header}
        <div className="p-4">
          <QueryFilterError
            isError
            error={detailQuery.error}
            fallback="Failed to load the role — it may have been deleted."
            onRetry={() => void detailQuery.refetch()}
            isRetrying={detailQuery.isFetching}
          />
        </div>
      </div>
    );
  }

  return (
    <Form {...form}>
      <div className="flex min-h-0 flex-1 flex-col bg-surface">
        {header}

        {/* Name / description strip (Figma 4256:69944) with the running count. */}
        <form
          id={ROLE_FORM_ID}
          onSubmit={handleSubmit}
          className="@container flex shrink-0 flex-wrap items-start gap-3 border-b border-line bg-surface px-4 py-3"
        >
          {isDetailLoading ? (
            <div className="flex w-full flex-wrap gap-2 sm:w-auto">
              <Skeleton className="h-[50px] w-full rounded-xl sm:w-[220px]" />
              <Skeleton className="h-[50px] w-full rounded-xl sm:w-[340px]" />
            </div>
          ) : (
            /* Full width below `sm` so the fields' own `w-full` spans the strip. */
            <div className="flex w-full flex-wrap gap-2 sm:w-auto">
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem className="group relative w-full sm:w-[220px]">
                    <FloatingLabel floated={Boolean(field.value)} floatOnFocus={!readOnly}>
                      Name
                    </FloatingLabel>
                    <FormControl>
                      <Input
                        {...field}
                        readOnly={readOnly}
                        aria-readonly={readOnly || undefined}
                        className={cn(fieldClass, field.value && floatingFieldFloatedPadding)}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem className="group relative w-full sm:w-[340px]">
                    <FloatingLabel floated={Boolean(field.value)} floatOnFocus={!readOnly}>
                      Description
                    </FloatingLabel>
                    {/* The frame carries the field chrome and the label's top
                        inset; only the text area below the label grows and
                        scrolls, so scrolled lines never slide under the label. */}
                    <div
                      className={cn(
                        /* 1 + 21 + 20 + 7 + 1 = the Name field's 50px; 80px at the 2.5-line cap. */
                        "flex min-h-[50px] cursor-text flex-col rounded-xl border border-line bg-surface-card px-3 pt-[21px] pb-[7px] transition-[color,box-shadow]",
                        "focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/50",
                        "has-[[aria-invalid=true]]:border-destructive has-[[aria-invalid=true]]:ring-destructive/20",
                      )}
                      // The frame is the field: a click on its padding lands in the text.
                      onPointerDown={(event) => {
                        if (event.target !== event.currentTarget) return;
                        event.preventDefault();
                        event.currentTarget.querySelector("textarea")?.focus();
                      }}
                    >
                      <FormControl>
                        <GrowingTextarea
                          {...field}
                          readOnly={readOnly}
                          aria-readonly={readOnly || undefined}
                        />
                      </FormControl>
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>
          )}
          {/* One text node + atomic, so a screen reader hears the whole
              "14 of 304 selected", not just the digit that changed; silent
              until both the catalog and the role are in. */}
          {catalogQuery.isLoading || isDetailLoading ? (
            <Skeleton className="@min-[716px]:mt-7 h-[22px] w-[136px] rounded-md" />
          ) : catalogQuery.isError ? null : (
            <p
              /* 28px down = flush with the bottom of a 50px field (Figma 4256:69950) —
                 only while the counter shares the row with the fields: fields 568
                 + gap 12 + the counter's fixed 136 = the 716px content width. */
              className="@min-[716px]:pt-7 min-w-[136px] text-sm leading-[22px] font-medium whitespace-nowrap text-label-secondary tabular-nums"
              aria-live="polite"
              aria-atomic="true"
            >
              {`${selectedCount} of ${catalogNames.length} selected`}
            </p>
          )}
        </form>

        {/* The matrix scrolls on its own so the footer never moves. */}
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
          {catalogQuery.isLoading || isDetailLoading ? (
            <div role="status" aria-busy="true" className="flex flex-col gap-4">
              <span className="sr-only">Loading permissions…</span>
              <div className="flex justify-end gap-2">
                <Skeleton className="h-9 w-[240px] rounded-[10px]" />
                <Skeleton className="h-9 w-[120px] rounded-xl" />
                <Skeleton className="h-9 w-20 rounded-xl" />
              </div>
              <Skeleton className="h-64 w-full rounded-xl" />
            </div>
          ) : catalogQuery.isError ? (
            <QueryFilterError
              isError
              error={catalogQuery.error}
              fallback="Failed to load the permission catalog — saving is disabled."
              onRetry={() => void catalogQuery.refetch()}
              isRetrying={catalogQuery.isFetching}
            />
          ) : (
            <PermissionPicker
              groups={catalogQuery.groups}
              selected={selectedSet}
              onToggleMany={handleToggleMany}
              readOnly={readOnly}
            />
          )}
        </div>

        {canSave || canDeleteThisRole ? (
          <footer className="flex shrink-0 items-center justify-end gap-2 bg-surface px-4 pb-3">
            {canDeleteThisRole ? (
              /* Far left, away from Cancel / Save. */
              <Button
                type="button"
                variant="outline"
                className="mr-auto h-9 rounded-xl px-3 text-accent-red hover:text-accent-red"
                onClick={() => setDeleteOpen(true)}
                disabled={isSaving || deleteMutation.isPending}
              >
                Delete role
              </Button>
            ) : null}
            {canSave ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  className="h-9 min-w-[72px] rounded-xl px-3"
                  onClick={handleLeave}
                  disabled={isSaving}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  form={ROLE_FORM_ID}
                  className="h-9 min-w-[72px] rounded-xl px-4 shadow-none"
                  disabled={isSaving || !catalogReady}
                >
                  {isSaving ? <Spinner /> : "Save"}
                </Button>
              </>
            ) : null}
          </footer>
        ) : null}
      </div>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={(open) => (!open && !deleteMutation.isPending ? setDeleteOpen(false) : null)}
        title={<>Delete role “{detailQuery.data?.name}”?</>}
        description="This permanently deletes the role. Members still holding it must be reassigned first."
        pendingLabel="Deleting…"
        isPending={deleteMutation.isPending}
        onConfirm={() => void handleDelete()}
      />

      <ConfirmDialog
        open={confirmLeave}
        onOpenChange={setConfirmLeave}
        title="Discard unsaved changes?"
        description="Your edits to this role haven't been saved and will be lost."
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        variant="default"
        onConfirm={() => {
          goToRolesList();
          setConfirmLeave(false);
        }}
      />
    </Form>
  );
}

/** Visible lines before the description scrolls inside its frame (20px line-height). */
const DESCRIPTION_MAX_LINES = 2.5;

/** Height follows the text; collapse first so a deleted line shrinks the field back. */
const fit = (el: HTMLTextAreaElement) => {
  el.style.height = "0px";
  el.style.height = `${el.scrollHeight}px`;
};

/**
 * One-line textarea that grows with its text and then scrolls: the height
 * follows `scrollHeight` on every value change (typing, `form.reset`) and the
 * `max-height` caps it at {@link DESCRIPTION_MAX_LINES}. The chrome (border,
 * fill, padding, focus ring) belongs to the wrapping frame.
 */
function GrowingTextarea({ className, ref, value, ...props }: React.ComponentProps<"textarea">) {
  const innerRef = useRef<HTMLTextAreaElement | null>(null);
  const setRefs = useCallback(
    (el: HTMLTextAreaElement | null) => {
      innerRef.current = el;
      if (typeof ref === "function") ref(el);
      else if (ref) ref.current = el;
    },
    [ref],
  );

  useLayoutEffect(() => {
    if (innerRef.current) fit(innerRef.current);
  }, [value]);

  /* A width change re-wraps the text (the field is full-width below `sm`);
     only width is watched so our own height writes never re-trigger it. */
  useLayoutEffect(() => {
    const el = innerRef.current;
    if (!el) return;
    let width = el.clientWidth;
    const observer = new ResizeObserver(() => {
      if (el.clientWidth === width) return;
      width = el.clientWidth;
      fit(el);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <textarea
      ref={setRefs}
      value={value}
      rows={1}
      style={{ maxHeight: `${DESCRIPTION_MAX_LINES * 20}px` }}
      className={cn(
        "block w-full resize-none overflow-y-auto bg-transparent p-0 text-sm/5 font-medium text-label outline-none",
        className,
      )}
      {...props}
    />
  );
}
