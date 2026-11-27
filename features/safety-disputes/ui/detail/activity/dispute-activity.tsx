"use client";

import { useMemo, useState, type ComponentType } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import type { DisputeDetail } from "@/shared/api/generated/models";
import { EditTextareaField, FormModal, FormModalFooter } from "@/shared/ui";
import {
  ActivityEntryCard,
  ActivityFeedList,
  ActivityFeedSection,
  type ActivityFeedItem,
} from "@/shared/ui/activity-feed";
import { Button } from "@/shared/ui/components/button";
import { Form } from "@/shared/ui/components/form";
import {
  IconCalendar,
  IconCheckCircle,
  IconEdit02,
  IconFile05,
  IconFile06,
  IconFlag02,
  IconSend01,
} from "@/shared/ui/icons";

import { useAddDisputeNoteMutation } from "../../../hooks/use-dispute-mutations";
import {
  TIMELINE_CATEGORY_LABELS,
  timelineCategory,
  timelineFeedTone,
  timelineMetaLine,
  type TimelineCategory,
} from "../../../lib/dispute-display";
import { disputeNoteSchema, type DisputeNoteValues } from "../../../model/new-dispute-schema";

/** The rail glyph per timeline group. */
const CATEGORY_ICON: Record<TimelineCategory, ComponentType<{ className?: string }>> = {
  note: IconEdit02,
  opened: IconFlag02,
  document: IconFile06,
  dataqs: IconSend01,
  court: IconCalendar,
  corrected: IconCheckCircle,
  closed: IconFlag02,
  event: IconFile05,
};

const NOTE_FORM_ID = "dispute-note-form";

/** "Add note": a team note in the app's 440px modal; it lands on the timeline. */
function AddNoteDialog({
  disputeUuid,
  open,
  onOpenChange,
}: {
  disputeUuid: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const addNote = useAddDisputeNoteMutation(disputeUuid);
  const form = useForm<DisputeNoteValues>({
    resolver: zodResolver(disputeNoteSchema),
    defaultValues: { note: "" },
  });
  const pending = addNote.isPending;

  const save = form.handleSubmit((values) => {
    addNote.mutate(values.note, { onSuccess: () => onOpenChange(false) });
  });

  return (
    <FormModal
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
      title="Add a note"
      keepOnOutsidePress
      footer={
        <FormModalFooter
          formId={NOTE_FORM_ID}
          onCancel={() => onOpenChange(false)}
          submitLabel="Add note"
          pendingLabel="Adding…"
          isPending={pending}
        />
      }
    >
      <Form {...form}>
        <form id={NOTE_FORM_ID} onSubmit={save} className="flex flex-col gap-2" noValidate>
          <EditTextareaField
            control={form.control}
            name="note"
            label="Note"
            placeholder="Only your team sees notes."
            disabled={pending}
          />
        </form>
      </Form>
    </FormModal>
  );
}

/**
 * The Activity tab (no frame; the claim page's feed, Figma 5832:88428): the
 * title with "Add note", then the timeline newest first as the server sends
 * it — the dispute's events, its DataQs requests' events and the team notes
 * (capped at 200, no paging) — a glyph rail beside one card per entry: the
 * title, "{group} · by {who}", the time, the body.
 */
export function DisputeActivity({
  dispute,
  canWrite,
}: {
  dispute: DisputeDetail;
  canWrite: boolean;
}) {
  // A new key per open remounts the modal, so every note starts empty.
  const [add, setAdd] = useState({ open: false, key: 0 });
  const items = useMemo<ActivityFeedItem[]>(
    () =>
      dispute.timeline.map((entry, i) => {
        const category = timelineCategory(entry.kind);
        return {
          key: `${entry.kind}-${entry.at}-${i}`,
          icon: CATEGORY_ICON[category],
          iconLabel: TIMELINE_CATEGORY_LABELS[category],
          tone: timelineFeedTone(entry.kind),
          content: (
            <ActivityEntryCard
              title={entry.title}
              meta={timelineMetaLine(entry)}
              tags={[]}
              occurredAt={entry.at}
              text={entry.body ?? ""}
            />
          ),
        };
      }),
    [dispute.timeline],
  );

  // The dialog sits beside the section: the section swaps its children for
  // the empty line, so an empty feed would never mount it.
  return (
    <>
      <ActivityFeedSection
        action={
          canWrite ? (
            <Button
              variant="outline"
              className="h-9 rounded-xl border-line px-3 text-primary shadow-none"
              onClick={() => setAdd((state) => ({ open: true, key: state.key + 1 }))}
            >
              Add note
            </Button>
          ) : null
        }
        isLoading={false}
        emptyText={items.length === 0 ? "Nothing has happened yet." : null}
        className="xl:min-h-full"
      >
        <ActivityFeedList items={items} />
      </ActivityFeedSection>
      {canWrite ? (
        <AddNoteDialog
          key={add.key}
          disputeUuid={dispute.uuid}
          open={add.open}
          onOpenChange={(open) => setAdd((state) => ({ ...state, open }))}
        />
      ) : null}
    </>
  );
}
