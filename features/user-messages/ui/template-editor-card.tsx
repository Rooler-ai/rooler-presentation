"use client";

import { useEffect, useRef } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { Button } from "@/shared/ui/components/button";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import { Label } from "@/shared/ui/components/label";
import { Spinner } from "@/shared/ui/components/spinner";
import { Textarea } from "@/shared/ui/components/textarea";
import { showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { SettingsSection } from "@/shared/ui/settings-page";

import {
  userMessageFormSchema,
  userMessageFormValuesToCreate,
  userMessageFormValuesToUpdate,
  userMessageToFormValues,
  type UserMessageFormValues,
} from "../lib/user-message-form.schema";
import { insertVariable } from "../lib/template-variables";
import {
  useCreateUserMessageMutation,
  useUpdateUserMessageMutation,
} from "../hooks/use-user-message-mutations";
import { useTemplateVariablesQuery } from "../hooks/use-user-messages-query";
import type { TemplateRow } from "../model/template-row";
import { TemplateVariablesPicker, VARIABLE_DRAG_TYPE } from "./template-variables-picker";

interface TemplateEditorCardProps {
  row: TemplateRow;
}

/**
 * Edit one message type's template, in place.
 *
 * The fields are live on arrival — there is no read-only mode to leave first.
 * What guards against an accidental write is `isDirty`: Save is unreachable
 * until something actually changes, so a stray click cannot re-save a template
 * a driver receives, and Discard only appears when there is something to
 * discard.
 *
 * The body is Jinja2 (`{{variable}}`, `{% for %}`, `{{value|filter}}`) in a
 * monospace textarea. It is validated server-side on save, and the 400 for bad
 * syntax, a disallowed variable or a duplicate type is a sentence written for
 * the user — shown verbatim (via `showApiErrorToast`) instead of pre-empted by a
 * client-side parser.
 */
export function TemplateEditorCard({ row }: TemplateEditorCardProps) {
  const contentRef = useRef<HTMLTextAreaElement | null>(null);
  /* With no personal template yet, editing starts from the system default —
     that is what the user is replacing, so a blank box would throw away a
     working starting point. Saving then POSTs rather than PATCHes. */
  const source = row.own ?? row.fallback;
  const isCreate = row.own == null;

  const form = useForm<UserMessageFormValues>({
    resolver: zodResolver(userMessageFormSchema),
    defaultValues: userMessageToFormValues(source, row.label),
  });

  // Re-seed when the selected row changes and after a save lands, so the form
  // returns to server truth and `isDirty` goes back to false.
  useEffect(() => {
    form.reset(userMessageToFormValues(source, row.label));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [row.type, source?.uuid, source?.updated_at]);

  const { catalog } = useTemplateVariablesQuery(true);
  const createMutation = useCreateUserMessageMutation();
  const updateMutation = useUpdateUserMessageMutation();
  const isPending = createMutation.isPending || updateMutation.isPending;
  /* Drives both Save and Discard: a PATCH that changes nothing is a write to
     something a driver receives, so it should not be reachable at all. */
  const isDirty = form.formState.isDirty;

  /* Insert at the caret and leave it after the token, so a run of inserts
     reads left to right instead of stacking at position zero. */
  const insertAt = (name: string, start: number, end: number) => {
    const next = insertVariable(form.getValues().content, name, start, end);
    form.setValue("content", next.content, { shouldDirty: true, shouldValidate: true });
    requestAnimationFrame(() => {
      contentRef.current?.focus();
      contentRef.current?.setSelectionRange(next.caret, next.caret);
    });
  };

  const handleInsertClick = (name: string) => {
    const content = form.getValues().content;
    insertAt(
      name,
      contentRef.current?.selectionStart ?? content.length,
      contentRef.current?.selectionEnd ?? content.length,
    );
  };

  const handleDrop = (event: React.DragEvent<HTMLTextAreaElement>) => {
    const token = event.dataTransfer.getData(VARIABLE_DRAG_TYPE);
    if (!token) return;
    // Take over the drop so the token lands through the same path as a click —
    // the browser's own insert would bypass react-hook-form and be lost.
    event.preventDefault();
    const field = event.currentTarget;
    insertAt(token.replace(/^\{\{|\}\}$/g, ""), field.selectionStart, field.selectionEnd);
  };

  const onSubmit = (values: UserMessageFormValues) => {
    /* No mode to leave — the refetched template flows back through the effect
       above, which re-seeds the form and clears `isDirty`. */
    const onSuccess = () => showSuccessToast(isCreate ? "Template created." : "Template saved.");
    const onError = (error: unknown) => showApiErrorToast(error, "Could not save the template.");

    if (isCreate) {
      createMutation.mutate(userMessageFormValuesToCreate(values, row.type), {
        onSuccess,
        onError,
      });
      return;
    }
    updateMutation.mutate(
      { templateUuid: row.own!.uuid, data: userMessageFormValuesToUpdate(values) },
      { onSuccess, onError },
    );
  };

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <SettingsSection
        id="user-message-editor"
        title={isCreate ? "Create template" : "Edit template"}
        description={
          isCreate && row.fallback
            ? "Starting from the system default — yours replaces it once saved."
            : "Drag variables from below into the content area, or type them yourself."
        }
      >
        <div className="p-3">
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              <div className="grid gap-4 md:grid-cols-2">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Template name</FormLabel>
                      <FormControl>
                        <Input {...field} placeholder={row.label} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {/* Type is what the row *is*, and the backend refuses to change
                    it after creation — so it reads out rather than selects.
                    Plain Label/Input, not the Form primitives: those call
                    `useFormField` and throw outside a <FormField>, and this is
                    a readout with no form state behind it. */}
                <div className="space-y-2">
                  <Label htmlFor="template-type">Type</Label>
                  <Input
                    id="template-type"
                    value={row.type}
                    readOnly
                    disabled
                    className="font-mono"
                  />
                  <p className="text-sm text-label-secondary">Fixed — one template per type.</p>
                </div>
              </div>

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Input {...field} placeholder="What this template is for (optional)" />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="content"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Content</FormLabel>
                    <FormControl>
                      <Textarea
                        {...field}
                        ref={(node) => {
                          field.ref(node);
                          contentRef.current = node;
                        }}
                        onDrop={handleDrop}
                        onDragOver={(event) => event.preventDefault()}
                        spellCheck={false}
                        placeholder="Load {{load_number}} — pickup {{waypoint_pickups}}"
                        className="min-h-[200px] font-mono text-sm"
                      />
                    </FormControl>
                    <FormDescription>
                      Validated on save — the server rejects unknown variables and bad syntax.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex gap-2">
                {/* Creating your own copy is meaningful even unchanged — it
                    detaches you from the system default. Saving an existing
                    one is not, so that stays disabled until something moves. */}
                <Button type="submit" disabled={isPending || (!isCreate && !isDirty)}>
                  {isPending ? <Spinner className="mr-2 size-4" /> : null}
                  {isCreate ? "Create your own" : "Save changes"}
                </Button>
                {isDirty ? (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={isPending}
                    onClick={() => form.reset(userMessageToFormValues(source, row.label))}
                  >
                    Discard changes
                  </Button>
                ) : null}
              </div>
            </form>
          </Form>
        </div>
      </SettingsSection>

      <TemplateVariablesPicker
        catalog={catalog}
        onInsert={handleInsertClick}
        enabled={!isPending}
      />
    </div>
  );
}
