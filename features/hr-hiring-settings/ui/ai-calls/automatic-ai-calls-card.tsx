"use client";

import { useId } from "react";

import { PERMISSIONS, useCan } from "@/shared/rbac";
import { ScopedLink, showSuccessToast } from "@/shared/ui";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { Switch } from "@/shared/ui/components/switch";
import { CompactErrorFallback } from "@/shared/ui/error-boundary";
import { SettingRow, SettingsSection } from "@/shared/ui/settings-page";

import {
  useQuickApplyFormQuery,
  useSaveQuickApplyFormMutation,
} from "../../hooks/use-quick-apply-form";

/**
 * AI calls › Automatic AI calls: the master switch. The backend keeps it on the
 * Quick apply form (`ai_screening_call`, `PUT …/forms/quick-apply` with that one
 * field), but it governs every automatic call, so it is switched here and saves
 * at once. A recruiter's own AI call works either way.
 */
export function AutomaticAiCallsCard() {
  const switchId = useId();
  const canEdit = useCan(PERMISSIONS.HIRING_SETTINGS_UPDATE);
  const query = useQuickApplyFormQuery();
  const save = useSaveQuickApplyFormMutation();

  const onChange = (next: boolean) =>
    save.mutate(
      { ai_screening_call: next },
      {
        onSuccess: () =>
          showSuccessToast(next ? "Automatic AI calls are on." : "Automatic AI calls are off."),
      },
    );

  return (
    <SettingsSection
      id="hiring-ai-calls-switch"
      title="Automatic AI calls"
      description="Phone calls the AI makes to drivers who agreed to calls, on its own."
    >
      {query.isPending ? (
        <Skeleton className="h-12 rounded-xl" />
      ) : query.isError || !query.data ? (
        <CompactErrorFallback
          message="Couldn't load the AI calls switch."
          onRetry={() => void query.refetch()}
        />
      ) : (
        <SettingRow
          label="Call drivers automatically"
          htmlFor={switchId}
          description="When on, the waiting items you pick below get a call after the hours you set, 8 AM–8 PM in the driver's time zone. A recruiter can always press AI call on a candidate."
          control={
            <Switch
              id={switchId}
              size="lg"
              checked={query.data.ai_screening_call}
              disabled={!canEdit || save.isPending}
              onCheckedChange={onChange}
            />
          }
        />
      )}
      <SettingRow
        label="Voice and script"
        description={
          <>
            Every call uses the “Hiring AI call” assistant. Change its voice, model and tone in{" "}
            <ScopedLink
              href="/agents/assistants"
              className="font-medium text-accent-blue hover:underline"
            >
              Voice AI assistants
            </ScopedLink>
            . The opening line, the consent and stop rules stay fixed.
          </>
        }
      />
    </SettingsSection>
  );
}
