"use client";

import { useEffect, useState, type ReactNode } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { useShallow } from "zustand/react/shallow";

import type {
  ExpectedColumn,
  ImportCommitResponse,
  ImportKind,
  ImportPreviewResponse,
} from "@/shared/api/generated/models";
import { cn } from "@/shared/lib/cn";
import { getApiErrorMessage } from "@/shared/lib";
import { canDo } from "@/shared/rbac";
import { companyUuidSchema, useTargetCompanyUuid } from "@/shared/tenancy";
import { CompanyField, ScopedLink, setCompanyChoiceError } from "@/shared/ui";
import { useFileUpload, type FileWithPreview } from "@/shared/hooks/use-file-upload";
import { Dialog, DialogClose, DialogContent, DialogTitle } from "@/shared/ui/components/dialog";
import { Form } from "@/shared/ui/components/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { IconArrowNarrowLeft, IconInfoCircle, IconTrash01 } from "@/shared/ui/icons";

import { useTaskStore } from "@/entities/task/model/task-store";

import {
  useImportCommitAsyncMutation,
  useImportCommitMutation,
  useImportPreviewMutation,
  useImportSchemaQuery,
} from "../hooks/use-imports";
import { useImportStore } from "../model/use-import-store";

import { IMPORT_KIND_PERMISSION } from "../lib/import-kind-permission";
import { KIND_LABELS } from "../lib/kind-labels";
import { unassignedQueueHref } from "../lib/unassigned-queue-href";

type WizardStep = "upload" | "mapping" | "preview" | "result";

const STEP_TITLES = ["Upload file", "Matching columns", "Preview"] as const;

const STEP_INDEX: Record<WizardStep, number> = {
  upload: 0,
  mapping: 1,
  preview: 2,
  result: 2,
};

/** Sentinel for "this column is not imported" — shadcn Select can't hold "". */
const NOT_MAPPED = "__not_mapped__";

/** Above this row count the commit goes background (`commit-async` + SSE
 * progress card) — a synchronous request would risk a gateway timeout. */
const ASYNC_ROWS_THRESHOLD = 1000;

/**
 * The wizard's one RHF field: the company the sheet is imported into. A run
 * belongs to one company from preview on; under several selected companies
 * the backend refuses a preview without it — for every kind.
 */
const importCompanySchema = z.object({ company_uuid: companyUuidSchema(true) });
type ImportCompanyValues = z.infer<typeof importCompanySchema>;

/* Chevron ribbons (mock 1130:72447): flat pills with a notch cut on the
   meeting edges and a 10px overlap — same geometry as the load stepper. */
const NOTCH = "10px";
const CLIP_FIRST = `polygon(0 0, calc(100% - ${NOTCH}) 0, 100% 50%, calc(100% - ${NOTCH}) 100%, 0 100%)`;
const CLIP_MIDDLE = `polygon(0 0, calc(100% - ${NOTCH}) 0, 100% 50%, calc(100% - ${NOTCH}) 100%, 0 100%, ${NOTCH} 50%)`;
const CLIP_LAST = `polygon(0 0, 100% 0, 100% 100%, 0 100%, ${NOTCH} 50%)`;

function WizardStepper({
  activeIndex,
  onBack,
  onNext,
  canGoBack,
  canGoNext,
}: {
  activeIndex: number;
  onBack: () => void;
  onNext: () => void;
  canGoBack: boolean;
  canGoNext: boolean;
}) {
  // The mock reserves the arrows' slots on every step but only draws them when
  // usable — `invisible` keeps the pills from jumping between steps.
  const arrowClassName =
    "flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-label";
  return (
    <div className="flex items-center gap-3 rounded-2xl bg-surface-card p-4">
      <button
        type="button"
        aria-label="Previous step"
        className={cn(arrowClassName, !canGoBack && "invisible")}
        onClick={onBack}
      >
        <IconArrowNarrowLeft className="h-4 w-4" />
      </button>
      <div className="flex min-w-0 flex-1 items-center">
        {STEP_TITLES.map((title, index) => (
          <div
            key={title}
            className={cn(
              "flex h-8 min-w-0 flex-1 items-center justify-center text-sm font-medium text-white",
              index > 0 && "-ml-1.5",
              index === 0 && "rounded-l-[10px]",
              index === STEP_TITLES.length - 1 && "rounded-r-[10px]",
              index <= activeIndex ? "bg-primary" : "bg-primary-disabled",
            )}
            style={{
              clipPath:
                index === 0
                  ? CLIP_FIRST
                  : index === STEP_TITLES.length - 1
                    ? CLIP_LAST
                    : CLIP_MIDDLE,
            }}
          >
            <span className="truncate px-4">{title}</span>
          </div>
        ))}
      </div>
      <button
        type="button"
        aria-label="Next step"
        className={cn(arrowClassName, !canGoNext && "invisible")}
        onClick={onNext}
      >
        <IconArrowNarrowLeft className="h-4 w-4 rotate-180" />
      </button>
    </div>
  );
}

function UploadStep({
  companyField,
  needsCompany,
  providers,
  provider,
  onProviderChange,
  onFiles,
  isPending,
  error,
}: {
  /** The target-company field — renders nothing under one selected company. */
  companyField: ReactNode;
  /** No target company yet (several selected, none picked): uploads wait for it. */
  needsCompany: boolean;
  providers: string[];
  provider: string;
  onProviderChange: (value: string) => void;
  onFiles: (files: FileWithPreview[]) => void;
  isPending: boolean;
  error: string | null;
}) {
  const [{ isDragging, errors }, actions] = useFileUpload({
    accept: ".csv,.xlsx,.xls",
    onFilesAdded: onFiles,
  });
  const needsProvider = providers.length > 0 && !provider;
  const blocked = needsCompany || needsProvider;

  return (
    <div className="flex flex-col gap-3">
      {companyField}
      {providers.length > 0 ? (
        <Select value={provider} onValueChange={onProviderChange}>
          <SelectTrigger className="h-10 w-full rounded-xl border-line text-sm font-medium text-label shadow-none sm:w-64">
            <SelectValue placeholder="Provider" />
          </SelectTrigger>
          <SelectContent>
            {providers.map((entry) => (
              <SelectItem key={entry} value={entry}>
                {entry}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      ) : null}

      {/* Mock 1136:74164: the whole step is one big dashed drop area. */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => !isPending && !blocked && actions.openFileDialog()}
        onKeyDown={(e) => e.key === "Enter" && !isPending && !blocked && actions.openFileDialog()}
        onDragEnter={actions.handleDragEnter}
        onDragLeave={actions.handleDragLeave}
        onDragOver={actions.handleDragOver}
        // A dropped file would bypass the company / provider pick.
        onDrop={(event) => {
          if (blocked || isPending) {
            event.preventDefault();
            return;
          }
          actions.handleDrop(event);
        }}
        className={cn(
          "flex min-h-[400px] cursor-pointer flex-col items-center justify-center gap-1.5 rounded-3xl border border-dashed bg-surface-card transition-colors",
          isDragging ? "border-primary bg-primary/5" : "border-line",
          (isPending || blocked) && "cursor-default opacity-60",
        )}
      >
        <input {...actions.getInputProps()} className="sr-only" />
        {isPending ? (
          <span className="text-base leading-[22px] font-medium text-label">Reading file…</span>
        ) : (
          <>
            <span className="text-base leading-[22px] font-medium text-label">
              {needsCompany
                ? "Pick a company first"
                : needsProvider
                  ? "Pick a provider first"
                  : "Upload your file"}
            </span>
            <span className="text-sm leading-5 text-primary">
              Select your sheet in xlsx or csv format or drag &amp; drop
            </span>
          </>
        )}
      </div>

      {error || errors.length > 0 ? (
        <p className="text-sm text-status-red">{error ?? errors[0]}</p>
      ) : null}
    </div>
  );
}

function MappingStep({
  columns,
  headers,
  mapping,
  onChange,
}: {
  columns: ExpectedColumn[];
  headers: string[];
  mapping: Record<string, string>;
  onChange: (field: string, header: string) => void;
}) {
  return (
    <div className="flex flex-col gap-2 rounded-2xl border border-line bg-surface p-4">
      <div className="grid grid-cols-2 gap-2">
        <div className="text-center text-sm font-semibold text-label">What columns we expect</div>
        <div className="text-center text-sm font-semibold text-label">Your columns</div>
      </div>
      <div className="flex max-h-[340px] flex-col gap-1 overflow-y-auto pr-0.5">
        {columns.map((column) => {
          const value = mapping[column.field] ?? "";
          const missingRequired = column.required && !value;
          return (
            <div key={column.field} className="grid grid-cols-2 items-center gap-2">
              <div className="flex items-center gap-1.5">
                <div
                  className={cn(
                    "flex h-10 min-w-0 flex-1 items-center rounded-xl border bg-surface-card px-3 text-sm font-medium text-label",
                    missingRequired ? "border-status-red" : "border-line",
                  )}
                >
                  <span className="truncate">{column.label}</span>
                  {column.required ? <span className="ml-0.5 text-status-red">*</span> : null}
                  {column.hint ? (
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span className="ml-auto flex shrink-0 cursor-default items-center pl-2 text-label-tertiary hover:text-label-secondary">
                          <IconInfoCircle className="h-4 w-4" />
                        </span>
                      </TooltipTrigger>
                      <TooltipContent className="max-w-70">{column.hint}</TooltipContent>
                    </Tooltip>
                  ) : null}
                </div>
                {!column.required ? (
                  <button
                    type="button"
                    aria-label={`Don't import ${column.label}`}
                    disabled={!value}
                    onClick={() => onChange(column.field, "")}
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-line bg-surface text-label hover:bg-surface-secondary disabled:opacity-40"
                  >
                    <IconTrash01 className="h-4 w-4" />
                  </button>
                ) : null}
              </div>
              <Select
                value={value || NOT_MAPPED}
                onValueChange={(next) => onChange(column.field, next === NOT_MAPPED ? "" : next)}
              >
                <SelectTrigger
                  className={cn(
                    "h-10 w-full rounded-xl border-line text-sm font-medium shadow-none",
                    value ? "text-label" : "text-label-tertiary",
                  )}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NOT_MAPPED}>Not mapped</SelectItem>
                  {headers.map((header) => (
                    <SelectItem key={header} value={header}>
                      {header}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function PreviewStep({
  run,
  mapping,
}: {
  run: ImportPreviewResponse;
  mapping: Record<string, string>;
}) {
  const mappedColumns = run.expected_columns.filter((column) => mapping[column.field]);
  return (
    // min-w-0 keeps the wide sample table scrolling inside its own container
    // instead of propagating its intrinsic width up and stretching the dialog.
    <div className="flex min-w-0 flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-label-secondary">
        <span>
          <span className="font-semibold text-label">{run.row_count}</span> rows in the file
        </span>
        {run.unmapped_headers.length > 0 ? (
          <span>{run.unmapped_headers.length} file columns will be ignored</span>
        ) : null}
      </div>
      {run.date_warning ? (
        <p className="rounded-xl border border-line bg-surface-secondary px-3 py-2 text-sm text-label">
          ⚠️ {run.date_warning}
        </p>
      ) : null}
      <div className="max-h-[300px] overflow-auto rounded-xl border border-line">
        <table className="w-full min-w-max border-collapse text-sm">
          <thead className="sticky top-0 bg-surface-secondary">
            <tr>
              {mappedColumns.map((column) => (
                <th
                  key={column.field}
                  className="px-3 py-2 text-left font-medium whitespace-nowrap text-label-secondary"
                >
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {run.sample_rows.map((row, rowIndex) => (
              <tr key={rowIndex} className="border-t border-line">
                {mappedColumns.map((column) => {
                  const raw = row[mapping[column.field]!];
                  return (
                    <td key={column.field} className="px-3 py-2 whitespace-nowrap text-label">
                      {raw == null || raw === "" ? "—" : String(raw)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[13px] text-label-tertiary">
        A sample of how the rows will be imported. Nothing is written until you press Import.
      </p>
    </div>
  );
}

function ResultStep({
  result,
  kind,
  onOpenQueue,
}: {
  result: ImportCommitResponse;
  kind: ImportKind | null;
  /** Close the wizard when the operator follows the queue link. */
  onOpenQueue: () => void;
}) {
  const { stats } = result;
  const failed = result.status === "failed";
  const tiles: Array<{ label: string; value: number; tone?: "green" | "red" }> = [
    { label: "Created", value: stats.created ?? 0, tone: "green" },
    { label: "Updated", value: stats.updated ?? 0 },
    { label: "Skipped", value: stats.skipped ?? 0 },
    {
      label: "Failed",
      value: stats.failed ?? 0,
      tone: (stats.failed ?? 0) > 0 ? "red" : undefined,
    },
  ];
  // fuel_stop-only counters — the backend sends null for every other kind.
  // prices_recorded counts CHANGED prices only, so 0 on a re-upload is correct.
  if (stats.prices_recorded != null) {
    tiles.push({ label: "Prices recorded", value: stats.prices_recorded });
  }
  if (stats.without_price != null) {
    tiles.push({ label: "Without price", value: stats.without_price });
  }
  if (stats.duplicate_in_sheet != null) {
    tiles.push({ label: "Duplicates in sheet", value: stats.duplicate_in_sheet });
  }
  // fuel / toll: rows whose card / tag resolved to no company that day. They
  // are imported but cannot be charged until someone files them.
  const unassigned = stats.unassigned ?? 0;
  if (stats.unassigned != null) {
    tiles.push({
      label: "Unassigned",
      value: unassigned,
      tone: unassigned > 0 ? "red" : undefined,
    });
  }
  const queueHref = unassigned > 0 ? unassignedQueueHref(kind) : null;
  const withoutLocation = stats.without_location ?? 0;
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4">
      <p className={cn("text-sm font-semibold", failed ? "text-status-red" : "text-label")}>
        {failed ? "Import failed" : "Import finished"}
      </p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {tiles.map((tile) => (
          <div
            key={tile.label}
            className="flex flex-col gap-0.5 rounded-xl border border-line px-3 py-2.5"
          >
            <span className="text-[13px] font-medium text-label-secondary">{tile.label}</span>
            <span
              className={cn(
                "text-xl leading-7 font-semibold",
                tile.tone === "green" && tile.value > 0
                  ? "text-primary"
                  : tile.tone === "red"
                    ? "text-status-red"
                    : "text-label",
              )}
            >
              {tile.value}
            </span>
          </div>
        ))}
      </div>
      {queueHref ? (
        <p className="text-sm text-label">
          {`${unassigned} ${unassigned === 1 ? "row" : "rows"} could not be filed under a company. `}
          <ScopedLink
            href={queueHref}
            onClick={onOpenQueue}
            className="font-medium text-primary hover:underline"
          >
            Review in the Unassigned queue
          </ScopedLink>
        </p>
      ) : null}
      {withoutLocation > 0 ? (
        <p className="rounded-xl border border-accent-orange/40 bg-accent-orange/10 px-3 py-2 text-sm text-label">
          {/* Template literal on purpose — JSX swallows the space at an
              expression/newline boundary ("370 stopsimported"). */}
          {`${withoutLocation} ${withoutLocation === 1 ? "stop" : "stops"} imported without coordinates — they'll be geocoded from their address in the background. If the sheet has latitude/longitude columns, check they were mapped.`}
        </p>
      ) : null}
      {stats.errors && stats.errors.length > 0 ? (
        <div className="flex max-h-[220px] flex-col gap-1 overflow-y-auto rounded-xl border border-line p-3">
          {stats.errors.map((error, index) => (
            <p key={index} className="text-sm text-label">
              {error.row != null ? <span className="font-medium">Row {error.row}: </span> : null}
              <span className="text-label-secondary">{error.message}</span>
            </p>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Import wizard (Figma 1130:72447, without the Add card/Import tabs and
 * "+ Add column" — the expected columns come fixed from
 * `GET /imports/{kind}/schema`): upload a CSV/XLSX, fix the auto-matched
 * column mapping, check the sample, commit. The file is uploaded once at
 * preview; commit sends only the final mapping (BAC-286). Mounted globally
 * next to `ExportDialog` and opened via `useImportStore`.
 */
export function ImportDialog() {
  const { kind, invalidateKeys, isDialogOpen, closeImport } = useImportStore(
    useShallow((s) => ({
      kind: s.kind,
      invalidateKeys: s.invalidateKeys,
      isDialogOpen: s.isDialogOpen,
      closeImport: s.closeImport,
    })),
  );
  const queryClient = useQueryClient();

  const schemaQuery = useImportSchemaQuery(kind);
  const previewMutation = useImportPreviewMutation();
  const commitMutation = useImportCommitMutation();
  const commitAsyncMutation = useImportCommitAsyncMutation();
  const addTask = useTaskStore((state) => state.addTask);

  const [step, setStep] = useState<WizardStep>("upload");
  const [run, setRun] = useState<ImportPreviewResponse | null>(null);
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [provider, setProvider] = useState("");

  const companyForm = useForm<ImportCompanyValues>({
    resolver: zodResolver(importCompanySchema),
    defaultValues: { company_uuid: "" },
  });
  const pickedCompany = useWatch({ control: companyForm.control, name: "company_uuid" });
  // The pick, else `?target_company=`, else the page's one company; `null` =
  // several are possible and none is chosen — never a silent default, a
  // statement in the wrong company is a money error.
  const targetCompanyUuid = useTargetCompanyUuid(pickedCompany || null);

  // A previewed run belongs to the company it was uploaded for: a different
  // pick (back on the upload step) must upload again, not commit the old run.
  useEffect(() => {
    setRun(null);
  }, [targetCompanyUuid]);

  useEffect(() => {
    if (isDialogOpen) {
      setStep("upload");
      setRun(null);
      setMapping({});
      setProvider("");
      companyForm.reset({ company_uuid: "" });
      previewMutation.reset();
      commitMutation.reset();
      commitAsyncMutation.reset();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset only on open
  }, [isDialogOpen]);

  const requiredUnmapped =
    run?.expected_columns.filter((column) => column.required && !mapping[column.field]) ?? [];

  const handleFiles = (files: FileWithPreview[]) => {
    const file = files[0]?.file;
    if (!kind || !(file instanceof File) || !targetCompanyUuid) return;
    previewMutation.mutate(
      { kind, file, provider: provider || undefined, companyUuid: targetCompanyUuid },
      {
        // The "choose one company" 422 belongs on the field, not under the drop area.
        onError: (error) => {
          if (setCompanyChoiceError(error, companyForm.setError)) previewMutation.reset();
        },
        onSuccess: (response) => {
          setRun(response);
          const initial: Record<string, string> = {};
          for (const column of response.expected_columns) {
            initial[column.field] = column.mapped_to ?? "";
          }
          setMapping(initial);
          setStep("mapping");
        },
      },
    );
  };

  const isCommitting = commitMutation.isPending || commitAsyncMutation.isPending;

  // Commit writes rows of `kind` — same create right that shows the ImportButton.
  const canCommit = kind ? canDo(IMPORT_KIND_PERMISSION[kind]) : false;

  const handleCommit = () => {
    if (!kind || !run || isCommitting || !canCommit) return;
    const finalMapping = Object.fromEntries(Object.entries(mapping).filter(([, header]) => header));

    // Big sheets go background: the dialog closes and the run's progress lives
    // in the bottom-corner task card (ImportTaskSync + BackgroundTasksMonitor).
    if (run.row_count > ASYNC_ROWS_THRESHOLD) {
      commitAsyncMutation.mutate(
        { kind, runUuid: run.uuid, columnMapping: finalMapping },
        {
          onSuccess: () => {
            addTask({
              id: run.uuid,
              type: "import",
              title: `Import ${KIND_LABELS[kind]}${run.original_filename ? ` — ${run.original_filename}` : ""}`,
              message: "Queued…",
              meta: { invalidateKeys: invalidateKeys.map((key) => [...key]) },
            });
            closeImport();
          },
        },
      );
      return;
    }

    commitMutation.mutate(
      { kind, runUuid: run.uuid, columnMapping: finalMapping },
      {
        onSuccess: () => {
          setStep("result");
          for (const queryKey of invalidateKeys) {
            void queryClient.invalidateQueries({ queryKey: [...queryKey] });
          }
        },
      },
    );
  };

  const goBack = () => {
    if (step === "mapping") setStep("upload");
    else if (step === "preview") setStep("mapping");
  };
  const goNext = () => {
    if (step === "upload" && run) setStep("mapping");
    else if (step === "mapping" && requiredUnmapped.length === 0) setStep("preview");
  };

  const primaryButtonClassName =
    "h-9 rounded-xl bg-primary px-4 text-sm font-medium text-white hover:bg-primary/90 disabled:opacity-60";
  const cancelButtonClassName =
    "h-9 rounded-xl border border-line bg-surface px-4 text-sm font-medium text-label hover:bg-surface-secondary disabled:opacity-60";

  return (
    <Dialog open={isDialogOpen} onOpenChange={(open) => (!open ? closeImport() : undefined)}>
      <DialogContent
        showCloseButton={false}
        aria-describedby={undefined}
        className="gap-0 rounded-3xl p-0 sm:max-w-[880px]"
      >
        <div className="flex h-[54px] items-center justify-between border-b border-line px-4 py-3">
          <DialogTitle className="text-xl leading-8 font-medium text-label">
            Import {kind ? KIND_LABELS[kind] : ""}
          </DialogTitle>
          <DialogClose className="text-base leading-5 font-medium text-status-red outline-none">
            Close
          </DialogClose>
        </div>

        <div className="flex min-w-0 flex-col gap-3 p-4">
          <WizardStepper
            activeIndex={STEP_INDEX[step]}
            onBack={goBack}
            onNext={goNext}
            canGoBack={step === "mapping" || step === "preview"}
            canGoNext={
              (step === "upload" && run !== null) ||
              (step === "mapping" && run !== null && requiredUnmapped.length === 0)
            }
          />

          {step === "upload" ? (
            <UploadStep
              companyField={
                <Form {...companyForm}>
                  <CompanyField
                    label="Import into company"
                    description="Every row of this file is written into this company — for fuel and toll statements, the company that is charged."
                    className="sm:max-w-md"
                  />
                </Form>
              }
              needsCompany={targetCompanyUuid === null}
              providers={schemaQuery.data?.providers ?? []}
              provider={provider}
              onProviderChange={setProvider}
              onFiles={handleFiles}
              isPending={previewMutation.isPending}
              error={
                previewMutation.isError
                  ? getApiErrorMessage(
                      previewMutation.error,
                      "Could not read the file. Try another one.",
                    )
                  : null
              }
            />
          ) : null}

          {step === "mapping" && run ? (
            <MappingStep
              columns={run.expected_columns}
              headers={run.detected_headers}
              mapping={mapping}
              onChange={(field, header) => setMapping((prev) => ({ ...prev, [field]: header }))}
            />
          ) : null}

          {step === "preview" && run ? <PreviewStep run={run} mapping={mapping} /> : null}

          {step === "result" && commitMutation.data ? (
            <ResultStep result={commitMutation.data} kind={kind} onOpenQueue={closeImport} />
          ) : null}

          {commitMutation.isError || commitAsyncMutation.isError ? (
            <p className="text-sm text-status-red">
              {getApiErrorMessage(
                commitMutation.error ?? commitAsyncMutation.error,
                "Import failed on the server. Try again.",
              )}
            </p>
          ) : null}
        </div>

        <div className="flex items-center justify-end gap-2 border-t border-line p-4">
          {step === "result" ? (
            <button type="button" onClick={closeImport} className={primaryButtonClassName}>
              Done
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={closeImport}
                disabled={isCommitting}
                className={cancelButtonClassName}
              >
                Cancel
              </button>
              {step === "mapping" ? (
                <button
                  type="button"
                  onClick={goNext}
                  disabled={requiredUnmapped.length > 0}
                  title={
                    requiredUnmapped.length > 0
                      ? `Match the required columns first: ${requiredUnmapped.map((c) => c.label).join(", ")}`
                      : undefined
                  }
                  className={primaryButtonClassName}
                >
                  Continue
                </button>
              ) : null}
              {step === "preview" && canCommit ? (
                <button
                  type="button"
                  onClick={handleCommit}
                  disabled={isCommitting}
                  className={primaryButtonClassName}
                >
                  {isCommitting ? "Importing…" : "Import"}
                </button>
              ) : null}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
