"use client";

import { useCallback, useState } from "react";
import { Check, Loader2, Trash2 } from "lucide-react";

import { ConfirmDialog, RatingStars, showErrorToast, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Can, PERMISSIONS, useCan } from "@/shared/rbac";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/shared/ui/components/dialog";
import { getErrorMessage } from "@/shared/lib/errors";

import { useFeedbackDetailQuery } from "../hooks/use-feedback-detail-query";
import {
  useAcknowledgeFeedbackMutation,
  useDeleteFeedbackMutation,
} from "../hooks/use-feedback-mutations";
import { formatFeedbackDate } from "../lib/format";
import { FeedbackTypeBadge } from "./feedback-type-badge";

export interface FeedbackDetailDialogProps {
  uuid: string | null;
  onOpenChange: (open: boolean) => void;
}

export function FeedbackDetailDialog({ uuid, onOpenChange }: FeedbackDetailDialogProps) {
  const open = Boolean(uuid);
  const { data, isLoading } = useFeedbackDetailQuery(uuid);
  const ackMutation = useAcknowledgeFeedbackMutation();
  const deleteMutation = useDeleteFeedbackMutation();

  const [confirmDelete, setConfirmDelete] = useState(false);
  const canAcknowledge = useCan(PERMISSIONS.FEEDBACK_ACKNOWLEDGE);

  const handleAcknowledge = useCallback(() => {
    if (!uuid) return;
    ackMutation.mutate(uuid, {
      onSuccess: () => showSuccessToast("Feedback acknowledged."),
      onError: (err) => showErrorToast(getErrorMessage(err)),
    });
  }, [uuid, ackMutation]);

  const handleDelete = useCallback(() => {
    if (!uuid) return;
    deleteMutation.mutate(uuid, {
      onSuccess: () => {
        showSuccessToast("Feedback deleted.");
        setConfirmDelete(false);
        onOpenChange(false);
      },
      onError: (err) => showErrorToast(getErrorMessage(err)),
    });
  }, [uuid, deleteMutation, onOpenChange]);

  const submittedBy = data?.submitted_by?.full_name?.trim() || "Anonymous";
  const subject = data?.subject_user?.full_name?.trim();
  const department = data?.department?.name;

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="!max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              Feedback
              {data ? <FeedbackTypeBadge type={data.feedback_type} /> : null}
            </DialogTitle>
            <DialogDescription>
              {data ? formatFeedbackDate(data.created_at) : null}
            </DialogDescription>
          </DialogHeader>

          {isLoading || !data ? (
            <div className="flex items-center justify-center py-10 text-sm text-muted-foreground">
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Loading…
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {data.rating !== null && data.rating !== undefined ? (
                <Meta label="Rating">
                  <RatingStars rating={data.rating} />
                </Meta>
              ) : null}
              {subject ? <Meta label="About">{subject}</Meta> : null}
              {department ? <Meta label="Department">{department}</Meta> : null}
              <Meta label="From">{submittedBy}</Meta>

              <div className="flex flex-col gap-1">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Comment
                </span>
                <p className="whitespace-pre-wrap rounded-md border bg-muted/30 p-3 text-sm">
                  {data.comment?.trim() || (
                    <span className="text-muted-foreground italic">No comment provided.</span>
                  )}
                </p>
              </div>

              {data.acknowledged ? (
                <Meta label="Acknowledged">
                  <span className="text-sm">
                    {data.acknowledged_by?.full_name?.trim() || "—"}
                    <span className="text-muted-foreground">
                      {" "}
                      · {formatFeedbackDate(data.acknowledged_at)}
                    </span>
                  </span>
                </Meta>
              ) : null}
            </div>
          )}

          <DialogFooter className="flex-row justify-between gap-2 sm:justify-between">
            <Can permission={PERMISSIONS.FEEDBACK_DELETE} fallback={<span />}>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-muted-foreground hover:text-destructive"
                disabled={!data || deleteMutation.isPending}
                onClick={() => setConfirmDelete(true)}
              >
                <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                Delete
              </Button>
            </Can>
            <div className="flex items-center gap-2">
              <Button type="button" variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
                Close
              </Button>
              {canAcknowledge && data && !data.acknowledged ? (
                <Button
                  type="button"
                  size="sm"
                  disabled={ackMutation.isPending}
                  onClick={handleAcknowledge}
                >
                  {ackMutation.isPending ? (
                    <>
                      <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> Saving…
                    </>
                  ) : (
                    <>
                      <Check className="mr-1.5 h-3.5 w-3.5" /> Acknowledge
                    </>
                  )}
                </Button>
              ) : null}
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete this feedback?"
        description="This soft-deletes the feedback — it disappears from the HR inbox. This action cannot be undone here."
        confirmLabel="Delete"
        pendingLabel="Deleting…"
        isPending={deleteMutation.isPending}
        onConfirm={handleDelete}
      />
    </>
  );
}

function Meta({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        {label}
      </span>
      <div className="text-sm">{children}</div>
    </div>
  );
}
