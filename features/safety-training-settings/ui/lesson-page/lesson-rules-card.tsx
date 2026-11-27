"use client";

import type { LessonRead } from "@/shared/api/generated/models";
import { ScopedLink } from "@/shared/ui";
import { IconChevronRight } from "@/shared/ui/icons";

import { lessonRulesHref } from "../../model/lessons";

/**
 * Who assigns this lesson: the rules that point at it, how many are on, and
 * the way to them (the Rules tab filtered to this lesson). The counts are the
 * read's; they move once the rules are saved.
 */
export function LessonRulesCard({ lesson }: { lesson: LessonRead }) {
  const total = lesson.rules ?? 0;
  const on = lesson.active_rules ?? 0;
  const href = lessonRulesHref(lesson.uuid);

  return (
    <section className="flex flex-col gap-2 bg-surface p-4" aria-labelledby="lesson-rules-title">
      <h3 id="lesson-rules-title" className="text-sm font-semibold text-label">
        Rules
      </h3>
      {total === 0 ? (
        <p className="text-sm text-label-secondary">
          No rule assigns this lesson yet. Drivers get it only when a rule that points at it fires.
        </p>
      ) : (
        <p className="text-sm text-label-secondary">
          <span className="font-medium text-label">
            {total === 1 ? "1 rule" : `${total} rules`}
          </span>{" "}
          {total === 1 ? "assigns" : "assign"} this lesson,{" "}
          <span className={on > 0 ? "font-medium text-accent-green" : "font-medium text-label"}>
            {on} on
          </span>
          .
        </p>
      )}
      <ScopedLink
        href={href}
        className="inline-flex items-center gap-0.5 self-start text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        {total === 0 ? "Add a rule" : "Open the rules"}
        <IconChevronRight className="size-4" aria-hidden />
      </ScopedLink>
    </section>
  );
}
