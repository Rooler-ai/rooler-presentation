"use client";

import { useMemo, useState, type ComponentType } from "react";

import { useRecordTab } from "@/shared/hooks/use-record-tab";

import { claimsDeleteClaimActivity } from "@/shared/api/generated/claims/claims";
import type {
  AppSafetyClaimsSchemasDetailsActivityRead as ActivityRead,
  ClaimDetailRead,
  ClaimPaymentRead,
} from "@/shared/api/generated/models";
import { downloadStoredFile, logger } from "@/shared/lib";
import { PERMISSIONS, useCan } from "@/shared/rbac";
import { FormModal, showApiErrorToast } from "@/shared/ui";
import {
  ActivityEntryCard,
  ActivityFeedList,
  ActivityFeedSection,
  type ActivityFeedItem,
} from "@/shared/ui/activity-feed";
import { Button } from "@/shared/ui/components/button";
import {
  IconCalendar,
  IconClipboardCheck,
  IconCurrencyDollar,
  IconEdit02,
  IconFile05,
  IconFile06,
  IconFlag02,
  IconMail02,
  IconPhone,
} from "@/shared/ui/icons";

import { useClaimActivitiesQuery } from "../../hooks/use-claim-detail-queries";
import { useClaimMutation } from "../../hooks/use-claim-mutation";
import { useDeleteClaimPayment } from "../../hooks/use-claim-payment-mutations";
import {
  ACTIVITY_FILTER_PARAM,
  ACTIVITY_GROUPS,
  activityEmptyText,
  activityFeedTone,
  activityFilters,
  activityMetaLine,
  activityTags,
  followUpLine,
  paymentActivityText,
  paymentForActivity,
} from "../../lib/claim-activity";
import { isClaimClosed, paymentSummary, REMOVABLE_ACTIVITY_TYPES } from "../../lib/claim-labels";
import { reportDeleteError } from "../../lib/write-errors";
import { RemoveAction } from "../primitives";
import { PaymentInForm, PaymentOutForm } from "../stage/task-forms";
import { AddActivityDialog } from "./add-activity-dialog";

/** The rail glyph per activity type and what a screen reader hears for it. */
const TYPE_GLYPH: Record<string, { icon: ComponentType<{ className?: string }>; label: string }> = {
  call: { icon: IconPhone, label: "Call" },
  email: { icon: IconMail02, label: "Email" },
  note: { icon: IconEdit02, label: "Note" },
  document: { icon: IconFile06, label: "Document" },
  follow_up: { icon: IconCalendar, label: "Follow-up" },
  stage: { icon: IconFlag02, label: "Stage change" },
  payment: { icon: IconCurrencyDollar, label: "Payment" },
  decision: { icon: IconClipboardCheck, label: "Decision" },
};
const SYSTEM_GLYPH = { icon: IconFile05, label: "Rooler" };

/**
 * The claim's Activity tab (Figma 5832:88428): the title with "Add activity"
 * (the modal holds every kind — call, email, note, document, follow-up), the
 * filter chips with counts (All, Calls and emails, Documents, Payments, Stage
 * changes — FRONTEND-320 #8; the chosen one is `?activity=`, so a link can
 * open the payments), then the feed, newest first: a glyph rail beside one
 * card per entry. A payment entry about a live payment offers Edit and
 * Remove (`paymentForActivity`). A medical entry carries "Owner and HR
 * only"; a viewer without medical access gets the backend's placeholder line.
 */
export function ClaimActivitySection({ claim }: { claim: ClaimDetailRead }) {
  const canUpdate = useCan(PERMISSIONS.CLAIM_UPDATE);
  const canEditPayments = canUpdate && !isClaimClosed(claim);
  const { activeTab: group, goToTab: setGroup } = useRecordTab(
    ACTIVITY_GROUPS,
    "all",
    ACTIVITY_FILTER_PARAM,
  );
  const activities = useClaimActivitiesQuery(claim.uuid, group);
  // A new key per open remounts the modal, so every Add activity starts empty.
  const [add, setAdd] = useState({ open: false, key: 0 });
  const [editing, setEditing] = useState<{
    payment: ClaimPaymentRead;
    key: number;
    open: boolean;
  } | null>(null);
  const entries = activities.data?.items;
  // Counts ignore the group, so every chip keeps its number while one is chosen.
  const filters = useMemo(
    () => activityFilters(activities.data?.counts),
    [activities.data?.counts],
  );

  const items = useMemo<ActivityFeedItem[]>(
    () =>
      (entries ?? []).map((entry) => {
        const glyph = TYPE_GLYPH[entry.type] ?? SYSTEM_GLYPH;
        return {
          key: entry.uuid,
          icon: glyph.icon,
          iconLabel: glyph.label,
          tone: activityFeedTone(entry),
          content: (
            <ClaimActivityCard
              entry={entry}
              claim={claim}
              payment={canEditPayments ? paymentForActivity(entry, claim.payments) : null}
              removable={canUpdate && REMOVABLE_ACTIVITY_TYPES.has(entry.type)}
              onEditPayment={(payment) =>
                setEditing((state) => ({ payment, key: (state?.key ?? 0) + 1, open: true }))
              }
            />
          ),
        };
      }),
    [entries, claim, canUpdate, canEditPayments],
  );

  // The dialog sits beside the section, not in it: the section swaps its
  // children for the empty line, so an empty feed would never mount it.
  return (
    <>
      <ActivityFeedSection
        action={
          canUpdate ? (
            <Button
              variant="outline"
              className="h-9 rounded-xl border-line px-3 text-primary shadow-none"
              onClick={() => setAdd((state) => ({ open: true, key: state.key + 1 }))}
            >
              Add activity
            </Button>
          ) : null
        }
        filters={filters}
        filter={group}
        onFilterChange={setGroup}
        isLoading={activities.isLoading}
        emptyText={
          activities.isError
            ? "Couldn’t load the activity."
            : items.length === 0 && !activities.isPlaceholderData
              ? activityEmptyText(group)
              : null
        }
        className="xl:min-h-full"
      >
        <ActivityFeedList items={items} />
      </ActivityFeedSection>
      <AddActivityDialog
        key={add.key}
        claim={claim}
        open={add.open}
        onOpenChange={(open) => setAdd((state) => ({ ...state, open }))}
      />
      {editing ? (
        <EditPaymentDialog
          claim={claim}
          editing={editing}
          onClose={() => setEditing((state) => (state ? { ...state, open: false } : state))}
        />
      ) : null}
    </>
  );
}

/**
 * One entry: title, "{type} · by {who}", the Overdue pill and the time pill;
 * the text, a follow-up's due line and the attached files (each a button that
 * saves it); a trash on what someone logged (Rooler's own lines stay). A
 * payment entry shows "· paid by our insurer" when it was our insurer's
 * money, and — with `payment`, the live payment it is about — Edit (the
 * payment form, prefilled) and Remove.
 */
function ClaimActivityCard({
  entry,
  claim,
  payment,
  removable,
  onEditPayment,
}: {
  entry: ActivityRead;
  claim: ClaimDetailRead;
  payment: ClaimPaymentRead | null;
  removable: boolean;
  onEditPayment?: (payment: ClaimPaymentRead) => void;
}) {
  const claimUuid = claim.uuid;
  const remove = useClaimMutation(claimUuid, () =>
    claimsDeleteClaimActivity(claimUuid, entry.uuid),
  );
  // Read-only viewers get no `payment`; the insurer tail shows to everyone.
  const textPayment =
    payment ?? (entry.type === "payment" ? paymentForActivity(entry, claim.payments) : null);
  const dueLine = followUpLine(entry);
  const files = entry.files ?? [];

  const download = async (fileUuid: string) => {
    try {
      await downloadStoredFile(fileUuid);
    } catch (error) {
      logger.captureException(error, { source: "safety-claim-detail/activity-file" });
      showApiErrorToast(error, "Couldn't download the file");
    }
  };

  return (
    <ActivityEntryCard
      title={entry.title}
      meta={activityMetaLine(entry)}
      tags={activityTags(entry)}
      occurredAt={entry.at}
      text={entry.type === "payment" ? paymentActivityText(entry, textPayment) : (entry.body ?? "")}
      action={
        payment && onEditPayment ? (
          <PaymentActions claimUuid={claimUuid} payment={payment} onEdit={onEditPayment} />
        ) : removable ? (
          <RemoveAction
            label="Remove entry"
            title="Remove this entry?"
            description={entry.title}
            isPending={remove.isPending}
            onConfirm={(done) =>
              remove.mutate(undefined, {
                onSuccess: done,
                onError: (error) => {
                  done();
                  reportDeleteError(error, "Couldn't remove the entry");
                },
              })
            }
          />
        ) : undefined
      }
    >
      {dueLine || files.length > 0 ? (
        <>
          {dueLine ? (
            <p className="text-xs/4.5 font-medium text-label-tertiary">{dueLine}</p>
          ) : null}
          {files.length > 0 ? (
            <ul aria-label="Files" className="flex flex-wrap gap-2">
              {files.map((file) => (
                <li key={file.uuid} className="min-w-0">
                  <button
                    type="button"
                    title="Download"
                    className="inline-flex h-9 max-w-full cursor-pointer items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-sm/5 font-medium text-label-secondary hover:bg-surface-secondary"
                    onClick={() => void download(file.uuid)}
                  >
                    <IconFile06 className="size-4 shrink-0" aria-hidden />
                    <span className="truncate">{file.name ?? "File"}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </>
      ) : null}
    </ActivityEntryCard>
  );
}

/** A payment entry's Edit (opens the section's payment dialog) and Remove (confirmed). */
function PaymentActions({
  claimUuid,
  payment,
  onEdit,
}: {
  claimUuid: string;
  payment: ClaimPaymentRead;
  onEdit: (payment: ClaimPaymentRead) => void;
}) {
  const remove = useDeleteClaimPayment(claimUuid);
  return (
    <div className="flex items-center gap-1">
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label="Edit payment"
        title="Edit payment"
        className="text-label-secondary"
        onClick={() => onEdit(payment)}
      >
        <IconEdit02 />
      </Button>
      <RemoveAction
        label="Remove payment"
        title="Remove this payment?"
        description={paymentSummary(payment)}
        isPending={remove.isPending}
        onConfirm={(close) =>
          remove.mutate(payment.uuid, {
            onSuccess: close,
            onError: (error) => {
              close();
              reportDeleteError(error, "Couldn't remove the payment");
            },
          })
        }
      />
    </div>
  );
}

/**
 * "Edit payment": the payment form, prefilled, in a dialog. It sits beside
 * the feed, not in a row: a saved edit can change which row the payment
 * matches, and a row that unmounts would take the open form with it.
 */
function EditPaymentDialog({
  claim,
  editing,
  onClose,
}: {
  claim: ClaimDetailRead;
  editing: { payment: ClaimPaymentRead; key: number; open: boolean };
  onClose: () => void;
}) {
  const Form = editing.payment.direction === "out" ? PaymentOutForm : PaymentInForm;
  return (
    <FormModal
      open={editing.open}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Edit payment"
      size="md"
      keepOnOutsidePress
    >
      <Form key={editing.key} claim={claim} payment={editing.payment} onDone={onClose} />
    </FormModal>
  );
}
