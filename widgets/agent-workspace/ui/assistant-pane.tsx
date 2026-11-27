"use client";

import { useCallback, useState } from "react";

import {
  toVapiWebAssistant,
  useVapiWebCall,
  type VoiceAssistantDetail,
} from "@/features/voice-assistants";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { cn } from "@/shared/lib/cn";
import { Form } from "@/shared/ui/components/form";

import type { AssistantDraft } from "../model/use-assistant-draft";
import type { WorkspaceTabId } from "../model/workspace-tabs";
import { AssistantHeader } from "./assistant-header";
import { WebCallDrawer } from "./drawers/web-call-drawer";
import { WorkspaceTabBar } from "./workspace-tab-bar";
import { AdvancedTab } from "./tabs/advanced-tab";
import { AnalysisTab } from "./tabs/analysis-tab";
import { AssistantTab } from "./tabs/assistant-tab";
import { LogsTab } from "./tabs/logs-tab";

export interface AssistantPaneProps {
  /** `null` while creating — the same pane, backed by an unsaved draft. */
  assistant: VoiceAssistantDetail | null;
  /** Owned by the shell, which also reads its dirtiness to guard rail navigation. */
  draft: AssistantDraft;
  /** `draft.isDirty` narrowed to this assistant — see `AssistantDraft.seededUuid`. */
  hasUnpublishedEdits: boolean;
  isRailOpen: boolean;
  onToggleRail: () => void;
  activeTab: WorkspaceTabId;
  onTabChange: (next: WorkspaceTabId) => void;
  onDelete: () => void;
  onCancelCreate: () => void;
}

/**
 * One assistant, everything about it — and the identical surface for creating
 * one, so there is no separate "new assistant" form to keep in sync. The whole
 * pane is a single react-hook-form: tabs are views onto the same draft, so
 * switching tabs never loses an edit and the commit button sends the lot.
 */
export function AssistantPane({
  assistant,
  draft,
  hasUnpublishedEdits,
  isRailOpen,
  onToggleRail,
  activeTab,
  onTabChange,
  onDelete,
  onCancelCreate,
}: AssistantPaneProps) {
  const { form } = draft;
  const isCreating = assistant === null;
  const canCreate = useCan(PERMISSIONS.VOICE_CREATE);
  const canUpdate = useCan(PERMISSIONS.VOICE_UPDATE);
  /**
   * Read-only pane: the tabs are one react-hook-form spread over many field
   * primitives, so a disabled `<fieldset>` is the single switch that freezes
   * every control in them (native inputs and Radix triggers alike) without
   * threading a prop through each tab.
   */
  const readOnly = isCreating ? !canCreate : !canUpdate;

  // Browser test call: only Vapi assistants can start inline, and only when
  // a public key is configured. The inline assistant is built from the DRAFT
  // — what you hear is the form as it stands, published or not.
  const webCall = useVapiWebCall();
  const [webCallOpen, setWebCallOpen] = useState(false);
  const canWebCall = webCall.isAvailable && assistant?.provider === "vapi";
  const startWebCall = useCallback(() => {
    const inline = toVapiWebAssistant(form.getValues());
    if (inline) void webCall.start(inline);
  }, [form, webCall]);
  const openWebCall = useCallback(() => {
    setWebCallOpen(true);
    startWebCall();
  }, [startWebCall]);
  const closeWebCall = useCallback(() => {
    void webCall.stop();
    setWebCallOpen(false);
  }, [webCall]);

  return (
    <Form {...form}>
      {/* Deliberately not a <form>: Enter inside a text field must not submit.
          The header's button drives submission explicitly. */}
      {/* `min-w-0`: a flex item defaults to `min-width: auto`, so without it the
          pane cannot shrink below its widest child — the Logs table's columns
          stretched the whole pane (and its header) past the window. */}
      <div className="flex h-full min-h-0 w-full min-w-0 flex-1 flex-col">
        <AssistantHeader
          assistant={assistant}
          draft={draft}
          hasUnpublishedEdits={hasUnpublishedEdits}
          isRailOpen={isRailOpen}
          onToggleRail={onToggleRail}
          onDelete={onDelete}
          onCancelCreate={onCancelCreate}
          onTestCall={canWebCall ? openWebCall : undefined}
        />
        <WorkspaceTabBar
          active={activeTab}
          onChange={onTabChange}
          isCreating={isCreating}
          className="shrink-0 bg-surface"
        />

        <div className="min-h-0 flex-1 overflow-y-auto bg-surface p-4">
          {/* The fieldset stays a plain block and only carries `disabled`:
              making it the flex container puts the layout in its anonymous
              inner box, which does not take the `min-width: 0` set here, and a
              wide table then refuses to shrink and runs off the pane. */}
          <fieldset disabled={readOnly} className="w-full min-w-0">
            {/* Forms read badly across a wide monitor, so they sit in a centred
                column — but Logs is a list table, and a table belongs to the
                full width of its pane, like every other board in the app. */}
            <div
              className={cn(
                "w-full min-w-0",
                activeTab === "logs" ? "flex flex-col" : "mx-auto max-w-[1080px]",
              )}
            >
              {activeTab === "assistant" ? (
                // Keyed by assistant: the pane never remounts on a rail switch
                // (the draft re-seeds in place), so without this the tab keeps
                // the previous assistant's local state — a drawer left open on
                // the old leg, and a catalog default that raced the re-seed and
                // left the cards blank until a reload.
                <AssistantTab
                  key={assistant?.uuid ?? "new"}
                  form={form}
                  variables={assistant?.variables ?? []}
                  seededUuid={draft.seededUuid}
                />
              ) : null}
              {/* Logs is `existingOnly`, so `assistant` is always set when it's active. */}
              {activeTab === "logs" && assistant ? (
                <LogsTab assistantUuid={assistant.uuid} />
              ) : null}
              {activeTab === "analysis" ? <AnalysisTab form={form} assistant={assistant} /> : null}
              {activeTab === "advanced" ? <AdvancedTab form={form} assistant={assistant} /> : null}
            </div>
          </fieldset>
        </div>
      </div>

      {assistant ? (
        <WebCallDrawer
          open={webCallOpen}
          assistantName={assistant.name}
          call={webCall}
          onClose={closeWebCall}
          onRetry={startWebCall}
        />
      ) : null}
    </Form>
  );
}
