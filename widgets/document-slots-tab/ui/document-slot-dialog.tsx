"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState, type ReactNode } from "react";
import { useForm, type Resolver } from "react-hook-form";

import {
  canReadSlotAgain,
  documentOwnerNoun,
  documentOwnerUpdatePermission,
  documentSlotSubline,
  isSlotDatesToCheck,
  isSlotReading,
  isSlotOnFile,
  isSlotReadingFailed,
  openDocumentFile,
  slotFiles,
  slotReadOnlyNote,
  slotVersionLine,
  slotVersions,
  useDeleteDocumentFileMutation,
  useReadDocumentAgainMutation,
  useUploadDocumentMutation,
  type DocumentSlotsOwner,
} from "@/entities/document-slots";
import type { SlotFileRead, SlotRead } from "@/shared/api/generated/models";
import { useUploadFiles } from "@/shared/hooks";
import { logger } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import {
  BINDER_UPLOAD_ACCEPT,
  BINDER_UPLOAD_MAX_SIZE,
  documentSlotDatesFormSchema,
  type DocumentSlotDatesFormValues,
} from "@/shared/schemas";
import {
  ConfirmDialog,
  EditDateField,
  showApiErrorToast,
  showDeleteErrorToast,
  showSuccessToast,
  ScopedLink,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { DocumentSlotModal, type DocumentSlotModalFileAction } from "@/shared/ui/document-slots";
import {
  IconCalendar,
  IconChevronDown,
  IconDownload01,
  IconEye,
  IconFile06,
  IconRefreshCw,
} from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";

import { DocumentDatesDialog } from "./document-dates-dialog";

export interface DocumentSlotDialogProps {
  owner: DocumentSlotsOwner;
  open: boolean;
  /** The slot to show — kept while the modal fades out, so it closes with its content. */
  slot: SlotRead | null;
  onOpenChange: (open: boolean) => void;
  /** The driver's hiring case page, for hire-time slots (`filed_on_hiring_case`); null otherwise. */
  hiringCaseHref?: string | null;
  /** The owner's own addition to this slot, above the upload well (a driver's document request). */
  extras?: ReactNode;
}

// Dates are optional on upload: left out, the server reads them from the file.
const EMPTY_DATES: DocumentSlotDatesFormValues = {
  issued_on: "",
  expires_on: "",
  requires_expiry: false,
};

/**
 * A truck's, trailer's or driver's document slot opened from its tile or rail
 * row — the candidate's slot modal (`DocumentSlotModal`) over
 * `POST /{trucks|trailers|drivers}/{uuid}/document-slots` (`…:update`): the
 * current version's files (`files` — a CDL's front, then back), each with
 * View / Download (`file:read`; a driver's through its own signed link, which
 * checks the slot's permission), "Update dates" / "Read again" (acting on the
 * version) and Delete (`file:delete`); where its dates stand (being read, read
 * and waiting to be checked, couldn't be read); the earlier versions
 * (`versions`); then the upload well (PDF or a photo, 50 MB). A picked file
 * uploads at once as the slot's new version and the server reads its dates;
 * "Enter dates yourself" (collapsed) sends typed dates instead. On a driver,
 * "Add a file to this version" (the back, later) uploads with `version_of` and
 * no dates. Read-only, with a note saying why: carrier slots and slots that
 * don't apply (`can_upload: false`), a driver's hire-time documents
 * (`filed_on_hiring_case`, changed on the case), and a restricted slot you may
 * not open (`can_open: false`: status and dates only, versions as a count).
 */
export function DocumentSlotDialog({
  owner,
  open,
  slot,
  onOpenChange,
  hiringCaseHref = null,
  extras = null,
}: DocumentSlotDialogProps) {
  const canUpdate = useCan(documentOwnerUpdatePermission(owner));
  const canReadFiles = useCan(PERMISSIONS.FILE_READ);
  const canDeleteFiles = useCan(PERMISSIONS.FILE_DELETE);
  const upload = useUploadDocumentMutation(owner);
  const remove = useDeleteDocumentFileMutation(owner);
  const readAgain = useReadDocumentAgainMutation(owner);
  const [deleting, setDeleting] = useState<SlotFileRead | null>(null);
  const [showDates, setShowDates] = useState(false);
  const [datesOpen, setDatesOpen] = useState(false);
  // A driver's "Add a file to this version": the next pick joins the current version.
  const [addingToVersion, setAddingToVersion] = useState(false);

  const form = useForm<DocumentSlotDatesFormValues>({
    resolver: zodResolver(
      documentSlotDatesFormSchema,
    ) as unknown as Resolver<DocumentSlotDatesFormValues>,
    defaultValues: EMPTY_DATES,
  });
  const { reset } = form;

  // Each slot opens with empty dates — they belong to the file about to be picked.
  const slotCode = slot?.code;
  useEffect(() => {
    if (!open) return;
    reset(EMPTY_DATES);
    setDeleting(null);
    setShowDates(false);
    setDatesOpen(false);
    setAddingToVersion(false);
    // `slot` changes on every refetch; the dates reset only when another slot opens.
  }, [open, slotCode, reset]);

  const send = async (file: File) => {
    if (!slot) return;
    const versionOf = addingToVersion ? (slotFiles(slot)[0]?.uuid ?? null) : null;
    if (versionOf) {
      // A file joining the current version takes its dates (dates with `version_of` are 422).
      try {
        await upload.mutateAsync({ files: [file], slot_code: slot.code, version_of: versionOf });
        showSuccessToast(`${file.name} added to ${slot.label}`);
        setAddingToVersion(false);
      } catch (error) {
        logger.captureException(error, { source: "document-slots/add-to-version" });
        showApiErrorToast(error, `Couldn't add ${file.name} to ${slot.label}.`);
      } finally {
        files.actions.clearFiles();
      }
      return;
    }
    const valid = await form.trigger();
    if (!valid) {
      files.actions.clearFiles();
      return;
    }
    const { issued_on, expires_on } = form.getValues();
    try {
      await upload.mutateAsync({
        files: [file],
        slot_code: slot.code,
        ...(issued_on ? { issued_on } : {}),
        ...(expires_on ? { expires_on } : {}),
      });
      showSuccessToast(
        issued_on || expires_on
          ? `${slot.label} uploaded`
          : `${slot.label} uploaded — reading the dates from the file`,
      );
      reset(EMPTY_DATES);
      setShowDates(false);
    } catch (error) {
      logger.captureException(error, { source: "document-slots/upload-slot" });
      showApiErrorToast(error, `Couldn't upload ${slot.label}.`);
    } finally {
      files.actions.clearFiles();
    }
  };

  // `useFileUpload` calls the latest `onFilesChange`, so the handler sees the slot on screen.
  const files = useUploadFiles({
    multiple: false,
    accept: BINDER_UPLOAD_ACCEPT,
    maxSize: BINDER_UPLOAD_MAX_SIZE,
    onFilesChange: (picked) => {
      const file = picked[0]?.file;
      if (file instanceof File) void send(file);
    },
  });

  const openFile = (file: SlotFileRead, mode: "view" | "download") => {
    openDocumentFile(owner, file.uuid, mode).catch((error: unknown) => {
      logger.captureException(error, { source: "document-slots/open-slot" });
      showApiErrorToast(error, `Couldn't open ${file.name}.`);
    });
  };

  const deleteCurrent = () => {
    const file = deleting;
    if (!file) return;
    remove
      .mutateAsync(file.uuid)
      .then(() => {
        showSuccessToast(`${file.name} deleted`);
        setDeleting(null);
      })
      .catch((error: unknown) => {
        logger.captureException(error, { source: "document-slots/delete-slot-file" });
        showDeleteErrorToast(error, `Couldn't delete ${file.name}.`);
      });
  };

  const rereadCurrent = () => {
    const file = current;
    if (!slot || !file) return;
    readAgain
      .mutateAsync({ slotCode: slot.code, fileUuid: file.uuid })
      .then(() => showSuccessToast(`Reading the dates of ${file.name} again`))
      .catch((error: unknown) => {
        logger.captureException(error, { source: "document-slots/read-again" });
        showApiErrorToast(error, `Couldn't read ${file.name} again.`);
      });
  };

  const canOpen = slot?.can_open !== false;
  // Hire-time driver documents are changed on the hiring case; a restricted slot needs its permission.
  const canUpload = Boolean(
    slot && canUpdate && slot.can_upload && canOpen && !slot.filed_on_hiring_case,
  );
  const currentFiles = slot ? slotFiles(slot) : [];
  // The version's first file stands for it: Update dates / Read again act on the whole version.
  const current = currentFiles[0] ?? null;
  const versions = slot ? slotVersions(slot) : [];
  // Restricted and not yours to open: the slot is on file but sends no files.
  const hiddenOnFile = slot !== null && !canOpen && isSlotOnFile(slot);
  const canAddToVersion = owner.type === "driver" && canUpload && current !== null;
  const readOnlyNote = slot ? slotReadOnlyNote(slot, documentOwnerNoun(owner)) : null;
  const busy = upload.isPending || remove.isPending || readAgain.isPending;
  const reading = slot ? isSlotReading(slot) : false;
  const failed = slot ? isSlotReadingFailed(slot) : false;
  const toCheck = slot ? isSlotDatesToCheck(slot) : false;
  // Changing dates or rereading needs the slot to take files here (a carrier slot doesn't).
  const canEditDates = canUpload && current !== null && !reading;
  const canReread = canUpload && slot !== null && canReadSlotAgain(slot);
  const fileActions: DocumentSlotModalFileAction[] = [
    ...(canEditDates
      ? [{ label: "Update dates", icon: IconCalendar, onSelect: () => setDatesOpen(true) }]
      : []),
    ...(canReread ? [{ label: "Read again", icon: IconRefreshCw, onSelect: rereadCurrent }] : []),
  ];
  const datesActions =
    canEditDates || canReread ? (
      <div className="flex flex-wrap gap-2">
        {canEditDates ? (
          <Button
            type="button"
            variant="outline"
            className="h-8 px-3"
            onClick={() => setDatesOpen(true)}
          >
            Update dates
          </Button>
        ) : null}
        {canReread ? (
          <Button
            type="button"
            variant="outline"
            className="h-8 px-3"
            disabled={readAgain.isPending}
            onClick={rereadCurrent}
          >
            {readAgain.isPending ? "Reading…" : "Read again"}
          </Button>
        ) : null}
      </div>
    ) : null;

  return (
    <>
      <DocumentSlotModal
        open={open && slot !== null}
        onOpenChange={(next) => {
          if (!busy) onOpenChange(next);
        }}
        title={slot?.label ?? ""}
        file={
          slot && current
            ? {
                name: current.name,
                subline: documentSlotSubline(slot),
                onView: canReadFiles ? () => openFile(current, "view") : undefined,
                onDownload: canReadFiles ? () => openFile(current, "download") : undefined,
                actions: fileActions,
                onDelete: canDeleteFiles && canUpload ? () => setDeleting(current) : undefined,
              }
            : slot && hiddenOnFile
              ? { name: "On file — restricted", subline: documentSlotSubline(slot) }
              : null
        }
        moreFiles={currentFiles.slice(1).map((file) => ({
          name: file.name,
          subline: "Same version",
          onView: canReadFiles ? () => openFile(file, "view") : undefined,
          onDownload: canReadFiles ? () => openFile(file, "download") : undefined,
          onDelete: canDeleteFiles && canUpload ? () => setDeleting(file) : undefined,
        }))}
        emptyText={readOnlyNote ? "Nothing on file." : "Nothing on file yet."}
        beforeUpload={
          slot ? (
            <>
              {reading ? (
                <p className="text-sm/5 font-medium text-label-secondary">
                  Reading the dates from the file… This usually takes under a minute.
                </p>
              ) : failed ? (
                <div className="flex flex-col gap-2">
                  <p className="text-sm/5 font-medium text-accent-red">
                    Couldn&apos;t read the dates from this file. Enter them yourself, or read it
                    again.
                  </p>
                  {datesActions}
                </div>
              ) : slot.needs_expiry_date ? (
                <div className="flex flex-col gap-2">
                  <p className="text-sm/5 font-medium text-accent-red">
                    The file on record has no expiry date.
                  </p>
                  {datesActions}
                </div>
              ) : toCheck ? (
                <div className="flex flex-col gap-2">
                  <p className="text-sm/5 font-medium text-accent-orange">
                    These dates were read from the file. Please check them.
                  </p>
                  {canEditDates ? (
                    <Button
                      type="button"
                      variant="outline"
                      className="h-8 self-start px-3"
                      onClick={() => setDatesOpen(true)}
                    >
                      Update dates
                    </Button>
                  ) : null}
                </div>
              ) : null}
              {readOnlyNote ? (
                <p className="text-sm/5 font-medium text-label-tertiary">{readOnlyNote}</p>
              ) : null}

              {slot.filed_on_hiring_case && hiringCaseHref ? (
                <ScopedLink
                  href={hiringCaseHref}
                  className="self-start text-sm/5 font-semibold text-primary underline-offset-2 hover:underline"
                >
                  Open the hiring case
                </ScopedLink>
              ) : null}

              {versions.length > 0 ? (
                <section className="flex flex-col gap-1.5" aria-label="Earlier versions">
                  <h3 className="text-sm/5 font-medium text-label-secondary">Earlier versions</h3>
                  {!canOpen ? (
                    <p className="text-sm/5 text-label-tertiary">
                      {versions.length === 1
                        ? "1 earlier version"
                        : `${versions.length} earlier versions`}
                    </p>
                  ) : (
                    <ul className="flex flex-col divide-y divide-line rounded-2xl border border-line">
                      {versions.map((version, index) => (
                        <li
                          key={version.files?.[0]?.uuid ?? index}
                          className="flex flex-col px-3 py-2"
                        >
                          <p className="text-sm/5 text-label-tertiary">
                            {slotVersionLine(version)}
                          </p>
                          {(version.files ?? []).map((file) => (
                            <div key={file.uuid} className="flex items-center gap-2.5 py-1">
                              <IconFile06
                                className="size-5 shrink-0 text-label-secondary"
                                aria-hidden="true"
                              />
                              <p
                                className="min-w-0 flex-1 truncate text-sm/5 font-medium text-label"
                                title={file.name}
                              >
                                {file.name}
                              </p>
                              {canReadFiles ? (
                                <div className="flex shrink-0 items-center gap-1">
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="size-8"
                                    aria-label={`View ${file.name}`}
                                    onClick={() => openFile(file, "view")}
                                  >
                                    <IconEye className="size-4" aria-hidden="true" />
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    className="size-8"
                                    aria-label={`Download ${file.name}`}
                                    onClick={() => openFile(file, "download")}
                                  >
                                    <IconDownload01 className="size-4" aria-hidden="true" />
                                  </Button>
                                </div>
                              ) : null}
                            </div>
                          ))}
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              ) : null}

              {canAddToVersion ? (
                <label className="flex cursor-pointer items-center gap-2 self-start text-sm/5 font-medium text-label-secondary">
                  <input
                    type="checkbox"
                    className="size-4 accent-primary"
                    checked={addingToVersion}
                    onChange={(event) => {
                      setAddingToVersion(event.target.checked);
                      if (event.target.checked) setShowDates(false);
                    }}
                  />
                  Add the next file to this version (the back of a card) — it keeps these dates
                </label>
              ) : null}

              {canUpload && !addingToVersion ? (
                <button
                  type="button"
                  aria-expanded={showDates}
                  onClick={() => setShowDates((value) => !value)}
                  className="flex cursor-pointer items-center gap-1 self-start rounded-sm text-sm/5 font-medium text-label-secondary outline-none hover:text-label focus-visible:ring-2 focus-visible:ring-ring"
                >
                  Enter dates yourself
                  <IconChevronDown
                    className={cn("size-4 transition-transform", showDates && "rotate-180")}
                    aria-hidden="true"
                  />
                </button>
              ) : null}
              {canUpload && showDates && !addingToVersion ? (
                <Form {...form}>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <EditDateField
                      control={form.control}
                      name="issued_on"
                      label="Issue date"
                      disabled={upload.isPending}
                    />
                    <EditDateField
                      control={form.control}
                      name="expires_on"
                      label="Expiry date"
                      disabled={upload.isPending}
                    />
                  </div>
                  <p className="mt-2 text-sm/5 text-label-tertiary">
                    Leave them empty to have the dates read from the file.
                  </p>
                </Form>
              ) : null}

              {extras}
            </>
          ) : null
        }
        upload={
          canUpload
            ? {
                files,
                isPending: upload.isPending,
                caption: "PDF or a photo (JPG, PNG, WEBP or HEIC), up to 50 MB",
              }
            : null
        }
      />

      <DocumentDatesDialog
        owner={owner}
        slotCode={slot?.code ?? null}
        slotLabel={slot?.label ?? ""}
        file={current}
        open={datesOpen && slot !== null}
        onOpenChange={setDatesOpen}
      />

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(next) => {
          if (!next && !remove.isPending) setDeleting(null);
        }}
        title={`Delete ${deleting?.name ?? "this file"}?`}
        description="The file is removed from the File Manager for good. An earlier version of this document, if any, becomes the current one."
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        isPending={remove.isPending}
        onConfirm={deleteCurrent}
      />
    </>
  );
}
