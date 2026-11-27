"use client";

import { useState } from "react";

import {
  useManageAdvisoriesQuery,
  usePublishAdvisoryMutation,
  useWithdrawAdvisoryMutation,
} from "@/entities/mail-security";
import type { MailSecurityAdvisoryRead } from "@/shared/api/generated/models";
import { formatDate } from "@/shared/lib/format";
import { ConfirmDialog, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { IconEdit02, IconPlus } from "@/shared/ui/icons";
import { SettingRow, SettingsSection } from "@/shared/ui/settings-page";

import { canPublishAdvisory, canWithdrawAdvisory } from "../../model/advisory-form";
import { AdvisorySeverityBadge, AdvisoryStatusChip, AdvisoryVectorChip } from "./advisory-badges";
import { AdvisoryFormDrawer } from "./advisory-form-drawer";

const iconButtonClass =
  "size-8 shrink-0 rounded-lg border border-line bg-surface p-0 text-label hover:text-primary [&_svg]:size-4";
const textButtonClass = "h-8 rounded-lg border-line bg-surface px-3 text-sm";

const rowDescription = (advisory: MailSecurityAdvisoryRead) =>
  advisory.status === "published" && advisory.published_at
    ? `Published ${formatDate(advisory.published_at)}`
    : `Updated ${formatDate(advisory.updated_at)}`;

/**
 * "Your organization's advisories" (`mail_security:manage`): every status,
 * New / Edit in a drawer, Publish (also posts an announcement) and Withdraw,
 * each behind a confirm. Mutations toast their own errors.
 */
export function ManageAdvisoriesSection() {
  const list = useManageAdvisoriesQuery();
  const publish = usePublishAdvisoryMutation();
  const withdraw = useWithdrawAdvisoryMutation();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<MailSecurityAdvisoryRead | null>(null);
  const [publishing, setPublishing] = useState<MailSecurityAdvisoryRead | null>(null);
  const [withdrawing, setWithdrawing] = useState<MailSecurityAdvisoryRead | null>(null);

  const openForm = (advisory: MailSecurityAdvisoryRead | null) => {
    setEditing(advisory);
    setFormOpen(true);
  };

  const confirmPublish = () => {
    if (!publishing) return;
    publish.mutate(publishing.uuid, {
      onSuccess: () => showSuccessToast("Advisory published."),
      onSettled: () => setPublishing(null),
    });
  };
  const confirmWithdraw = () => {
    if (!withdrawing) return;
    withdraw.mutate(withdrawing.uuid, {
      onSuccess: () => showSuccessToast("Advisory withdrawn."),
      onSettled: () => setWithdrawing(null),
    });
  };

  return (
    <SettingsSection
      id="mail-security-org-advisories"
      title="Your organization's advisories"
      description="Warn your people about a scam aimed at your organization. Drafts stay private until you publish them."
      action={
        <Button
          type="button"
          variant="outline"
          className="h-9 gap-1.5 rounded-xl border-line bg-surface px-4 text-primary [&_svg]:size-4"
          onClick={() => openForm(null)}
        >
          <IconPlus aria-hidden />
          New advisory
        </Button>
      }
    >
      {list.isLoading ? (
        <div className="flex flex-col gap-2 p-3" aria-busy>
          <Skeleton className="h-9 rounded-xl" />
          <Skeleton className="h-9 rounded-xl" />
        </div>
      ) : list.isError ? (
        <div className="p-3">
          <CompactErrorFallback
            message="Couldn't load your organization's advisories."
            onRetry={() => void list.refetch()}
          />
        </div>
      ) : list.rows.length === 0 ? (
        <p className="px-3 py-2.5 text-sm leading-5 text-label-secondary">
          No advisories yet. Create one with New advisory.
        </p>
      ) : (
        <>
          {list.rows.map((advisory) => (
            <SettingRow
              key={advisory.uuid}
              label={advisory.title}
              description={rowDescription(advisory)}
              badge={
                <>
                  <AdvisoryStatusChip status={advisory.status} />
                  <AdvisorySeverityBadge severity={advisory.severity} />
                  <AdvisoryVectorChip vector={advisory.attack_vector} />
                </>
              }
              control={
                <>
                  {canPublishAdvisory(advisory.status) ? (
                    <Button
                      type="button"
                      variant="outline"
                      className={textButtonClass}
                      onClick={() => setPublishing(advisory)}
                    >
                      Publish
                    </Button>
                  ) : null}
                  {canWithdrawAdvisory(advisory.status) ? (
                    <Button
                      type="button"
                      variant="outline"
                      className={`${textButtonClass} hover:text-accent-red`}
                      onClick={() => setWithdrawing(advisory)}
                    >
                      Withdraw
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    variant="ghost"
                    className={iconButtonClass}
                    aria-label={`Edit ${advisory.title}`}
                    onClick={() => openForm(advisory)}
                  >
                    <IconEdit02 aria-hidden />
                  </Button>
                </>
              }
            />
          ))}
          {list.hasNextPage ? (
            <div className="flex justify-center p-2">
              <Button
                type="button"
                variant="ghost"
                className="h-8 text-sm text-primary"
                disabled={list.isFetchingNextPage}
                onClick={() => void list.fetchNextPage()}
              >
                {list.isFetchingNextPage ? "Loading…" : "Load more"}
              </Button>
            </div>
          ) : null}
        </>
      )}

      <AdvisoryFormDrawer open={formOpen} onOpenChange={setFormOpen} advisory={editing} />

      <ConfirmDialog
        open={Boolean(publishing)}
        onOpenChange={(open) => !open && !publish.isPending && setPublishing(null)}
        variant="default"
        title={<>Publish “{publishing?.title}”?</>}
        description="Everyone in your organization can read it, and it also posts an announcement to your organization."
        confirmLabel="Publish"
        pendingLabel="Publishing…"
        isPending={publish.isPending}
        onConfirm={confirmPublish}
      />
      <ConfirmDialog
        open={Boolean(withdrawing)}
        onOpenChange={(open) => !open && !withdraw.isPending && setWithdrawing(null)}
        title={<>Withdraw “{withdrawing?.title}”?</>}
        description="It leaves the advisories list for your organization. You can publish it again later."
        confirmLabel="Withdraw"
        pendingLabel="Withdrawing…"
        isPending={withdraw.isPending}
        onConfirm={confirmWithdraw}
      />
    </SettingsSection>
  );
}
