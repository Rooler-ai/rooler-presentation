"use client";

import type { LessonRead } from "@/shared/api/generated/models";
import { OutlineStatusBadge } from "@/shared/ui";

import { LESSON_READINESS_LABELS, lessonReadiness, type LessonReadiness } from "../model/lessons";

const TONE: Record<LessonReadiness, string> = {
  off: "text-label-tertiary",
  needs_material: "text-accent-orange",
  ready: "text-primary",
  assigning: "text-accent-green",
};

/**
 * Where a lesson stands, as one pill (`lessonReadiness`): Turned off ·
 * Needs material · Ready · Assigning. The catalog's Status column and the
 * lesson page's header share it.
 */
export function LessonReadinessBadge({
  lesson,
  wide = false,
}: {
  lesson: Pick<LessonRead, "active" | "has_material" | "active_rules">;
  wide?: boolean;
}) {
  const readiness = lessonReadiness(lesson);
  return (
    <OutlineStatusBadge
      label={LESSON_READINESS_LABELS[readiness]}
      className={TONE[readiness]}
      showCheck={readiness === "assigning"}
      wide={wide}
    />
  );
}
