"use client";

import type { UseFormReturn } from "react-hook-form";

import type { AssistantFormValues } from "@/features/voice-assistants";

import { SectionCard } from "../../workspace-cards";
import { JsonField, TextField } from "./field-primitives";

export function MessagingSection({ form }: { form: UseFormReturn<AssistantFormValues> }) {
  return (
    <SectionCard
      title="Messaging & webhooks"
      description="Which live events are emitted, and where server-side events are delivered."
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <TextField
          control={form.control}
          name="client_messages_csv"
          label="Client messages"
          placeholder="transcript, status-update, tool-calls"
          hint="Comma-separated event types streamed to the client SDK. Empty = provider default."
        />
        <TextField
          control={form.control}
          name="server_messages_csv"
          label="Server messages"
          placeholder="end-of-call-report, status-update"
          hint="Comma-separated event types POSTed to the server URL. Empty = provider default."
        />
        <TextField
          control={form.control}
          name="server_url"
          label="Server URL"
          type="url"
          placeholder="https://example.com/vapi/webhook"
          hint="Receives server messages and tool calls for this assistant."
        />
        <TextField
          control={form.control}
          name="server_timeout_seconds"
          label="Server timeout (seconds)"
          type="number"
          inputMode="numeric"
          placeholder="20"
          hint="1 – 300."
        />
        <JsonField
          control={form.control}
          name="server_headers_json"
          label="Server headers (JSON)"
          containerClassName="md:col-span-2"
          rows={4}
          placeholder='{ "x-api-key": "…" }'
          hint="Sent with every webhook request. All values must be strings."
        />
      </div>
    </SectionCard>
  );
}
