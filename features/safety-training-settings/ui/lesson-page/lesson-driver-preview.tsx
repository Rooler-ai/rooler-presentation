"use client";

import { useWatch } from "react-hook-form";

import { IconCheckCircle, IconFile05, IconLink03, IconPhone, IconPlay } from "@/shared/ui/icons";

import { languageLabel } from "../../model/lessons";
import { useFormContextTyped } from "../lesson-form-context";

/**
 * The lesson as the driver's app lays it out, live from the form: the
 * material of the version on screen (the app's own fallback — the driver's
 * language, else English, else the first with material), the quiz line and
 * the signed acknowledgment every pass ends with. The office never sees the
 * app; this is what "has material" comes to on a phone.
 */
export function LessonDriverPreview({ language }: { language: string | null }) {
  const form = useFormContextTyped();
  const title = useWatch({ control: form.control, name: "title" });
  const minutes = useWatch({ control: form.control, name: "minutes" });
  const passMark = useWatch({ control: form.control, name: "passMark" });
  // A version mid-removal can be a shell without a language for a render: skipped.
  const variants = useWatch({ control: form.control, name: "variants" }).filter(
    (v) => typeof v.language === "string" && v.language.length > 0,
  );

  const variant =
    (language ? variants.find((v) => v.language === language) : undefined) ??
    variants.find((v) => v.language === "en") ??
    variants[0];
  const files = variant?.files ?? [];
  const links = variant?.links ?? [];
  const quiz = variant?.quiz;
  const shownTitle = title.trim() || "Untitled lesson";
  const meta = [minutes ? `About ${minutes} min` : null, `Pass mark ${passMark}%`]
    .filter(Boolean)
    .join(" · ");
  const quizLine =
    !quiz || quiz.kind === "none"
      ? "No quiz. Read, then sign."
      : quiz.kind === "external"
        ? "Opens the quiz link. Your coach enters the score."
        : quiz.questions.length === 0
          ? "Quiz: no questions yet."
          : `Quiz: ${quiz.questions.length} ${quiz.questions.length === 1 ? "question" : "questions"}, two tries.`;

  return (
    <section
      className="flex flex-1 flex-col gap-3 bg-surface p-4 pb-20"
      aria-labelledby="driver-view-title"
    >
      <div className="flex items-center gap-2">
        <IconPhone className="size-4 text-label-secondary" aria-hidden />
        <h3 id="driver-view-title" className="text-sm font-semibold text-label">
          Driver&apos;s view
        </h3>
      </div>

      <div className="mx-auto w-full max-w-[272px] rounded-[28px] border border-line bg-surface-secondary p-2.5">
        <div className="flex flex-col gap-3 rounded-[20px] border border-line bg-surface p-3.5">
          <div className="flex flex-col gap-0.5">
            <p className="text-[10px] font-medium tracking-wide text-label-tertiary uppercase">
              Lesson
            </p>
            <p className="text-sm/5 font-semibold text-label">{shownTitle}</p>
            <p className="text-[11px]/4 text-label-secondary">{meta}</p>
          </div>

          <div className="flex flex-col gap-1.5">
            <p className="text-[10px] font-medium tracking-wide text-label-tertiary uppercase">
              Read
            </p>
            {files.length === 0 && links.length === 0 ? (
              <p className="rounded-lg border border-dashed border-line px-2.5 py-2 text-[11px]/4 text-label-tertiary">
                Nothing to read yet.
              </p>
            ) : (
              <ul className="flex flex-col divide-y divide-line rounded-lg border border-line">
                {files.map((file) => {
                  const Icon = file.contentType?.startsWith("video/") ? IconPlay : IconFile05;
                  return (
                    <li key={file.uuid} className="flex items-center gap-2 px-2.5 py-1.5">
                      <Icon className="size-3.5 shrink-0 text-label-tertiary" aria-hidden />
                      <span className="truncate text-[11px]/4 font-medium text-label">
                        {file.name}
                      </span>
                    </li>
                  );
                })}
                {links.map((link, index) => (
                  <li key={index} className="flex items-center gap-2 px-2.5 py-1.5">
                    <IconLink03 className="size-3.5 shrink-0 text-label-tertiary" aria-hidden />
                    <span className="truncate text-[11px]/4 font-medium text-primary">
                      {link.label.trim() || link.url.trim() || "Link"}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex items-start gap-2 rounded-lg bg-surface-secondary px-2.5 py-2">
            <IconCheckCircle
              className="mt-0.5 size-3.5 shrink-0 text-label-secondary"
              aria-hidden
            />
            <p className="text-[11px]/4 text-label-secondary">{quizLine}</p>
          </div>

          <div className="flex flex-col gap-2 rounded-lg border border-line p-2.5">
            <p className="text-[11px]/4 text-label">
              I completed the lesson &ldquo;{shownTitle}&rdquo; and understand it.
            </p>
            <div
              className="flex h-8 items-center rounded-md border border-line px-2 text-[11px] text-label-quaternary"
              aria-hidden
            >
              Full name
            </div>
            <div
              className="h-8 rounded-md bg-primary text-center text-[11px]/8 font-medium text-primary-foreground opacity-60"
              aria-hidden
            >
              Done
            </div>
          </div>
        </div>
      </div>

      <p className="text-xs text-label-tertiary">
        {variant
          ? `What a driver whose app is in ${languageLabel(variant.language)} sees.`
          : "Add a language version to see the lesson as a driver does."}
      </p>
    </section>
  );
}
