"use client";

import { useId, type CSSProperties } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

import type { OrientationTopicSetting } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { Switch } from "@/shared/ui/components/switch";
import { IconDotsVertical, IconDotsVertical2, IconEdit02, IconTrash01 } from "@/shared/ui/icons";

import { endorsementLine } from "../../../lib/orientation-topics";

type TopicRowProps = {
  topic: OrientationTopicSetting;
  /** `hiring_settings:update` — grip, switch and menu shown. */
  canEdit: boolean;
  /** A topic change or a page Save is in flight. */
  disabled: boolean;
  /** The list has somewhere to move this topic (more than one topic). */
  movable: boolean;
  /** The last topic can't be removed ("Keep at least one orientation topic."). */
  removable: boolean;
  onRequiredChange: (topic: OrientationTopicSetting, required: boolean) => void;
  onEdit: (topic: OrientationTopicSetting) => void;
  onRemove: (topic: OrientationTopicSetting) => void;
};

/**
 * One orientation topic: grip (reorder by pointer or keyboard), label over its
 * endorsement line, the Required switch and an Edit / Remove menu. Every control
 * saves immediately (not part of the page form).
 */
export function TopicRow({
  topic,
  canEdit,
  disabled,
  movable,
  removable,
  onRequiredChange,
  onEdit,
  onRemove,
}: TopicRowProps) {
  const switchId = useId();
  const required = topic.required ?? true;
  const endorsements = endorsementLine(topic.requires_endorsement);
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: topic.key, disabled: !canEdit || !movable || disabled });

  const style: CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
    zIndex: isDragging ? 10 : undefined,
  };

  return (
    <li
      ref={setNodeRef}
      style={style}
      className={cn(
        "relative flex items-center justify-between gap-4 bg-surface px-3 py-2.5",
        isDragging && "shadow-lg",
      )}
    >
      <div className="flex min-w-0 items-center gap-2">
        {canEdit ? (
          <button
            type="button"
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            disabled={!movable || disabled}
            aria-label={`Move ${topic.label}`}
            className={cn(
              "flex size-8 shrink-0 items-center justify-center rounded-lg text-label-tertiary outline-none focus-visible:ring-2 focus-visible:ring-ring",
              movable && !disabled
                ? "cursor-grab touch-none hover:text-label active:cursor-grabbing"
                : "cursor-not-allowed opacity-50",
            )}
          >
            <IconDotsVertical2 aria-hidden className="size-4" />
          </button>
        ) : null}
        <div className="flex min-w-0 flex-col gap-0.5">
          <label htmlFor={switchId} className="text-sm leading-5 font-medium text-label">
            {topic.label}
          </label>
          <p className="text-xs leading-[18px] text-label-secondary">
            {endorsements ? `Only for drivers with ${endorsements}` : "Every driver"}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        <span className="text-xs leading-[18px] font-medium text-label-secondary">
          {required ? "Required" : "Optional"}
        </span>
        <Switch
          id={switchId}
          size="lg"
          checked={required}
          disabled={!canEdit || disabled}
          aria-label={`${topic.label} is required`}
          onCheckedChange={(next) => onRequiredChange(topic, next)}
        />
        {canEdit ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                aria-label={`Actions for ${topic.label}`}
                disabled={disabled}
                className="size-[30px] shrink-0 cursor-pointer rounded-full border border-line bg-surface-secondary p-0 text-label hover:text-primary [&_svg]:size-4"
              >
                <IconDotsVertical aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-40">
              <DropdownMenuItem onSelect={() => onEdit(topic)}>
                <IconEdit02 className="size-4" aria-hidden />
                Edit
              </DropdownMenuItem>
              <DropdownMenuItem
                variant="destructive"
                disabled={!removable}
                onSelect={() => onRemove(topic)}
              >
                <IconTrash01 className="size-4" aria-hidden />
                {removable ? "Remove" : "Keep at least one topic"}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ) : null}
      </div>
    </li>
  );
}
