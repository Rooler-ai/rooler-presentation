"use client";

import { useCallback, useState } from "react";

import { usePipelineSourcesQuery, type RecruitmentSourceRead } from "@/entities/hr-pipeline";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ConfirmDialog, showApiErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Switch } from "@/shared/ui/components/switch";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { IconLink03, IconEdit02, IconPlus, IconTrash01 } from "@/shared/ui/icons";
import { SettingRow, SettingsSection } from "@/shared/ui/settings-page";

import { useDeleteSourceMutation, useUpdateSourceMutation } from "../hooks/use-source-mutations";
import { SourceFormDrawer } from "./source-form-drawer";
import { SourceWebhookDrawer } from "./source-webhook-drawer";

/** The bordered 32px icon button of the settings cards. */
const iconButtonClass =
  "size-8 shrink-0 rounded-lg border border-line bg-surface p-0 text-label hover:text-primary [&_svg]:size-4";

/** Grey chip beside a source's name (the settings pages' "Federal rule" chip look). */
const SystemChip = () => (
  <span className="inline-flex h-6 items-center rounded-[14px] bg-surface-secondary px-2 text-xs leading-[18px] font-medium text-label-tertiary">
    System
  </span>
);

const StatusChip = ({ active }: { active: boolean }) => (
  <span className="inline-flex h-6 items-center rounded-[14px] bg-surface-secondary px-2 text-xs leading-[18px] font-medium text-label-secondary">
    {active ? "Active" : "Inactive"}
  </span>
);

/**
 * Recruitment sources — the channels candidates come from (a small, finite list):
 * a `SettingsSection` with one `SettingRow` per source. Inline `is_active` switch
 * (`pipeline:update`; without it an Active / Inactive chip); create / edit in the
 * drawer; delete behind a confirm. `is_system` rows can't be edited or deleted.
 * Each source has a lead webhook per company — "Webhook" opens it for anyone
 * with `lead:create` (the backend's check on all three webhook routes), on
 * system and inactive rows too.
 */
export function PipelineSourcesSection() {
  const { data, isPending, isError, refetch } = usePipelineSourcesQuery();
  const updateMutation = useUpdateSourceMutation();
  const deleteMutation = useDeleteSourceMutation();

  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<RecruitmentSourceRead | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RecruitmentSourceRead | null>(null);
  const [webhookTarget, setWebhookTarget] = useState<RecruitmentSourceRead | null>(null);
  const canCreate = useCan(PERMISSIONS.PIPELINE_CREATE);
  const canUpdate = useCan(PERMISSIONS.PIPELINE_UPDATE);
  const canDelete = useCan(PERMISSIONS.PIPELINE_DELETE);
  const canSeeWebhook = useCan(PERMISSIONS.LEAD_CREATE);

  const handleToggleActive = useCallback(
    (row: RecruitmentSourceRead, isActive: boolean) => {
      if (row.is_active === isActive) return;
      updateMutation.mutate(
        { uuid: row.uuid, data: { is_active: isActive } },
        {
          onSuccess: () => showSuccessToast("Source updated."),
          onError: (err) => showApiErrorToast(err, "Could not update the source."),
        },
      );
    },
    [updateMutation],
  );

  const handleConfirmDelete = useCallback(() => {
    if (!deleteTarget) return;
    deleteMutation.mutate(deleteTarget.uuid, {
      onSuccess: () => {
        showSuccessToast("Source deleted.");
        setDeleteTarget(null);
      },
      onError: (err) => showApiErrorToast(err, "Could not delete the source."),
    });
  }, [deleteTarget, deleteMutation]);

  const sources = data ?? [];
  const openCreate = () => setCreateOpen(true);

  return (
    <SettingsSection
      id="hiring-sources"
      title={
        <span className="flex items-baseline gap-2">
          Sources
          {data ? (
            <span className="text-sm font-normal text-label-tertiary">
              {data.filter((s) => s.is_active).length} active · {data.length} total
            </span>
          ) : null}
        </span>
      }
      description={
        canSeeWebhook
          ? "Channels candidates come from. Shown as a picker on the new-candidate form. Each source has its own lead webhook."
          : "Channels candidates come from. Shown as a picker on the new-candidate form."
      }
      action={
        canCreate ? (
          <Button
            type="button"
            variant="outline"
            className="h-9 gap-1.5 rounded-xl border-line bg-surface px-4 text-primary [&_svg]:size-4"
            onClick={openCreate}
          >
            <IconPlus aria-hidden />
            Add source
          </Button>
        ) : null
      }
    >
      {isPending ? (
        <div className="flex flex-col gap-2 p-3" aria-busy>
          <Skeleton className="h-9 rounded-xl" />
          <Skeleton className="h-9 rounded-xl" />
          <Skeleton className="h-9 rounded-xl" />
        </div>
      ) : isError ? (
        <div className="p-3">
          <CompactErrorFallback
            message="Couldn't load the sources."
            onRetry={() => void refetch()}
          />
        </div>
      ) : sources.length === 0 ? (
        <p className="px-3 py-2.5 text-sm leading-5 text-label-secondary">
          No sources yet.{canCreate ? " Add the first one with Add source." : null}
        </p>
      ) : (
        sources.map((source) => {
          const isUpdating =
            updateMutation.isPending && updateMutation.variables?.uuid === source.uuid;
          const isSystem = Boolean(source.is_system);
          const editable = !isSystem && canUpdate;
          const deletable = !isSystem && canDelete;
          return (
            <SettingRow
              key={source.uuid}
              label={source.name}
              badge={isSystem ? <SystemChip /> : null}
              control={
                <>
                  {canSeeWebhook ? (
                    <Button
                      type="button"
                      variant="outline"
                      className="h-8 gap-1.5 rounded-[10px] border-line bg-surface px-3 text-label [&_svg]:size-4"
                      aria-label={`Lead webhook of ${source.name}`}
                      onClick={() => setWebhookTarget(source)}
                    >
                      <IconLink03 aria-hidden />
                      Webhook
                    </Button>
                  ) : null}
                  {editable ? (
                    <Button
                      type="button"
                      variant="ghost"
                      className={iconButtonClass}
                      aria-label={`Edit ${source.name}`}
                      onClick={() => setEditTarget(source)}
                    >
                      <IconEdit02 aria-hidden />
                    </Button>
                  ) : null}
                  {deletable ? (
                    <Button
                      type="button"
                      variant="ghost"
                      className={`${iconButtonClass} hover:text-accent-red`}
                      aria-label={`Delete ${source.name}`}
                      onClick={() => setDeleteTarget(source)}
                    >
                      <IconTrash01 aria-hidden />
                    </Button>
                  ) : null}
                  {canUpdate ? (
                    <Switch
                      size="lg"
                      checked={source.is_active}
                      disabled={isUpdating}
                      onCheckedChange={(checked) => handleToggleActive(source, checked)}
                      aria-label={`${source.name} active`}
                    />
                  ) : (
                    <StatusChip active={source.is_active} />
                  )}
                </>
              }
            />
          );
        })
      )}

      <SourceFormDrawer open={createOpen} onOpenChange={setCreateOpen} source={null} />
      <SourceFormDrawer
        open={editTarget !== null}
        onOpenChange={(open) => {
          if (!open) setEditTarget(null);
        }}
        source={editTarget}
      />
      {canSeeWebhook ? (
        <SourceWebhookDrawer
          source={webhookTarget}
          onOpenChange={(open) => {
            if (!open) setWebhookTarget(null);
          }}
        />
      ) : null}

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title="Delete this source?"
        description={
          <>
            This removes <span className="font-medium text-label">{deleteTarget?.name}</span>.
            Existing candidates with this source keep it; new candidates will no longer see it as an
            option. Its lead webhook stops working. This action cannot be undone.
          </>
        }
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        isPending={deleteMutation.isPending}
        onConfirm={handleConfirmDelete}
      />
    </SettingsSection>
  );
}
