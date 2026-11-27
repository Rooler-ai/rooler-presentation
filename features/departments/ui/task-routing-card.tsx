"use client";

import { useMemo, useState } from "react";

import { useDepartmentOptionsQuery } from "@/entities/department";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { SortableOrderList, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { ComboboxSelector } from "@/shared/ui/components/combobox-selector";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { IconXClose } from "@/shared/ui/icons";

import { useSetTaskRouteMutation, useTaskRoutesQuery } from "../hooks/use-task-routes";
import { addableDepartments, sameOrder } from "../model/task-routing";
import type { TaskRouteRead } from "../model/types";

/**
 * The "Task routing" card of Company Settings → Departments (handoff 24): one
 * row per area, the departments that take its automatic tasks in order — the
 * first one serving the task's company takes it. Seen with `department:read`,
 * edited with `department:update`: reorder, remove, "Add department", then Save
 * (`PUT /core/task-routes/{area}`); "Reset to automatic" sends `[]`, which goes
 * back to the default read from the departments' roles and names.
 */
export function TaskRoutingCard() {
  const canRead = useCan(PERMISSIONS.DEPARTMENT_READ);
  const canEdit = useCan(PERMISSIONS.DEPARTMENT_UPDATE);
  const { data: routes, isLoading, isError } = useTaskRoutesQuery({ enabled: canRead });

  if (!canRead) return null;

  return (
    <section className="flex shrink-0 flex-col gap-3 rounded-xl border border-line bg-surface p-4">
      <div className="flex flex-col gap-0.5">
        <h2 className="text-base/6 font-semibold text-label">Task routing</h2>
        <p className="text-sm/5 text-label-secondary">
          Automatic tasks of each area go to the first department in its list that serves the
          task&apos;s company.
        </p>
      </div>

      {isLoading ? (
        <div className="flex flex-col gap-2" aria-busy="true">
          {Array.from({ length: 3 }, (_, index) => (
            <Skeleton key={index} className="h-10 w-full rounded-lg" />
          ))}
        </div>
      ) : isError || !routes ? (
        <p className="text-sm/5 text-label-secondary">Task routing could not be loaded.</p>
      ) : (
        <div className="flex flex-col divide-y divide-line">
          {routes.map((route) => (
            <TaskRouteRow key={route.area} route={route} canEdit={canEdit} />
          ))}
        </div>
      )}
    </section>
  );
}

function TaskRouteRow({ route, canEdit }: { route: TaskRouteRead; canEdit: boolean }) {
  const { options: departmentOptions } = useDepartmentOptionsQuery();
  const setRoute = useSetTaskRouteMutation();

  const saved = useMemo(
    () => (route.departments ?? []).map((department) => department.uuid),
    [route.departments],
  );
  // `null` = untouched: the row follows the server.
  const [draft, setDraft] = useState<string[] | null>(null);
  const current = draft ?? saved;
  const dirty = draft !== null && !sameOrder(draft, saved);

  const nameByUuid = useMemo(() => {
    const map = new Map<string, string>();
    for (const option of departmentOptions) map.set(option.uuid, option.name);
    for (const department of route.departments ?? []) map.set(department.uuid, department.name);
    return map;
  }, [departmentOptions, route.departments]);
  const nameOf = (uuid: string) => nameByUuid.get(uuid) ?? uuid;

  const addOptions = useMemo(
    () =>
      addableDepartments(departmentOptions, current).map((option) => ({
        value: option.uuid,
        label: option.name,
      })),
    [departmentOptions, current],
  );

  const save = (departmentUuids: string[], message: string) => {
    setRoute.mutate(
      { area: route.area, departmentUuids },
      {
        onSuccess: () => {
          setDraft(null);
          showSuccessToast(message);
        },
      },
    );
  };

  return (
    <div className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 md:flex-row md:items-start md:gap-4">
      <div className="flex min-h-8 shrink-0 items-center gap-1 text-sm/5 font-medium md:w-[180px]">
        <span className="text-label">{route.label}</span>
        {route.derived ? <span className="text-label-secondary">(automatic)</span> : null}
      </div>

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        {current.length === 0 ? (
          <p className="flex min-h-8 items-center text-sm/5 text-label-secondary">No department</p>
        ) : canEdit ? (
          <SortableOrderList
            ariaLabel={`${route.label} departments`}
            items={current.map((uuid, index) => ({
              id: uuid,
              leading: (
                <span className="w-4 text-xs text-label-secondary tabular-nums">{index + 1}</span>
              ),
              label: nameOf(uuid),
              trailing: (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-7 cursor-pointer text-label-secondary"
                  aria-label={`Remove ${nameOf(uuid)}`}
                  disabled={setRoute.isPending}
                  onClick={() => setDraft(current.filter((item) => item !== uuid))}
                >
                  <IconXClose className="size-4" aria-hidden="true" />
                </Button>
              ),
            }))}
            onReorder={setDraft}
          />
        ) : (
          <ol className="flex flex-col gap-1 text-sm/5 text-label">
            {current.map((uuid, index) => (
              <li key={uuid} className="flex min-h-8 items-center gap-2">
                <span className="w-4 text-xs text-label-secondary tabular-nums">{index + 1}</span>
                <span className="min-w-0 truncate">{nameOf(uuid)}</span>
              </li>
            ))}
          </ol>
        )}

        {canEdit ? (
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-full sm:w-[240px]">
              <ComboboxSelector
                value={null}
                onChange={(uuid) => {
                  if (uuid) setDraft([...current, uuid]);
                }}
                options={addOptions}
                enableLocalFilter
                placeholder="Add department"
                searchPlaceholder="Search departments…"
                emptyMessage="No departments to add."
                disabled={setRoute.isPending}
                className="h-9 rounded-[10px] border-line"
              />
            </div>
            {dirty ? (
              <Button
                type="button"
                className="h-9 cursor-pointer rounded-[10px]"
                disabled={setRoute.isPending}
                onClick={() => save(current, `${route.label} routing saved.`)}
              >
                {setRoute.isPending ? "Saving…" : "Save"}
              </Button>
            ) : null}
            {!route.derived ? (
              <Button
                type="button"
                variant="ghost"
                className="h-9 cursor-pointer rounded-[10px] text-label-secondary"
                disabled={setRoute.isPending}
                onClick={() => save([], `${route.label} routing is automatic again.`)}
              >
                Reset to automatic
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
