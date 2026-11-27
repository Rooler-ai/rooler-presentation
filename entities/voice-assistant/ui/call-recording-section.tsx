"use client";

import { useState } from "react";

import { Button } from "@/shared/ui/components/button";
import { IconPlay } from "@/shared/ui/icons";

import { useCallRecordingQuery } from "../hooks/use-call-recording-query";
import { RecordingPlayer } from "./recording-player";

export interface CallRecordingSectionProps {
  callUuid: string;
  className?: string;
}

/**
 * "Listen" → the recording player, inline. The presigned URL (and, for
 * proxy-stored Vapi calls, the whole audio blob) is fetched only once the
 * button is pressed: a list of ten calls must not pull ten recordings on
 * render. Render it only when the call reports `recording_available`.
 */
export function CallRecordingSection({ callUuid, className }: CallRecordingSectionProps) {
  const [open, setOpen] = useState(false);
  const recording = useCallRecordingQuery(open ? callUuid : null, open);

  if (!open) {
    return (
      <div className={className}>
        <Button
          type="button"
          variant="outline"
          className="h-9 rounded-xl px-2 [&_svg]:size-5"
          onClick={() => setOpen(true)}
        >
          <IconPlay aria-hidden="true" />
          Listen
        </Button>
      </div>
    );
  }

  return (
    <div className={className}>
      <RecordingPlayer
        isLoading={recording.isLoading}
        url={recording.data?.url ?? undefined}
        contentType={recording.data?.content_type}
        storage={recording.data?.storage}
        errored={recording.isError}
      />
    </div>
  );
}
