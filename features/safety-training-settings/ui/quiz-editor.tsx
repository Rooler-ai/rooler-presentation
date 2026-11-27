"use client";

import { useId } from "react";
import { Controller, useFieldArray } from "react-hook-form";

import {
  TRAINING_QUIZ_MAX_CHOICES,
  TRAINING_QUIZ_MAX_QUESTIONS,
  TRAINING_QUIZ_MIN_CHOICES,
} from "@/shared/schemas";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { RadioGroup, RadioGroupItem } from "@/shared/ui/components/radio-group";
import { Textarea } from "@/shared/ui/components/textarea";
import { IconPlus, IconTrash01 } from "@/shared/ui/icons";

import { emptyQuestion } from "../model/lessons";
import { useFormContextTyped } from "./lesson-form-context";

/**
 * A version's quiz questions (kept in Rooler, scored in the driver app): up
 * to 50, each with 2–8 answers and the right one marked. Existing questions
 * keep their `id`; a new one has none and the backend gives it one.
 */
export function QuizEditor({ variantIndex, locked }: { variantIndex: number; locked: boolean }) {
  const form = useFormContextTyped();
  const questions = useFieldArray({
    control: form.control,
    name: `variants.${variantIndex}.quiz.questions`,
  });
  const listError = form.formState.errors.variants?.[variantIndex]?.quiz?.questions;

  return (
    <div className="flex flex-col gap-3">
      {questions.fields.map((field, questionIndex) => (
        <QuestionCard
          key={field.id}
          variantIndex={variantIndex}
          questionIndex={questionIndex}
          locked={locked}
          onRemove={() => questions.remove(questionIndex)}
        />
      ))}
      {listError?.message || listError?.root?.message ? (
        <p className="text-xs text-accent-red">{listError.message ?? listError.root?.message}</p>
      ) : null}
      {!locked ? (
        <Button
          type="button"
          variant="outline"
          className="h-8 gap-1.5 self-start px-3"
          disabled={questions.fields.length >= TRAINING_QUIZ_MAX_QUESTIONS}
          onClick={() => questions.append(emptyQuestion())}
        >
          <IconPlus className="size-4" />
          Add question
        </Button>
      ) : null}
    </div>
  );
}

function QuestionCard({
  variantIndex,
  questionIndex,
  locked,
  onRemove,
}: {
  variantIndex: number;
  questionIndex: number;
  locked: boolean;
  onRemove: () => void;
}) {
  const baseId = useId();
  const form = useFormContextTyped();
  const path = `variants.${variantIndex}.quiz.questions.${questionIndex}` as const;
  const errors = form.formState.errors.variants?.[variantIndex]?.quiz?.questions?.[questionIndex];

  return (
    <div className="flex flex-col gap-2 rounded-xl bg-surface-secondary p-3">
      <div className="flex items-start gap-2">
        <span className="mt-2 w-6 text-sm text-label-tertiary tabular-nums">
          {questionIndex + 1}.
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <Textarea
            placeholder="The question"
            aria-label={`Question ${questionIndex + 1}`}
            aria-invalid={Boolean(errors?.text)}
            className="min-h-14 bg-surface"
            disabled={locked}
            {...form.register(`${path}.text`)}
          />
          {errors?.text?.message ? (
            <p className="text-xs text-accent-red">{errors.text.message}</p>
          ) : null}
        </div>
        {!locked ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-8"
            aria-label={`Remove question ${questionIndex + 1}`}
            onClick={onRemove}
          >
            <IconTrash01 className="size-4" />
          </Button>
        ) : null}
      </div>
      <Controller
        control={form.control}
        name={`${path}.answer`}
        render={({ field: answerField }) => (
          <Controller
            control={form.control}
            name={`${path}.choices`}
            render={({ field: choicesField }) => {
              const choices = choicesField.value;
              const setChoice = (index: number, text: string) =>
                choicesField.onChange(choices.map((c, i) => (i === index ? text : c)));
              const removeChoice = (index: number) => {
                choicesField.onChange(choices.filter((_, i) => i !== index));
                const answer = answerField.value;
                if (answer === null) return;
                if (answer === index) answerField.onChange(null);
                else if (answer > index) answerField.onChange(answer - 1);
              };
              return (
                <div className="flex flex-col gap-1.5 pl-8">
                  <RadioGroup
                    value={answerField.value === null ? "" : String(answerField.value)}
                    onValueChange={(next) => answerField.onChange(Number(next))}
                    disabled={locked}
                    aria-label={`Right answer to question ${questionIndex + 1}`}
                    className="flex flex-col gap-1.5"
                  >
                    {choices.map((choice, choiceIndex) => {
                      const radioId = `${baseId}-answer-${choiceIndex}`;
                      return (
                        <div key={choiceIndex} className="flex items-center gap-2">
                          <RadioGroupItem
                            id={radioId}
                            value={String(choiceIndex)}
                            aria-label={`Answer ${choiceIndex + 1} is right`}
                          />
                          <Input
                            value={choice}
                            onChange={(event) => setChoice(choiceIndex, event.target.value)}
                            onBlur={choicesField.onBlur}
                            placeholder={`Answer ${choiceIndex + 1}`}
                            aria-label={`Answer ${choiceIndex + 1}`}
                            aria-invalid={Boolean(errors?.choices?.[choiceIndex])}
                            className="h-8 min-w-0 flex-1 bg-surface"
                            disabled={locked}
                          />
                          {!locked ? (
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="size-8"
                              aria-label={`Remove answer ${choiceIndex + 1}`}
                              disabled={choices.length <= TRAINING_QUIZ_MIN_CHOICES}
                              onClick={() => removeChoice(choiceIndex)}
                            >
                              <IconTrash01 className="size-4" />
                            </Button>
                          ) : null}
                        </div>
                      );
                    })}
                  </RadioGroup>
                  {!locked ? (
                    <Button
                      type="button"
                      variant="ghost"
                      className="h-8 gap-1.5 self-start px-2"
                      disabled={choices.length >= TRAINING_QUIZ_MAX_CHOICES}
                      onClick={() => choicesField.onChange([...choices, ""])}
                    >
                      <IconPlus className="size-4" />
                      Add answer
                    </Button>
                  ) : null}
                  <p className="text-xs text-label-tertiary">Pick the right answer on the left.</p>
                  {questionErrorText(errors) ? (
                    <p className="text-xs text-accent-red">{questionErrorText(errors)}</p>
                  ) : null}
                </div>
              );
            }}
          />
        )}
      />
    </div>
  );
}

type QuestionErrors = {
  choices?: { message?: string; root?: { message?: string } } & Record<
    number,
    { message?: string } | undefined
  >;
  answer?: { message?: string };
};

/** The first answers-level message: the 2–8 count, a blank answer, then "mark which answer is right". */
const questionErrorText = (errors: QuestionErrors | undefined): string | undefined => {
  if (!errors) return undefined;
  const choices = errors.choices;
  if (choices?.message) return choices.message;
  if (choices?.root?.message) return choices.root.message;
  if (choices) {
    for (const value of Object.values(choices)) {
      if (value && typeof value === "object" && "message" in value && value.message) {
        return value.message as string;
      }
    }
  }
  return errors.answer?.message;
};
