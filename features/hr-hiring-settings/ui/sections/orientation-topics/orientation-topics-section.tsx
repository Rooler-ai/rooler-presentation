"use client";

import { useCallback, useMemo, useState } from "react";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { restrictToParentElement, restrictToVerticalAxis } from "@dnd-kit/modifiers";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";

import type { OrientationTopicSetting } from "@/shared/api/generated/models";
import { ConfirmDialog, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { IconPlus } from "@/shared/ui/icons";
import { SettingsSection } from "@/shared/ui/settings-page";

import {
  useDeleteOrientationTopicMutation,
  useUpdateOrientationTopicMutation,
} from "../../../hooks/use-orientation-topics";
import { sortTopics } from "../../../lib/orientation-topics";
import { POSITION_TYPE_OPTIONS } from "../../../model/constants";
import { useHiringSettingsPage } from "../../page-context";
import { TopicDialog } from "./topic-dialog";
import { TopicRow } from "./topic-row";

/**
 * Orientation topics of this position type's pipeline (guides 08 / 11): what the
 * instructor covers at orientation. Not part of the page form — every change
 * (add, edit, Required, reorder, remove) saves immediately as its own settings
 * version, so the section sits outside `FormFieldset` and is gated by
 * `hiring_settings:update` itself; it waits while a page Save is in flight. The
 * page form's `base_version` follows our own topic versions (`adoptSavedVersion`)
 * without touching its unsaved edits; the main Save never sends `orientation_topics`.
 */
export function OrientationTopicsSection() {
  const { settings, positionType, canEdit, isSaving, adoptSavedVersion } = useHiringSettingsPage();
  const saved = useMemo(
    () => sortTopics(settings.orientation_topics),
    [settings.orientation_topics],
  );
  // The dragged order, shown until the save and its refetch settle.
  const [optimistic, setOptimistic] = useState<OrientationTopicSetting[] | null>(null);
  const topics = optimistic ?? saved;
  const ids = useMemo(() => topics.map((topic) => topic.key), [topics]);

  const options = {
    onSaved: (read: { version?: number | null }) => adoptSavedVersion(read.version),
  };
  const update = useUpdateOrientationTopicMutation(positionType, options);
  const remove = useDeleteOrientationTopicMutation(positionType, options);
  const busy = isSaving || update.isPending || remove.isPending;

  const [dialog, setDialog] = useState<{ open: boolean; topic: OrientationTopicSetting | null }>({
    open: false,
    topic: null,
  });
  const [removeTarget, setRemoveTarget] = useState<OrientationTopicSetting | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const { mutate: updateTopic } = update;
  const handleDragEnd = useCallback(
    ({ active, over }: DragEndEvent) => {
      if (!over) return;
      const from = ids.indexOf(String(active.id));
      const to = ids.indexOf(String(over.id));
      if (from < 0 || to < 0 || from === to) return;
      const moved = topics[from];
      if (!moved) return;
      setOptimistic(arrayMove(topics, from, to));
      // The backend takes the topic out and inserts it at `sort_order` (1-based).
      updateTopic(
        { key: moved.key, body: { sort_order: to + 1 } },
        { onSettled: () => setOptimistic(null) },
      );
    },
    [ids, topics, updateTopic],
  );

  const onRequiredChange = (topic: OrientationTopicSetting, required: boolean) =>
    updateTopic({ key: topic.key, body: { required } });

  const onConfirmRemove = () => {
    const target = removeTarget;
    if (!target) return;
    remove.mutate(target.key, {
      onSuccess: () => {
        showSuccessToast(`Removed ${target.label}.`);
        setRemoveTarget(null);
      },
    });
  };

  const positionLabel =
    POSITION_TYPE_OPTIONS.find((option) => option.value === positionType)?.label ?? "this position";

  return (
    <>
      <SettingsSection
        id="hiring-orientation-topics"
        title="Orientation topics"
        description={`What the instructor covers at orientation in the ${positionLabel} pipeline. Changes save right away; cases already in progress keep the topics they started with.`}
        action={
          canEdit ? (
            <Button
              type="button"
              variant="outline"
              className="h-8 gap-1.5 rounded-[10px] px-3"
              disabled={busy}
              onClick={() => setDialog({ open: true, topic: null })}
            >
              <IconPlus className="size-4" aria-hidden />
              Add topic
            </Button>
          ) : null
        }
      >
        {topics.length === 0 ? (
          <p className="px-3 py-2.5 text-sm text-label-secondary">No orientation topics yet.</p>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            modifiers={[restrictToVerticalAxis, restrictToParentElement]}
            onDragEnd={handleDragEnd}
          >
            <SortableContext items={ids} strategy={verticalListSortingStrategy}>
              <ol aria-label="Orientation topics" className="flex flex-col divide-y divide-line">
                {topics.map((topic) => (
                  <TopicRow
                    key={topic.key}
                    topic={topic}
                    canEdit={canEdit}
                    disabled={busy}
                    movable={topics.length > 1}
                    removable={topics.length > 1}
                    onRequiredChange={onRequiredChange}
                    onEdit={(next) => setDialog({ open: true, topic: next })}
                    onRemove={setRemoveTarget}
                  />
                ))}
              </ol>
            </SortableContext>
          </DndContext>
        )}
      </SettingsSection>

      {canEdit ? (
        <TopicDialog
          open={dialog.open}
          topic={dialog.topic}
          positionType={positionType}
          existingKeys={ids}
          onSavedVersion={adoptSavedVersion}
          onOpenChange={(open) => setDialog((current) => ({ ...current, open }))}
        />
      ) : null}

      <ConfirmDialog
        open={removeTarget !== null}
        onOpenChange={(open) => {
          if (!open) setRemoveTarget(null);
        }}
        title={`Remove ${removeTarget?.label ?? "this topic"}?`}
        description="New orientations won't list it. Cases already in progress keep the topics they started with."
        confirmLabel="Remove"
        pendingLabel="Removing…"
        isPending={remove.isPending}
        onConfirm={onConfirmRemove}
      />
    </>
  );
}
