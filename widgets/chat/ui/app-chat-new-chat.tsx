"use client";

import * as React from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Check, Search, X } from "lucide-react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";

import {
  initialsOf,
  useCreateChannelMutation,
  useValidUsersQuery,
  type ChannelRead,
} from "@/features/app-chat";
import { cn } from "@/shared/lib/cn";
import { companyUuidSchema, useSingleCompanyId } from "@/shared/tenancy";
import { CompanyField, setCompanyChoiceError, showApiErrorToast } from "@/shared/ui";
import { Checkbox } from "@/shared/ui/components/checkbox";
import { Form } from "@/shared/ui/components/form";
import { Spinner } from "@/shared/ui/components/spinner";

export interface AppChatNewChatProps {
  onClose: () => void;
  /** Fired with the created (or matched) channel, so the caller can open it. */
  onCreated: (channel: ChannelRead) => void;
  className?: string;
}

/** The screen's only form value: the company the channel belongs to. */
const newChatSchema = z.object({ company_uuid: companyUuidSchema(true) });
type NewChatValues = z.infer<typeof newChatSchema>;

/**
 * "Add new chat" (Figma 2893:70464) — pick one or more colleagues, confirm with
 * the check button. One person creates a direct message (the backend returns
 * the existing channel if there already is one), several create a group.
 *
 * A channel belongs to one company and every participant must be its member:
 * under several selected companies a `CompanyField` asks which one first, and
 * the people list shows only that company's members (hidden — preset — under
 * one company, where the screen looks as before).
 *
 * Replaces the whole panel while open, header included: the tab bar is hidden
 * behind this screen's own close / title / confirm row.
 */
export function AppChatNewChat({ onClose, onCreated, className }: AppChatNewChatProps) {
  const [search, setSearch] = React.useState("");
  const [selected, setSelected] = React.useState<string[]>([]);

  const singleCompanyId = useSingleCompanyId();
  const form = useForm<NewChatValues>({
    resolver: zodResolver(newChatSchema),
    defaultValues: { company_uuid: "" },
  });
  const companyUuid = useWatch({ control: form.control, name: "company_uuid" });
  // Under several companies nobody is listed until the company is chosen — a
  // person of another company could not join the channel.
  const needsCompany = singleCompanyId === null && !companyUuid;

  const { data, isLoading } = useValidUsersQuery(search, {
    enabled: !needsCompany,
    companyUuid: singleCompanyId === null ? companyUuid || null : null,
  });
  const createChannel = useCreateChannelMutation();

  // People picked for one company are not members of the next one.
  React.useEffect(() => {
    setSelected([]);
  }, [companyUuid]);

  const users = needsCompany ? [] : (data?.users ?? []);
  const canConfirm = selected.length > 0 && !createChannel.isPending;

  const toggle = (uuid: string) => {
    setSelected((prev) =>
      prev.includes(uuid) ? prev.filter((item) => item !== uuid) : [...prev, uuid],
    );
  };

  const handleConfirm = form.handleSubmit(async (values) => {
    if (!canConfirm) return;
    try {
      const channel = await createChannel.mutateAsync({
        participant_user_uuids: selected,
        company_uuid: values.company_uuid,
      });
      onCreated(channel);
    } catch (error) {
      if (!setCompanyChoiceError(error, form.setError)) {
        showApiErrorToast(error, "Could not create the chat.");
      }
    }
  });

  return (
    <div className={cn("flex h-full min-h-0 flex-col bg-surface", className)}>
      <header className="flex h-[65px] shrink-0 items-center justify-between gap-2 border-b border-line bg-surface px-4">
        <button
          type="button"
          onClick={onClose}
          aria-label="Cancel new chat"
          className="flex size-10 shrink-0 items-center justify-center rounded-[14px] border border-line bg-surface-card text-label"
        >
          <X className="h-5 w-5" />
        </button>

        <span className="flex h-10 items-center rounded-[14px] border border-line bg-surface-card px-3 text-base font-medium leading-6 text-label">
          Add new chat
        </span>

        <button
          type="button"
          onClick={() => void handleConfirm()}
          disabled={!canConfirm}
          aria-label="Create chat"
          className={cn(
            "flex size-10 shrink-0 items-center justify-center rounded-[14px] text-white transition-opacity",
            canConfirm ? "bg-primary" : "bg-primary/40",
          )}
        >
          {createChannel.isPending ? <Spinner className="size-5" /> : <Check className="h-5 w-5" />}
        </button>
      </header>

      <div className="flex min-h-0 flex-1 flex-col gap-3 p-4">
        <Form {...form}>
          <CompanyField
            className="shrink-0"
            description="Everyone in the chat must belong to it."
          />
        </Form>
        <div className="flex h-10 shrink-0 items-center gap-2 rounded-[12px] border border-line bg-surface-card px-3">
          <Search className="size-5 shrink-0 text-label-secondary" aria-hidden />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search..."
            aria-label="Search people"
            className="min-w-0 flex-1 bg-transparent text-sm text-label outline-none placeholder:text-label-secondary"
          />
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto">
          {needsCompany ? (
            <p className="px-1 py-6 text-center text-sm text-label-tertiary">
              Choose a company to see its people.
            </p>
          ) : isLoading && users.length === 0 ? (
            <div className="flex flex-1 items-center justify-center">
              <Spinner />
            </div>
          ) : users.length === 0 ? (
            <p className="px-1 py-6 text-center text-sm text-label-tertiary">
              {search.trim() ? "Nobody matches that search." : "No colleagues to chat with yet."}
            </p>
          ) : (
            users.map((user) => {
              const isSelected = selected.includes(user.uuid);
              return (
                <button
                  key={user.uuid}
                  type="button"
                  onClick={() => toggle(user.uuid)}
                  aria-pressed={isSelected}
                  className={cn(
                    "flex w-full shrink-0 items-center justify-between rounded-[14px] border p-3 text-left transition-colors",
                    isSelected
                      ? "border-primary bg-primary/5"
                      : "border-line hover:bg-surface-card",
                  )}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className="flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-bold leading-[22px] text-white"
                      style={{
                        backgroundImage:
                          "linear-gradient(227.6deg, rgb(31,123,209) 12.5%, rgb(255,255,255) 218.55%)",
                      }}
                      aria-hidden
                    >
                      {initialsOf(user.full_name)}
                    </span>
                    <span className="min-w-0 truncate text-base font-medium leading-6 text-label">
                      {user.full_name}
                    </span>
                  </span>

                  {/* Presentational: the whole row is the control, so the box
                      must not steal the click or the focus. */}
                  <Checkbox
                    checked={isSelected}
                    tabIndex={-1}
                    aria-hidden
                    className="pointer-events-none size-5 rounded-[6px] border-[1.5px] border-label-quaternary"
                  />
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
