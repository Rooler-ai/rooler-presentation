"use client";

import * as React from "react";
import { ArrowLeft, Check } from "lucide-react";

import { rememberTelegramEntity, useActiveTelegramSession } from "@/features/telegram";
import { telegramMessagingGetEntity } from "@/shared/api/generated/telegram-messaging/telegram-messaging";
import { cn } from "@/shared/lib/cn";
import { showApiErrorToast, showErrorToast } from "@/shared/ui";
import { Spinner } from "@/shared/ui/components/spinner";

export interface TelegramNewContactProps {
  onBack: () => void;
  /** Open the person the number resolved to as a chat. */
  onOpenChat: (entityId: number) => void;
  className?: string;
}

/** Telegram takes "+998901234567"; typed spacing and separators are noise. */
function normalizePhone(value: string): string {
  return value.replace(/[\s()\-.]/g, "");
}

/**
 * "Add new contact" (Figma 2893:70418) — the Telegram tab's add-person screen:
 * a name, a phone number, and the check button that opens the conversation.
 *
 * The number is resolved against Telegram through the same entity lookup the
 * rail search uses, and the resolved peer is remembered for the session, so the
 * chat can be opened before it exists as a dialog — Telegram only creates one
 * once the first message is sent.
 *
 * Note: this does NOT write the person into the Telegram address book. There is
 * no API for that (`contacts.addContact` is not exposed), so an unknown number
 * that Telegram refuses to resolve cannot be added from here; the typed name is
 * kept as the local title for the conversation.
 */
export function TelegramNewContact({ onBack, onOpenChat, className }: TelegramNewContactProps) {
  const activeSession = useActiveTelegramSession();

  const [name, setName] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [isResolving, setIsResolving] = React.useState(false);

  const normalizedPhone = normalizePhone(phone);
  const canConfirm = Boolean(activeSession) && normalizedPhone.length > 0 && !isResolving;

  const handleConfirm = async () => {
    if (!canConfirm || !activeSession) return;

    setIsResolving(true);
    try {
      const response = await telegramMessagingGetEntity(
        { identifier: normalizedPhone },
        { session_uuid: activeSession.uuid },
      );
      const entity = response.success ? response.entity : null;

      if (!entity) {
        showErrorToast(
          response.message ||
            "Telegram could not find this number. It only resolves numbers already known to your account.",
        );
        return;
      }

      // Telegram has no name for a peer that is not in the address book, so the
      // typed one becomes the local title.
      const typedName = name.trim();
      rememberTelegramEntity(
        typedName ? { ...entity, first_name: typedName, last_name: null } : entity,
      );
      onOpenChat(entity.id);
    } catch (error) {
      showApiErrorToast(error, "Could not look up this number.");
    } finally {
      setIsResolving(false);
    }
  };

  return (
    <div className={cn("flex h-full min-h-0 flex-col bg-surface", className)}>
      <header className="flex h-[65px] shrink-0 items-center justify-between gap-2 border-b border-line bg-surface px-4">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to conversations"
          className="flex size-10 shrink-0 items-center justify-center rounded-[14px] border border-line bg-surface-card text-label"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>

        <span className="flex h-10 items-center rounded-[14px] border border-line bg-surface-card px-3 text-base font-medium leading-6 text-label">
          Add new contact
        </span>

        <button
          type="button"
          onClick={() => void handleConfirm()}
          disabled={!canConfirm}
          aria-label="Open chat with this contact"
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-[14px] text-white transition-opacity",
            canConfirm ? "bg-primary" : "bg-primary/40",
          )}
        >
          {isResolving ? <Spinner className="size-5" /> : <Check className="h-5 w-5" />}
        </button>
      </header>

      <form
        className="flex min-h-0 flex-1 flex-col gap-2 p-4"
        onSubmit={(e) => {
          e.preventDefault();
          void handleConfirm();
        }}
      >
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Name"
          aria-label="Name"
          autoFocus
          className="h-[50px] shrink-0 rounded-[12px] border border-line bg-surface px-3.5 text-base font-medium leading-6 text-label outline-none placeholder:text-label-secondary focus:border-primary/50"
        />
        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          type="tel"
          inputMode="tel"
          placeholder="Phone number"
          aria-label="Phone number"
          className="h-[50px] shrink-0 rounded-[12px] border border-line bg-surface px-3.5 text-base font-medium leading-6 text-label outline-none placeholder:text-label-secondary focus:border-primary/50"
        />

        {/* Submitting with Enter is handled by the form; the button lives in the
            header, so this keeps the form a form without showing a second one. */}
        <button type="submit" className="sr-only">
          Open chat
        </button>

        {!activeSession ? (
          <p className="px-1 pt-2 text-sm text-label-tertiary">
            Connect a Telegram account first — there is no session to look the number up with.
          </p>
        ) : null}
      </form>
    </div>
  );
}
