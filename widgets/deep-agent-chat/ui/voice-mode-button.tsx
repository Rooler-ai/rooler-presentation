"use client";

/**
 * The composer's voice control: the waveform starts a live call with the agent, the
 * chevron beside it opens the voice settings — both saved to the person's user
 * settings (`PATCH /core/user-settings`) and applied from the next call:
 *
 * - "Voice answers": how much the agent SAYS — Brief / Balanced / Full
 *   (`ai_answer_detail`, null = balanced). The written answer in the thread is always whole.
 * - The voice (`ai_voice`): `GET /ai/voice/voices?provider=livekit` — the Cartesia and
 *   Deepgram voices, which work on LiveKit (the default path) and on Vapi (its fallback);
 *   an ElevenLabs voice would be ignored on LiveKit. Each row has a preview (a signed link,
 *   hidden when null) and "Multilingual" / "English only".
 *
 * GPT-Live's own voice (`ai_live_voice`) is not offered: the web cannot tell whether the
 * backend has GPT-Live on.
 */
import { useEffect, useRef, useState } from "react";
import { cn } from "@/shared/lib/cn";
import { reportError } from "@/shared/lib";
import { useUpdateUserSettings, useUserSettingsQuery } from "@/entities/user";
import {
  useDeepVoicesQuery,
  type DeepAnswerDetail,
  type DeepVoiceOption,
} from "@/features/deep-agent";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import { showApiErrorToast } from "@/shared/ui";
import {
  IconCheck,
  IconChevronDown,
  IconPlay,
  IconStopSquare,
  IconWaveform,
} from "@/shared/ui/icons";
import { capitalize } from "@/shared/lib/format";

/** The composer's quiet icon buttons — no fill until hovered. */
export const COMPOSER_ICON_BUTTON =
  "flex h-9 shrink-0 items-center justify-center rounded-full text-label-secondary outline-none transition-colors hover:bg-surface-secondary hover:text-label focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50";

const ANSWER_DETAILS: { value: DeepAnswerDetail; label: string }[] = [
  { value: "brief", label: "Brief" },
  { value: "balanced", label: "Balanced" },
  { value: "full", label: "Full" },
];

const capitalizeOrNull = (word?: string | null) => (word ? capitalize(word) : null);

/** "Female · American · English only" — what the catalogue says about the voice. */
const voiceDetails = (voice: DeepVoiceOption) =>
  [
    capitalizeOrNull(voice.gender),
    capitalizeOrNull(voice.accent),
    voice.multilingual === undefined ? null : voice.multilingual ? "Multilingual" : "English only",
  ]
    .filter(Boolean)
    .join(" · ");

/** One preview at a time; stops when another starts, when it ends, and when the menu closes. */
function usePreviewPlayer() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState<string | null>(null);

  const stop = () => {
    audioRef.current?.pause();
    audioRef.current = null;
    setPlaying(null);
  };

  const toggle = (voice: DeepVoiceOption) => {
    const wasPlaying = playing === voice.id;
    stop();
    if (wasPlaying || !voice.preview_url) return;
    const audio = new Audio(voice.preview_url);
    audio.onended = () => {
      if (audioRef.current === audio) stop();
    };
    audioRef.current = audio;
    setPlaying(voice.id);
    audio.play().catch((error: unknown) => {
      if (audioRef.current === audio) stop();
      reportError(error, { tags: { flow: "ai_voice_preview" } });
    });
  };

  useEffect(() => () => audioRef.current?.pause(), []);
  return { playing, toggle, stop };
}

export function VoiceModeButton({ busy, onStart }: { busy: boolean; onStart: () => void }) {
  const [open, setOpen] = useState(false);
  const voices = useDeepVoicesQuery("livekit", open);
  const { data: settings } = useUserSettingsQuery();
  const updateSettings = useUpdateUserSettings();
  const preview = usePreviewPlayer();
  const currentVoice = settings?.ai_voice_id ?? null;
  const answerDetail = (settings?.ai_answer_detail as DeepAnswerDetail | null) ?? "balanced";

  const save = (update: Parameters<typeof updateSettings.mutate>[0], failure: string) =>
    updateSettings.mutate(update, { onError: (error) => showApiErrorToast(error, failure) });

  const openChange = (next: boolean) => {
    if (!next) preview.stop();
    setOpen(next);
  };

  return (
    <div className="flex shrink-0 items-center">
      <button
        type="button"
        aria-label="Talk to Riley"
        title="Talk to Riley"
        disabled={busy}
        aria-busy={busy}
        onClick={onStart}
        className={cn(COMPOSER_ICON_BUTTON, "w-9", busy && "animate-pulse")}
      >
        <IconWaveform className="size-5" />
      </button>
      <Popover open={open} onOpenChange={openChange}>
        <PopoverTrigger asChild>
          <button
            type="button"
            aria-label="Voice settings"
            title="Voice settings"
            className={cn(COMPOSER_ICON_BUTTON, "-ml-1 w-6 data-[state=open]:text-label")}
          >
            <IconChevronDown className="size-4" />
          </button>
        </PopoverTrigger>
        <PopoverContent
          align="end"
          sideOffset={6}
          className="w-80 rounded-2xl border-line bg-surface p-1 shadow-composer"
        >
          <div className="px-3 pt-2 pb-3">
            <p className="text-xs font-medium text-label-tertiary">Voice answers</p>
            <div
              role="radiogroup"
              className="mt-2 grid grid-cols-3 gap-1 rounded-xl bg-surface-secondary p-1"
            >
              {ANSWER_DETAILS.map(({ value, label }) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={answerDetail === value}
                  onClick={() =>
                    save({ ai_answer_detail: value }, "Couldn't change the answer size.")
                  }
                  className={cn(
                    "h-8 rounded-lg text-sm font-medium transition-colors",
                    answerDetail === value
                      ? "bg-surface text-label shadow-sm"
                      : "text-label-secondary hover:text-label",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <p className="border-t border-line px-3 pt-3 pb-1 text-xs font-medium text-label-tertiary">
            Voice
          </p>
          <div role="radiogroup" aria-label="Voice" className="max-h-72 overflow-y-auto">
            {voices.isPending ? (
              <p className="px-3 py-2 text-sm text-label-tertiary">Loading voices…</p>
            ) : voices.data?.length ? (
              voices.data.map((voice) => {
                const selected = voice.id === currentVoice;
                return (
                  <div
                    key={`${voice.voice_provider}:${voice.id}`}
                    className="flex items-center gap-1 rounded-xl px-1 hover:bg-surface-secondary"
                  >
                    {voice.preview_url ? (
                      <button
                        type="button"
                        aria-label={
                          preview.playing === voice.id ? `Stop ${voice.name}` : `Play ${voice.name}`
                        }
                        onClick={() => preview.toggle(voice)}
                        className={cn(COMPOSER_ICON_BUTTON, "size-8")}
                      >
                        {preview.playing === voice.id ? (
                          <IconStopSquare className="size-4" />
                        ) : (
                          <IconPlay className="size-4" />
                        )}
                      </button>
                    ) : (
                      <span className="size-8 shrink-0" />
                    )}
                    <button
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() =>
                        save(
                          { ai_voice: { provider: voice.voice_provider, voice_id: voice.id } },
                          "Couldn't change the voice.",
                        )
                      }
                      className="flex min-w-0 flex-1 items-center gap-3 py-2 pr-2 text-left outline-none"
                    >
                      <div className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate text-sm/5 font-medium text-label">
                          {voice.label}
                        </span>
                        {voiceDetails(voice) && (
                          <span className="truncate text-xs text-label-tertiary">
                            {voiceDetails(voice)}
                          </span>
                        )}
                      </div>
                      {selected ? (
                        <IconCheck className="size-4 shrink-0 text-primary" />
                      ) : (
                        <span className="size-4 shrink-0" />
                      )}
                    </button>
                  </div>
                );
              })
            ) : (
              <p className="px-3 py-2 text-sm text-label-tertiary">No voices available.</p>
            )}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
