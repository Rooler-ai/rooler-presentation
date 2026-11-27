import { z } from "zod";

import type {
  RecruitmentSourceCreate,
  RecruitmentSourceRead,
  RecruitmentSourceUpdate,
} from "@/entities/hr-pipeline";

export const sourceFormSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(120, "Up to 120 characters"),
  is_active: z.boolean().default(true),
});

export type SourceFormValues = z.infer<typeof sourceFormSchema>;

export function sourceToFormValues(source: RecruitmentSourceRead | null): SourceFormValues {
  return {
    name: source?.name ?? "",
    is_active: source?.is_active ?? true,
  };
}

export function sourceFormValuesToCreate(values: SourceFormValues): RecruitmentSourceCreate {
  return { name: values.name.trim(), is_active: values.is_active };
}

export function sourceFormValuesToUpdate(values: SourceFormValues): RecruitmentSourceUpdate {
  return { name: values.name.trim(), is_active: values.is_active };
}
