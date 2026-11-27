"use client";

import {
  Controller,
  useFieldArray,
  useWatch,
  type Control,
  type UseFormRegister,
} from "react-hook-form";

import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Input } from "@/shared/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Textarea } from "@/shared/ui/components/textarea";
import { IconChevronDown, IconPlus, IconTrash01 } from "@/shared/ui/icons";

import {
  STAGE_KEY_LABELS,
  STAGE_NAME_MAX,
  TASK_KINDS,
  TASK_KIND_LABELS,
  TASK_TITLE_MAX,
  emptyTask,
  newStage,
  stageKeyOptions,
  type StageKey,
  type TemplateFormValues,
} from "../model/template-form";

/** The select value for a new stage's null key (it takes the stage before's). */
const SAME_AS_BEFORE = "__same__";

export const templateInputClass = "min-h-10 border-line bg-surface text-label";
const inputClass = templateInputClass;

/**
 * The template's stages and their tasks (a `useForm<TemplateFormValues>`'s
 * `stages` array): rename, reorder, remove, add a stage or a task; Closed is
 * always last. Inside a disabled `<fieldset>` every control goes read-only.
 */
export function TemplateStagesEditor({
  control,
  register,
}: {
  control: Control<TemplateFormValues>;
  register: UseFormRegister<TemplateFormValues>;
}) {
  const stages = useFieldArray({ control, name: "stages" });
  const watchedStages = useWatch({ control, name: "stages" });

  return (
    <div className="flex flex-col gap-2.5 text-[13px]/5 text-label">
      <ol className="flex flex-col gap-2.5" aria-label="Stages">
        {stages.fields.map((field, index) => (
          <StageRow
            key={field.id}
            index={index}
            count={stages.fields.length}
            control={control}
            register={register}
            isNew={field.isNew}
            keyOptions={stageKeyOptions(watchedStages ?? [], index)}
            fixedKey={field.stageKey}
            onMove={(to) => stages.move(index, to)}
            onRemove={() => stages.remove(index)}
          />
        ))}
        <li className="grid grid-cols-[28px_minmax(0,1fr)_auto] items-center gap-2 px-3">
          <span className="text-right font-mono text-xs text-label-secondary">
            {stages.fields.length + 1}
          </span>
          <span className="flex min-h-10 items-center text-sm text-label-secondary">Closed</span>
          <span className="text-xs text-label-tertiary">Always last</span>
        </li>
      </ol>
      <div>
        <Button
          type="button"
          variant="outline"
          className="h-10"
          onClick={() => stages.append(newStage())}
        >
          <IconPlus className="size-4" aria-hidden />
          Add a stage
        </Button>
      </div>
    </div>
  );
}

const iconButtonClass =
  "inline-flex size-9 items-center justify-center rounded-lg text-label-secondary transition-colors hover:bg-surface-secondary hover:text-label disabled:cursor-not-allowed disabled:opacity-40";

/** Up / down / remove for a row. */
function RowActions({
  what,
  index,
  count,
  onMove,
  onRemove,
}: {
  what: string;
  index: number;
  count: number;
  onMove: (to: number) => void;
  onRemove: () => void;
}) {
  return (
    <span className="flex shrink-0 items-center">
      <button
        type="button"
        aria-label={`Move ${what} up`}
        disabled={index === 0}
        onClick={() => onMove(index - 1)}
        className={iconButtonClass}
      >
        <IconChevronDown className="size-4 rotate-180" aria-hidden />
      </button>
      <button
        type="button"
        aria-label={`Move ${what} down`}
        disabled={index === count - 1}
        onClick={() => onMove(index + 1)}
        className={iconButtonClass}
      >
        <IconChevronDown className="size-4" aria-hidden />
      </button>
      <button
        type="button"
        aria-label={`Remove ${what}`}
        onClick={onRemove}
        className={iconButtonClass}
      >
        <IconTrash01 className="size-4" aria-hidden />
      </button>
    </span>
  );
}

function StageRow({
  index,
  count,
  control,
  register,
  isNew,
  fixedKey,
  keyOptions,
  onMove,
  onRemove,
}: {
  index: number;
  count: number;
  control: Control<TemplateFormValues>;
  register: UseFormRegister<TemplateFormValues>;
  isNew: boolean;
  fixedKey: string | null;
  keyOptions: StageKey[];
  onMove: (to: number) => void;
  onRemove: () => void;
}) {
  const tasks = useFieldArray({ control, name: `stages.${index}.tasks` });
  const stageNumber = index + 1;

  return (
    <li className="flex flex-col gap-2.5 rounded-[10px] border border-line bg-surface-secondary p-3">
      <div className="grid grid-cols-[28px_minmax(0,1fr)] items-center gap-2 sm:grid-cols-[28px_minmax(0,1fr)_200px_auto]">
        <span className="text-right font-mono text-xs text-label-secondary">{stageNumber}</span>
        <label className="min-w-0">
          <span className="sr-only">Stage {stageNumber} name</span>
          <Input
            {...register(`stages.${index}.name`)}
            maxLength={STAGE_NAME_MAX}
            placeholder="Stage name"
            className={inputClass}
          />
        </label>
        <div className="col-start-2 min-w-0 sm:col-start-auto">
          {isNew ? (
            <Controller
              control={control}
              name={`stages.${index}.stageKey`}
              render={({ field }) => (
                <Select
                  value={field.value ?? SAME_AS_BEFORE}
                  onValueChange={(v) => field.onChange(v === SAME_AS_BEFORE ? null : v)}
                >
                  <SelectTrigger className={inputClass} aria-label={`Stage ${stageNumber} key`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={SAME_AS_BEFORE}>Same as the stage before</SelectItem>
                    {keyOptions.map((key) => (
                      <SelectItem key={key} value={key}>
                        {STAGE_KEY_LABELS[key]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          ) : (
            <span className="flex min-h-10 items-center text-xs text-label-secondary">
              Key ·{" "}
              {fixedKey && fixedKey in STAGE_KEY_LABELS
                ? STAGE_KEY_LABELS[fixedKey as StageKey]
                : fixedKey}
            </span>
          )}
        </div>
        <div className="col-start-2 sm:col-start-auto">
          <RowActions
            what={`stage ${stageNumber}`}
            index={index}
            count={count}
            onMove={onMove}
            onRemove={onRemove}
          />
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:pl-9">
        {tasks.fields.length ? (
          <ul className="flex flex-col gap-2">
            {tasks.fields.map((task, taskIndex) => (
              <li
                key={task.id}
                className="flex flex-col gap-2 rounded-lg border border-line bg-surface px-3 py-2.5"
              >
                <div className="grid grid-cols-1 items-center gap-2 sm:grid-cols-[minmax(0,1fr)_160px_auto_auto]">
                  <label className="min-w-0">
                    <span className="sr-only">Task title</span>
                    <Input
                      {...register(`stages.${index}.tasks.${taskIndex}.title`)}
                      maxLength={TASK_TITLE_MAX}
                      placeholder="Task title"
                      className={inputClass}
                    />
                  </label>
                  <Controller
                    control={control}
                    name={`stages.${index}.tasks.${taskIndex}.kind`}
                    render={({ field }) => (
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger className={inputClass} aria-label="Task kind">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {TASK_KINDS.map((k) => (
                            <SelectItem key={k} value={k}>
                              {TASK_KIND_LABELS[k]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  />
                  <Controller
                    control={control}
                    name={`stages.${index}.tasks.${taskIndex}.optional`}
                    render={({ field }) => (
                      <label className="flex min-h-10 items-center gap-2 text-label-secondary">
                        <Checkbox
                          checked={field.value}
                          onCheckedChange={(checked) => field.onChange(checked === true)}
                        />
                        Optional
                      </label>
                    )}
                  />
                  <RowActions
                    what="task"
                    index={taskIndex}
                    count={tasks.fields.length}
                    onMove={(to) => tasks.move(taskIndex, to)}
                    onRemove={() => tasks.remove(taskIndex)}
                  />
                </div>
                <label>
                  <span className="sr-only">Task text</span>
                  <Textarea
                    {...register(`stages.${index}.tasks.${taskIndex}.text`)}
                    rows={2}
                    placeholder="What to do (optional)"
                    className={cn(inputClass, "min-h-16")}
                  />
                </label>
              </li>
            ))}
          </ul>
        ) : null}
        <div>
          <Button
            type="button"
            variant="link"
            className="h-9 px-0"
            onClick={() => tasks.append(emptyTask())}
          >
            <IconPlus className="size-4" aria-hidden />
            Add a task
          </Button>
        </div>
      </div>
    </li>
  );
}
