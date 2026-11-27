"use client";

import { CircleCheckIcon, XIcon } from "lucide-react";
import { toast as sonnerToast } from "sonner";

import { Button } from "@/shared/ui/components/button";

interface EmailThreadAssociationToastProps {
  threadSubject: string;
  onPropagate: () => void;
  onDismiss: () => void;
}

interface ShowEmailThreadAssociationToastProps {
  threadSubject: string;
  onPropagate: () => void;
  duration?: number;
}

/**
 * Email Thread Association Toast Component
 *
 * Shows a success toast after associating an email thread with a load.
 * Offers the user the ability to propagate this association to similar threads.
 */
function EmailThreadAssociationToast({
  threadSubject,
  onPropagate,
  onDismiss,
}: EmailThreadAssociationToastProps) {
  return (
    <div className="pointer-events-auto relative">
      <div className="flex w-full items-start justify-between gap-3 rounded-lg border bg-background p-6 shadow-lg">
        <CircleCheckIcon
          aria-hidden="true"
          className="mt-0.5 shrink-0 text-emerald-500"
          size={16}
        />
        <div className="flex min-w-0 grow flex-col gap-3">
          <div className="space-y-1">
            <p className="text-sm font-semibold">Thread associated successfully!</p>
            <p className="truncate text-sm text-muted-foreground" title={threadSubject}>
              {threadSubject}
            </p>
            <p className="text-sm opacity-90">
              Would you like to share this thread with others?
            </p>
          </div>
          <div>
            <Button
              size="sm"
              onClick={(event) => {
                event.stopPropagation();
                onPropagate();
              }}
              className="bg-black text-white hover:bg-black/90"
            >
              Confirm
            </Button>
          </div>
        </div>
        <Button
          aria-label="Close notification"
          className="group -my-1.5 -me-2 size-8 shrink-0 p-0 hover:bg-transparent"
          variant="ghost"
          type="button"
          onClick={() => {
            onDismiss();
          }}
        >
          <XIcon
            aria-hidden="true"
            className="opacity-60 transition-opacity group-hover:opacity-100"
            size={16}
          />
        </Button>
      </div>
    </div>
  );
}

/**
 * Show email thread association toast
 *
 * @returns Toast ID from sonner
 */
export function showEmailThreadAssociationToast({
  threadSubject,
  onPropagate,
  duration = 5000,
}: ShowEmailThreadAssociationToastProps) {
  return sonnerToast.custom(
    (toastId) => (
      <EmailThreadAssociationToast
        threadSubject={threadSubject}
        onPropagate={() => {
          onPropagate();
          sonnerToast.dismiss(toastId);
        }}
        onDismiss={() => {
          sonnerToast.dismiss(toastId);
        }}
      />
    ),
    {
      duration,
      position: "bottom-right",
    },
  );
}
