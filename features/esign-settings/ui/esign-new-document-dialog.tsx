"use client";

import { useEffect, useState } from "react";

import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { getErrorMessage } from "@/shared/lib/errors";
import { EditTextField, FormModal, FormModalFooter, useScopedRouter } from "@/shared/ui";
import { Form } from "@/shared/ui/components/form";

import { useCreateEsignFormMutation } from "../hooks/use-esign-settings";
import {
  ESIGN_NEW_DOCUMENT_DEFAULTS,
  esignDocumentEditorHref,
  esignNewDocumentSchema,
  newDocumentToCreate,
  type EsignNewDocumentValues,
} from "../model/document-forms";
import { EsignServerError } from "./esign-server-error";

const FORM_ID = "esign-new-document-form";

/**
 * "New document" (Figma 6431:116698): a name and an optional rule →
 * `POST /esign/forms` with an empty text, then the editor opens on it. A
 * refusal shows as sent.
 */
export function EsignNewDocumentDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useScopedRouter();
  const create = useCreateEsignFormMutation();
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<EsignNewDocumentValues>({
    resolver: zodResolver(esignNewDocumentSchema) as unknown as Resolver<EsignNewDocumentValues>,
    defaultValues: ESIGN_NEW_DOCUMENT_DEFAULTS,
  });
  const { reset } = form;

  useEffect(() => {
    if (!open) return;
    reset(ESIGN_NEW_DOCUMENT_DEFAULTS);
    setServerError(null);
  }, [open, reset]);

  const onSubmit = (values: EsignNewDocumentValues) => {
    setServerError(null);
    create.mutate(newDocumentToCreate(values), {
      onSuccess: (created) => {
        onOpenChange(false);
        router.push(esignDocumentEditorHref(created.uuid));
      },
      onError: (error) => setServerError(getErrorMessage(error)),
    });
  };

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!create.isPending) onOpenChange(next);
      }}
      title="New document"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={FORM_ID}
          onCancel={() => onOpenChange(false)}
          submitLabel="Create and edit"
          pendingLabel="Creating…"
          isPending={create.isPending}
        />
      }
    >
      <Form {...form}>
        <form
          id={FORM_ID}
          onSubmit={form.handleSubmit(onSubmit)}
          className="flex flex-col gap-2"
          noValidate
        >
          <EsignServerError message={serverError} />
          <EditTextField control={form.control} name="name" label="Name" required />
          <EditTextField
            control={form.control}
            name="rule"
            label="Rule"
            placeholder="e.g. 49 CFR 376.12"
          />
        </form>
      </Form>
    </FormModal>
  );
}
