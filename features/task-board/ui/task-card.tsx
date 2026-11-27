"use client";

import { AssigneesPicker } from "@/entities/member";
import type { TaskRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import {
  assigneeNames,
  CompanyBadge,
  kanbanCardActionGuard,
  TaskPeopleAvatars,
  useShowCompanyColumn,
} from "@/shared/ui";
import {
  KanbanCardLabelTags,
  KanbanCardShell,
  kanbanCardChipClass as chipClass,
} from "@/shared/ui/kanban-card";
import { IconBuilding07, IconCheckCircle, IconClipboardCheck, IconStar06 } from "@/shared/ui/icons";

import { useTaskTypes } from "../hooks/use-task-types";
import { isTypedTask, stateSpec, taskBlocksDriving } from "../model";
import { BlocksDrivingChip, DueBucketBadge, TaskPriorityChip, TaskStateChip } from "./task-chips";

/** Labels drawn by name on a card; the rest fold into "+N" (a card may carry 20). */
const MAX_CARD_LABELS = 4;

export interface TaskCardProps {
  task: TaskRead;
  /** Opens the card's dialog — read-only boards too. */
  onOpen: () => void;
  /** Omitted → a read-only card. The whole new list; `[]` unassigns. */
  onAssign?: (assigneeUuids: string[]) => void;
}

/**
 * A card of the company task board, in the look of the load page's task card
 * (Figma 2920:74083): the title, then what makes it urgent — a priority other
 * than the default, a typed task's state, its due date (the backend's `due_bucket`:
 * red once overdue, orange while due soon), its next steps left and agent
 * proposals waiting, its department — and,
 * under the rule, its labels by name, then the number chip and the assignees'
 * avatars. The assignees change in place; everything else, labels included,
 * is in the card's dialog. The anatomy is the shared `KanbanCardShell`.
 */
export function TaskCard({ task, onOpen, onAssign }: TaskCardProps) {
  const names = assigneeNames(task.assignees);
  const who = names.length ? names.join(", ") : "Unassigned";
  const avatars = <TaskPeopleAvatars names={names} />;
  const priority = task.priority ?? "medium";
  const { data: types } = useTaskTypes();
  // A typed task's state, by the registry's label and colour (the task's own label until it loads).
  const typed = isTypedTask(task);
  const spec = typed ? stateSpec(types, task.type, task.state) : undefined;
  const stateLabel = typed ? (spec?.label ?? task.state_label ?? task.state ?? null) : null;
  const steps = task.next_steps ?? [];
  const stepsLeft = steps.filter((step) => !step.done).length;
  const proposals = task.proposals?.length ?? 0;
  const blocksDriving = taskBlocksDriving(task);
  // Cards span the selected companies — under several, each names its carrier. An
  // organization-wide card always says so: it is on the board under any selection.
  const showCompany = useShowCompanyColumn() || !task.company;
  const hasFacts =
    Boolean(stateLabel) ||
    blocksDriving ||
    priority !== "medium" ||
    Boolean(task.due_date) ||
    (task.due_bucket ?? "none") !== "none" ||
    stepsLeft > 0 ||
    proposals > 0 ||
    Boolean(task.department) ||
    showCompany;
  const labels = task.labels ?? [];
  return (
    <KanbanCardShell
      onOpen={onOpen}
      title={task.title}
      titleLabel={`${task.title}. Open task`}
      dimmed={Boolean(task.is_archived)}
      facts={
        hasFacts || task.is_archived ? (
          <>
            {task.is_archived ? <span className={chipClass}>Archived</span> : null}
            {blocksDriving ? <BlocksDrivingChip /> : null}
            {stateLabel ? <TaskStateChip label={stateLabel} color={spec?.color} /> : null}
            {priority !== "medium" ? <TaskPriorityChip priority={priority} /> : null}
            <DueBucketBadge task={task} />
            {stepsLeft > 0 ? (
              <span
                className={chipClass}
                title={`${stepsLeft} of ${steps.length} next ${steps.length === 1 ? "step" : "steps"} to do`}
              >
                <IconCheckCircle className="size-4 shrink-0" aria-hidden />
                {stepsLeft} {stepsLeft === 1 ? "step" : "steps"}
              </span>
            ) : null}
            {proposals > 0 ? (
              <span
                className={cn(chipClass, "text-accent-violet")}
                title={`${proposals} ${proposals === 1 ? "proposal" : "proposals"} awaiting approval`}
              >
                <IconStar06 className="size-4 shrink-0" aria-hidden />
                {proposals} {proposals === 1 ? "proposal" : "proposals"}
              </span>
            ) : null}
            {task.department ? (
              <span className={chipClass} title={`Department: ${task.department.name}`}>
                <IconBuilding07 className="size-4 shrink-0" aria-hidden />
                <span className="truncate">{task.department.name}</span>
              </span>
            ) : null}
            {showCompany ? (
              // Same 24px chip as its neighbours: the 20px mark fits, the card keeps its height.
              <span className={cn(chipClass, "pl-0.5")}>
                <CompanyBadge
                  company={task.company}
                  empty="organization"
                  className="gap-1 text-label-secondary"
                />
              </span>
            ) : null}
          </>
        ) : null
      }
      /* The labels by name, each in its own steady colour. They change in the
         card's dialog. */
      labels={
        labels.length > 0 ? <KanbanCardLabelTags labels={labels} max={MAX_CARD_LABELS} /> : null
      }
      /* The card's number (TB-000042) — never its uuid. */
      footerStart={
        task.reference ? (
          <span className={chipClass}>
            <IconClipboardCheck className="size-4 shrink-0" aria-hidden />
            <span className="truncate">{task.reference}</span>
          </span>
        ) : null
      }
      footerEnd={
        onAssign ? (
          <div className="flex shrink-0" {...kanbanCardActionGuard}>
            <AssigneesPicker
              staffOnly
              // A company card takes only people who can reach its company.
              companyUuid={task.company?.uuid ?? null}
              value={(task.assignees ?? []).map((person) => person.uuid)}
              knownPeople={task.assignees ?? []}
              onChange={onAssign}
            >
              <button
                type="button"
                aria-label={`Assignees: ${who}. Change`}
                title={who}
                className="flex cursor-pointer rounded-lg hover:opacity-80 data-[state=open]:ring-2 data-[state=open]:ring-primary-disabled-light"
              >
                {avatars}
              </button>
            </AssigneesPicker>
          </div>
        ) : (
          <span className="shrink-0" title={who}>
            {avatars}
          </span>
        )
      }
    />
  );
}
