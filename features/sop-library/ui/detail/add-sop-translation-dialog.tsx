"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import {
  SOP_COMMON_TRANSLATION_LANGUAGES,
  sopEditHref,
  sopLanguageLabel,
  type SopDetail,
} from "@/entities/sop";
import {
  EditSelectField,
  EditTextField,
  FormModal,
  FormModalFooter,
  showApiErrorToast,
  showSuccessToast,
  useScopedRouter,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Form, FormControl, FormField, FormItem, FormLabel } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";
import { IconAlertTriangle } from "@/shared/ui/icons";

import { useStartTranslationMutation } from "../../hooks";
import {
  SOP_OTHER_LANGUAGE,
  addSopTranslationFormSchema,
  addSopTranslationLanguage,
  translationStartProblem,
  type AddSopTranslationFormValues,
  type TranslationStartProblem,
} from "../../lib";

const FORM_ID = "sop-add-translation-form";

/** Seconds since `running` turned on — the AI draft's progress line. */
function useElapsedSeconds(running: boolean): number {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    if (!running) return;
    setSeconds(0);
    const started = Date.now();
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [running]);
  return seconds;
}

/**
 * "Add a translation" (`POST …/translations/{language}/draft`, backend
 * handoff 22): a language — the common ones by name, or any code typed —
 * and "Draft it with AI". It starts from the newest published version and
 * opens the editor in that language. An AI draft takes up to about 75
 * seconds; the dialog stays open and counts meanwhile. A draft in that
 * language already there → "Open it" or "Start over" (`replace`); the AI
 * failing (502) → its sentence and "Try again"; anything else the backend
 * refuses → in the dialog, as sent. Mount it only while open.
 */
export function AddSopTranslationDialog({
  sop,
  open,
  onOpenChange,
}: {
  sop: SopDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useScopedRouter();
  const start = useStartTranslationMutation();
  const pending = start.isPending;
  const [problem, setProblem] = useState<
    Exclude<TranslationStartProblem, { kind: "toast" }> & { language: string; withAi: boolean }
  >();

  const languageOptions = useMemo(
    () => [
      ...SOP_COMMON_TRANSLATION_LANGUAGES.filter((code) => code !== sop.source_language).map(
        (code) => ({ value: code, label: `${sopLanguageLabel(code)} (${code})` }),
      ),
      { value: SOP_OTHER_LANGUAGE, label: "Another language…" },
    ],
    [sop.source_language],
  );

  const form = useForm<AddSopTranslationFormValues>({
    resolver: zodResolver(addSopTranslationFormSchema),
    defaultValues: { language: "", other: "", with_ai: false },
  });
  const picked = useWatch({ control: form.control, name: "language" });
  const withAiNow = useWatch({ control: form.control, name: "with_ai" });
  const aiRunning = pending && (start.variables?.withAi ?? false);
  const elapsed = useElapsedSeconds(aiRunning);

  const run = (language: string, withAi: boolean, replace = false) => {
    setProblem(undefined);
    start.mutate(
      { sopUuid: sop.uuid, language, withAi, replace },
      {
        onSuccess: () => {
          showSuccessToast(
            withAi
              ? `AI draft in ${sopLanguageLabel(language)} ready to review.`
              : `${sopLanguageLabel(language)} translation started.`,
          );
          onOpenChange(false);
          router.push(sopEditHref(sop.uuid, language));
        },
        onError: (error) => {
          const target = translationStartProblem(error);
          if (target.kind === "toast") {
            showApiErrorToast(error, "Couldn't start the translation.");
            return;
          }
          setProblem({ ...target, language, withAi });
        },
      },
    );
  };

  const onSubmit = form.handleSubmit((values) => {
    const language = addSopTranslationLanguage(values);
    if (!language) return;
    if (language === sop.source_language) {
      form.setError(values.language === SOP_OTHER_LANGUAGE ? "other" : "language", {
        type: "manual",
        message: `${sopLanguageLabel(language)} is the SOP's own language.`,
      });
      return;
    }
    run(language, values.with_ai);
  });

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      title="Add a translation"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={FORM_ID}
          onCancel={() => onOpenChange(false)}
          submitLabel={withAiNow ? "Draft it" : "Start"}
          pendingLabel={aiRunning ? "Drafting…" : "Starting…"}
          isPending={pending}
        />
      }
    >
      <Form {...form}>
        <form
          id={FORM_ID}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void onSubmit();
          }}
          className="flex flex-col gap-2"
        >
          <p className="px-1 text-sm text-label-secondary">
            The translation starts from the newest published version. You edit it like the original,
            and it&apos;s published on its own.
          </p>
          <EditSelectField
            control={form.control}
            name="language"
            label="Language"
            options={languageOptions}
            required
            disabled={pending}
          />
          {picked === SOP_OTHER_LANGUAGE ? (
            <EditTextField
              control={form.control}
              name="other"
              label="Language code (like ro or pt-BR)"
              required
              disabled={pending}
            />
          ) : null}
          <FormField
            control={form.control}
            name="with_ai"
            render={({ field }) => (
              <FormItem className="flex items-start gap-3 rounded-xl border border-line px-3 py-2.5">
                <FormControl>
                  <Checkbox
                    checked={field.value}
                    onCheckedChange={(checked) => field.onChange(checked === true)}
                    disabled={pending}
                    className="mt-0.5"
                  />
                </FormControl>
                <div className="flex flex-col gap-0.5">
                  <FormLabel className="text-sm font-medium text-label">Draft it with AI</FormLabel>
                  <p className="text-xs text-label-secondary">
                    The AI translates the text; rule blocks, links and pictures stay as they are. It
                    is never published by itself: whoever publishes it reviews it.
                  </p>
                </div>
              </FormItem>
            )}
          />

          {aiRunning ? (
            <p
              role="status"
              className="flex items-center gap-2 rounded-xl bg-surface-secondary px-3 py-2 text-sm text-label"
            >
              <Spinner className="size-4 shrink-0" aria-hidden />
              Drafting with AI… {elapsed}s. A long SOP can take up to about 75 seconds.
            </p>
          ) : null}

          {problem ? (
            <div
              role="alert"
              className="flex flex-col gap-2 rounded-xl bg-surface-secondary px-3 py-2 text-sm text-label"
            >
              <p className="flex items-start gap-2">
                <IconAlertTriangle className="mt-0.5 size-4 shrink-0 text-accent-red" aria-hidden />
                <span>{problem.message}</span>
              </p>
              {problem.kind === "exists" ? (
                <div className="flex flex-wrap gap-2 pl-6">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={pending}
                    onClick={() => {
                      onOpenChange(false);
                      router.push(sopEditHref(sop.uuid, problem.language));
                    }}
                  >
                    Open it
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={pending}
                    onClick={() => run(problem.language, problem.withAi, true)}
                  >
                    Start over
                  </Button>
                </div>
              ) : problem.kind === "ai_failed" ? (
                <div className="pl-6">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={pending}
                    onClick={() => run(problem.language, problem.withAi)}
                  >
                    Try again
                  </Button>
                </div>
              ) : null}
            </div>
          ) : null}
        </form>
      </Form>
    </FormModal>
  );
}
