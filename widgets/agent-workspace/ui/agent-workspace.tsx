"use client";
import { getApiErrorMessage } from "@/shared/lib/errors";

import { useCallback, useMemo, useState } from "react";
import { Bot } from "lucide-react";

import {
  useAssistantDetailQuery,
  useAssistantSettingsQuery,
  useAssistantsQuery,
  useDeleteAssistantMutation,
} from "@/features/voice-assistants";
import { useUrlParam } from "@/shared/hooks";
import { Can, PERMISSIONS } from "@/shared/rbac";
import { ConfirmDialog, showErrorToast, showSuccessToast, useScopedRouter } from "@/shared/ui";
import { Spinner } from "@/shared/ui/components/spinner";

import { useAssistantDraft } from "../model/use-assistant-draft";
import {
  DEFAULT_WORKSPACE_TAB,
  isWorkspaceTabId,
  workspaceTabsFor,
  type WorkspaceTabId,
} from "../model/workspace-tabs";
import { AssistantPane } from "./assistant-pane";
import { AssistantRail } from "./assistant-rail";

export interface AgentWorkspaceProps {
  /** From the route segment — `null` on the index and create routes. */
  selectedUuid: string | null;
  /** `/assistants/new`: same pane, backed by an unsaved draft. */
  isCreating?: boolean;
}

/**
 * Two-pane assistant workspace: the rail replaces the old assistants table and
 * the pane holds everything about the selected assistant — or, on the create
 * route, about the one being drafted.
 *
 * Height comes from the `min-h-0 flex-1` chain `TenantShell` provides, so the
 * rail and the pane scroll independently and the page itself never does.
 */
export function AgentWorkspace({ selectedUuid, isCreating = false }: AgentWorkspaceProps) {
  const router = useScopedRouter();

  const [search, setSearch] = useState("");
  const [isRailCollapsed, setIsRailCollapsed] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  /** Set when navigation is blocked by unsaved edits; confirming continues to it. */
  const [pendingNavHref, setPendingNavHref] = useState<{ href: string; label: string } | null>(
    null,
  );

  // `replace` so tab switches don't stack history entries between assistants.
  const [tabParam, setTabParam] = useUrlParam("tab", { method: "replace" });
  const requestedTab: WorkspaceTabId = isWorkspaceTabId(tabParam)
    ? tabParam
    : DEFAULT_WORKSPACE_TAB;
  // Creating hides the server-only tabs; fall back if one is deep-linked.
  const activeTab = workspaceTabsFor(isCreating).some((t) => t.id === requestedTab)
    ? requestedTab
    : DEFAULT_WORKSPACE_TAB;

  const { rows, total, isLoading: isListLoading } = useAssistantsQuery(search);
  const { data: assistant, isLoading: isDetailLoading } = useAssistantDetailQuery(selectedUuid);
  const { data: settings, isLoading: isSettingsLoading } = useAssistantSettingsQuery(selectedUuid);
  const deleteMutation = useDeleteAssistantMutation();

  // App-relative: the rail's `ScopedLink` and the scoped router add the organization.
  const hrefFor = useCallback((uuid: string) => `/agents/assistants/${uuid}`, []);

  const draft = useAssistantDraft(assistant, settings, {
    onCreated: (created) => router.replace(hrefFor(created.uuid)),
  });
  const { discard } = draft;

  /**
   * Only the assistant the draft was seeded from can have unpublished edits.
   * While creating, nothing has been seeded (`seededUuid === null`) and
   * `selectedUuid` is null too, so a dirty draft correctly guards navigation.
   */
  const hasUnpublishedEdits = draft.isDirty && draft.seededUuid === selectedUuid;

  /** Returns false to cancel the rail's own navigation while the guard is open. */
  const handleSelect = useCallback(
    (uuid: string) => {
      if (uuid === selectedUuid) return false;
      if (!hasUnpublishedEdits) return true;
      const label = rows.find((r) => r.id === uuid)?.name ?? "another assistant";
      setPendingNavHref({ href: hrefFor(uuid), label: `Opening ${label}` });
      return false;
    },
    [hasUnpublishedEdits, selectedUuid, rows, hrefFor],
  );

  const createHref = "/agents/assistants/new";

  const handleCreate = useCallback(() => {
    if (isCreating) return;
    if (hasUnpublishedEdits) {
      setPendingNavHref({ href: createHref, label: "Starting a new assistant" });
      return;
    }
    router.push(createHref);
  }, [isCreating, hasUnpublishedEdits, createHref, router]);

  const confirmDiscardAndNavigate = useCallback(() => {
    const target = pendingNavHref;
    setPendingNavHref(null);
    if (!target) return;
    discard();
    router.push(target.href);
  }, [discard, router, pendingNavHref]);

  const handleCancelCreate = useCallback(() => {
    discard();
    router.push("/agents/assistants");
  }, [discard, router]);

  const handleDeleteConfirmed = useCallback(() => {
    if (!selectedUuid) return;
    deleteMutation.mutate(selectedUuid, {
      onSuccess: () => {
        showSuccessToast("Assistant deleted");
        setConfirmDeleteOpen(false);
        router.push("/agents/assistants");
      },
      onError: (error) => showErrorToast(getApiErrorMessage(error, "Failed to delete assistant")),
    });
  }, [deleteMutation, router, selectedUuid]);

  const railSelectedUuid = useMemo(
    () => (isCreating ? null : selectedUuid),
    [isCreating, selectedUuid],
  );

  const showPane = isCreating || Boolean(selectedUuid);

  return (
    <div className="flex min-h-0 flex-1 overflow-hidden bg-surface">
      <AssistantRail
        rows={rows}
        total={total}
        isLoading={isListLoading}
        isOpen={isCreating || !selectedUuid || !isRailCollapsed}
        selectedUuid={railSelectedUuid}
        isCreating={isCreating}
        search={search}
        onSearchChange={setSearch}
        onCreate={handleCreate}
        hrefFor={hrefFor}
        onSelect={handleSelect}
      />

      {!showPane ? (
        <EmptyPane isEmptyList={!isListLoading && total === 0} onCreate={handleCreate} />
      ) : !isCreating && (isDetailLoading || isSettingsLoading || !assistant || !settings) ? (
        <div className="flex min-h-0 flex-1 items-center justify-center bg-surface-secondary">
          <Spinner />
        </div>
      ) : (
        <AssistantPane
          assistant={isCreating ? null : (assistant ?? null)}
          draft={draft}
          hasUnpublishedEdits={hasUnpublishedEdits}
          isRailOpen={isCreating || !selectedUuid || !isRailCollapsed}
          onToggleRail={() => setIsRailCollapsed((prev) => !prev)}
          activeTab={activeTab}
          onTabChange={(next) => setTabParam(next === DEFAULT_WORKSPACE_TAB ? null : next)}
          onDelete={() => setConfirmDeleteOpen(true)}
          onCancelCreate={handleCancelCreate}
        />
      )}

      <ConfirmDialog
        open={Boolean(pendingNavHref)}
        onOpenChange={(next) => {
          if (!next) setPendingNavHref(null);
        }}
        title="Discard unsaved changes?"
        description={`${pendingNavHref?.label ?? "Navigating away"} will lose the edits you haven't saved.`}
        confirmLabel="Discard and continue"
        onConfirm={confirmDiscardAndNavigate}
      />

      <ConfirmDialog
        open={confirmDeleteOpen}
        onOpenChange={setConfirmDeleteOpen}
        title="Delete this assistant?"
        description="Historical calls remain intact, but this assistant will no longer be selectable for new calls."
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        isPending={deleteMutation.isPending}
        onConfirm={handleDeleteConfirmed}
      />
    </div>
  );
}

function EmptyPane({ isEmptyList, onCreate }: { isEmptyList: boolean; onCreate: () => void }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col items-center justify-center bg-surface-secondary px-6 text-center">
      <div className="mb-4 flex size-12 items-center justify-center rounded-xl bg-surface text-label-tertiary">
        <Bot className="size-6" strokeWidth={1.5} aria-hidden />
      </div>
      <h2 className="text-sm font-semibold text-label">
        {isEmptyList ? "No assistants yet" : "Select an assistant"}
      </h2>
      <p className="mt-1.5 max-w-sm text-sm text-label-secondary">
        {isEmptyList
          ? "Create your first assistant to script an outbound AI call — a driver check-in, a candidate screen, a delivery confirmation."
          : "Pick one from the list to see its pipeline, prompt and settings."}
      </p>
      {isEmptyList ? (
        <Can permission={PERMISSIONS.VOICE_CREATE}>
          <button
            type="button"
            onClick={onCreate}
            className="mt-4 cursor-pointer text-sm font-medium text-primary underline underline-offset-2"
          >
            Create an assistant
          </button>
        </Can>
      ) : null}
    </div>
  );
}
