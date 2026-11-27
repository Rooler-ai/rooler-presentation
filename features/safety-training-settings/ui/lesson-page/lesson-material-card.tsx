"use client";

import { useEffect, useState } from "react";
import { useFieldArray, useWatch } from "react-hook-form";

import type { LessonRead } from "@/shared/api/generated/models";
import { TRAINING_LANGUAGE_RE } from "@/shared/schemas";
import { PillTabs } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { IconTranslate01 } from "@/shared/ui/icons";

import {
  COMMON_LESSON_LANGUAGES,
  emptyVariant,
  languageLabel,
  lessonReadiness,
  lessonReadinessHint,
} from "../../model/lessons";
import { useFormContextTyped } from "../lesson-form-context";
import { LessonVariantEditor } from "./lesson-variant-editor";

const OTHER_LANGUAGE = "__other__";

/**
 * The material, one language version at a time: the version tabs with
 * "Add a language" beside them, then the version on screen — its files,
 * links and quiz (`LessonVariantEditor`). The other versions stay in the
 * form; a failed save switches to the one with the problem.
 */
export function LessonMaterialCard({
  lesson,
  locked,
  language,
  onLanguageChange,
}: {
  lesson: LessonRead;
  locked: boolean;
  /** The version on screen; `null` = the first one. */
  language: string | null;
  onLanguageChange: (language: string | null) => void;
}) {
  const form = useFormContextTyped();
  const variants = useFieldArray({ control: form.control, name: "variants" });
  const languages = useWatch({ control: form.control, name: "variants" }).map((v) => v.language);
  const [otherCode, setOtherCode] = useState<string | null>(null);
  // The version being removed: its editor unmounts first, then the list
  // changes. Removing while the editor's own file and link arrays are mounted
  // leaves a ghost version behind (no language, empty lists) that fails the
  // schema and shows nowhere.
  const [removing, setRemoving] = useState<string | null>(null);

  const active =
    removing === null && language && languages.includes(language)
      ? language
      : (languages.find((code) => code !== removing) ?? null);
  const activeIndex = active ? languages.indexOf(active) : -1;
  const available = COMMON_LESSON_LANGUAGES.filter((code) => !languages.includes(code));
  const readiness = lessonReadiness(lesson);

  const addLanguage = (code: string) => {
    variants.append(emptyVariant(code), { shouldFocus: false });
    onLanguageChange(code);
  };

  const removeActive = () => {
    if (active) setRemoving(active);
  };

  useEffect(() => {
    if (removing === null) return;
    const rest = form.getValues("variants").filter((variant) => variant.language !== removing);
    form.setValue("variants", rest, { shouldDirty: true });
    onLanguageChange(rest[0]?.language ?? null);
    setRemoving(null);
  }, [removing, form, onLanguageChange]);

  const otherValid =
    otherCode !== null &&
    TRAINING_LANGUAGE_RE.test(otherCode.trim()) &&
    !languages.includes(otherCode.trim());

  return (
    <section
      className="flex flex-1 flex-col gap-4 bg-surface p-4 pb-20"
      aria-labelledby="lesson-material"
    >
      <header className="flex flex-col gap-0.5">
        <h2 id="lesson-material" className="text-base font-semibold text-label">
          Material
        </h2>
        <p className="text-sm text-label-secondary">
          {readiness === "needs_material"
            ? lessonReadinessHint(readiness)
            : "What drivers get in the app, one version per language. A driver sees their own language, else English, else the first version with material."}
        </p>
      </header>

      <div className="flex flex-wrap items-center gap-2">
        {languages.length > 0 && active ? (
          <PillTabs
            items={languages.map((code) => ({ value: code, label: languageLabel(code) }))}
            value={active}
            onChange={(code) => onLanguageChange(code)}
            ariaLabel="Language versions"
          />
        ) : null}
        {!locked ? (
          <Select
            value=""
            onValueChange={(code) => {
              if (code === OTHER_LANGUAGE) setOtherCode("");
              else addLanguage(code);
            }}
          >
            <SelectTrigger
              className="h-9 w-44 rounded-[10px] border-line bg-surface shadow-none"
              aria-label="Add a language"
            >
              <SelectValue placeholder="Add a language" />
            </SelectTrigger>
            <SelectContent>
              {available.map((code) => (
                <SelectItem key={code} value={code}>
                  {languageLabel(code)}
                </SelectItem>
              ))}
              <SelectItem value={OTHER_LANGUAGE}>Other language…</SelectItem>
            </SelectContent>
          </Select>
        ) : null}
      </div>

      {otherCode !== null && !locked ? (
        <div className="flex flex-wrap items-center gap-2">
          <Input
            autoFocus
            value={otherCode}
            onChange={(event) => setOtherCode(event.target.value)}
            placeholder="Language code, like pt-BR"
            aria-label="Language code"
            className="h-9 w-56"
          />
          <Button
            type="button"
            className="h-9 rounded-[10px] px-3"
            disabled={!otherValid}
            onClick={() => {
              addLanguage(otherCode.trim());
              setOtherCode(null);
            }}
          >
            Add
          </Button>
          <Button
            type="button"
            variant="ghost"
            className="h-9 px-3"
            onClick={() => setOtherCode(null)}
          >
            Cancel
          </Button>
          {otherCode.trim() && !otherValid ? (
            <span className="text-xs text-accent-red">
              {languages.includes(otherCode.trim())
                ? "This language is already here."
                : "Use a code like en or pt-BR."}
            </span>
          ) : null}
        </div>
      ) : null}

      {activeIndex < 0 || removing !== null ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line px-6 py-12 text-center">
          <IconTranslate01 className="size-6 text-label-tertiary" aria-hidden />
          <p className="text-sm font-medium text-label">No language version yet</p>
          <p className="max-w-sm text-sm text-label-secondary">
            {locked
              ? "Nothing has been added to this lesson."
              : "Add a language, then upload the slides or a PDF, add links and write the quiz."}
          </p>
        </div>
      ) : (
        <LessonVariantEditor
          key={variants.fields[activeIndex]?.id ?? active}
          index={activeIndex}
          lessonUuid={lesson.uuid}
          locked={locked}
          onRemove={removeActive}
        />
      )}
    </section>
  );
}
