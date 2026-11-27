"use client";

import { useEffect, useRef, useState } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";

import { useUploadFiles } from "@/shared/hooks";
import type {
  ArReconciliationDetailRead,
  ArReconciliationSourceFileResponse,
} from "@/shared/api/generated/models";
import {
  EditSelectField,
  FormModal,
  UploadDropzone,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import { IconAlertTriangle, IconFile06 } from "@/shared/ui/icons";

import {
  useCreateArReconciliationMutation,
  useDeleteArReconciliationMutation,
  useUploadArReconciliationReportMutation,
} from "../hooks/use-ar-reconciliation-mutations";
import { getArReconciliationErrorDetail } from "../lib/reconciliation-errors";
import {
  AR_RECONCILIATION_COLUMN_MAPPING_DEFAULTS,
  arReconciliationColumnMappingSchema,
  arReconciliationColumnMappingToJson,
  type ArReconciliationColumnMappingValues,
} from "../model/reconciliation-column-mapping";
import {
  arReconciliationSelectionToBody,
  type ArReconciliationInvoiceSelection,
} from "../model/reconciliation-invoice-selection";

/** The payer's report formats the backend reads. */
const REPORT_ACCEPT = ".xlsx,.csv";

/** A report whose headers the backend couldn't place — the headers it did find. */
interface UnreadableReport {
  headers: string[];
}

export interface ArReconciliationAddFileDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The invoices the page's "Next" picked — the run is created from them on this "Save". */
  selection: ArReconciliationInvoiceSelection | null;
  /** The picker's own query, which select-all hands the server instead of uuids. */
  list: { filters: string | undefined; search: string | undefined };
  /**
   * The run's company as `companyUuidToSend` resolved it — `undefined` when the page is
   * scoped to that one company (the backend defaults to it).
   */
  companyUuid?: string;
  /** The run exists and its report is read — the caller takes the user to it. */
  onUploaded: (run: ArReconciliationDetailRead) => void;
}

/**
 * "Add file" (Figma 4602:71930): the payer's remittance report for the invoices just
 * picked. "Save" creates the draft (`POST /reconciliations`) and reads the file into it
 * (`POST /reconciliations/{uuid}/source-file`); the caller then opens the run.
 *
 * When the backend can't recognise the columns it answers 422 with the headers it saw;
 * the modal then asks which is which, and "Save" resends the same file with a
 * `column_mapping`. Leaving before a report is read discards the draft — the run was only
 * ever a vehicle for the file.
 */
export function ArReconciliationAddFileDialog({
  open,
  onOpenChange,
  selection,
  list,
  companyUuid,
  onUploaded,
}: ArReconciliationAddFileDialogProps) {
  const createMutation = useCreateArReconciliationMutation();
  const uploadMutation = useUploadArReconciliationReportMutation();
  const deleteMutation = useDeleteArReconciliationMutation();

  // The draft this modal made on a first "Save". A ref, not state: the retry and the
  // discard must see it the moment `create` returns, not a render later.
  const runUuidRef = useRef<string | null>(null);
  const [unreadable, setUnreadable] = useState<UnreadableReport | null>(null);
  const isSaving = createMutation.isPending || uploadMutation.isPending;
  const isBusy = isSaving || deleteMutation.isPending;

  // One report: a new drop replaces the picked one.
  const files = useUploadFiles({ multiple: false, accept: REPORT_ACCEPT });
  const pickedFile = files.getValidFiles()[0];
  const { clearFiles } = files.actions;
  const mappingForm = useForm<ArReconciliationColumnMappingValues>({
    resolver: zodResolver(
      arReconciliationColumnMappingSchema,
    ) as unknown as Resolver<ArReconciliationColumnMappingValues>,
    defaultValues: AR_RECONCILIATION_COLUMN_MAPPING_DEFAULTS,
  });

  useEffect(() => {
    if (!open) return;
    runUuidRef.current = null;
    clearFiles();
    setUnreadable(null);
    mappingForm.reset(AR_RECONCILIATION_COLUMN_MAPPING_DEFAULTS);
  }, [open, mappingForm, clearFiles]);

  // A different file makes the column question moot — its headers are unknown until sent.
  useEffect(() => {
    setUnreadable(null);
    mappingForm.reset(AR_RECONCILIATION_COLUMN_MAPPING_DEFAULTS);
  }, [pickedFile, mappingForm]);

  const finish = (response: ArReconciliationSourceFileResponse) => {
    const skipped = response.rows_skipped?.length ?? 0;
    showSuccessToast(
      skipped > 0
        ? `Read ${response.rows_read} rows, skipped ${skipped}.`
        : `Read ${response.rows_read} rows.`,
    );
    // Read in — the draft is the user's now, not this modal's to discard.
    runUuidRef.current = null;
    onOpenChange(false);
    onUploaded(response.reconciliation);
  };

  const save = async (file: File, columnMapping?: string) => {
    if (!selection) return;
    let runUuid = runUuidRef.current;
    if (!runUuid) {
      try {
        const run = await createMutation.mutateAsync(
          arReconciliationSelectionToBody(selection, list, companyUuid),
        );
        runUuid = run.uuid;
        runUuidRef.current = runUuid;
      } catch (error) {
        // 400 "None of the chosen invoices are open with a balance owing." and 422 "All
        // invoices must belong to one company; the selection spans N." read as-is.
        showApiErrorToast(error, "Could not create the reconciliation");
        return;
      }
    }
    try {
      finish(await uploadMutation.mutateAsync({ runUuid, file, columnMapping }));
    } catch (error) {
      const detail = getArReconciliationErrorDetail(error);
      if (detail?.code === "reconciliation_file_unreadable") {
        setUnreadable({ headers: detail.items });
        return;
      }
      showApiErrorToast(error, "Could not read the report");
    }
  };

  // After a 422 the same "Save" sends the file again, now with the columns named.
  const onSave = () => {
    if (!pickedFile) return;
    if (!unreadable) {
      void save(pickedFile);
      return;
    }
    void mappingForm.handleSubmit((values) =>
      save(pickedFile, arReconciliationColumnMappingToJson(values)),
    )();
  };

  const close = async () => {
    const runUuid = runUuidRef.current;
    if (runUuid) {
      try {
        await deleteMutation.mutateAsync(runUuid);
      } catch (error) {
        showApiErrorToast(error, "Could not discard the draft reconciliation");
        return;
      }
      runUuidRef.current = null;
    }
    onOpenChange(false);
  };

  const headerOptions = (unreadable?.headers ?? []).map((header) => ({
    value: header,
    label: header,
  }));

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (next) return;
        if (!isBusy) void close();
      }}
      title="Add file"
      // Every file-upload modal is 660px (the candidate document slot, Figma 5538:80359).
      size="md"
      footer={
        <>
          <Button
            type="button"
            variant="outline"
            className="h-9 min-w-20 rounded-xl border-line shadow-none"
            disabled={isBusy}
            onClick={() => void close()}
          >
            Cancel
          </Button>
          <Button
            type="button"
            className="h-9 min-w-20 rounded-xl px-4 shadow-none"
            disabled={!pickedFile || isBusy}
            onClick={onSave}
          >
            {isSaving ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                Saving…
              </>
            ) : (
              "Save"
            )}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-2.5">
          <UploadDropzone
            files={files}
            title="Upload file"
            caption="Upload files to compare invoices"
            zoneClassName="h-[260px] gap-1.5 border-2 bg-surface-card"
            showFileList={false}
          />
          {pickedFile ? (
            <PickedReport name={pickedFile.name} unreadable={Boolean(unreadable)} />
          ) : null}
        </div>

        {unreadable ? (
          <Form {...mappingForm}>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                onSave();
              }}
              className="flex flex-col gap-2"
            >
              <div className="flex items-center gap-3">
                <p className="text-base/5 font-semibold whitespace-nowrap text-label">
                  Select columns to use and save again
                </p>
                <div className="h-px flex-1 bg-line" aria-hidden="true" />
              </div>
              <EditSelectField
                control={mappingForm.control}
                name="amount"
                label="Amount paid"
                options={headerOptions}
                required
              />
              <EditSelectField
                control={mappingForm.control}
                name="invoice_ref"
                label="Invoice number"
                options={headerOptions}
              />
              <EditSelectField
                control={mappingForm.control}
                name="load_ref"
                label="Load number"
                options={headerOptions}
              />
              <EditSelectField
                control={mappingForm.control}
                name="fee"
                label="Fee (kept by the payer)"
                options={headerOptions}
              />
            </form>
          </Form>
        ) : null}
      </div>
    </FormModal>
  );
}

/**
 * The picked report (Figma 4673:92587) and, when the backend couldn't place its columns,
 * the red strip tucked under it (4673:92582).
 */
function PickedReport({ name, unreadable }: { name: string; unreadable: boolean }) {
  return (
    <div className="flex flex-col">
      <div className="relative z-10 flex h-[50px] items-center gap-2.5 rounded-xl border border-line bg-surface px-3">
        <IconFile06 className="size-5 shrink-0 text-label-secondary" aria-hidden="true" />
        <span className="truncate text-sm font-medium text-label-secondary">{name}</span>
      </div>
      {unreadable ? (
        <div
          role="alert"
          className="-mt-3 flex items-center gap-3 rounded-b-xl border border-line bg-accent-red/5 px-3 pt-6 pb-3"
        >
          <IconAlertTriangle className="size-5 shrink-0 text-accent-red" aria-hidden="true" />
          <p className="text-xs/4 font-medium text-accent-red">
            Could not find a column for an amount paid and an invoice or load number. Choose which
            columns to use.
          </p>
        </div>
      ) : null}
    </div>
  );
}
