"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";

import { useCallback, useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";

import type { EsignFieldRead, EsignFormDetail } from "@/shared/api/generated/models";
import { getApiErrorMessage, httpStatusOf } from "@/shared/lib";
import { cn } from "@/shared/lib/cn";
import {
  ConfirmDialog,
  ReportingBoundary,
  showApiErrorToast,
  showSuccessToast,
  useScopedRouter,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/shared/ui/components/form";
import { Input } from "@/shared/ui/components/input";
import { IconAlertTriangle, IconInfoCircle } from "@/shared/ui/icons";

import { useBeforeUnload } from "../hooks/use-before-unload";
import { useSaveEsignFormMutation } from "../hooks/use-esign-form";
import { countBlanks } from "../lib/blanks";
import { documentHints, fieldKeysInHtml } from "../lib/document-hints";
import type { EsignFieldAttrs } from "../lib/field-attrs";
import { esignFormHeaderSchema, type EsignFormHeaderValues } from "../model/form-header-schema";
import { BlanksHighlight } from "./blanks-highlight";
import { EsignDocumentShell } from "./esign-document-shell";
import { EsignEditorToolbar } from "./esign-editor-toolbar";
import { EsignFieldNode } from "./esign-field-node";
import { EsignFormPreviewPanel } from "./esign-form-preview-panel";
import { EsignInsertFieldMenu } from "./esign-insert-field-menu";

/** Headings, lists and tables, drawn like the PDF (the editor has no prose plugin). */
const contentClassName = cn(
  "min-h-[50vh] text-sm/6 text-label outline-none",
  "[&_p]:my-2 [&_h1]:mt-4 [&_h1]:mb-2 [&_h1]:text-xl [&_h1]:font-semibold",
  "[&_h2]:mt-4 [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold",
  "[&_h3]:mt-3 [&_h3]:mb-1.5 [&_h3]:text-base [&_h3]:font-semibold",
  "[&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-6",
  "[&_table]:my-3 [&_table]:w-full [&_table]:table-fixed [&_table]:border-collapse",
  "[&_td]:border [&_td]:border-line [&_td]:p-1.5 [&_td]:align-top",
  "[&_th]:border [&_th]:border-line [&_th]:bg-surface-secondary [&_th]:p-1.5 [&_th]:text-left [&_th]:align-top",
  "[&_.selectedCell]:bg-primary/10",
);

const headerInputClassName =
  "h-8 rounded-md border-transparent bg-transparent px-1.5 shadow-none hover:border-line focus-visible:border-line disabled:opacity-100";

export interface EsignFormEditorProps {
  form: EsignFormDetail;
  fields: readonly EsignFieldRead[];
  /** `signature:send` — without it everything is read-only. */
  canEdit: boolean;
  /** `/esign/settings?view=documents`. */
  backHref: string;
}

/**
 * A typed document (`source: "typed"`): the header (name, rule, starter-draft
 * badge with its `[[blanks]]`), the Tiptap text with field chips and the live
 * PDF preview beside it. Save is `PUT /esign/forms/{uuid}` `{name, rule,
 * content_html}`; the backend's 422 ("Add a place for the driver to sign" …)
 * shows above the text as sent, and the same two rules show as hints while
 * typing. Docs: docs/guides/esign/handoff.md "Writing a document".
 */
export function EsignFormEditor({ form, fields, canEdit, backHref }: EsignFormEditorProps) {
  const router = useScopedRouter();
  const fieldsByKey = useMemo(() => new Map(fields.map((field) => [field.key, field])), [fields]);

  const headerForm = useForm<EsignFormHeaderValues>({
    resolver: zodResolver(esignFormHeaderSchema),
    defaultValues: { name: form.name, rule: form.rule ?? "" },
  });
  const name = useWatch({ control: headerForm.control, name: "name" });

  /* Tiptap re-serialises the server's HTML, so "unsaved" compares against the
     editor's own first output (and the last saved one), never `content_html`. */
  const [html, setHtml] = useState("");
  const [baseline, setBaseline] = useState<string | null>(null);
  const [text, setText] = useState("");

  const editor = useEditor({
    immediatelyRender: false,
    editable: canEdit,
    content: form.content_html ?? "",
    extensions: [
      // The backend keeps headings, paragraphs, bold / italic / underline,
      // lists, tables and line breaks; everything else is stripped on save.
      StarterKit.configure({
        heading: { levels: [1, 2, 3] },
        blockquote: false,
        code: false,
        codeBlock: false,
        horizontalRule: false,
        strike: false,
        link: false,
      }),
      Table.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
      EsignFieldNode.configure({ fieldsByKey }),
      BlanksHighlight,
    ],
    editorProps: { attributes: { class: contentClassName, "aria-label": "Document text" } },
    onCreate: ({ editor: created }) => {
      const initial = created.getHTML();
      setHtml(initial);
      setBaseline(initial);
      setText(created.getText());
    },
    onUpdate: ({ editor: updated }) => {
      setHtml(updated.getHTML());
      setText(updated.getText());
    },
  });

  const blanks = useMemo(() => countBlanks(text), [text]);
  const hints = useMemo(
    () => (canEdit ? documentHints(fieldKeysInHtml(html)) : []),
    [canEdit, html],
  );

  const isDirty =
    canEdit && ((baseline !== null && html !== baseline) || headerForm.formState.isDirty);
  useBeforeUnload(isDirty);

  const [saveError, setSaveError] = useState<string | null>(null);
  const saveMutation = useSaveEsignFormMutation(form.uuid);

  const handleSave = headerForm.handleSubmit((values) => {
    if (!editor || !canEdit) return;
    const contentHtml = editor.getHTML();
    setSaveError(null);
    saveMutation.mutate(
      { name: values.name, rule: values.rule || null, content_html: contentHtml },
      {
        onSuccess: (saved) => {
          setBaseline(contentHtml);
          headerForm.reset({ name: saved.form.name, rule: saved.form.rule ?? "" });
          const rebuilt = saved.rebuilt_packages ?? [];
          showSuccessToast(rebuilt.length ? `Saved. Rebuilt: ${rebuilt.join(", ")}` : "Saved.");
        },
        onError: (error) => {
          // The placement rules come back as 422 with the sentence to show.
          if (httpStatusOf(error) === 422) {
            setSaveError(getApiErrorMessage(error, "Couldn't save the document."));
          } else {
            showApiErrorToast(error, "Couldn't save the document.");
          }
        },
      },
    );
  });

  const insertField = useCallback(
    (attrs: EsignFieldAttrs) => editor?.chain().focus().insertEsignField(attrs).run(),
    [editor],
  );

  const [confirmLeave, setConfirmLeave] = useState(false);
  const leave = useCallback(() => router.push(backHref), [router, backHref]);

  const heading = (
    <Form {...headerForm}>
      <form
        onSubmit={(event) => void handleSave(event)}
        className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1"
      >
        <FormField
          control={headerForm.control}
          name="name"
          render={({ field }) => (
            <FormItem className="min-w-48 flex-1 sm:max-w-md">
              <FormControl>
                <Input
                  {...field}
                  aria-label="Document name"
                  disabled={!canEdit}
                  className={cn(headerInputClassName, "text-lg font-semibold text-label")}
                />
              </FormControl>
              <FormMessage className="px-1.5" />
            </FormItem>
          )}
        />
        <FormField
          control={headerForm.control}
          name="rule"
          render={({ field }) => (
            <FormItem className="w-56">
              <FormControl>
                <Input
                  {...field}
                  aria-label="Rule"
                  placeholder={canEdit ? "Rule, e.g. 49 CFR 376.12" : undefined}
                  disabled={!canEdit}
                  className={cn(headerInputClassName, "text-sm text-label-secondary")}
                />
              </FormControl>
              <FormMessage className="px-1.5" />
            </FormItem>
          )}
        />
        {form.is_starter_draft ? (
          <span className="inline-flex h-6 items-center rounded-full bg-accent-orange/10 px-2.5 text-xs font-medium text-accent-orange">
            Starter draft: have your attorney review it
          </span>
        ) : null}
        {blanks > 0 ? (
          <span className="inline-flex h-6 items-center rounded-full bg-accent-orange/10 px-2.5 text-xs font-medium text-accent-orange">
            {blanks === 1 ? "1 blank to fill" : `${blanks} blanks to fill`}
          </span>
        ) : null}
      </form>
    </Form>
  );

  const actions = canEdit ? (
    <Button
      type="button"
      size="sm"
      className="h-9 rounded-[10px] px-4 shadow-none"
      disabled={!editor || saveMutation.isPending || !isDirty}
      onClick={() => void handleSave()}
    >
      {saveMutation.isPending ? "Saving…" : "Save"}
    </Button>
  ) : (
    <span className="text-sm font-medium text-label-secondary">Read-only</span>
  );

  return (
    <EsignDocumentShell
      backHref={backHref}
      onBack={() => (isDirty ? setConfirmLeave(true) : leave())}
      heading={heading}
      actions={actions}
    >
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col border-line lg:border-r">
          {canEdit && editor ? (
            <EsignEditorToolbar
              editor={editor}
              insert={<EsignInsertFieldMenu fields={fields} onInsert={insertField} />}
            />
          ) : null}
          <div className="min-h-0 flex-1 overflow-y-auto">
            <div className="mx-auto flex max-w-3xl flex-col gap-3 px-6 py-5">
              {form.starter_update_available ? (
                <p className="flex items-start gap-2 rounded-lg bg-accent-blue/10 px-3 py-2 text-sm text-accent-blue">
                  <IconInfoCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
                  Rooler has an update to this starter text. Your edited copy stays as it is.
                </p>
              ) : null}
              {saveError ? (
                <p
                  role="alert"
                  className="rounded-lg bg-accent-red/10 px-3 py-2 text-sm text-accent-red"
                >
                  {saveError}
                </p>
              ) : null}
              {hints.length ? (
                <ul className="flex flex-col gap-1 rounded-lg bg-accent-orange/10 px-3 py-2 text-sm text-accent-orange">
                  {hints.map((hint) => (
                    <li key={hint} className="flex items-start gap-2">
                      <IconAlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                      {hint}
                    </li>
                  ))}
                </ul>
              ) : null}
              <EditorContent editor={editor} />
            </div>
          </div>
        </div>
        <div className="flex min-h-[60vh] flex-col p-4 lg:min-h-0 lg:w-[42%] lg:shrink-0">
          <ReportingBoundary name="esign-form-preview">
            <EsignFormPreviewPanel name={name} contentHtml={html} />
          </ReportingBoundary>
        </div>
      </div>

      <ConfirmDialog
        open={confirmLeave}
        onOpenChange={setConfirmLeave}
        title="Discard unsaved changes?"
        description="Your edits to this document haven't been saved and will be lost."
        confirmLabel="Discard"
        cancelLabel="Keep editing"
        variant="default"
        onConfirm={() => {
          setConfirmLeave(false);
          leave();
        }}
      />
    </EsignDocumentShell>
  );
}
