"use client";

/**
 * The composer's place while talking to the agent: the ElevenLabs orb breathing
 * with the call (it follows the microphone and the agent's voice once the call is
 * up), what is happening in a word, the line being spoken, and Mute / End.
 * The thread above keeps filling with the transcript. A change the agent proposed
 * shows on top as its own card — what will happen, Cancel / Confirm.
 */
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/shared/lib/cn";
import { Orb } from "@/shared/ui/components/elevenlabs/orb.lazy";
import { Shimmer } from "@/shared/ui/components/ai-elements/shimmer";
import { Button } from "@/shared/ui/components/button";
import { IconMicrophone01, IconPhone } from "@/shared/ui/icons";
import type { VoiceSession } from "../lib/use-voice-session";
import { ALLOW_LABEL } from "../lib/allow-choices";
import { AutoApprovedChips } from "./auto-approved-chip";

/** How many of the call's automatic changes stay listed over the orb. */
const AUTO_APPROVED_SHOWN = 3;

/** Speech sits low on a 0–1 meter; the square root lifts it so the orb visibly answers. */
const lift = (level: number) => Math.min(1, Math.sqrt(Math.max(0, level)));

/** A change the agent proposed (`/ai/voice/actions/*`): its summaries and the two buttons. */
function VoiceActionCard({ session }: { session: VoiceSession }) {
  const action = session.pendingAction;
  if (!action) return null;
  return (
    <div className="w-full rounded-2xl border border-line bg-surface-secondary p-3">
      <p className="text-xs/4 font-medium text-label-secondary">Waiting for your confirmation</p>
      <ul className="mt-1.5 flex flex-col gap-1">
        {action.actions.map((item, index) => (
          <li key={`${item.tool}-${index}`} className="text-sm/5 text-label">
            {item.summary}
          </li>
        ))}
      </ul>
      {action.confirm === "voice_or_tap" && (
        <p className="mt-1.5 text-xs/4 text-label-tertiary">Say “yes”, or tap Confirm.</p>
      )}
      <div className="mt-3 flex flex-wrap justify-end gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={session.deciding}
          onClick={session.rejectAction}
        >
          Cancel
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={session.deciding}
          onClick={() => session.approveAction("session")}
        >
          {ALLOW_LABEL.session}
        </Button>
        <Button size="sm" disabled={session.deciding} onClick={() => session.approveAction()}>
          Confirm
        </Button>
      </div>
    </div>
  );
}

function statusText(session: VoiceSession): string {
  if (session.phase === "starting" || session.phase === "connecting") return "Connecting…";
  if (session.isMuted) return "Muted";
  return session.agentState === "talking" ? "Riley is speaking" : "Listening…";
}

export function VoiceSessionBar({
  session,
  compact = false,
  className,
}: {
  session: VoiceSession;
  /** The side panel's size: a smaller orb. */
  compact?: boolean;
  className?: string;
}) {
  const reduceMotion = useReducedMotion();
  const live = session.phase === "active";
  const status = statusText(session);
  const { caption } = session;

  return (
    <motion.div
      initial={reduceMotion ? false : { opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: "easeOut" }}
      style={{ borderRadius: 24 }}
      className={cn("border border-line bg-surface shadow-composer", className)}
    >
      <div className="flex flex-col items-center gap-2 px-4 pt-5 pb-4">
        <VoiceActionCard session={session} />
        <AutoApprovedChips actions={session.autoApproved.slice(-AUTO_APPROVED_SHOWN)} />
        <Orb
          className={compact ? "size-24" : "size-32"}
          agentState={session.agentState}
          volumeMode={live ? "manual" : "auto"}
          getInputVolume={() => (session.isMuted ? 0 : lift(session.getInputVolume()))}
          getOutputVolume={() => lift(session.getOutputVolume())}
        />
        <p aria-live="polite" className="text-sm/5 font-medium text-label">
          {live ? status : <Shimmer>{status}</Shimmer>}
        </p>
        <p
          className={cn(
            "line-clamp-2 min-h-10 max-w-md text-center text-sm/5",
            caption?.isFinal ? "text-label-secondary" : "text-label-tertiary",
          )}
        >
          {caption?.text}
        </p>
        <div className="mt-1 flex items-center gap-3">
          <button
            type="button"
            aria-label={session.isMuted ? "Unmute" : "Mute"}
            aria-pressed={session.isMuted}
            disabled={!live}
            onClick={session.toggleMute}
            className={cn(
              "relative flex size-11 items-center justify-center rounded-full transition-colors disabled:opacity-50",
              session.isMuted
                ? "bg-label text-surface"
                : "bg-surface-tertiary text-label hover:bg-surface-secondary",
            )}
          >
            <IconMicrophone01 className="size-5" />
            {session.isMuted && (
              <span aria-hidden className="absolute h-0.5 w-6 rotate-45 rounded-full bg-current" />
            )}
          </button>
          <button
            type="button"
            aria-label="End voice call"
            onClick={session.stop}
            className="flex size-11 items-center justify-center rounded-full bg-destructive text-white transition-opacity hover:opacity-90"
          >
            <IconPhone className="size-5 rotate-[135deg]" />
          </button>
        </div>
      </div>
    </motion.div>
  );
}
