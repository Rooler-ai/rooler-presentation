"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useMe } from "@/entities/user";
import type { TaskColumnRead, TaskRead } from "@/shared/api/generated/models";
import { useRememberedValue, useUrlParam } from "@/shared/hooks";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  ConfirmDialog,
  KanbanLoadMore,
  KanbanView,
  toolbarIconButtonClass,
  type KanbanColumnDef,
  type KanbanPlacement,
} from "@/shared/ui";
import { Spinner } from "@/shared/ui/components/spinner";
import { CompactErrorFallback, ReportingBoundary } from "@/shared/ui/error-boundary";
import { IconPlus } from "@/shared/ui/icons";
import {
  activeFieldCount,
  QueryFilterButton,
  QueryFilterPanel,
  QueryQuickFilters,
  mergeFiltersJson,
  rulesToFiltersParam,
  useQueryConfig,
  useUrlFilterRules,
} from "@/shared/ui/query-filters";

import { taskBoardApi } from "../api/task-board";
import {
  useBoardTasks,
  useDeleteTaskMutation,
  useMoveTaskMutation,
  useTaskBoardQuery,
  useTaskList,
  useTaskTypes,
  useTransitionTaskMutation,
  useUpdateTaskMutation,
  type PendingTransition,
} from "../hooks";
import {
  ASSIGNEE_PARAM,
  BOARD_OWNED_FIELDS,
  DUE_PARAM,
  ESCALATED_LABEL,
  STATUS_PARAM,
  VIEW_PARAM,
  NO_ONE_GETS_THIS_LABEL,
  companyFilterClause,
  hasQuickLabel,
  listStatusScope,
  parseAssigneeParam,
  parseDueParam,
  parseListStatusParam,
  parseViewParam,
  stateSpec,
  transitionRequestBody,
  transitionTo,
  withQuickLabel,
  type NewTaskDefaults,
  type TaskBoardOrder,
  type TaskBoardScope,
  type TaskBoardView,
  type TaskTypes,
} from "../model";
import { ColumnAgentBadge } from "./column-agent-dialog";
import { ColumnFormDialog, ColumnMenu, DeleteColumnDialog } from "./column-actions";
import { TaskBoardTabs, TaskBoardToolbar } from "./task-board-toolbar";
import { TaskCard } from "./task-card";
import { TaskCreateDialog } from "./task-create-dialog";
import { TaskDialog } from "./task-dialog";
import { TaskListView } from "./task-list-view";
import { useHasTaskMenu } from "./task-menu-items";
import { TaskTransitionDialog } from "./task-transition-dialog";

const DEPARTMENT_PARAM = "department";
/** `?card_company=organization|<uuid>` — not `?company=`, which is the company selection. */
const CARD_COMPANY_PARAM = "card_company";
const ARCHIVED_PARAM = "archived";
const SEARCH_PARAM = "q";
/** `?sort=priority` orders every column urgent first; absent = the hand-made order. */
const SORT_PARAM = "sort";
/** `?task=<uuid>` opens that card's dialog — a link to a card. */
const TASK_PARAM = "task";

/** Wide enough for a card's chip row; the board scrolls sideways past the window. */
const COLUMN_WIDTH = "300px";

const NO_COLUMNS: TaskColumnRead[] = [];
/** The board's column queries while the List view is shown — none run. */
const NO_COLUMN_UUIDS: readonly string[] = [];

/** Where the last view (Board / List) is remembered — per user, in this browser. */
const viewStorageKey = (userUuid: string | undefined) =>
  userUuid ? `task-board:view:${userUuid}` : null;

/**
 * The transition form's title and button for a drop that needs one: the
 * transition's own label from `/tasks/types` ("Dismiss"), else the target
 * state's, and the backend's sentence ("Pick a reason to dismiss") over the fields.
 */
function transitionDialogText(
  pending: PendingTransition | null,
  tasks: readonly TaskRead[],
  types: TaskTypes | undefined,
): { title: string; submitLabel: string; description?: string } {
  if (!pending) return { title: "Move the task", submitLabel: "Move" };
  const task = tasks.find((item) => item.uuid === pending.taskUuid);
  const toState = pending.required.toState;
  const label =
    (task ? transitionTo(types, task, toState)?.label : undefined) ??
    (task ? stateSpec(types, task.type, toState)?.label : undefined) ??
    "Move the task";
  return {
    title: label,
    submitLabel: label,
    ...(pending.required.detail ? { description: pending.required.detail } : {}),
  };
}
const getTaskId = (task: TaskRead) => task.uuid;
const getTaskColumn = (task: TaskRead) => task.column.uuid;

/** What a column's "…" opened: its rename form, its delete confirm, or the new-column form. */
type ColumnDialog =
  | { kind: "create" }
  | { kind: "rename"; column: TaskColumnRead }
  | { kind: "delete"; column: TaskColumnRead }
  | null;

/**
 * The organization's task board (BAC-425): one board per organization, its columns
 * the organization's own; a card's company is a field (none = organization-wide). Everyone with `task:read` sees every card. Cards
 * drag between columns and within one; "New task" and a column's "Create"
 * open the card form in a dialog; a card opens its own (kept in `?task=`). Without
 * `task:update` the board is read-only, and the column menu needs
 * `task_column:manage`. The toolbar's Board | List switch (`?view=list`) shows the
 * same cards as one table instead (`TaskListView`), with status tabs of its own.
 *
 * There are no realtime events for the board yet: it refreshes after every
 * write of our own and when the window gets focus back.
 */
export function TaskBoard() {
  const canCreate = useCan(PERMISSIONS.TASK_CREATE);
  const canUpdate = useCan(PERMISSIONS.TASK_UPDATE);
  const canManageColumns = useCan(PERMISSIONS.TASK_COLUMN_MANAGE);
  // Admins (owner / admin hold `member:update`) catch the system cards nobody else can take.
  const canSeeUnowned = useCan(PERMISSIONS.MEMBER_UPDATE);
  const hasTaskMenu = useHasTaskMenu();

  // ── Board or List — `?view=list`, the last choice remembered per user ─────
  const [viewParam, setViewParam] = useUrlParam(VIEW_PARAM);
  const [, restoreViewParam] = useUrlParam(VIEW_PARAM, { method: "replace" });
  const view = parseViewParam(viewParam);
  const isList = view === "list";
  const [statusParam] = useUrlParam(STATUS_PARAM);
  const listStatus = parseListStatusParam(statusParam);
  const { user } = useMe();
  const rememberedView = useRememberedValue(viewStorageKey(user?.uuid));
  /* Once per visit, and only when the link names no view: a link to the board
     stays the board. Board clears the param, so this must not run again. */
  const viewRestored = useRef(false);
  useEffect(() => {
    if (viewRestored.current || !user?.uuid) return;
    viewRestored.current = true;
    if (viewParam === null && rememberedView.read() === "list") restoreViewParam("list");
  }, [user?.uuid, viewParam, rememberedView, restoreViewParam]);
  const changeView = (next: TaskBoardView) => {
    rememberedView.write(next === "list" ? "list" : null);
    setViewParam(next === "list" ? "list" : null);
  };

  // ── What the board shows — all of it in the URL, so a view can be linked ──
  const [department, setDepartment] = useUrlParam(DEPARTMENT_PARAM);
  const [cardCompany, setCardCompany] = useUrlParam(CARD_COMPANY_PARAM);
  const [assigneeParam, setAssigneeParam] = useUrlParam(ASSIGNEE_PARAM);
  // `?department=<uuid>&assignee=unassigned` is that department's queue.
  const assignee = parseAssigneeParam(assigneeParam);
  const [archivedParam, setArchivedParam] = useUrlParam(ARCHIVED_PARAM);
  const includeArchived = archivedParam === "1";
  const [searchParam, setSearchParam] = useUrlParam(SEARCH_PARAM, { method: "replace" });
  const search = searchParam ?? "";
  const [sortParam, setSortParam] = useUrlParam(SORT_PARAM);
  const [dueParam, setDueParam] = useUrlParam(DUE_PARAM);
  const dueBucket = parseDueParam(dueParam);
  const order: TaskBoardOrder = sortParam === "priority" ? "priority" : "position";
  const [openTaskUuid, setOpenTaskUuid] = useUrlParam(TASK_PARAM, {
    method: "replace",
    native: true,
  });

  const { data: queryConfig, isLoading: isConfigLoading } = useQueryConfig(
    "tasks",
    taskBoardApi.queryConfig,
  );
  const { rules, setRules } = useUrlFilterRules();
  const [filtersOpen, setFiltersOpen] = useState(() => rules.length > 0);
  // The panel's rules plus the board's own company filter (a field the panel leaves out).
  const filters = useMemo(
    () =>
      mergeFiltersJson(
        companyFilterClause(cardCompany || null),
        rulesToFiltersParam(rules, queryConfig),
      ) ?? null,
    [rules, queryConfig, cardCompany],
  );
  const panelFields = useMemo(
    () =>
      Object.keys(queryConfig?.filterable ?? {}).filter((field) => !BOARD_OWNED_FIELDS.has(field)),
    [queryConfig],
  );

  const scope = useMemo<TaskBoardScope>(
    () => ({
      department: department || null,
      assignee,
      includeArchived,
      filters,
      search: search.trim() || null,
      order,
      dueBucket,
    }),
    [department, assignee, includeArchived, filters, search, order, dueBucket],
  );

  // ── Data ──────────────────────────────────────────────────────────────────
  const boardQuery = useTaskBoardQuery(scope);
  const columns = boardQuery.data?.columns ?? NO_COLUMNS;
  const columnUuids = useMemo(() => columns.map((column) => column.uuid), [columns]);
  const {
    tasks,
    byColumn,
    isPending: areTasksPending,
    loadMore,
  } = useBoardTasks(scope, isList ? NO_COLUMN_UUIDS : columnUuids);
  /* The List view: the same scope, one flat list, the status tab merged in. */
  const listScope = useMemo(() => listStatusScope(scope, listStatus), [scope, listStatus]);
  const taskList = useTaskList(listScope, { enabled: isList });
  /* The cards on screen — what the dialog and the transition form read first. */
  const shownTasks = isList ? taskList.rows : tasks;
  const listFiltered =
    listStatus !== "all" ||
    Boolean(scope.department || scope.assignee || scope.filters || scope.search || scope.dueBucket);
  /* A List row's "⋯ › Delete", confirmed here — outside the grid, whose row
     click would otherwise catch the confirm's own clicks. */
  const [deletingTask, setDeletingTask] = useState<TaskRead | null>(null);
  const deleteTask = useDeleteTaskMutation();
  /* A typed task dropped across categories whose transition needs fields (a
     reason, …): the card waits where it was dropped while its form is open. */
  const [pendingTransition, setPendingTransition] = useState<PendingTransition | null>(null);
  const moveTask = useMoveTaskMutation(scope, { onTransitionRequired: setPendingTransition });
  const transitionTask = useTransitionTaskMutation();
  const { data: taskTypes } = useTaskTypes();
  const updateTask = useUpdateTaskMutation();

  const kanbanColumns = useMemo<KanbanColumnDef[]>(
    () =>
      columns.map((column) => ({
        id: column.uuid,
        label: column.name,
        count: column.task_count ?? 0,
      })),
    [columns],
  );

  // ── Board state ───────────────────────────────────────────────────────────
  /* The "New task" dialog, open with where the card was asked for. */
  const [newTask, setNewTask] = useState<NewTaskDefaults | null>(null);
  const [columnDialog, setColumnDialog] = useState<ColumnDialog>(null);

  /* A new card starts with the department the board is narrowed to — so it
     shows up where it was made. It can be changed in the form. */
  const openNewTask = (columnUuid: string | null) =>
    setNewTask({
      columnUuid,
      departmentUuid:
        department && department !== "mine" && department !== "none" ? department : null,
    });

  const moveToColumn = useCallback(
    (taskUuid: string, columnUuid: string, placement: KanbanPlacement) => {
      const column = columns.find((c) => c.uuid === columnUuid);
      if (!column) return;
      moveTask.mutate({
        taskUuid,
        to: { uuid: column.uuid, name: column.name, is_done: column.is_done },
        placement,
      });
    },
    [columns, moveTask],
  );

  const renderCard = (task: TaskRead) => (
    <TaskCard
      task={task}
      onOpen={() => setOpenTaskUuid(task.uuid)}
      {...(canUpdate
        ? {
            onAssign: (assigneeUuids: string[]) =>
              updateTask.mutate({
                taskUuid: task.uuid,
                payload: { assignee_uuids: assigneeUuids },
              }),
          }
        : {})}
    />
  );

  const renderColumnFooter = (columnUuid: string) => {
    const state = byColumn.get(columnUuid);
    return (
      <>
        {state?.hasMore ? (
          <KanbanLoadMore
            remaining={state.total - state.loaded}
            onLoadMore={() => loadMore(columnUuid)}
            loading={state.isLoadingMore}
          />
        ) : null}
        {canCreate ? (
          <button
            type="button"
            onClick={() => openNewTask(columnUuid)}
            className="flex w-full cursor-pointer items-center gap-2 rounded-xl px-3 py-1 text-sm font-medium text-label-secondary hover:bg-surface-tertiary"
          >
            <IconPlus className="size-4 shrink-0" aria-hidden />
            Create
          </button>
        ) : null}
      </>
    );
  };

  const renderColumnHeaderEnd = (columnUuid: string) => {
    const column = columns.find((c) => c.uuid === columnUuid);
    if (!column) return null;
    // Everyone sees that a column has an agent; only `task_column:manage` gets the menu.
    if (!canManageColumns) return <ColumnAgentBadge column={column} />;
    return (
      <ColumnMenu
        column={column}
        columns={columns}
        onRename={() => setColumnDialog({ kind: "rename", column })}
        onDelete={() => setColumnDialog({ kind: "delete", column })}
      />
    );
  };

  const firstColumnUuid = columns[0]?.uuid;

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col">
      {/* The tabs get their own edge-to-edge row (Figma 5143:79812); the
          toolbar and the board sit in the padded area below it. */}
      <div className="flex shrink-0 items-center border-b border-line bg-surface px-4 py-2.75">
        <TaskBoardTabs
          department={department || null}
          onDepartmentChange={setDepartment}
          company={cardCompany || null}
          onCompanyChange={setCardCompany}
        />
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-3 px-4 pt-3 pb-4">
        <TaskBoardToolbar
          assignee={assignee}
          onAssigneeChange={setAssigneeParam}
          includeArchived={includeArchived}
          onIncludeArchivedChange={(on) => setArchivedParam(on ? "1" : null)}
          search={search}
          onSearchChange={(value) => setSearchParam(value || null)}
          order={order}
          onOrderChange={(next) => setSortParam(next === "priority" ? "priority" : null)}
          due={{ scope, value: dueBucket, onChange: setDueParam }}
          escalated={{
            checked: hasQuickLabel(rules, ESCALATED_LABEL),
            onCheckedChange: (on) => setRules(withQuickLabel(rules, ESCALATED_LABEL, on)),
          }}
          view={{ value: view, onChange: changeView }}
          noOneGetsThis={
            canSeeUnowned
              ? {
                  checked: hasQuickLabel(rules, NO_ONE_GETS_THIS_LABEL),
                  onCheckedChange: (on) =>
                    setRules(withQuickLabel(rules, NO_ONE_GETS_THIS_LABEL, on)),
                }
              : undefined
          }
          onNewTask={canCreate ? () => openNewTask(firstColumnUuid ?? null) : undefined}
          filters={
            <>
              <QueryQuickFilters
                config={queryConfig}
                rules={rules}
                onChange={setRules}
                exclude={[...BOARD_OWNED_FIELDS]}
              />
              <QueryFilterButton
                config={queryConfig}
                isLoading={isConfigLoading}
                activeCount={activeFieldCount(rules)}
                open={filtersOpen}
                onOpenChange={setFiltersOpen}
                className={toolbarIconButtonClass}
              />
            </>
          }
        />
        <QueryFilterPanel
          config={queryConfig}
          rules={rules}
          onChange={setRules}
          fields={panelFields}
          open={filtersOpen}
        />

        {isList ? (
          <ReportingBoundary name="task-board-list">
            <TaskListView
              list={taskList}
              status={listStatus}
              filtered={listFiltered}
              onOpenTask={(task) => setOpenTaskUuid(task.uuid)}
              onDeleteTask={hasTaskMenu ? setDeletingTask : undefined}
            />
          </ReportingBoundary>
        ) : boardQuery.isPending ? (
          <div className="flex flex-1 items-center justify-center">
            <Spinner className="size-6 text-label-tertiary" />
          </div>
        ) : boardQuery.isError ? (
          <CompactErrorFallback
            message="Could not load the board."
            onRetry={() => void boardQuery.refetch()}
          />
        ) : (
          <div className="relative min-h-0 flex-1">
            <KanbanView<TaskRead>
              variant="refresh"
              className="gap-2"
              minColumnWidth={COLUMN_WIDTH}
              columns={kanbanColumns}
              items={tasks}
              getId={getTaskId}
              getColumn={getTaskColumn}
              onItemMove={moveToColumn}
              onItemReorder={moveToColumn}
              disabled={!canUpdate}
              renderCard={renderCard}
              renderColumnFooter={renderColumnFooter}
              renderColumnHeaderEnd={renderColumnHeaderEnd}
              trailing={
                canManageColumns ? (
                  <button
                    type="button"
                    onClick={() => setColumnDialog({ kind: "create" })}
                    className="flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-[10px] border border-line px-4 text-sm font-medium whitespace-nowrap text-label-secondary hover:bg-surface-tertiary"
                  >
                    <IconPlus className="size-4 shrink-0" aria-hidden />
                    Add column
                  </button>
                ) : null
              }
            />
            {/* The first cards of a board that has columns but no data yet. */}
            {areTasksPending ? (
              <div className="pointer-events-none absolute inset-x-0 top-14 flex justify-center">
                <Spinner className="size-5 text-label-tertiary" />
              </div>
            ) : null}
          </div>
        )}
      </div>

      <TaskDialog
        taskUuid={openTaskUuid}
        listTask={shownTasks.find((task) => task.uuid === openTaskUuid)}
        columns={columns}
        onMoveToColumn={(task, column) =>
          moveToColumn(task.uuid, column.uuid, { afterId: null, beforeId: null, index: 0 })
        }
        onClose={() => setOpenTaskUuid(null)}
      />
      <TaskTransitionDialog
        open={pendingTransition !== null}
        {...transitionDialogText(pendingTransition, shownTasks, taskTypes)}
        requires={pendingTransition?.required.requires ?? []}
        offerNote
        failureMessage="Could not move the task."
        submit={(values) =>
          pendingTransition
            ? transitionTask.mutateAsync({
                taskUuid: pendingTransition.taskUuid,
                request: transitionRequestBody(pendingTransition.required.toState, values),
                dropAt: { to: pendingTransition.to, placement: pendingTransition.placement },
              })
            : Promise.resolve()
        }
        onDone={() => setPendingTransition(null)}
        onCancel={() => {
          // Nothing was sent: the card goes back to where it was.
          pendingTransition?.rollback();
          setPendingTransition(null);
        }}
      />
      <ConfirmDialog
        open={deletingTask !== null}
        onOpenChange={(open) => {
          if (!open) setDeletingTask(null);
        }}
        title="Delete this task?"
        description="This action cannot be undone."
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        isPending={deleteTask.isPending}
        onConfirm={() => {
          if (!deletingTask) return;
          deleteTask.mutate(deletingTask.uuid, { onSuccess: () => setDeletingTask(null) });
        }}
      />
      <TaskCreateDialog defaults={newTask} columns={columns} onClose={() => setNewTask(null)} />
      <ColumnFormDialog
        open={columnDialog?.kind === "create" || columnDialog?.kind === "rename"}
        column={columnDialog?.kind === "rename" ? columnDialog.column : undefined}
        onClose={() => setColumnDialog(null)}
      />
      <DeleteColumnDialog
        column={columnDialog?.kind === "delete" ? columnDialog.column : null}
        columns={columns}
        onClose={() => setColumnDialog(null)}
      />
    </div>
  );
}
