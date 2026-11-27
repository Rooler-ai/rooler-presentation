"use client";

import { useFormContext } from "react-hook-form";

import type { TrainingLessonFormValues } from "@/shared/schemas";

/** The lesson editor's form, for its sections (language versions, quiz). */
export const useFormContextTyped = () => useFormContext<TrainingLessonFormValues>();
