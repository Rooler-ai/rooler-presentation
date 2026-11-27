"use client";

import { useId, useState, type ChangeEvent, type FormEvent } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";

import { companyHref } from "@/entities/safety";
import type { MatterRead, RecordRead } from "@/shared/api/generated/models";
import { useUploadFiles } from "@/shared/hooks";
import { downloadStoredFile, logger } from "@/shared/lib";
import { cn } from "@/shared/lib/cn";
import { getErrorMessage } from "@/shared/lib/errors";
import {
  EditSelectField,
  EditTextField,
  FormModal,
  FormModalFooter,
  showApiErrorToast,
  showSuccessToast,
  UploadDropzone,
  ScopedLink,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { IconDownload01, IconPlus, IconUpload01 } from "@/shared/ui/icons";

import {
  useAddRecordMutation,
  useRequestRecordMutation,
} from "../hooks/use-incident-file-mutations";
import { RECORD_TYPE_OPTIONS, recordAccept } from "../model/record-types";
import {
  addRecordSchema,
  type AddRecordValues,
  requestRecordSchema,
  type RequestRecordValues,
} from "../model/schemas";
import { groupRecords } from "../lib/incident-file-display";
import {
  isSharedWithError,
  SHARED_WITH_WHOLE_FILE,
  sharedWithBody,
  sharedWithOptions,
} from "../lib/shared-with";
import { FileCard, FileCardHeader, FormError, SectionLabel, ToneDot } from "./parts";

interface RecordsCardProps {
  fileUuid: string;
  crashUuid: string | null;
  records: RecordRead[];
  /** claim:update — upload, add and note records. */
  canUpdate: boolean;
  /**
   * `file.matters` — the "Shared with" choices of Add a record / Note as
   * requested. Left out (or empty), records go to the whole file.
   */
  matters?: MatterRead[];
}

/**
 * The file's Records tab — "Records in this file", one panel running to the
 * bottom: each record stored once and shared by every matter that needs it,
 * under its group (Police or crash report … Other). The count is on the tab.
 */
export function RecordsCard({
  fileUuid,
  crashUuid,
  records,
  canUpdate,
  matters = [],
}: RecordsCardProps) {
  const [adding, setAdding] = useState(false);
  const [requesting, setRequesting] = useState<{ type: string } | null>(null);

  return (
    <FileCard aria-labelledby="file-records-title" className="flex-1 gap-1.5 pb-2 xl:min-h-full">
      <FileCardHeader
        id="file-records-title"
        title="Records in this file"
        note="Each record is stored once and shared by every matter that needs it"
        action={
          canUpdate ? (
            <div className="flex flex-wrap gap-3">
              <Button
                type="button"
                variant="link"
                className="h-auto min-h-10 gap-1.5 p-0 text-[13px]/5"
                onClick={() => setAdding(true)}
              >
                <IconPlus className="size-4" aria-hidden />
                Add a record
              </Button>
              <Button
                type="button"
                variant="link"
                className="h-auto min-h-10 gap-1.5 p-0 text-[13px]/5"
                onClick={() => setRequesting({ type: "" })}
              >
                Note as requested
              </Button>
            </div>
          ) : null
        }
      />

      {records.length === 0 ? (
        <p className="py-2 text-label-secondary">No records yet.</p>
      ) : (
        <div className="flex flex-col gap-3">
          {groupRecords(records).map((group) => (
            <section key={group.key} aria-labelledby={`file-records-${group.key}`}>
              <SectionLabel as="h3" className="pb-1">
                <span id={`file-records-${group.key}`}>{group.label}</span>
              </SectionLabel>
              <ul className="flex flex-col">
                {group.records.map((record, index) => (
                  <RecordRow
                    key={record.uuid ?? `${record.type}-${index}`}
                    record={record}
                    fileUuid={fileUuid}
                    crashHref={crashUuid ? companyHref(`/safety/crashes/${crashUuid}`) : null}
                    canUpdate={canUpdate}
                    onRequest={() => setRequesting({ type: record.type })}
                  />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}

      {adding ? (
        <AddRecordDialog fileUuid={fileUuid} matters={matters} onClose={() => setAdding(false)} />
      ) : null}
      {requesting ? (
        <RequestRecordDialog
          fileUuid={fileUuid}
          matters={matters}
          initialType={requesting.type}
          onClose={() => setRequesting(null)}
        />
      ) : null}
    </FileCard>
  );
}

function RecordRow({
  record,
  fileUuid,
  crashHref,
  canUpdate,
  onRequest,
}: {
  record: RecordRead;
  fileUuid: string;
  crashHref: string | null;
  canUpdate: boolean;
  onRequest: () => void;
}) {
  const upload = useAddRecordMutation(fileUuid);
  const missing = record.status === "missing";
  const linkedCount = record.linked_to?.length ?? 0;

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const saved = await upload.mutateAsync({ type: record.type, file });
      showSuccessToast(saved.toast);
    } catch (error) {
      showApiErrorToast(error, "Couldn't upload the record.");
    }
  };

  let action: React.ReactNode = null;
  if (record.action === "upload" && canUpdate) {
    action = (
      // A label around a hidden input, so the compact row control opens the picker itself.
      <Button
        asChild
        variant="outline"
        className={cn(
          "min-h-10 cursor-pointer rounded-lg border-accent-orange/40 bg-accent-orange/10 px-3 text-[13px]/5 text-accent-orange hover:bg-accent-orange/10 hover:text-accent-orange focus-within:ring-2 focus-within:ring-ring",
          upload.isPending && "pointer-events-none opacity-60",
        )}
      >
        <label>
          <IconUpload01 className="size-4" aria-hidden />
          {upload.isPending ? "Uploading…" : "Upload it"}
          <input
            type="file"
            className="sr-only"
            accept={recordAccept(record.type)}
            disabled={upload.isPending}
            onChange={onFile}
          />
        </label>
      </Button>
    );
  } else if (record.action === "open_crash" && crashHref) {
    action = (
      <ScopedLink
        href={crashHref}
        className="inline-flex min-h-10 items-center font-medium text-primary hover:underline"
      >
        Open in Crashes
      </ScopedLink>
    );
  } else if (missing && !record.requested && !record.derived && canUpdate) {
    action = (
      <Button
        type="button"
        variant="link"
        className="h-auto min-h-10 gap-1.5 p-0 text-[13px]/5"
        onClick={onRequest}
      >
        Note as requested
      </Button>
    );
  }

  const fileUuids = record.file_uuids ?? [];
  const files =
    fileUuids.length > 0 ? <RecordFiles title={record.title} fileUuids={fileUuids} /> : null;

  return (
    <li className="grid min-h-11 grid-cols-[10px_minmax(0,1fr)] items-start gap-x-3 gap-y-1 border-t border-line py-2.5 sm:grid-cols-[10px_minmax(160px,0.9fr)_minmax(0,1.6fr)_auto] sm:items-center">
      <ToneDot tone={missing ? "warning" : "success"} className="mt-1.5 sm:mt-0" />
      <div className="flex min-w-0 flex-col">
        <span className="font-medium text-label">{record.title}</span>
        {linkedCount > 0 ? (
          <span className="text-xs text-label-tertiary">Linked to {linkedCount}</span>
        ) : null}
      </div>
      <span
        className={cn(
          "col-start-2 sm:col-start-auto",
          missing ? "text-accent-orange" : "text-label-secondary",
        )}
      >
        {record.line}
      </span>
      {action || files ? (
        <div className="col-start-2 flex flex-wrap items-center gap-x-3 sm:col-start-auto sm:justify-end">
          {files}
          {action}
        </div>
      ) : null}
    </li>
  );
}

/**
 * The record's stored files (company files, answer 10): one download per file
 * through `GET /file-manager/files/{uuid}/download-url`. `RecordRead` carries
 * no file names, so several files are numbered.
 */
function RecordFiles({ title, fileUuids }: { title: string; fileUuids: string[] }) {
  const download = async (fileUuid: string) => {
    try {
      await downloadStoredFile(fileUuid);
    } catch (error) {
      logger.captureException(error, { source: "safety-incident-files.record-download" });
      showApiErrorToast(error, "Couldn't open the file.");
    }
  };

  const several = fileUuids.length > 1;
  return (
    <>
      {fileUuids.map((fileUuid, index) => (
        <Button
          key={fileUuid}
          type="button"
          variant="link"
          className="h-auto min-h-10 gap-1.5 p-0 text-[13px]/5"
          aria-label={several ? `Download ${title}, file ${index + 1}` : `Download ${title}`}
          onClick={() => void download(fileUuid)}
        >
          <IconDownload01 className="size-4" aria-hidden />
          {several ? `File ${index + 1}` : "Download"}
        </Button>
      ))}
    </>
  );
}

/**
 * "Add a record": any type, a file, an optional title and what it is shared
 * with (multipart `type`, `file`, `title`, `claim_uuid` | `dispute_uuid`).
 */
function AddRecordDialog({
  fileUuid,
  matters,
  onClose,
}: {
  fileUuid: string;
  matters: MatterRead[];
  onClose: () => void;
}) {
  const formId = useId();
  const upload = useAddRecordMutation(fileUuid);
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm<AddRecordValues>({
    resolver: zodResolver(addRecordSchema),
    defaultValues: { type: "", title: "", file: null, sharedWith: SHARED_WITH_WHOLE_FILE },
  });
  const { setValue, formState } = form;

  const files = useUploadFiles({
    multiple: false,
    accept: recordAccept(form.watch("type")),
    // The old picker had no client-side cap — the backend's 422 stays the limit.
    maxSize: Number.POSITIVE_INFINITY,
    onFilesChange: (picked) => {
      const first = picked[0]?.file;
      setValue("file", first instanceof File ? first : null, {
        shouldValidate: formState.isSubmitted,
      });
    },
  });

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    // The dialog is portalled; keep its submit out of any surrounding form.
    event.stopPropagation();
    void form.handleSubmit(async (values) => {
      // The resolver only lets a real File through; this narrows it for the compiler.
      if (!(values.file instanceof File)) return;
      setServerError(null);
      try {
        const saved = await upload.mutateAsync({
          type: values.type,
          file: values.file,
          title: values.title || null,
          ...sharedWithBody(values.sharedWith, matters),
        });
        showSuccessToast(saved.toast);
        onClose();
      } catch (caught) {
        // 422s ("Upload a PDF or a photo.") belong to the form; the matter's on its field.
        const message = getErrorMessage(caught);
        if (isSharedWithError(message)) form.setError("sharedWith", { message });
        else setServerError(message);
      }
    })(event);
  };

  const fileError = form.formState.errors.file?.message;

  return (
    <FormModal
      open
      onOpenChange={(open) => {
        if (!open && !upload.isPending) onClose();
      }}
      title="Add a record"
      size="md"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={formId}
          onCancel={onClose}
          submitLabel="Add the record"
          pendingLabel="Uploading…"
          isPending={upload.isPending}
        />
      }
    >
      <Form {...form}>
        <form id={formId} onSubmit={onSubmit} className="flex flex-col gap-3" noValidate>
          <EditSelectField
            control={form.control}
            name="type"
            label="Kind of record"
            options={RECORD_TYPE_OPTIONS}
            disabled={upload.isPending}
          />
          <EditTextField
            control={form.control}
            name="title"
            label="Title"
            placeholder="Optional"
            disabled={upload.isPending}
          />
          {/* "Shared with" only when the file has a matter to choose. */}
          {matters.length > 0 ? (
            <EditSelectField
              control={form.control}
              name="sharedWith"
              label="Shared with"
              options={sharedWithOptions(matters)}
              disabled={upload.isPending}
            />
          ) : null}
          <UploadDropzone files={files} disabled={upload.isPending} />
          <FormError>{fileError ?? serverError}</FormError>
        </form>
      </Form>
    </FormModal>
  );
}

/** "Note as requested": a record asked for and not received yet (`POST …/records/requests`). */
function RequestRecordDialog({
  fileUuid,
  matters,
  initialType,
  onClose,
}: {
  fileUuid: string;
  matters: MatterRead[];
  initialType: string;
  onClose: () => void;
}) {
  const formId = useId();
  const request = useRequestRecordMutation(fileUuid);
  const [serverError, setServerError] = useState<string | null>(null);
  const form = useForm<RequestRecordValues>({
    resolver: zodResolver(requestRecordSchema),
    defaultValues: {
      type: initialType,
      requestedFrom: "",
      title: "",
      sharedWith: SHARED_WITH_WHOLE_FILE,
    },
  });

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    // The dialog is portalled; keep its submit out of any surrounding form.
    event.stopPropagation();
    void form.handleSubmit(async (values) => {
      setServerError(null);
      try {
        await request.mutateAsync({
          type: values.type,
          requested_from: values.requestedFrom || null,
          title: values.title || null,
          ...sharedWithBody(values.sharedWith, matters),
        });
        showSuccessToast("Noted as requested.");
        onClose();
      } catch (caught) {
        const message = getErrorMessage(caught);
        if (isSharedWithError(message)) form.setError("sharedWith", { message });
        else setServerError(message);
      }
    })(event);
  };

  return (
    <FormModal
      open
      onOpenChange={(open) => !open && onClose()}
      title="Note a record as requested"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={formId}
          onCancel={onClose}
          submitLabel="Note as requested"
          pendingLabel="Saving…"
          isPending={request.isPending}
        />
      }
    >
      <Form {...form}>
        <form id={formId} onSubmit={onSubmit} className="flex flex-col gap-3" noValidate>
          <EditSelectField
            control={form.control}
            name="type"
            label="Kind of record"
            options={RECORD_TYPE_OPTIONS}
          />
          <EditTextField
            control={form.control}
            name="requestedFrom"
            label="Requested from"
            placeholder="For example: Tennessee Highway Patrol"
          />
          <EditTextField control={form.control} name="title" label="Title" placeholder="Optional" />
          {matters.length > 0 ? (
            <EditSelectField
              control={form.control}
              name="sharedWith"
              label="Shared with"
              options={sharedWithOptions(matters)}
            />
          ) : null}
          <FormError>{serverError}</FormError>
        </form>
      </Form>
    </FormModal>
  );
}
