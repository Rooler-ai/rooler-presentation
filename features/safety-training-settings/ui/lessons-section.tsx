"use client";

import { useState } from "react";

import type { LessonRead } from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { HoverPrefetchLink, PillTabs, ScopedLink, useScopedRouter } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import {
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/shared/ui/components/table";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { GridTable, gridTableBodyCellClass, gridTableHeadCellClass } from "@/shared/ui/grid-table";
import { IconChevronRight, IconEdit02, IconEye, IconPlus } from "@/shared/ui/icons";
import { SettingsSection } from "@/shared/ui/settings-page";

import { useTrainingLessons } from "../hooks/use-training-lessons";
import { useTrainingRules } from "../hooks/use-training-rules";
import {
  catalogProgress,
  languageLabel,
  lessonHref,
  lessonRulesHref,
  lessonRulesLabel,
  topicLabel,
  type CatalogProgress,
} from "../model/lessons";
import { AddLessonDialog } from "./add-lesson-dialog";
import { LessonReadinessBadge } from "./lesson-readiness-badge";

type Filter = "all" | "active" | "inactive";

const FILTERS = [
  { value: "all", label: "All" },
  { value: "active", label: "In use" },
  { value: "inactive", label: "Turned off" },
] as const;

const ACTIVE_FOR: Record<Filter, boolean | null> = { all: null, active: true, inactive: false };

const headCell = gridTableHeadCellClass;
const bodyCell = cn(gridTableBodyCellClass, "h-auto py-2.5");

/**
 * The lesson catalog (`GET /settings/safety/training-lessons?active=`; the
 * first call fills in Rooler's starter catalog). The strip over the table says
 * how far the company's training is set up and what to do next; a row opens
 * the lesson's own page; "Add lesson" creates one and goes there to add its
 * material.
 */
export function LessonsSection({ canManage }: { canManage: boolean }) {
  const router = useScopedRouter();
  const [filter, setFilter] = useState<Filter>("all");
  const query = useTrainingLessons(ACTIVE_FOR[filter]);
  const rules = useTrainingRules();
  const [adding, setAdding] = useState(false);

  const open = (lesson: LessonRead) => router.push(lessonHref(lesson.uuid));

  return (
    <>
      <SettingsSection
        id="training-lessons"
        title="Lessons"
        description="Each lesson has one version per language: files, links and a quiz. A rule can assign a lesson only once it has material in at least one language."
        action={
          canManage ? (
            <Button type="button" className="h-8 gap-1.5 px-3" onClick={() => setAdding(true)}>
              <IconPlus className="size-4" />
              Add lesson
            </Button>
          ) : null
        }
        notice={
          query.data && filter === "all" ? (
            <ProgressStrip
              progress={catalogProgress(query.data, rules.data?.rules)}
              rulesLoaded={rules.data !== undefined}
            />
          ) : null
        }
      >
        <div className="flex flex-col gap-3 p-3">
          <PillTabs
            items={FILTERS}
            value={filter}
            onChange={setFilter}
            ariaLabel="Show lessons"
            className="self-start"
          />
          {query.isPending ? (
            <Skeleton className="h-64 rounded-xl" aria-busy />
          ) : query.isError || !query.data ? (
            <CompactErrorFallback
              message="Couldn't load the lessons."
              onRetry={() => void query.refetch()}
            />
          ) : query.data.length === 0 ? (
            <p className="py-6 text-center text-sm text-label-secondary">
              {filter === "inactive" ? "No lesson is turned off." : "No lessons yet."}
            </p>
          ) : (
            <div className="min-w-0">
              <GridTable minWidth="min-w-[920px]">
                <TableHeader className="bg-surface-secondary">
                  <TableRow className="border-line hover:bg-transparent">
                    <TableHead className={cn(headCell, "w-[280px]")}>Lesson</TableHead>
                    <TableHead className={headCell}>Topics</TableHead>
                    <TableHead className={cn(headCell, "w-[190px]")}>Languages</TableHead>
                    <TableHead className={cn(headCell, "w-[110px]")}>Rules</TableHead>
                    <TableHead className={cn(headCell, "w-[150px]")}>Status</TableHead>
                    <TableHead className="h-11 w-14 px-0" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {query.data.map((lesson) => (
                    <LessonRow
                      key={lesson.uuid}
                      lesson={lesson}
                      canManage={canManage}
                      onOpen={() => open(lesson)}
                    />
                  ))}
                </TableBody>
              </GridTable>
            </div>
          )}
        </div>
      </SettingsSection>
      {canManage ? (
        <AddLessonDialog open={adding} onOpenChange={setAdding} onCreated={open} />
      ) : null}
    </>
  );
}

/**
 * The two counts that matter and the next step, over the catalog: lessons
 * with material, rules that are on. Twenty-one starter lessons with no
 * material would otherwise be twenty-one orange warnings and no first move.
 */
function ProgressStrip({
  progress,
  rulesLoaded,
}: {
  progress: CatalogProgress;
  rulesLoaded: boolean;
}) {
  const next =
    progress.lessons === 0
      ? null
      : progress.withMaterial === 0
        ? "Start with a lesson: open one and add its material."
        : progress.rulesOn === 0
          ? "Material is in. Switch on a rule and drivers start getting lessons."
          : "Drivers get a lesson when one of the rules fires.";
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border border-line bg-surface px-3 py-2.5">
      <Stat
        value={`${progress.withMaterial} of ${progress.lessons}`}
        label="lessons have material"
      />
      <Stat
        value={rulesLoaded ? `${progress.rulesOn} of ${progress.rules}` : "…"}
        label="rules on"
      />
      {next ? (
        <p className="text-sm text-label-secondary sm:ml-auto">
          {next}{" "}
          <ScopedLink
            href="/company-settings/training?tab=rules"
            className="inline-flex items-center gap-0.5 font-medium text-primary underline-offset-4 hover:underline"
          >
            Open the rules
            <IconChevronRight className="size-4" aria-hidden />
          </ScopedLink>
        </p>
      ) : null}
    </div>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <p className="flex items-baseline gap-1.5">
      <span className="text-base font-semibold text-label tabular-nums">{value}</span>
      <span className="text-sm text-label-secondary">{label}</span>
    </p>
  );
}

function LessonRow({
  lesson,
  canManage,
  onOpen,
}: {
  lesson: LessonRead;
  canManage: boolean;
  onOpen: () => void;
}) {
  const languages = lesson.languages ?? [];
  const topics = lesson.topic_keys ?? [];
  const rulesCount = lesson.rules ?? 0;
  return (
    <TableRow className="cursor-pointer border-line" onClick={onOpen}>
      <TableCell className={bodyCell}>
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="flex items-center gap-1.5">
            <span className="truncate">{lesson.title}</span>
            {lesson.starter ? (
              <span className="shrink-0 rounded-md bg-surface-secondary px-1.5 py-0.5 text-xs text-label-secondary">
                Starter
              </span>
            ) : null}
          </span>
          {lesson.description ? (
            <span className="truncate text-xs font-normal text-label-tertiary">
              {lesson.description}
            </span>
          ) : null}
        </div>
      </TableCell>
      <TableCell className={bodyCell}>
        {topics.length > 0 ? (
          <span className="flex flex-wrap gap-1">
            {topics.map((topic) => (
              <span
                key={topic}
                className="rounded-md border border-line px-1.5 py-0.5 text-xs font-normal text-label-secondary"
              >
                {topicLabel(topic)}
              </span>
            ))}
          </span>
        ) : (
          <span className="text-label-tertiary">—</span>
        )}
      </TableCell>
      <TableCell className={bodyCell}>
        {languages.length > 0 ? (
          <span className="flex flex-wrap gap-1">
            {languages.map((code) => (
              <span
                key={code}
                className="rounded-md bg-surface-secondary px-1.5 py-0.5 text-xs font-medium text-label"
              >
                {languageLabel(code)}
              </span>
            ))}
          </span>
        ) : (
          <span className="text-label-tertiary">—</span>
        )}
      </TableCell>
      <TableCell className={cn(bodyCell, "text-label-secondary")}>
        {rulesCount > 0 ? (
          <HoverPrefetchLink
            href={lessonRulesHref(lesson.uuid)}
            className="font-medium text-label underline-offset-4 hover:text-primary hover:underline"
            onClick={(event) => event.stopPropagation()}
          >
            {lessonRulesLabel(lesson)}
          </HoverPrefetchLink>
        ) : (
          lessonRulesLabel(lesson)
        )}
      </TableCell>
      <TableCell className={bodyCell}>
        <LessonReadinessBadge lesson={lesson} />
      </TableCell>
      <TableCell className={cn(bodyCell, "px-2 text-right")}>
        <HoverPrefetchLink
          href={lessonHref(lesson.uuid)}
          aria-label={canManage ? "Edit lesson" : "View lesson"}
          className="inline-flex size-8 items-center justify-center rounded-lg text-label-secondary hover:bg-surface-secondary hover:text-label"
          onClick={(event) => event.stopPropagation()}
        >
          {canManage ? <IconEdit02 className="size-4" /> : <IconEye className="size-4" />}
        </HoverPrefetchLink>
      </TableCell>
    </TableRow>
  );
}
