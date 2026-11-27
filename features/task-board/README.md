# Task board (`/{org}/task-board`)

The organization's central Kanban (backend BAC-425, contract: backend issue #194, follow-ups
BAC-449; one board per organization since backend `38fe8212`). A department and a company
are fields on a card, not containers.

## What is where

| Layer    | File                                  | Holds                                                                                                                                      |
| -------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `api/`   | `task-board.ts`, `query-keys.ts`      | Names over the generated `task-board` client; `taskBoardKeys` (`lists` = header + every column)                                            |
| `model/` | `scope.ts`                            | `TaskBoardScope` — tab, department, assignee (me / unassigned), archived, filters, search, due → params; `BOARD_OWNED_FIELDS`, `DUE_PARAM` |
|          | `column-agent.ts`                     | `columnCategory`; the agent dialog's values ↔ `TaskColumnUpdate.agent`                                                                     |
|          | `column-tasks.ts`                     | `ColumnTasks` cache shape, `moveTaskInColumns` (the optimistic move), `moveAnchor`                                                         |
|          | `task-form.ts`, `dates.ts`            | Form values ↔ create / PATCH bodies; due-date helpers                                                                                      |
|          | `task-types.ts`                       | `isTypedTask`, `stateSpec`, `transitionsFrom` / `transitionsInto` / `transitionInto`, `closingTransitionsFrom` over `/tasks/types`         |
|          | `state-color.ts`, `due-bucket.ts`     | `stateColor` (token name → `bg-accent-*`, hex → inline style, else neutral); `taskDue` / `dueTone` over `due_bucket`                       |
|          | `transition-error.ts`                 | `parseTransitionRequired` (a move's 422 `{detail, to_state, requires}`), `requiredFieldErrors` (a 422 → form fields)                       |
|          | `transition-form.ts`, `next-steps.ts` | Transition form ↔ `TaskTransitionRequest` / a step's body; step readers, `taskRecordPath`, `resolutionLine`                                |
|          | `priority.ts`                         | `compareByPriority` — the "By priority" order the optimistic move re-sorts with                                                            |
|          | `list-view.ts`                        | The List view: `?view=` / `?status=` parsing, `listStatusScope` (a status tab → scope), `listSort`, `listDue` (the Due date cell)          |
| `hooks/` | `use-task-board-query.ts`             | `GET /task-board` — columns + counts under the scope                                                                                       |
|          | `use-board-tasks.ts`                  | One query per column (`useQueries`), 50 cards a page, "Load more"                                                                          |
|          | `use-task-list.ts`                    | `useTaskList(scope)` — the List view's one flat `GET /tasks` (infinite, 50 a page), key `taskBoardKeys.listRows` under `lists`             |
|          | `use-task-subtasks.ts`                | A card's checklist (`GET /tasks/{uuid}/subtasks`) and the tick (`PATCH …/subtasks/{uuid}` `{done}`, optimistic)                            |
|          | `use-task-queries.ts`                 | One card, its timeline, label suggestions (the card's dialog and the labels picker)                                                        |
|          | `use-task-mutations.ts`               | create / update / move (`onTransitionRequired`) / transition / proposal / step action / promote / archive / delete / comment               |
|          | `use-task-types.ts`                   | `useTaskTypes()` — `GET /tasks/types`, read once an hour                                                                                   |
|          | `use-column-mutations.ts`             | add / edit / reorder / delete columns (`task_column:manage`), set a column's agent                                                         |
|          | `use-task-counts.ts`                  | `useTaskCounts(scope, groupBy)` — `GET /tasks/counts` (due buckets, state, type…) under the scope                                          |
|          | `use-column-agent-choices.ts`         | The agent dialog's choices: custom agents (`GET /ai/agents`), tool areas (`/ai/agents/options`)                                            |
| `ui/`    | `task-board.tsx`                      | The page body: URL state, toolbar, `KanbanView`, dialogs                                                                                   |
|          | `task-board-toolbar.tsx`              | Tabs, department select, toggles (incl. "Overdue · N" / "Due soon · N"), sort, search, filters                                             |
|          | `task-list-view.tsx`                  | The List view: status tabs, the `DataGridTable`, a row's "⋯" / chevron, the open row's description + checklist                             |
|          | `task-menu-items.tsx`                 | `TaskMenuItems` — a card's "…" items (Send to department, archive, delete), in the dialog's footer and on a List row                       |
|          | `task-card.tsx`                       | A card: a typed task's state chip, the due badge, steps left, proposals waiting                                                            |
|          | `task-chips.tsx`                      | `TaskStateChip` (state label + colour dot), `DueBucketBadge` (`due_bucket` / `due_label`) — exported                                       |
|          | `task-work-panel.tsx`                 | The dialog's typed part: state + closing transitions, resolution, `TaskNextSteps`, `TaskProposals` (exported)                              |
|          | `task-next-steps.tsx`                 | `TaskNextSteps` — the steps in order, done ticks, each kind's action (exported)                                                            |
|          | `task-transition-dialog.tsx`          | `TaskTransitionDialog` — the form over `requires` (reason, note, other keys), for a drag, a button or a step                               |
|          | `task-form.tsx`, `task-create-dialog` | The "New task" form and its dialog (an existing card is not edited in a form)                                                              |
|          | `task-dialog.tsx`, `task-details`     | A card's dialog (`?task=<uuid>`): title + description + timeline, properties rail, all in place                                            |
|          | `task-inline-text.tsx`                | The title and the description as text that turns into its editor                                                                           |
|          | `task-timeline.tsx`                   | The Comments / Activity tabs over the one timeline read                                                                                    |
|          | `column-actions.tsx`                  | Column "…" menu, add / edit dialog (name + category), delete confirm                                                                       |
|          | `column-agent-dialog.tsx`             | `ColumnAgentDialog` (a column's AI agent), `ColumnAgentBadge` (the header's agent mark)                                                    |

## Rules worth knowing before changing it

- **A move is anchored, never indexed.** A column is paged and usually filtered, so the
  board knows only some of its cards. `POST /tasks/{uuid}/move` gets `before_task_uuid`
  (else `after_task_uuid`, else nothing = the bottom) — `position` counts the whole stored
  column and must not be sent. The same call reorders within a column. The full-list
  `PATCH …/columns/{uuid}/order` is not used.
- **No realtime (v1).** The backend publishes no event for cards or columns. The board
  refetches after every write of its own, on window focus, and treats data older than
  `BOARD_STALE_MS` as stale. Do not add polling without asking.
- **Two orders, one board.** Cards are listed by `position` (the hand-made order) or, with
  the toolbar's "By priority" (`?sort=priority`, `columnSort`), by `priority_rank:desc` with
  `position` as the tie-break. The order is part of `TaskBoardScope` — so of every column's
  query key — but not of the header's (`boardScope` in `query-keys.ts`): counts do not
  depend on it. Dragging works the same in both: `/move` stores the dropped position, and in
  the priority order the optimistic update re-sorts the column (`compareByPriority`), so a
  card dropped within its own column visibly snaps back to its priority group.
- **Counts come from the header.** `GET /task-board` counts each column under the same
  scope; `KanbanColumnDef.count` shows that, not the cards on screen.
- **One board, no private cards.** The backend dropped `visibility` (2026-11-18): every
  card is seen by everyone with `task:read` (an injury claim's card also needs
  `claim:medical_read`), and "Assigned to me" is the way to one's own. A column may still
  hold cards the current view does not show (archived, another company's) — which is why
  deleting a column always names a `move_to` target.
- **The board owns some filters.** Column, archived and department are driven
  by the select / toggle; `BOARD_OWNED_FIELDS` keeps them out of the quick filters
  and the filter panel so two controls never fight over one filter.
- **One board per organization.** The board, its columns and their order belong to the
  organization, so no board or column call names a company and the page works under any
  selection (no `RequireSingleCompany`). A card's company is optional: `null` = an
  organization-wide card every member sees whatever is selected; a company card shows
  only while its company is selected. The cache keys are `useScopeKey()` — what the board
  shows follows the selection.
- **A card's company is a field.** The "New task" form has `CompanyField` (optional,
  "Organization — everyone" = none, preset to the one selected company); the body always
  carries `company_uuid` (`null` = organization-wide — the backend never defaults it to the
  selected company). The card's rail changes it in place (`PATCH company_uuid`, `null` =
  back to the organization); the backend answers 422 when an assignee has no access to the
  new company or the linked record is outside it. So before a move to a company the rail
  asks the member directory under that company's scope header which assignees can reach it
  (`taskBoardApi.usersWithCompanyAccess`, `splitAssigneesByAccess`); when some cannot, a
  confirm names them and the move PATCHes `company_uuid` + the remaining `assignee_uuids`
  together. Moving to the organization never asks. The assignee pickers (rail and form) are
  scoped to the card's company. A linked record outside the company is still a 422 — the
  update toast shows the message and the card goes back. An organization-wide card links only org-wide records (brokers,
  vendors, drivers, trucks, trailers). Cards show a company chip under several companies,
  and "Organization" on organization-wide cards always.
- **Company filter.** The tabs row has its own select — all / "Organization only"
  (`{"company": {"$isnull": true}}`) / one company of the selection (`company.uuid`) — kept
  in `?card_company=` (not `?company=`, the selection) and merged into `filters`
  (`companyFilterClause`); `company` / `company.uuid` are board-owned, out of the panel.
- **Assignees are office staff.** The board is for work inside the company, so every
  assignee picker here is `AssigneesPicker staffOnly` — drivers (the `driver` role) are
  not offered. A card that already has a driver assigned still shows them.
- **"New task" is a form in a dialog** (`TaskForm`): title, description, status, priority,
  dates, department, labels, assignees. `FormModal keepOnOutsidePress` keeps it
  open on a stray click, so what was typed is never thrown away; Cancel, "Close" and Escape
  close it. A card created for the other tab is confirmed with a toast, since it is not on
  screen.
- **The card's dialog is laid out — and edited — like an issue tracker's.** There is no edit
  form for an existing card: everything changes where it stands. The main column on the
  left scrolls on its own: one grey block with the title and the description, each a white
  field with its label inside that is also its editor (the title: press it, Enter or a press
  elsewhere saves; the description: press it, type markdown, Save / Cancel, ⌘/Ctrl+Enter
  saves) and, under them, the Comments / Activity tabs. The
  properties card stays on the right: Status (a select of the board's columns — the board's
  move mutation, which also patches the open card's own cache), priority, due and start
  dates (a picker and a cross that clears), assignees, labels and its
  department. `useUpdateTaskMutation` shows each change at once and puts the card
  back if the PATCH fails.
- **The dialog's chrome.** The card's number is the title; the footer holds the "…" menu
  ("Send to department", archive, delete) on the left and a Cancel that only closes on the right. It has a fixed height
  (`FormModal contentClassName="h-[640px]"`, never taller than the window) and
  `size="xl"` (880px); `bodyClassName` turns the body's own scroll off so the main column can
  scroll. It closes by "Close", Escape or a press outside — except while the title or the
  description is being typed: then a press outside leaves it open and Escape cancels that
  edit (`keepOnOutsidePress` / `onEscapeKeyDown`), so text is never lost to either.
- **Motion.** Both dialogs open with a small zoom-in and a fade and close at once, backdrop
  included, with no animation (`TASK_DIALOG_MOTION` / `TASK_DIALOG_OVERLAY_MOTION` in
  `ui/dialog-motion.ts`); the description editor's Save / Cancel fade in with a hair of
  zoom. All of it is off under `prefers-reduced-motion`.
- **A priority and a label look the same everywhere.** `PriorityFlag` (`shared/ui/task-priority`, shared with the load tasks)
  is the coloured flag + name in the card's dialog and in both priority selects, list and
  value. A label is a `LabelTag` on the card, in the dialog, in the "New task" field and in
  the picker's list (`LabelsPicker tags`).
- **Comments are notes.** A comment is `POST /core/notes` with `owner_type: "tasks"`; the
  timeline returns it as `kind: "comment"`. The box needs `note:create`, not `task:update`.
  The dialog shows the timeline in a card of two tabs — Comments (with the box pinned to
  the card's foot) and Activity (the events, no box) — both split from the one timeline
  read. The card fills the rest of the main column (280px at the least) and its list
  scrolls inside it.
- **Labels are free text.** The API stores a list of lower-cased strings per card — there is
  no label entity, so no stored colour. A label's colour is a hash of its text
  (`labelBorderClass`), the same on every card and for every user. A card shows up to four by
  name under its rule, then "+N"; they are edited in the card's dialog or form, not on the
  card. A colour the user picks is asked from the backend in BAC-450.
- **A column has a category** — To do / In progress / Done (`category`); the API keeps
  `is_done` in step both ways, so the form sends only `category`. Done stamps the cards moved
  into it completed.
- **A column can run an AI agent** (the menu's "Agent…", `ColumnAgentDialog` → `PATCH
…/columns/{uuid}` with `agent`; `agent: null` turns it off and drops every trigger the
  column owns). Which agent (`agent_uuid: null` = the Rooler assistant, else one of the
  caller's custom agents), when (`on`: a card lands here / sits here `idle_minutes` — the
  form asks hours), instructions, tool areas (from `GET /ai/agents/options`; none = the
  agent's own) and `change_policy` (`review` by default, or `auto_allowed`). Money,
  outside-facing and delete actions always wait for approval whatever the policy. The agent
  runs as a service identity capped by the permissions of whoever saved it, so the item
  needs `task:update` + `ai:chat` on top of `task_column:manage`. The dialog shows
  `last_run_at` and `last_error` (red); `ColumnAgentBadge` marks the header (red after a
  failed run). No realtime: the board refetches after the save.
- **Due quick filters.** "Overdue · N" / "Due soon · N" toggle `?due=overdue|due_soon`,
  carried as `TaskBoardScope.dueBucket` and sent as a `due_bucket` rule merged into
  `filters` (`scopeParams`). The numbers are `GET /tasks/counts?group_by=due_bucket`
  (`useTaskCounts`) under the scope minus its own due filter. `due_bucket` is board-owned.
- **Permissions:** `task:read` opens the page; without `task:update` the board is
  read-only (no drag, no edit); `task:create` shows "Create" / "New task"; `task:delete`
  the dialog's Delete; `task_column:manage` the column menu and "Add column". Hidden, never
  disabled.

## List view (`?view=list`)

- **Board | List** is the toolbar's first control (Figma "Taskboard View 2", 7209:86774). The
  view is in the URL (`?view=list`; absent — or anything else, such as a stale `?view=private`
  from before the one-board change — is the board) and the last choice is remembered per user
  in this browser (`task-board:view:<user uuid>`, `useRememberedValue`): a visit whose link
  names no view opens the remembered one. Every other control — the department / company
  selects, the toggles, By priority, search, the filter panel — applies to both.
- **Status tabs** (List only, `?status=`): All · To do · In progress · Overdue · Done. To do /
  In progress / Done filter by the card's column category (`column.category`, board-owned);
  Overdue is the `due_bucket` the "Overdue" toggle writes — the tab wins over a "Due soon"
  toggle that is on (`listStatusScope`).
- **One flat list.** `useTaskList` asks `GET /tasks` with the board's `scopeParams` (the tab
  merged in), 50 a page, paged as the table scrolls; the board's column queries do not run
  meanwhile (the header still does — the dialog's Status and "New task" need the columns).
  Its key is `taskBoardKeys.listRows`, under `lists`, so every write refreshes it; it gets no
  optimistic patch (a change shows when the refetch lands — the dialog itself is optimistic).
- **Order.** `position` is per column, so the list goes by `due_date:asc`; "By priority" is
  `priority_rank:desc,due_date:asc` (`listSort`). Where cards with no due date land is the
  server's choice.
- **A row:** the title, then the linked record (`task.related` — `TaskRecordChip`, a link to
  `taskRecordPath`, plain text for a record with no page), the AI mark (`ai_generated`) and
  up to three labels; Company only under several companies (`companyColumn`, "Organization"
  for an org-wide card); the priority chip; the due date (`17 Oct • 1 day overdue` in red from
  the backend's `due_bucket` / `overdue_days`, `—` without one); the card's "⋯" menu and a
  chevron. A click elsewhere on the row opens the card's dialog (`?task=`). The chevron opens a
  panel: the description (markdown, read-only) and the checklist, ticked in place with
  `task:update` (`useToggleSubtaskMutation`; the backend does not complete the card when the
  last one is ticked). The checklist is read only when the row is open and the card has
  subtasks (`task.subtasks.total`).

## Typed tasks (`/tasks/types`)

- **Only `inspection` and `compliance` are typed today**; everything else is `general` and
  drags freely as before. A typed task has a `state` of its type, the board shows it by its
  state's **category** (`todo | in_progress | done`). States, labels, colours and transitions
  come from `GET /tasks/types` (`useTaskTypes`) — never hard-coded.
- **A state's colour** goes through `stateColor`: a token name (`red`, `accent-orange`,
  `green-500`, …) becomes a `bg-accent-*` dot, a hex an inline style (the one place a colour
  from data passes the token rule), anything else the neutral dot. What the stand really
  sends was not checked when this was written — extend the map, not the components.
- **Dragging a typed task across categories** runs the matching transition server-side
  (`/move`). One that needs fields answers 422 `{detail, to_state, requires}`
  (`parseTransitionRequired`): the card stays where it was dropped, `TaskTransitionDialog`
  opens, and Submit sends `POST /tasks/{uuid}/transition`, then a follow-up anchored `/move`
  puts it in the dropped column (the backend would otherwise use the category's first one).
  Cancel puts the card back (`PendingTransition.rollback`). A 422 without `to_state` fails as
  any move. The record page's Tasks tab (`use-record-tasks.ts`) does not do this yet.
- **A person closes a typed task only through a closing transition** (into a done state —
  "Dismiss", usually with a reason): the card's dialog shows one button per
  `closingTransitionsFrom`; the system closes the rest itself. Once done the dialog says how
  (`resolutionLine`: "Dismissed by Dana Ruiz on Nov 2" + the note).
- **Due** is the backend's `due_bucket` / `due_label` for every task (`DueBucketBadge`, the
  dialog's Due hint) — the board no longer works it out from the date.
- **Next steps** are ticked by the backend only. `upload_document` links to the slot's record
  — a driver's, truck's or trailer's Documents tab (`stepDocumentsPath`, `?tab=documents`), the
  upload happens there (no slot uploader in reach of a feature);
  `call_action` calls the step's `method` + `path` through the shared axios instance, asking for
  its `requires` first (`stepFieldInput`: `driver_uuid` a driver picker, `driver_cited` yes / no,
  a post-accident test's `status` done / not done, `answer` a text box, a document's
  `expires_on` / `issued_on` a date picker, anything else text) — except a `training` card's
  "Record the lesson" / "Enter the quiz score" (`POST …/training-assignments/{uuid}/result`), which
  opens the assignment's dialog on Safety › Coaching & training instead (`stepOpensPage`: the
  result needs a delivery choice and an optional 0–100 score the generic form can't ask for);
  `open_record` is a `ScopedLink` (`taskRecordPath`, Notes `owner_type`
  vocabulary; a training assignment opens as `/safety/coaching?assignment=`); `ask_ai` hands the card to the agent with the step's prompt (`useRunTaskAgent`,
  below); `external_link` opens http(s) only, in a new tab.
- **`type_details`** (each type's own dict) is read in `model/type-details.ts`: an open
  compliance card with `blocking` (or `group: "block"`) shows a red "Can't drive" chip
  (`taskBlocksDriving`, `BlocksDrivingChip`); the backend also raises it to `priority=high`.
- **Proposals** (a column agent's) are approved / rejected in the dialog with `task:update`.
- **Ask the agent** (`ai:chat`, any card, typed or not): `TaskAgentDialog` picks the Rooler
  assistant or a custom agent (`GET /ai/agents`) and an optional message; `useRunTaskAgent` calls
  `POST /tasks/{uuid}/run-agent` — the backend opens a new chat seeded with the card (state, next
  steps, subtasks, the last 10 timeline entries) and starts the turn — then opens
  `/assistant?c=<conversation_uuid>`, where the answer streams and the talk goes on. An org-level
  card sends `company_uuid` only when the page is under one company (`taskAgentRunRequest`); a
  custom agent of another company answers 422 with the backend's text in the toast.

## Not built yet

- **Linked record.** `task.related` (`{ owner_type, owner_uuid }`) shows only on a List row
  (read-only); the board's card does not show it, and nothing edits it — there is no picker
  for "any record" yet.
- Column drag (columns move with the menu's Move left / right), WIP limits and
  column colours (the API stores both; nothing draws them), time tracking, notifications.
- Timeline timestamps arrive zone-less and 7 hours ahead of UTC (backend defect reported in
  BAC-449, still open when that handoff closed on 2026-10-07) — they are shown as sent.
