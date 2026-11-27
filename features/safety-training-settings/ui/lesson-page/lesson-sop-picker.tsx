"use client";

import { useMemo, useState } from "react";

import { sopVersionLabel, useSopVersionsQuery, useSopsListQuery } from "@/entities/sop";
import type { TrainingLessonSopFormValues } from "@/shared/schemas";
import { Button } from "@/shared/ui/components/button";
import { ComboboxSelector } from "@/shared/ui/components/combobox-selector";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { IconTrash01 } from "@/shared/ui/icons";

import { lessonSopLabel } from "../../model/lessons";

/** The library's published SOPs only: a lesson's material is a published version. */
const PUBLISHED_FILTER = JSON.stringify({ status: { $eq: "published" } });

/**
 * A language version's SOP material (`sop_version_uuid`, handoff 22 "A lesson
 * whose material is an SOP"): pick one of the organization's published SOPs,
 * then one of its versions (the one in effect first). Passing the lesson then
 * also records the driver's acknowledgment of that version. Shows
 * "{title} v{n}" once picked; read-only while the lesson is locked.
 */
export function LessonSopPicker({
  value,
  onChange,
  locked,
}: {
  value: TrainingLessonSopFormValues | null | undefined;
  onChange: (next: TrainingLessonSopFormValues | null) => void;
  locked: boolean;
}) {
  const [sopUuid, setSopUuid] = useState<string | null>(value?.sopUuid || null);
  const list = useSopsListQuery({ filters: PUBLISHED_FILTER });
  const versions = useSopVersionsQuery(sopUuid, Boolean(sopUuid) && !locked);

  const sopOptions = useMemo(() => {
    const rows = list.rows.map((sop) => ({ value: sop.uuid, label: sop.title }));
    // The picked SOP stays nameable before its page of the list is read.
    if (value?.sopUuid && !rows.some((row) => row.value === value.sopUuid)) {
      rows.unshift({ value: value.sopUuid, label: value.title });
    }
    return rows;
  }, [list.rows, value]);

  const pickedTitle =
    sopOptions.find((option) => option.value === sopUuid)?.label ?? value?.title ?? "SOP";

  if (locked) {
    return value ? (
      <p className="text-sm font-medium text-label">{lessonSopLabel(value)}</p>
    ) : (
      <p className="text-sm text-label-tertiary">No SOP.</p>
    );
  }

  const versionRows = versions.data ?? [];

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <ComboboxSelector
          value={sopUuid}
          onChange={(next) => {
            setSopUuid(next);
            if (!next) onChange(null);
          }}
          options={sopOptions}
          placeholder="Pick a published SOP"
          searchPlaceholder="Search SOPs…"
          emptyMessage={list.isError ? "Couldn't load the SOP library." : "No published SOP."}
          enableLocalFilter
          onLoadMore={() => void list.fetchNextPage()}
          hasMore={Boolean(list.hasNextPage)}
          isLoading={list.isLoading || list.isFetchingNextPage}
          className="h-9 min-w-0 flex-1"
        />
        {sopUuid ? (
          <Select
            value={value?.sopUuid === sopUuid ? value.versionUuid : ""}
            onValueChange={(versionUuid) => {
              const version = versionRows.find((row) => row.uuid === versionUuid);
              if (!version) return;
              onChange({
                sopUuid,
                title: pickedTitle,
                version: version.number,
                versionUuid: version.uuid,
              });
            }}
            disabled={versions.isLoading}
          >
            <SelectTrigger
              className="h-9 w-full rounded-[10px] border-line shadow-none sm:w-44"
              aria-label="SOP version"
            >
              <SelectValue placeholder={versions.isLoading ? "Loading…" : "Pick the version"}>
                {value?.sopUuid === sopUuid && value.version != null
                  ? `v${value.version}`
                  : undefined}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              {versionRows.map((version) => (
                <SelectItem key={version.uuid} value={version.uuid}>
                  {sopVersionLabel(version)}
                  {version.in_effect ? "" : " (upcoming)"}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        ) : null}
        {value ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8 shrink-0 text-label-secondary"
            aria-label="Take the SOP off this version"
            onClick={() => {
              setSopUuid(null);
              onChange(null);
            }}
          >
            <IconTrash01 className="size-4" />
          </Button>
        ) : null}
      </div>
      {value ? (
        <p className="text-xs text-label-secondary">
          {lessonSopLabel(value)}: passing the lesson also acknowledges this version.
        </p>
      ) : sopUuid ? (
        <p className="text-xs text-label-secondary">Pick the version the lesson teaches.</p>
      ) : null}
      {versions.isError ? (
        <p className="text-xs text-accent-red">Couldn&apos;t load the SOP&apos;s versions.</p>
      ) : null}
    </div>
  );
}
