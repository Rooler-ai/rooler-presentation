"use client";

import * as React from "react";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { restrictToVerticalAxis } from "@dnd-kit/modifiers";
import {
  arrayMove,
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { Sheet, SheetClose, SheetContent, SheetTitle } from "@/shared/ui/components/sheet";
import { IconDotsVertical2, IconEye, IconEyeOff, IconReverseLeft } from "@/shared/ui/icons";

import type { NavMainGroup } from "../model/nav-types";
import { EMPTY_MENU_SETTINGS, type MenuSettings } from "../model/use-menu-settings";

type DraftItem = {
  /** The app-relative route the hide is stored under — the item's `url`. */
  key: string;
  title: string;
  hidden: boolean;
};

type DraftGroup = {
  title: string;
  hidden: boolean;
  items: DraftItem[];
};

const buildDraft = (groups: NavMainGroup[], settings: MenuSettings): DraftGroup[] => {
  const orderIndex = new Map(settings.groupOrder.map((title, index) => [title, index]));
  const hiddenGroups = new Set(settings.hiddenGroups);
  const hiddenItems = new Set(settings.hiddenItems);

  return groups
    .map((group, defaultIndex) => ({ group, defaultIndex }))
    .sort((a, b) => {
      const ai = orderIndex.get(a.group.title) ?? Number.MAX_SAFE_INTEGER;
      const bi = orderIndex.get(b.group.title) ?? Number.MAX_SAFE_INTEGER;
      return ai !== bi ? ai - bi : a.defaultIndex - b.defaultIndex;
    })
    .map(({ group }) => ({
      title: group.title,
      hidden: hiddenGroups.has(group.title),
      // A single-destination group is managed by its header eye alone (Figma
      // 3507:58416) — force the item flag off so a stale per-item hide from an
      // earlier multi-item state can't strand the group invisible.
      items: group.items.map((item) => ({
        key: item.url,
        title: item.title,
        hidden: group.items.length > 1 && hiddenItems.has(item.url),
      })),
    }));
};

/**
 * Folds the draft back into `MenuSettings`, preserving stored entries for
 * groups/items the current user can't see (RBAC-filtered out of the draft) so
 * saving under one role doesn't wipe preferences that belong to another.
 */
const draftToSettings = (draft: DraftGroup[], previous: MenuSettings): MenuSettings => {
  const draftGroupTitles = new Set(draft.map((group) => group.title));
  const draftItemKeys = new Set(draft.flatMap((group) => group.items.map((item) => item.key)));

  return {
    groupOrder: [
      ...draft.map((group) => group.title),
      ...previous.groupOrder.filter((title) => !draftGroupTitles.has(title)),
    ],
    hiddenGroups: [
      ...draft.filter((group) => group.hidden).map((group) => group.title),
      ...previous.hiddenGroups.filter((title) => !draftGroupTitles.has(title)),
    ],
    hiddenItems: [
      ...draft.flatMap((group) => group.items.flatMap((item) => (item.hidden ? [item.key] : []))),
      ...previous.hiddenItems.filter((key) => !draftItemKeys.has(key)),
    ],
  };
};

/**
 * True when the draft already matches the untouched nav — default order, nothing
 * hidden — so Reset has nothing to undo and renders disabled. `groups` arrives in
 * default order, which makes its titles the reference sequence.
 */
const isDraftDefault = (draft: DraftGroup[], groups: NavMainGroup[]): boolean =>
  draft.length === groups.length &&
  draft.every(
    (group, index) =>
      group.title === groups[index]?.title &&
      !group.hidden &&
      group.items.every((item) => !item.hidden),
  );

const EyeToggle = ({
  hidden,
  onToggle,
  disabled,
  label,
}: {
  hidden: boolean;
  onToggle: () => void;
  disabled?: boolean;
  label: string;
}) => (
  <button
    type="button"
    onClick={onToggle}
    disabled={disabled}
    aria-label={hidden ? `Show ${label}` : `Hide ${label}`}
    aria-pressed={!hidden}
    className="shrink-0 rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none"
  >
    {hidden ? (
      <IconEyeOff className="size-5 text-label-tertiary" />
    ) : (
      <IconEye className="size-5 text-primary" />
    )}
  </button>
);

/** One draggable section card (Figma 3507:58344; hidden variant 3507:58623). */
const SortableGroupCard = ({
  group,
  onToggleGroup,
  onToggleItem,
}: {
  group: DraftGroup;
  onToggleGroup: () => void;
  onToggleItem: (key: string) => void;
}) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: group.title,
  });

  // A group with one destination renders as a bare header card — the sidebar
  // shows it as a single row, so there is nothing to manage inside.
  const showItems = group.items.length > 1;

  // Translate, not Transform: sortable adds a scaleY when hovering over cards
  // of a different height, which reads as the dragged card squashing/stretching.
  const style: React.CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
    zIndex: isDragging ? 10 : undefined,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="shrink-0 overflow-hidden rounded-[14px] border border-line bg-surface"
    >
      <div
        className={cn(
          "flex h-10 items-center gap-3 bg-surface-card pr-3",
          showItems && "border-b border-line",
        )}
      >
        <button
          type="button"
          aria-label={`Reorder ${group.title}`}
          {...attributes}
          {...listeners}
          className="flex size-10 shrink-0 cursor-grab touch-none items-center justify-center bg-surface-tertiary text-label outline-none focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing"
        >
          <IconDotsVertical2 className="size-4" />
        </button>
        <span
          className={cn(
            "min-w-0 flex-1 truncate text-sm font-medium",
            group.hidden ? "text-label-tertiary" : "text-label",
          )}
        >
          {group.title}
        </span>
        <EyeToggle hidden={group.hidden} onToggle={onToggleGroup} label={group.title} />
      </div>

      {showItems && (
        <div className="flex flex-col gap-2 px-3 py-2">
          {group.items.map((item) => {
            const shownAsHidden = group.hidden || item.hidden;
            return (
              <div key={item.key} className="flex items-center justify-between gap-2">
                <span
                  className={cn(
                    "min-w-0 truncate text-sm font-medium",
                    shownAsHidden ? "text-label-tertiary" : "text-label-secondary",
                  )}
                >
                  {item.title}
                </span>
                <EyeToggle
                  hidden={shownAsHidden}
                  onToggle={() => onToggleItem(item.key)}
                  disabled={group.hidden}
                  label={item.title}
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export type MenuSettingsDrawerProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** RBAC-filtered nav in its default order (user prefs NOT applied). */
  groups: NavMainGroup[];
  settings: MenuSettings;
  onSave: (next: MenuSettings) => void;
};

/**
 * Menu settings drawer (Figma 3507:53978): reorder nav sections by dragging
 * their cards, hide/show whole sections or single pages with the eye toggles.
 * Edits stay local until Submit; Cancel/Close discards them.
 */
export const MenuSettingsDrawer = ({
  open,
  onOpenChange,
  groups,
  settings,
  onSave,
}: MenuSettingsDrawerProps) => {
  const [draft, setDraft] = React.useState<DraftGroup[]>([]);

  React.useEffect(() => {
    if (open) setDraft(buildDraft(groups, settings));
  }, [open, groups, settings]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  );

  const handleDragEnd = React.useCallback((event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    setDraft((prev) => {
      const oldIndex = prev.findIndex((group) => group.title === active.id);
      const newIndex = prev.findIndex((group) => group.title === over.id);
      if (oldIndex === -1 || newIndex === -1) return prev;
      return arrayMove(prev, oldIndex, newIndex);
    });
  }, []);

  const toggleGroup = (title: string) =>
    setDraft((prev) =>
      prev.map((group) => (group.title === title ? { ...group, hidden: !group.hidden } : group)),
    );

  const toggleItem = (title: string, key: string) =>
    setDraft((prev) =>
      prev.map((group) =>
        group.title === title
          ? {
              ...group,
              items: group.items.map((item) =>
                item.key === key ? { ...item, hidden: !item.hidden } : item,
              ),
            }
          : group,
      ),
    );

  // Reset (Figma 3507:58595) wipes every customization — default order, nothing
  // hidden. It edits the draft like any other control, so Cancel still backs out
  // of it and nothing is stored until Submit.
  const handleReset = () => setDraft(buildDraft(groups, EMPTY_MENU_SETTINGS));

  const resetDisabled = React.useMemo(() => isDraftDefault(draft, groups), [draft, groups]);

  const handleSubmit = () => {
    onSave(draftToSettings(draft, settings));
    onOpenChange(false);
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        showCloseButton={false}
        sheetAccessibleTitle={false}
        className="flex w-[440px] flex-col gap-0 p-0 sm:max-w-[440px]"
      >
        {/* 54px title bar — red text "Close", as on the detail drawers. */}
        <div className="flex shrink-0 items-center justify-between border-b border-line px-4 py-[11px]">
          <SheetTitle className="text-xl/8 font-medium text-label">Menu settings</SheetTitle>
          <SheetClose className="text-sm font-medium text-destructive hover:opacity-80">
            Close
          </SheetClose>
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            modifiers={[restrictToVerticalAxis]}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={draft.map((group) => group.title)}
              strategy={verticalListSortingStrategy}
            >
              {draft.map((group) => (
                <SortableGroupCard
                  key={group.title}
                  group={group}
                  onToggleGroup={() => toggleGroup(group.title)}
                  onToggleItem={(key) => toggleItem(group.title, key)}
                />
              ))}
            </SortableContext>
          </DndContext>
        </div>

        <div className="flex shrink-0 items-center justify-between border-t border-line px-4 py-3">
          <Button
            type="button"
            variant="outline"
            className="w-[100px] text-primary"
            disabled={resetDisabled}
            onClick={handleReset}
          >
            <IconReverseLeft />
            Reset
          </Button>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              className="w-[100px]"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="button" className="w-[100px]" onClick={handleSubmit}>
              Submit
            </Button>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  );
};
