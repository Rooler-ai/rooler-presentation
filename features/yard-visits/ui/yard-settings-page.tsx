"use client";

import { useState } from "react";

import type {
  ChecklistItem,
  ChecklistItemKind,
  PurposeChecklist,
  YardSettingsRead,
} from "@/shared/api/generated/models";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { useSingleCompanyId } from "@/shared/tenancy";
import { ConfirmDialog, ScopedLink } from "@/shared/ui";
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
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { IconChevronDown, IconPlus, IconTrash01 } from "@/shared/ui/icons";
import { SettingsPageHeader, SettingsSaveBar, SettingsSection } from "@/shared/ui/settings-page";

import { useSaveYardChecklists, useYardSettings } from "../hooks/use-yard-visits";
import {
  addChecklistItem,
  changedChecklistsPayload,
  changedPurposes,
  checklistKeyFromLabel,
  draftFromChecklists,
  moveChecklistItem,
  removeChecklistItem,
  updateChecklistItem,
} from "../model/checklist-editor";
import { isDamageItem } from "../model/arrive";

const KIND_OPTIONS: ReadonlyArray<{ value: ChecklistItemKind; label: string }> = [
  { value: "check", label: "Yes / no" },
  { value: "number", label: "Number" },
  { value: "text", label: "Text" },
  { value: "photos", label: "Photos" },
];

/**
 * Administration › Fleet › Yard checklists: the company's parking sites
 * (read-only, edited under Sites) and the check-in list of each purpose. Read
 * with `yard_visit:read`, write with `yard_visit:manage`.
 */
export function YardSettingsPage() {
  const companyUuid = useSingleCompanyId();
  const query = useYardSettings(companyUuid);
  const canEdit = useCan(PERMISSIONS.YARD_VISIT_MANAGE);

  return (
    <div className="flex min-h-full flex-col gap-3 px-4 pt-4">
      <SettingsPageHeader
        title="Yard checklists"
        description="Set what is checked when a driver comes to a yard, for each purpose of a visit."
      />
      {query.isPending ? (
        <Skeleton className="h-48 rounded-2xl" aria-busy />
      ) : query.isError || !query.data ? (
        <CompactErrorFallback
          message="Couldn't load the yard settings."
          onRetry={() => void query.refetch()}
        />
      ) : (
        <YardSettingsBody key={query.data.company.uuid} settings={query.data} canEdit={canEdit} />
      )}
    </div>
  );
}

function YardSettingsBody({ settings, canEdit }: { settings: YardSettingsRead; canEdit: boolean }) {
  const [checklists, setChecklists] = useState(settings.checklists);
  const [baseline, setBaseline] = useState(() => draftFromChecklists(settings.checklists));
  const [draft, setDraft] = useState(() => draftFromChecklists(settings.checklists));
  const [resetTarget, setResetTarget] = useState<PurposeChecklist | null>(null);
  const save = useSaveYardChecklists();

  const dirty = changedPurposes(baseline, draft).length > 0;
  const setItems = (purpose: string, items: ChecklistItem[]) =>
    setDraft((current) => ({ ...current, [purpose]: items }));

  const handleSave = () =>
    save.mutate(changedChecklistsPayload(baseline, draft), {
      onSuccess: (saved) => {
        const next = draftFromChecklists(saved.checklists);
        setChecklists(saved.checklists);
        setBaseline(next);
        setDraft(next);
      },
    });

  const handleReset = () => {
    if (!resetTarget) return;
    const purpose = resetTarget.purpose;
    save.mutate(
      { [purpose]: null },
      {
        onSuccess: (saved) => {
          // Only this purpose: unsaved edits to the others stay.
          const fresh = draftFromChecklists(saved.checklists);
          setChecklists(saved.checklists);
          setBaseline(fresh);
          setDraft((current) => ({ ...current, [purpose]: fresh[purpose] ?? [] }));
          setResetTarget(null);
        },
      },
    );
  };

  return (
    <>
      <SettingsSection
        title="Yards"
        description="Yards are your sites with the parking role."
        action={
          <Button asChild variant="outline" className="h-9">
            <ScopedLink href="/company-settings/sites">Open Sites</ScopedLink>
          </Button>
        }
      >
        {settings.yards.length === 0 ? (
          <p className="px-4 py-3 text-sm text-label-secondary">
            No yards yet. Add a site with the parking role under Settings › Sites. Until then a
            visit takes a typed location.
          </p>
        ) : (
          settings.yards.map((yard) => (
            <div key={yard.uuid} className="flex flex-col px-4 py-2.5">
              <span className="text-sm font-medium text-label">{yard.name}</span>
              <span className="text-[13px] text-label-secondary">
                {[yard.address, yard.timezone].filter(Boolean).join(" · ") || "No address"}
              </span>
            </div>
          ))
        )}
      </SettingsSection>

      {checklists.map((list) => (
        <SettingsSection
          key={list.purpose}
          title={list.label}
          description={list.custom ? "Your own list" : "Rooler's default list"}
          action={
            canEdit && list.custom ? (
              <Button
                type="button"
                variant="outline"
                className="h-9"
                disabled={save.isPending}
                onClick={() => setResetTarget(list)}
              >
                Reset to default
              </Button>
            ) : undefined
          }
        >
          <ChecklistItems
            items={draft[list.purpose] ?? []}
            canEdit={canEdit}
            disabled={save.isPending}
            onChange={(items) => setItems(list.purpose, items)}
          />
        </SettingsSection>
      ))}

      {canEdit ? (
        <SettingsSaveBar
          isDirty={dirty}
          isSaving={save.isPending}
          onDiscard={() => setDraft(baseline)}
          onSave={handleSave}
        />
      ) : null}

      <ConfirmDialog
        open={resetTarget !== null}
        onOpenChange={(open) => {
          if (!open) setResetTarget(null);
        }}
        title={`Reset ${resetTarget?.label ?? "this list"}?`}
        description="Your own list for this purpose is removed and Rooler's default applies."
        confirmLabel="Reset to default"
        pendingLabel="Resetting…"
        variant="default"
        isPending={save.isPending}
        onConfirm={handleReset}
      />
    </>
  );
}

function ChecklistItems({
  items,
  canEdit,
  disabled,
  onChange,
}: {
  items: ChecklistItem[];
  canEdit: boolean;
  disabled: boolean;
  onChange: (items: ChecklistItem[]) => void;
}) {
  const locked = !canEdit || disabled;
  return (
    <div className="flex flex-col gap-2 p-3">
      {items.length === 0 ? (
        <p className="text-sm text-label-secondary">Nothing to check for this purpose.</p>
      ) : null}
      {items.map((item, index) => (
        <div key={index} className="flex flex-wrap items-center gap-2">
          <Input
            aria-label="Label"
            placeholder="Label"
            className="h-9 min-w-[180px] flex-1"
            value={item.label}
            disabled={locked}
            onChange={(event) =>
              onChange(updateChecklistItem(items, index, { label: event.target.value }))
            }
            onBlur={() => {
              if (!item.key.trim() && item.label.trim()) {
                onChange(
                  updateChecklistItem(items, index, { key: checklistKeyFromLabel(item.label) }),
                );
              }
            }}
          />
          <Input
            aria-label="Key"
            placeholder="key"
            className="h-9 w-[150px]"
            value={item.key}
            disabled={locked}
            onChange={(event) =>
              onChange(updateChecklistItem(items, index, { key: event.target.value }))
            }
          />
          <Select
            value={item.kind ?? "check"}
            disabled={locked}
            onValueChange={(kind) =>
              onChange(updateChecklistItem(items, index, { kind: kind as ChecklistItemKind }))
            }
          >
            <SelectTrigger aria-label="Kind" className="h-9 w-[120px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {KIND_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <label className="flex items-center gap-1.5 text-sm text-label">
            <Checkbox
              checked={Boolean(item.required)}
              disabled={locked}
              onCheckedChange={(checked) =>
                onChange(updateChecklistItem(items, index, { required: checked === true }))
              }
            />
            Required
          </label>
          {item.kind === "photos" ? (
            <label className="flex items-center gap-1.5 text-sm text-label">
              <Checkbox
                checked={isDamageItem(item)}
                disabled={locked || item.key === "damage_photos"}
                onCheckedChange={(checked) =>
                  onChange(updateChecklistItem(items, index, { damage: checked === true }))
                }
              />
              Damage
            </label>
          ) : null}
          {canEdit ? (
            <div className="flex items-center">
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label="Move up"
                disabled={disabled || index === 0}
                onClick={() => onChange(moveChecklistItem(items, index, -1))}
              >
                <IconChevronDown className="size-4 rotate-180" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label="Move down"
                disabled={disabled || index === items.length - 1}
                onClick={() => onChange(moveChecklistItem(items, index, 1))}
              >
                <IconChevronDown className="size-4" />
              </Button>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                aria-label="Remove"
                disabled={disabled}
                onClick={() => onChange(removeChecklistItem(items, index))}
              >
                <IconTrash01 className="size-4" />
              </Button>
            </div>
          ) : null}
        </div>
      ))}
      {canEdit ? (
        <div>
          <Button
            type="button"
            variant="outline"
            className="h-9"
            disabled={disabled}
            onClick={() => onChange(addChecklistItem(items))}
          >
            <IconPlus className="mr-1 size-4" />
            Add item
          </Button>
        </div>
      ) : null}
    </div>
  );
}
