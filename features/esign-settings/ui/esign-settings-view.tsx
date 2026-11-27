"use client";

import { useCallback, useEffect, useState } from "react";

import type { EsignTemplateRead } from "@/shared/api/generated/models";
import { useUrlParam } from "@/shared/hooks";
import {
  CompactErrorFallback,
  ReportingBoundary,
  showApiErrorToast,
  showSuccessToast,
} from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { IconPlus, IconSend01, IconShare01, IconStar06 } from "@/shared/ui/icons";

import {
  useEsignFormsQuery,
  useEsignTemplatesQuery,
  useSetUpEsignStartersMutation,
} from "../hooks/use-esign-settings";
import { starterResultToast } from "../model/starter-toast";
import { EsignDocumentsList } from "./esign-documents-list";
import { EsignImportPdfDialog } from "./esign-import-pdf-dialog";
import { EsignNewDocumentDialog } from "./esign-new-document-dialog";
import { EsignPackageDialog } from "./esign-package-dialog";
import { EsignPackagesList } from "./esign-packages-list";
import { EsignSendDialog, type EsignSendTarget } from "./esign-send-dialog";
import { EsignNotConnected, EsignStartersEmpty, isEsignNotConnected } from "./esign-settings-empty";

type SettingsView = "documents" | "packages";

const asView = (value: string | null): SettingsView =>
  value === "packages" ? "packages" : "documents";

type Dialog =
  | { kind: "none" }
  | { kind: "new-document" }
  | { kind: "import" }
  | { kind: "package"; template: EsignTemplateRead | null }
  | { kind: "send"; target: EsignSendTarget };

/**
 * E-sign › Settings (docs/guides/esign/handoff.md › Documents and packages):
 * the company's documents (`GET /esign/forms`) and the packages built from
 * them (`GET /esign/templates`), switched by `?view=documents|packages` — the
 * section's Documents and Packages tabs set it.
 * Documents are written or imported in Rooler and edited on their own route;
 * packages are built here. With nothing set up yet, "Add Rooler's starters"
 * leads. Every write refetches the whole section (`esignKeys.all`).
 */
export function EsignSettingsView() {
  const canSend = useCan(PERMISSIONS.SIGNATURE_SEND);
  const [viewParam] = useUrlParam("view", { method: "replace" });
  const view = asView(viewParam);
  const [dialog, setDialog] = useState<Dialog>({ kind: "none" });
  // The documents checked on the Documents grid (Figma 6452:120507); a view
  // switch remounts the grid, so the checks start over.
  const [checkedFormUuids, setCheckedFormUuids] = useState<string[]>([]);
  useEffect(() => setCheckedFormUuids([]), [view]);
  // A send clears the checks; the grid keeps the row selection itself, so it remounts.
  const [documentsGridKey, setDocumentsGridKey] = useState(0);
  const clearChecks = useCallback(() => {
    setCheckedFormUuids([]);
    setDocumentsGridKey((key) => key + 1);
  }, []);

  const formsQuery = useEsignFormsQuery();
  const templatesQuery = useEsignTemplatesQuery();
  const starters = useSetUpEsignStartersMutation();

  const forms = formsQuery.data ?? [];
  const templates = templatesQuery.data ?? [];
  const checked = checkedFormUuids.filter((uuid) => forms.some((f) => f.uuid === uuid));
  const nothingYet =
    formsQuery.isSuccess && templatesQuery.isSuccess && !forms.length && !templates.length;

  const addStarters = () =>
    starters.mutate(undefined, {
      onSuccess: (result) => showSuccessToast(starterResultToast(result)),
      onError: (error) => showApiErrorToast(error, "Couldn't add Rooler's starters"),
    });

  // Stable, so the packages grid keeps its columns between renders.
  const editPackage = useCallback(
    (template: EsignTemplateRead) => setDialog({ kind: "package", template }),
    [],
  );

  const sendPackage = useCallback(
    (template: EsignTemplateRead) =>
      setDialog({
        kind: "send",
        target: { kind: "package", templateUuid: template.uuid, name: template.name },
      }),
    [],
  );

  const closeDialog = (open: boolean) => {
    if (!open) setDialog({ kind: "none" });
  };

  const startersLabel = (
    <>
      {starters.isPending ? (
        <Spinner className="size-4" />
      ) : (
        <IconStar06 className="size-4" aria-hidden />
      )}
      Add Rooler&apos;s starters
    </>
  );

  let actions: React.ReactNode = null;
  if (canSend) {
    actions = (
      <div className="flex flex-wrap items-center gap-2">
        {nothingYet ? null : (
          <Button
            variant="ghost"
            className="h-9 cursor-pointer rounded-xl px-3 text-label-secondary"
            disabled={starters.isPending}
            onClick={addStarters}
          >
            {startersLabel}
          </Button>
        )}
        {/* Figma 6431:114733 / 6431:114720 (6431:114727 / 6431:114717 on
            Packages): 36px, 12px corners. */}
        <Button
          variant="outline"
          className="h-9 cursor-pointer rounded-xl border-line px-3 text-label shadow-none"
          onClick={() => setDialog({ kind: "import" })}
        >
          <IconShare01 className="size-4" aria-hidden />
          Import a PDF
        </Button>
        {view === "documents" && checked.length > 0 ? (
          // Checked rows turn "New document" into "Send (N)" (Figma 6452:120954).
          <Button
            className="h-9 cursor-pointer rounded-xl px-3 shadow-none"
            onClick={() =>
              setDialog({ kind: "send", target: { kind: "documents", formUuids: checked } })
            }
          >
            <IconSend01 className="size-4" aria-hidden />
            Send ({checked.length})
          </Button>
        ) : view === "documents" ? (
          <Button
            className="h-9 cursor-pointer rounded-xl px-4 shadow-none"
            onClick={() => setDialog({ kind: "new-document" })}
          >
            <IconPlus className="size-4" aria-hidden />
            New document
          </Button>
        ) : (
          <Button
            className="h-9 cursor-pointer rounded-xl px-4 shadow-none"
            disabled={!formsQuery.isSuccess}
            onClick={() => setDialog({ kind: "package", template: null })}
          >
            <IconPlus className="size-4" aria-hidden />
            New package
          </Button>
        )}
      </div>
    );
  }

  const active = view === "documents" ? formsQuery : templatesQuery;
  const loading = formsQuery.isPending || templatesQuery.isPending;
  const failed = active.isError || (view === "packages" && formsQuery.isError);
  // Each view's grid (its loading rows too) carries the buttons in its own
  // toolbar row; an error or the empty starters screen takes its place.
  const grid = loading || (!failed && !nothingYet);

  let body: React.ReactNode;
  if (failed && !loading) {
    const error = active.error ?? formsQuery.error;
    body = isEsignNotConnected(error) ? (
      <EsignNotConnected error={error} />
    ) : (
      <CompactErrorFallback
        message={
          view === "documents" ? "Couldn't load the documents" : "Couldn't load the packages"
        }
        onRetry={() => {
          void formsQuery.refetch();
          void templatesQuery.refetch();
        }}
      />
    );
  } else if (nothingYet) {
    body = (
      <EsignStartersEmpty>
        {canSend ? (
          <Button
            className="h-9 cursor-pointer rounded-xl px-4 shadow-none"
            disabled={starters.isPending}
            onClick={addStarters}
          >
            {startersLabel}
          </Button>
        ) : null}
      </EsignStartersEmpty>
    );
  } else if (view === "documents") {
    body = (
      <EsignDocumentsList
        key={documentsGridKey}
        forms={forms}
        isLoading={loading}
        canSend={canSend}
        actions={actions}
        onSelectionChange={canSend ? setCheckedFormUuids : undefined}
      />
    );
  } else {
    body = (
      <EsignPackagesList
        templates={templates}
        forms={forms}
        isLoading={loading}
        canSend={canSend}
        onEdit={editPackage}
        onSend={sendPackage}
        actions={actions}
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {actions && !grid ? (
        <div className="flex flex-wrap items-center justify-end gap-3">{actions}</div>
      ) : null}

      <ReportingBoundary name={`esign-settings-${view}`}>{body}</ReportingBoundary>

      <EsignNewDocumentDialog open={dialog.kind === "new-document"} onOpenChange={closeDialog} />
      <EsignImportPdfDialog open={dialog.kind === "import"} onOpenChange={closeDialog} />
      <EsignSendDialog
        target={dialog.kind === "send" ? dialog.target : null}
        forms={forms}
        templates={templates}
        onOpenChange={closeDialog}
        onSent={clearChecks}
      />
      {dialog.kind === "package" ? (
        <EsignPackageDialog
          open
          onOpenChange={closeDialog}
          template={dialog.template}
          forms={forms}
        />
      ) : null}
    </div>
  );
}
