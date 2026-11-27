"use client";

import type { UseFormReturn } from "react-hook-form";

import { RECORDING_FORMATS, type AssistantFormValues } from "@/features/voice-assistants";

import { SectionCard } from "../../workspace-cards";
import { SelectField, SwitchRow } from "./field-primitives";

export function RecordingSection({ form }: { form: UseFormReturn<AssistantFormValues> }) {
  return (
    <SectionCard
      title="Recording & artifacts"
      description="Applies to every call this assistant places."
    >
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <SwitchRow
            control={form.control}
            name="recording_enabled"
            label="Store call audio"
            description="Needed for playback and transcripts on the call record."
          />
          <SelectField
            control={form.control}
            name="recording_format"
            label="Recording format"
            options={RECORDING_FORMATS}
          />
          <SwitchRow
            control={form.control}
            name="video_recording_enabled"
            label="Record video"
            description="For channels that carry video alongside audio."
          />
          <SwitchRow
            control={form.control}
            name="transcript_enabled"
            label="Store transcript"
            description="Keeps the written transcript on the call record."
          />
          <SwitchRow
            control={form.control}
            name="logging_enabled"
            label="Provider logging"
            description="Diagnostic logs kept on the provider side."
          />
        </div>
      </div>
    </SectionCard>
  );
}
