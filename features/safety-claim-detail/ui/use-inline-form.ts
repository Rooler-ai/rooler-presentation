"use client";

import { useEffect, useState } from "react";
import { useForm, type DefaultValues, type FieldValues, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";

/**
 * The claim page's inline forms (design §5 "Task card"): validated on save
 * against the backend's own sentences, every error cleared on any change, and
 * a server 422 shown in the same list (`serverError`).
 */
export const useInlineForm = <T extends FieldValues>(
  schema: z.ZodType<T>,
  defaultValues: DefaultValues<T>,
) => {
  const form = useForm<T>({
    resolver: zodResolver(schema as never) as unknown as Resolver<T>,
    defaultValues,
    mode: "onSubmit",
    reValidateMode: "onSubmit",
  });
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    const subscription = form.watch(() => {
      if (Object.keys(form.formState.errors).length > 0) form.clearErrors();
      setServerError(null);
    });
    return () => subscription.unsubscribe();
  }, [form]);

  const errors = [
    ...Object.values(form.formState.errors).map((e) =>
      typeof e?.message === "string" ? e.message : null,
    ),
    serverError,
  ];

  return { form, errors, serverError, setServerError };
};
