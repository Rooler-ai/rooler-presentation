"use client";

import { useRef } from "react";
import { Controller, useFieldArray, useWatch } from "react-hook-form";

import { SOP_LIBRARY_ENABLED } from "@/shared/config/feature-flags";
import { useUploadFiles } from "@/shared/hooks";
import { formatBytes, type FileWithPreview } from "@/shared/hooks/use-file-upload";
import { TRAINING_LESSON_FILE_MAX_BYTES } from "@/shared/schemas";
import {
  ReportingBoundary,
  SegmentedControl,
  UploadDropzone,
  showApiErrorToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { Spinner } from "@/shared/ui/components/spinner";
import {
  IconFile05,
  IconLink03,
  IconPlay,
  IconPlus,
  IconTrash01,
  IconUploadCloud01,
} from "@/shared/ui/icons";

import { useUploadTrainingLessonFile } from "../../hooks/use-training-lessons";
import { languageLabel } from "../../model/lessons";
import { useFormContextTyped } from "../lesson-form-context";
import { QuizEditor } from "../quiz-editor";
import { LessonSopPicker } from "./lesson-sop-picker";

/** What the dropzone takes: documents, slides, images and video. */
const LESSON_FILE_ACCEPT =
  "application/pdf,image/*,video/*,.ppt,.pptx,.key,.doc,.docx,.xls,.xlsx,.txt";

const QUIZ_KINDS = [
  { value: "none", label: "No quiz" },
  { value: "questions", label: "Quiz in the app" },
  { value: "external", label: "Outside link" },
] as const;

type QuizKind = (typeof QUIZ_KINDS)[number]["value"];

const QUIZ_HELP: Record<QuizKind, string> = {
  none: "The driver reads the material and signs that they understood it.",
  questions: "Questions kept here and scored in the driver app. Two tries, then a coach call.",
  external: "A link to a quiz elsewhere. The driver taps Done; the coach enters the score.",
};

const isVideo = (contentType: string | null) => Boolean(contentType?.startsWith("video/"));

/**
 * One language version of a lesson: its files (dropped or picked → `POST
 * …/files`, 50 MB each, the uuid goes into `file_uuids`), its links and its
 * quiz — and, with the SOP library on (`SOP_LIBRARY_ENABLED`), a published
 * SOP version as its material. Removing a file only takes it off this
 * version; nothing changes until the lesson is saved. A file's name opens the
 * API's link, good for an hour after the read.
 */
export function LessonVariantEditor({
  index,
  lessonUuid,
  locked,
  onRemove,
}: {
  index: number;
  lessonUuid: string;
  locked: boolean;
  onRemove: () => void;
}) {
  const form = useFormContextTyped();
  const language = useWatch({ control: form.control, name: `variants.${index}.language` });
  const quizKind = useWatch({ control: form.control, name: `variants.${index}.quiz.kind` });
  const passMark = useWatch({ control: form.control, name: "passMark" });
  const files = useFieldArray({ control: form.control, name: `variants.${index}.files` });
  const links = useFieldArray({ control: form.control, name: `variants.${index}.links` });
  const errors = form.formState.errors.variants?.[index];
  const upload = useUploadTrainingLessonFile();

  // Each pick uploads at once, one file at a time (`mutateAsync`: callbacks
  // passed to `mutate` fire only for the latest call); the zone's own list is
  // cleared after, the saved rows below are the form's.
  const handled = useRef(new WeakSet<File>());
  const dropzone = useUploadFiles({
    accept: LESSON_FILE_ACCEPT,
    maxSize: TRAINING_LESSON_FILE_MAX_BYTES,
    maxFiles: 20,
    onFilesChange: (picked) => {
      void uploadPicked(picked);
    },
  });

  const uploadPicked = async (picked: FileWithPreview[]) => {
    const fresh = picked
      .map((entry) => entry.file)
      .filter((file): file is File => file instanceof File && !handled.current.has(file));
    if (fresh.length === 0) return;
    for (const file of fresh) {
      handled.current.add(file);
      try {
        const read = await upload.mutateAsync({ lessonUuid, file });
        files.append(
          {
            uuid: read.uuid,
            name: read.name,
            contentType: read.content_type ?? null,
            size: read.size ?? null,
            downloadUrl: read.download_url ?? null,
          },
          { shouldFocus: false },
        );
      } catch (error) {
        showApiErrorToast(error, `Couldn't upload ${file.name}.`);
      }
    }
    dropzone.actions.clearFiles();
  };

  return (
    <div
      className="flex flex-col gap-6"
      role="group"
      aria-label={`${languageLabel(language)} version`}
    >
      <div className="flex items-center gap-2">
        <h3 className="text-sm font-semibold text-label">{languageLabel(language)}</h3>
        <span className="text-xs text-label-tertiary">{language}</span>
        {errors?.language?.message ? (
          <span className="text-xs text-accent-red">{errors.language.message}</span>
        ) : null}
        {!locked ? (
          <Button
            type="button"
            variant="ghost"
            className="ml-auto h-8 gap-1.5 px-2 text-accent-red hover:text-accent-red"
            onClick={onRemove}
          >
            <IconTrash01 className="size-4" />
            Remove this version
          </Button>
        ) : null}
      </div>

      <Block title="Files" hint="Slides, a handbook PDF, images or a video. 50 MB each.">
        {!locked ? (
          <div className="relative">
            <UploadDropzone
              files={dropzone}
              title={upload.isPending ? "Uploading…" : "Drop files here"}
              caption="or click to browse"
              showFileList={false}
              icon={
                upload.isPending ? (
                  <Spinner className="mb-1 size-6 text-label-secondary" />
                ) : (
                  <IconUploadCloud01 className="mb-1 size-6 text-label-secondary" aria-hidden />
                )
              }
              zoneClassName="h-[120px] bg-surface-secondary"
              disabled={upload.isPending}
            />
          </div>
        ) : null}
        {files.fields.length === 0 ? (
          locked ? (
            <p className="text-sm text-label-tertiary">No files.</p>
          ) : null
        ) : (
          <ul className="flex flex-col divide-y divide-line rounded-xl border border-line">
            {files.fields.map((file, fileIndex) => {
              const Icon = isVideo(file.contentType) ? IconPlay : IconFile05;
              return (
                <li key={file.id} className="flex items-center gap-2.5 px-3 py-2 text-sm">
                  <Icon className="size-4 shrink-0 text-label-tertiary" aria-hidden />
                  {file.downloadUrl ? (
                    <a
                      href={file.downloadUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="min-w-0 flex-1 truncate font-medium text-label underline-offset-4 hover:text-primary hover:underline"
                    >
                      {file.name}
                    </a>
                  ) : (
                    <span className="min-w-0 flex-1 truncate font-medium text-label">
                      {file.name}
                    </span>
                  )}
                  {file.size !== null ? (
                    <span className="shrink-0 text-xs text-label-tertiary tabular-nums">
                      {formatBytes(file.size, 1)}
                    </span>
                  ) : null}
                  {!locked ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="size-8 text-label-secondary"
                      aria-label={`Remove ${file.name}`}
                      onClick={() => files.remove(fileIndex)}
                    >
                      <IconTrash01 className="size-4" />
                    </Button>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </Block>

      <Block
        title="Links"
        hint="A video on YouTube, a page on the company site."
        action={
          !locked ? (
            <Button
              type="button"
              variant="outline"
              className="h-8 gap-1.5 rounded-[10px] border-line px-3 shadow-none"
              onClick={() => links.append({ label: "", url: "" })}
            >
              <IconPlus className="size-4" />
              Add link
            </Button>
          ) : null
        }
      >
        {links.fields.length === 0 ? (
          <p className="text-sm text-label-tertiary">No links.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {links.fields.map((link, linkIndex) => {
              const linkErrors = errors?.links?.[linkIndex];
              return (
                <li key={link.id} className="flex flex-col gap-1">
                  <div className="flex items-center gap-2">
                    <IconLink03 className="size-4 shrink-0 text-label-tertiary" aria-hidden />
                    <Input
                      placeholder="Label, like Video"
                      aria-label={`Link ${linkIndex + 1} label`}
                      className="h-9 w-44"
                      disabled={locked}
                      {...form.register(`variants.${index}.links.${linkIndex}.label`)}
                    />
                    <Input
                      placeholder="https://…"
                      aria-label={`Link ${linkIndex + 1} address`}
                      aria-invalid={Boolean(linkErrors?.url)}
                      className="h-9 min-w-0 flex-1"
                      disabled={locked}
                      {...form.register(`variants.${index}.links.${linkIndex}.url`)}
                    />
                    {!locked ? (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="size-8 text-label-secondary"
                        aria-label={`Remove link ${linkIndex + 1}`}
                        onClick={() => links.remove(linkIndex)}
                      >
                        <IconTrash01 className="size-4" />
                      </Button>
                    ) : null}
                  </div>
                  {linkErrors?.url?.message || linkErrors?.label?.message ? (
                    <p className="pl-6 text-xs text-accent-red">
                      {linkErrors.url?.message ?? linkErrors.label?.message}
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </Block>

      {SOP_LIBRARY_ENABLED ? (
        <Block
          title="SOP"
          hint="A published SOP version to read. Passing the lesson also acknowledges it."
        >
          <Controller
            control={form.control}
            name={`variants.${index}.sop`}
            render={({ field }) => (
              <ReportingBoundary name="lesson-sop-picker" variant="compact" fallbackClassName="h-9">
                <LessonSopPicker value={field.value} onChange={field.onChange} locked={locked} />
              </ReportingBoundary>
            )}
          />
        </Block>
      ) : null}

      <Block title="Quiz" hint={`${QUIZ_HELP[quizKind]} Pass mark ${passMark}%.`}>
        <Controller
          control={form.control}
          name={`variants.${index}.quiz.kind`}
          render={({ field }) => (
            <SegmentedControl
              ariaLabel="Quiz kind"
              options={QUIZ_KINDS}
              value={field.value}
              onValueChange={(next) => {
                if (!locked) field.onChange(next);
              }}
              className="self-start"
            />
          )}
        />
        {quizKind === "external" ? (
          <div className="flex flex-col gap-1">
            <Input
              placeholder="https://forms.google.com/…"
              aria-label="Quiz link"
              aria-invalid={Boolean(errors?.quiz?.externalUrl)}
              className="h-9 max-w-xl"
              disabled={locked}
              {...form.register(`variants.${index}.quiz.externalUrl`)}
            />
            {errors?.quiz?.externalUrl?.message ? (
              <p className="text-xs text-accent-red">{errors.quiz.externalUrl.message}</p>
            ) : null}
          </div>
        ) : null}
        {quizKind === "questions" ? <QuizEditor variantIndex={index} locked={locked} /> : null}
      </Block>
    </div>
  );
}

/** A titled block of the version: heading, a one-line hint, an optional action on the right. */
function Block({
  title,
  hint,
  action,
  children,
}: {
  title: string;
  hint?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-0.5">
          <h4 className="text-sm font-semibold text-label">{title}</h4>
          {hint ? <p className="text-xs text-label-secondary">{hint}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </div>
  );
}
