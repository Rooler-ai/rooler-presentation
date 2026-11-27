"use client";

import { Controller } from "react-hook-form";
import { Mic } from "lucide-react";

import { TriggerVoiceCallButton } from "@/entities/voice-assistant";
import type { VoiceAssistantDetail } from "@/features/voice-assistants";
import { Can, PERMISSIONS, useCan } from "@/shared/rbac";
import { copyToClipboardWithToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { Input } from "@/shared/ui/components/input";
import { Spinner } from "@/shared/ui/components/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import {
  IconCheckCircle,
  IconCopy06,
  IconDotsVertical,
  IconLayoutLeft,
  IconTrash01,
} from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";

import type { AssistantDraft } from "../model/use-assistant-draft";

/** `c65a36…b574c2` — enough of both ends to match against a provider dashboard. */
const shortenUuid = (uuid: string) =>
  uuid.length > 14 ? `${uuid.slice(0, 6)}…${uuid.slice(-6)}` : uuid;

export function AssistantHeader({
  assistant,
  draft,
  hasUnpublishedEdits,
  isRailOpen,
  onToggleRail,
  onDelete,
  onCancelCreate,
  onTestCall,
}: {
  /** `null` while creating — the record doesn't exist server-side yet. */
  assistant: VoiceAssistantDetail | null;
  draft: AssistantDraft;
  /** `draft.isDirty` narrowed to this assistant — see `AssistantDraft.seededUuid`. */
  hasUnpublishedEdits: boolean;
  isRailOpen: boolean;
  onToggleRail: () => void;
  onDelete: () => void;
  onCancelCreate: () => void;
  /** Browser test call — absent when the assistant/provider can't take one. */
  onTestCall?: () => void;
}) {
  const { form, isSubmitting, submit, discard } = draft;
  const isCreating = assistant === null;
  const canCreate = useCan(PERMISSIONS.VOICE_CREATE);
  const canUpdate = useCan(PERMISSIONS.VOICE_UPDATE);
  /** The inline name field is a form control too — read-only without `voice:update`. */
  const canEdit = isCreating ? canCreate : canUpdate;

  // The app's second band: 54px of content plus its 1px rule, level with the
  // sidebar's company switcher and with the rail header sharing this row.
  return (
    <header className="flex h-[55px] shrink-0 items-center gap-3 border-b border-line bg-surface px-4">
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={onToggleRail}
            aria-label={isRailOpen ? "Hide assistants list" : "Show assistants list"}
            aria-expanded={isRailOpen}
            className={cn(
              "flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-[10px] border border-line transition-colors outline-none",
              "focus-visible:ring-2 focus-visible:ring-ring",
              isRailOpen
                ? "bg-surface text-label-secondary hover:bg-surface-secondary hover:text-label"
                : "bg-surface-secondary text-label",
            )}
          >
            <IconLayoutLeft className="size-5" />
          </button>
        </TooltipTrigger>
        <TooltipContent>
          {isRailOpen ? "Hide assistants list" : "Show assistants list"}
        </TooltipContent>
      </Tooltip>

      <div className="flex min-w-0 flex-1 flex-col justify-center">
        {/* The name is the one field edited straight in the chrome — it reads as
            a heading until you hover, then reveals itself as an input. */}
        <Controller
          control={form.control}
          name="name"
          render={({ field }) => (
            <Input
              {...field}
              autoFocus={isCreating}
              readOnly={!canEdit}
              placeholder={isCreating ? "Name your assistant…" : undefined}
              aria-label="Assistant name"
              spellCheck={false}
              autoComplete="off"
              className={cn(
                "h-7 w-full max-w-md truncate border-transparent bg-transparent px-1.5 text-base font-semibold text-label shadow-none",
                "hover:border-line focus-visible:border-line focus-visible:bg-surface",
              )}
            />
          )}
        />
        <div className="flex items-center gap-1 pl-1.5">
          {isCreating ? (
            <span className="text-xs text-label-tertiary">New assistant — not saved yet</span>
          ) : (
            <>
              <span className="truncate font-mono text-xs text-label-tertiary">
                {shortenUuid(assistant.uuid)}
              </span>
              <Tooltip>
                <TooltipTrigger asChild>
                  <button
                    type="button"
                    onClick={() => void copyToClipboardWithToast(assistant.uuid, "Assistant ID")}
                    aria-label="Copy assistant ID"
                    className="cursor-pointer rounded p-0.5 text-label-tertiary transition-colors hover:text-label"
                  >
                    <IconCopy06 className="size-3.5" />
                  </button>
                </TooltipTrigger>
                <TooltipContent>Copy assistant ID</TooltipContent>
              </Tooltip>
            </>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {isCreating ? (
          <>
            <Button
              type="button"
              variant="ghost"
              className="h-9 cursor-pointer rounded-[10px] text-label-secondary"
              onClick={onCancelCreate}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            {canCreate ? (
              <Button
                type="button"
                className="h-9 min-w-[148px] cursor-pointer rounded-[10px] shadow-none"
                onClick={submit}
                disabled={isSubmitting}
              >
                {isSubmitting ? <Spinner className="size-4" /> : null}
                {isSubmitting ? "Creating…" : "Create assistant"}
              </Button>
            ) : null}
          </>
        ) : (
          <>
            {onTestCall ? (
              <Button
                type="button"
                variant="outline"
                className="h-9 cursor-pointer rounded-[10px] shadow-none"
                onClick={onTestCall}
              >
                <Mic className="size-4" strokeWidth={1.5} />
                Test in browser
              </Button>
            ) : null}
            <TriggerVoiceCallButton
              label="Talk"
              size="default"
              presetAssistantUuid={assistant.uuid}
              className="h-9 rounded-[10px]"
            />

            {hasUnpublishedEdits ? (
              <>
                <Button
                  type="button"
                  variant="ghost"
                  className="h-9 cursor-pointer rounded-[10px] text-label-secondary"
                  onClick={discard}
                  disabled={isSubmitting}
                >
                  Discard
                </Button>
                {canUpdate ? (
                  <Button
                    type="button"
                    className="h-9 min-w-[104px] cursor-pointer rounded-[10px] shadow-none"
                    onClick={submit}
                    disabled={isSubmitting}
                  >
                    {isSubmitting ? <Spinner className="size-4" /> : null}
                    {isSubmitting ? "Publishing…" : "Publish"}
                  </Button>
                ) : null}
              </>
            ) : (
              <span
                className="flex h-9 items-center gap-1.5 rounded-[10px] border border-line bg-surface-secondary px-3 text-sm font-medium text-label-secondary"
                title="No unpublished changes"
              >
                <IconCheckCircle className="size-4 text-primary" aria-hidden />
                Published
              </span>
            )}

            {/* Delete is the menu's only item, so the whole menu goes with it. */}
            <Can permission={PERMISSIONS.VOICE_DELETE}>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="size-9 cursor-pointer rounded-[10px] shadow-none"
                    aria-label="More assistant actions"
                  >
                    <IconDotsVertical className="size-5" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem variant="destructive" onSelect={onDelete}>
                    <IconTrash01 className="size-4" />
                    Delete assistant
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </Can>
          </>
        )}
      </div>
    </header>
  );
}
