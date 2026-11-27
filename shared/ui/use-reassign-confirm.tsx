"use client";

import { useCallback, useRef, useState } from "react";

import { getReassignConflict } from "@/shared/lib/errors";

import { ConfirmDialog } from "./confirm-dialog";

type Prompt = { title: string; message: string };

/**
 * Dialog title for a driver-side assignment, from the units the request names.
 * With both named only one may be held, so the title stays generic then.
 */
export const reassignTitle = ({ truck, trailer }: { truck?: unknown; trailer?: unknown }) =>
  truck && !trailer
    ? "Reassign truck?"
    : trailer && !truck
      ? "Reassign trailer?"
      : "Reassign equipment?";

/**
 * Asks before an assignment takes a truck / trailer off another driver.
 *
 * The backend refuses such a move with a 409 (writing nothing) unless the
 * request carries `override: true`, and its `detail` already names who holds
 * the unit. `reassign(send, title)` sends with `override: false`; on that 409
 * it shows the sentence and, once confirmed, re-sends the identical request
 * with `override: true`. Resolves `true` when the request went through and
 * `false` when the operator kept the current holder. Every other failure is
 * rethrown to the caller's own catch.
 *
 * Render `dialog` once, anywhere in the caller's tree.
 */
export function useReassignConfirm() {
  const [prompt, setPrompt] = useState<Prompt | null>(null);
  const [open, setOpen] = useState(false);
  const decide = useRef<((confirmed: boolean) => void) | null>(null);

  const settle = useCallback((confirmed: boolean) => {
    decide.current?.(confirmed);
    decide.current = null;
    // `prompt` stays set so the text doesn't blank out during the close animation.
    setOpen(false);
  }, []);

  const reassign = useCallback(
    async (send: (override: boolean) => Promise<unknown>, title: string): Promise<boolean> => {
      try {
        await send(false);
        return true;
      } catch (error) {
        const message = getReassignConflict(error);
        if (!message) throw error;

        const confirmed = await new Promise<boolean>((resolve) => {
          decide.current = resolve;
          setPrompt({ title, message });
          setOpen(true);
        });
        if (!confirmed) return false;

        await send(true);
        return true;
      }
    },
    [],
  );

  const dialog = (
    <ConfirmDialog
      open={open}
      onOpenChange={(next) => {
        if (!next) settle(false);
      }}
      title={prompt?.title}
      description={prompt ? `${prompt.message} Reassigning will unassign them.` : undefined}
      confirmLabel="Reassign"
      variant="default"
      onConfirm={() => settle(true)}
    />
  );

  return { reassign, dialog };
}
