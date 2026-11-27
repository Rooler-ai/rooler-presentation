"use client";

import { useId, useState } from "react";

import { ConfirmDialog, OutlineStatusBadge, showSuccessToast } from "@/shared/ui";
import { Button } from "@/shared/ui/components/button";
import { Switch } from "@/shared/ui/components/switch";
import { SettingRow, SettingsSection } from "@/shared/ui/settings-page";

import { useUpdateExternalSettings } from "../../hooks/use-external-settings";

/**
 * Spec §3.1 B — the master switch (`enabled`), first on the page and the one
 * control that is never greyed out. While off, the section says so and carries a
 * primary "Turn on" button beside the switch, so an admin landing on a page of
 * disabled controls sees at once what unlocks them. On asks first; off saves at
 * once and confirms with a toast. Its own mutation instance, so the per-call
 * `onSuccess` always belongs to this switch; a click while a save is in flight
 * is ignored (the switch already shows the optimistic value).
 */
export function MasterSwitchSection({ enabled }: { enabled: boolean }) {
  const id = useId();
  const update = useUpdateExternalSettings();
  const [confirmOpen, setConfirmOpen] = useState(false);

  const requestTurnOn = () => {
    if (!update.isPending) setConfirmOpen(true);
  };

  const onCheckedChange = (next: boolean) => {
    if (update.isPending) return;
    if (next) {
      setConfirmOpen(true);
      return;
    }
    update.mutate(
      { enabled: false },
      { onSuccess: () => showSuccessToast("ChatGPT and Claude can no longer reach Rooler.") },
    );
  };

  return (
    <SettingsSection
      id="external-assistants-connection"
      title="Connection"
      description={
        enabled
          ? "Your team can connect ChatGPT and Claude to Rooler."
          : "Off — nobody can reach Rooler from ChatGPT or Claude. The settings below can be prepared now and apply once it's on."
      }
      action={
        enabled ? (
          <OutlineStatusBadge label="On" className="text-accent-green" showCheck />
        ) : (
          <Button
            type="button"
            className="h-9 rounded-[10px] px-4"
            onClick={requestTurnOn}
            disabled={update.isPending}
          >
            Turn on
          </Button>
        )
      }
    >
      <SettingRow
        label="Allow ChatGPT and Claude to connect to Rooler"
        htmlFor={`${id}-enabled`}
        control={
          <Switch id={`${id}-enabled`} checked={enabled} onCheckedChange={onCheckedChange} />
        }
      />
      <ConfirmDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Allow ChatGPT and Claude to connect to Rooler?"
        description="Your team will be able to read and change Rooler data from ChatGPT and Claude, within their own permissions. Every action is logged here. Turn on?"
        confirmLabel="Turn on"
        variant="default"
        onConfirm={() => {
          setConfirmOpen(false);
          update.mutate({ enabled: true });
        }}
      />
    </SettingsSection>
  );
}
