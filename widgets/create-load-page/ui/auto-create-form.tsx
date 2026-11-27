"use client";

import { useCallback, type ReactNode } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";

import { useScopeKey } from "@/shared/tenancy";
import { useScopedRouter } from "@/shared/ui";
import { liveBoardKeys } from "@/features/live-board/api/query-keys";
import { useCreateLoadAutoMutation } from "@/features/loads/hooks/use-create-load-mutations";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { autoCreateLoadFormSchema, type AutoCreateLoadFormValues } from "@/shared/schemas";
import { useUploadFiles } from "@/shared/hooks";
import { CompanyField, setCompanyChoiceError, UploadDropzone } from "@/shared/ui";
import { FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui/toast-helpers";

import { mapAutoFormToRequest } from "../lib/mappers";
import { BrokerSelectField } from "./broker-select-field";
import { FormCard, FormFooter } from "./form-chrome";
import { LoadDriverField } from "./load-driver-field";

const defaultFormValues: AutoCreateLoadFormValues = {
  company_uuid: "",
  broker_uuid: "",
  primary_driver_uuid: "",
  files: [],
};

/**
 * Auto Create tab of the create-load page (Figma 2144:175073) — broker, driver
 * and the rate-confirmation upload; AI extracts the rest, the load number
 * included, so the frame carries no field for it.
 */
export function AutoCreateForm({ switcher }: { switcher: ReactNode }) {
  const canCreateLoad = useCan(PERMISSIONS.LOAD_CREATE);
  const router = useScopedRouter();
  const scopeKey = useScopeKey();
  const queryClient = useQueryClient();
  const createLoadAutoMutation = useCreateLoadAutoMutation();

  const form = useForm<AutoCreateLoadFormValues>({
    resolver: zodResolver(autoCreateLoadFormSchema),
    defaultValues: defaultFormValues,
    mode: "all",
  });
  const { control, handleSubmit, setValue, formState } = form;
  const { isSubmitting, isValid } = formState;

  const files = useUploadFiles({
    // Same as the claim page: `files` has no input to revalidate it, so the
    // upload has to ask for it or `isValid` stays stuck on whatever the last
    // touched field left behind.
    onFilesChange: (next) => setValue("files", next, { shouldValidate: true }),
  });

  const onSubmit = useCallback(
    async (values: AutoCreateLoadFormValues) => {
      try {
        const created = await createLoadAutoMutation.mutateAsync({
          request: mapAutoFormToRequest(values),
          files: files.getValidFiles(),
          companyUuid: values.company_uuid,
        });

        void queryClient.invalidateQueries({ queryKey: liveBoardKeys.all(scopeKey) });
        showSuccessToast("Load created with AI extraction completed!");
        // Land the dispatcher on the load they just created.
        if (created) router.push(`/loads/${created.uuid}`);
      } catch (error: unknown) {
        // Reported by the interceptor / MutationCache — this only decides the
        // feedback: "choose one company" lands on the Company field, the rest toasts.
        if (!setCompanyChoiceError(error, form.setError)) {
          showApiErrorToast(error, "Failed to create the load.");
        }
      }
    },
    [createLoadAutoMutation, files, queryClient, scopeKey, router, form.setError],
  );

  return (
    <FormProvider {...form}>
      <form onSubmit={handleSubmit(onSubmit)} className="flex w-full flex-col">
        <FormCard>
          {switcher}

          {/* First field; renders nothing while one company is selected. */}
          <CompanyField variant="floating" className="w-full" />

          <FormField
            control={control}
            name="broker_uuid"
            render={({ field }) => (
              <FormItem className="w-full">
                <FormControl>
                  <BrokerSelectField
                    value={field.value || null}
                    onChange={(uuid) => field.onChange(uuid ?? "")}
                    required
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />

          <div className="flex w-full">
            <LoadDriverField />
          </div>

          <UploadDropzone files={files} />
        </FormCard>

        {canCreateLoad ? (
          <FormFooter disabled={isSubmitting || !isValid} isSubmitting={isSubmitting} />
        ) : null}
      </form>
    </FormProvider>
  );
}
