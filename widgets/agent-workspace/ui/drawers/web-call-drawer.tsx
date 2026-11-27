"use client";

import { useEffect, useRef } from "react";
import { Mic, MicOff, PhoneOff, RotateCcw } from "lucide-react";

import type { VapiWebCall, WebCallStatus } from "@/features/voice-assistants";
import { useIsMobile } from "@/shared/hooks/use-mobile";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { ResponsiveDetailShell } from "@/shared/ui/detail-shell";

const STATUS_LABEL: Record<WebCallStatus, string> = {
  idle: "Ready",
  connecting: "Connecting…",
  active: "Live",
  ended: "Call ended",
  error: "Failed",
};

/**
 * The browser test call: status, a live transcript and the two controls a
 * call needs. Mounted only while open, so closing the panel hangs up through
 * the hook's unmount cleanup — there is no way to leave a call running
 * behind a closed drawer.
 */
export function WebCallDrawer({
  open,
  assistantName,
  call,
  onClose,
  onRetry,
}: {
  open: boolean;
  assistantName: string;
  call: VapiWebCall;
  onClose: () => void;
  onRetry: () => void;
}) {
  const isMobile = useIsMobile();
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [call.transcript]);

  const isLive = call.status === "active";
  const isBusy = call.status === "connecting";

  return (
    <ResponsiveDetailShell
      isMobile={isMobile}
      open={open}
      onCloseAction={onClose}
      sheetAriaTitle={`Test call · ${assistantName}`}
      sheetClassName="!w-full sm:!max-w-md"
      sheetBodyClassName="py-0"
    >
      <div className="flex h-full min-h-[60vh] flex-col gap-4 px-5 pb-6 pt-4">
        <header className="flex items-center justify-between gap-3 pl-8">
          <div className="min-w-0">
            <h2 className="truncate text-sm font-semibold text-label">Test in browser</h2>
            <p className="truncate text-xs text-label-tertiary">{assistantName}</p>
          </div>
          <span
            className={cn(
              "flex shrink-0 items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-xs font-medium",
              isLive ? "text-primary" : "text-label-secondary",
            )}
          >
            {isBusy ? <Spinner className="size-3" /> : null}
            {isLive ? (
              <span
                className={cn(
                  "size-1.5 rounded-full bg-primary transition-transform",
                  call.isAssistantSpeaking && "scale-150",
                )}
                aria-hidden
              />
            ) : null}
            {STATUS_LABEL[call.status]}
          </span>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto rounded-[10px] border border-line bg-surface-secondary p-3">
          {call.transcript.length === 0 ? (
            <p className="text-sm text-label-tertiary">
              {call.status === "error"
                ? (call.error ?? "The call failed.")
                : isBusy
                  ? "Allow microphone access if your browser asks."
                  : "The transcript appears here as you talk."}
            </p>
          ) : (
            <ol className="flex flex-col gap-2">
              {call.transcript.map((line) => (
                <li
                  key={line.id}
                  className={cn(
                    "max-w-[85%] rounded-[10px] px-3 py-2 text-sm leading-relaxed",
                    line.role === "assistant"
                      ? "self-start bg-surface text-label"
                      : "self-end bg-primary/10 text-label",
                    !line.isFinal && "opacity-60",
                  )}
                >
                  {line.text}
                </li>
              ))}
              <div ref={endRef} />
            </ol>
          )}
          {call.status === "error" && call.transcript.length > 0 ? (
            <p className="mt-2 text-sm text-destructive">{call.error}</p>
          ) : null}
        </div>

        <div className="flex items-center justify-center gap-2">
          {isLive || isBusy ? (
            <>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-10 cursor-pointer rounded-full shadow-none"
                onClick={call.toggleMute}
                disabled={!isLive}
                aria-label={call.isMuted ? "Unmute microphone" : "Mute microphone"}
                aria-pressed={call.isMuted}
              >
                {call.isMuted ? <MicOff className="size-4" /> : <Mic className="size-4" />}
              </Button>
              <Button
                type="button"
                variant="destructive"
                className="h-10 cursor-pointer rounded-full px-5 shadow-none"
                onClick={() => void call.stop()}
              >
                <PhoneOff className="size-4" />
                Hang up
              </Button>
            </>
          ) : (
            <Button
              type="button"
              className="h-10 cursor-pointer rounded-full px-5 shadow-none"
              onClick={onRetry}
            >
              <RotateCcw className="size-4" />
              {call.status === "idle" ? "Start call" : "Call again"}
            </Button>
          )}
        </div>
      </div>
    </ResponsiveDetailShell>
  );
}
