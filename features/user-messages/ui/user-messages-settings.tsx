"use client";

import { useMemo, useState } from "react";

import { cn } from "@/shared/lib/cn";
import { ConfirmDialog, ReportingBoundary, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { IconTrash01 } from "@/shared/ui/icons";
import { SettingsPageHeader, SettingsSection } from "@/shared/ui/settings-page";

import { useUserMessagesQuery } from "../hooks/use-user-messages-query";
import { useDeleteUserMessageMutation } from "../hooks/use-user-message-mutations";
import { buildTemplateRows, type TemplateRow } from "../model/template-row";
import { TemplateEditorCard } from "./template-editor-card";

/** The bordered 32px icon button of the settings cards. */
const iconButtonClass =
  "size-8 shrink-0 rounded-lg border border-line bg-surface p-0 text-label hover:text-accent-red [&_svg]:size-4";

/** What is actually rendering for this type, in one line. */
const subtitleFor = (row: TemplateRow): string => {
  if (row.own) return row.type;
  return row.fallback ? `${row.type} · system default` : `${row.type} · not configured`;
};

/**
 * Personal message templates (`/api/v1/core/user-messages`).
 *
 * Personal, not company-wide: each template belongs to the signed-in user, and
 * the backend only lets the owner edit one. Templates with no owner are system
 * defaults — shown, but read-only, as the thing that renders until the user
 * writes their own.
 *
 * The list is one row per *message type* rather than per template, because the
 * backend allows exactly one template per user per type. The `dispatch` row is
 * what `GET /trips/{uuid}/dispatch/preview` renders.
 */
export function UserMessagesSettings() {
  const { data: messages, isError, refetch } = useUserMessagesQuery();
  const deleteMutation = useDeleteUserMessageMutation();

  const rows = useMemo(() => buildTemplateRows(messages ?? []), [messages]);

  const [selectedType, setSelectedType] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TemplateRow | null>(null);

  const selected = rows.find((row) => row.type === selectedType) ?? rows[0] ?? null;

  const handleDelete = () => {
    const target = deleteTarget?.own;
    if (!target) return;
    deleteMutation.mutate(target.uuid, {
      onSuccess: () => {
        showSuccessToast("Template deleted.");
        setDeleteTarget(null);
      },
      onError: (err) => showApiErrorToast(err, "Could not delete the template."),
    });
  };

  return (
    <div className="flex min-h-full flex-col gap-3 px-4 pt-4 pb-4">
      <SettingsPageHeader
        title="Templates"
        description="Your own templates for the messages this app sends. They apply to you, not the company."
      />

      {messages !== undefined ? (
        <div className="grid items-start gap-3 lg:grid-cols-[300px_1fr]">
          <ReportingBoundary name="user-messages-list" variant="compact">
            <SettingsSection
              id="user-message-templates"
              title="Your templates"
              description="Select a template to edit."
            >
              {rows.map((row) => {
                const isSelected = selected?.type === row.type;
                return (
                  <div
                    key={row.type}
                    role="button"
                    tabIndex={0}
                    aria-pressed={isSelected}
                    onClick={() => setSelectedType(row.type)}
                    onKeyDown={(event) => {
                      if (event.key !== "Enter" && event.key !== " ") return;
                      event.preventDefault();
                      setSelectedType(row.type);
                    }}
                    className={cn(
                      "flex cursor-pointer items-center justify-between gap-4 px-3 py-2.5 transition-colors outline-none focus-visible:bg-surface-secondary",
                      isSelected ? "bg-primary/5" : "hover:bg-surface-secondary",
                    )}
                  >
                    <div className="flex min-w-0 flex-col gap-0.5">
                      <p
                        className={cn(
                          "truncate text-sm leading-5 font-medium",
                          isSelected ? "text-primary" : "text-label",
                        )}
                      >
                        {row.own?.name ?? row.label}
                      </p>
                      <p className="truncate text-xs leading-[18px] text-label-secondary">
                        {subtitleFor(row)}
                      </p>
                    </div>

                    {/* Only a template you own can be deleted — a system default is
                        not yours to remove, and the backend refuses it anyway. */}
                    {row.own ? (
                      <Button
                        type="button"
                        variant="ghost"
                        aria-label={`Delete ${row.own.name}`}
                        disabled={deleteMutation.isPending}
                        className={iconButtonClass}
                        onClick={(event) => {
                          event.stopPropagation();
                          setDeleteTarget(row);
                        }}
                        onKeyDown={(event) => event.stopPropagation()}
                      >
                        <IconTrash01 aria-hidden />
                      </Button>
                    ) : null}
                  </div>
                );
              })}
            </SettingsSection>
          </ReportingBoundary>

          {selected ? (
            <ReportingBoundary name="user-message-editor" variant="compact">
              <TemplateEditorCard
                /* Remount per row so the form seeds from the new template rather
                   than carrying the previous one's dirty state across. */
                key={selected.type}
                row={selected}
              />
            </ReportingBoundary>
          ) : null}
        </div>
      ) : isError ? (
        <CompactErrorFallback
          message="Couldn't load your templates."
          onRetry={() => void refetch()}
        />
      ) : (
        <div className="grid items-start gap-3 lg:grid-cols-[300px_1fr]" aria-busy>
          <Skeleton className="h-64 rounded-2xl" />
          <Skeleton className="h-96 rounded-2xl" />
        </div>
      )}

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="Delete this template?"
        description={
          deleteTarget?.fallback
            ? "The system default takes over — messages of this type keep sending."
            : "Nothing will render this message type until you create another."
        }
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        variant="destructive"
        contentClassName="sm:max-w-sm"
        isPending={deleteMutation.isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}
