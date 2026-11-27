"use client";

import type { UseFormReturn } from "react-hook-form";

import { type AssistantFormValues } from "@/features/voice-assistants";

import { SectionCard } from "../../workspace-cards";
import { JsonField } from "./field-primitives";

export function ProviderConfigSection({ form }: { form: UseFormReturn<AssistantFormValues> }) {
  return (
    <SectionCard
      title="Provider overrides"
      description="Raw provider payload, deep-merged last — keys here beat every setting modelled above. Escape hatch for knobs the form doesn't expose."
    >
      <JsonField
        control={form.control}
        name="provider_config_json"
        label="Provider config (JSON)"
        rows={6}
        placeholder='{ "artifactPlan": { "pcapEnabled": true } }'
      />
    </SectionCard>
  );
}
