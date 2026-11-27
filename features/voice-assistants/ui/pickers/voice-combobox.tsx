"use client";

import { useMemo, useState } from "react";
import { CheckIcon, ChevronDownIcon, Pause, Play, Search } from "lucide-react";

import {
  useVoiceLibraryProvidersQuery,
  useVoiceLibraryQuery,
  type VoiceLibraryVoice,
} from "@/entities/voice-assistant";
import { useDebouncedValue } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { Command, CommandEmpty, CommandItem, CommandList } from "@/shared/ui/components/command";
import { Input } from "@/shared/ui/components/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import { Skeleton } from "@/shared/ui/components/skeleton";

import { useAudioPreview } from "../../lib/use-audio-preview";
import { capitalize } from "@/shared/lib/format";

/**
 * Providers whose voices ship sample clips (doc §3.2). The picker only lists
 * voices the user can hear before choosing — the same product decision as
 * the library dialog.
 */
export const PREVIEWABLE_VOICE_PROVIDERS = new Set(["vapi", "11labs"]);
/** Listing order; both sets fit one page each. */
const LISTED_PROVIDERS = ["vapi", "11labs"] as const;
const LIBRARY_LANGUAGE = "en";
const PAGE_SIZE = 50;

/** `label` repeats the traits ("Clara — Natural, Female, …"); the chips carry those. */
const voiceName = (voice: VoiceLibraryVoice) => voice.name || voice.label;

/** Chips under a voice's name: its traits, else what we know of it. */
export function voiceChips(voice: VoiceLibraryVoice): string[] {
  if (voice.traits?.length) return voice.traits;
  return [voice.gender, voice.accent, voice.language]
    .filter((x): x is string => Boolean(x))
    .map(capitalize);
}

/** Gradient disc with the sample's ▶/⏸ — the voice's "face" in trigger and rows. */
export function VoiceAvatar({
  isPlaying,
  hasSample,
  onToggle,
  size = "md",
}: {
  isPlaying: boolean;
  hasSample: boolean;
  onToggle: () => void;
  size?: "sm" | "md";
}) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      disabled={!hasSample}
      aria-label={isPlaying ? "Stop preview" : "Preview voice"}
      className={cn(
        "relative flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-accent-green text-white shadow-inner transition-transform",
        size === "md" ? "size-10" : "size-8",
        hasSample ? "cursor-pointer hover:scale-105" : "cursor-default opacity-70",
      )}
    >
      <span className="flex size-1/2 items-center justify-center rounded-full bg-white/90 text-label">
        {isPlaying ? (
          <Pause className="size-1/2" fill="currentColor" strokeWidth={0} />
        ) : (
          <Play className="ml-px size-1/2" fill="currentColor" strokeWidth={0} />
        )}
      </span>
    </button>
  );
}

function ChipRow({ chips, className }: { chips: string[]; className?: string }) {
  if (!chips.length) return null;
  return (
    <span className={cn("flex min-w-0 flex-wrap gap-1", className)}>
      {chips.map((chip) => (
        <span
          key={chip}
          className="rounded-md bg-surface-secondary px-1.5 py-0.5 text-[11px] leading-4 text-label-secondary"
        >
          {chip}
        </span>
      ))}
    </span>
  );
}

const isPreviewable = (v: VoiceLibraryVoice) =>
  Boolean(v.preview_url) &&
  (!v.language_code || v.language_code.toLowerCase().startsWith(LIBRARY_LANGUAGE));

/** Vapi voices carry language metadata (en selects the previewable 12); 11labs don't. */
const languageFor = (provider: string) => (provider === "vapi" ? LIBRARY_LANGUAGE : undefined);

/**
 * The voice itself, the way the Vapi dashboard picks it: a field showing
 * the chosen voice's disc, name and trait chips, and ONE searchable list of
 * every previewable voice across providers, grouped per provider, each row
 * with its own play button. Search is server-side (debounced), fanned out
 * per provider. Providers without samples aren't listed; the drawer falls
 * back to an id input for those.
 */
export function VoiceCombobox({
  provider,
  voiceId,
  onSelect,
  allowedProviders,
  className,
}: {
  /** "" means a legacy assistant on the bundled voices — treated as vapi. */
  provider: string;
  voiceId: string;
  onSelect: (voice: { provider: string; id: string; model: string | null }) => void;
  /** Platform allow-list (`provider_capabilities[platform].voice_providers`); absent = all. */
  allowedProviders?: string[];
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const search = useDebouncedValue(searchInput.trim(), 300);
  const selectedProvider = provider || "vapi";

  const providersQuery = useVoiceLibraryProvidersQuery();
  const providerLabel = (id: string) =>
    providersQuery.data?.find((p) => p.id === id)?.label ?? capitalize(id);

  // Unfiltered pages stay enabled so the field can show the selected voice
  // while the list is closed; search pages only run while typing.
  const vapiBase = useVoiceLibraryQuery({
    provider: "vapi",
    language: languageFor("vapi"),
    limit: PAGE_SIZE,
  });
  const elevenBase = useVoiceLibraryQuery({ provider: "11labs", limit: PAGE_SIZE });
  const searchOpts = { enabled: open && search !== "" };
  const vapiSearch = useVoiceLibraryQuery(
    {
      provider: "vapi",
      search: search || undefined,
      language: languageFor("vapi"),
      limit: PAGE_SIZE,
    },
    searchOpts,
  );
  const elevenSearch = useVoiceLibraryQuery(
    { provider: "11labs", search: search || undefined, limit: PAGE_SIZE },
    searchOpts,
  );
  const base = { vapi: vapiBase, "11labs": elevenBase };
  const searched = { vapi: vapiSearch, "11labs": elevenSearch };

  const groups = LISTED_PROVIDERS.filter(
    (id) => !allowedProviders || allowedProviders.includes(id),
  ).map((id) => {
    const query = search ? searched[id] : base[id];
    return {
      id,
      label: providerLabel(id),
      isLoading: query.isPending,
      voices: (query.data?.items ?? []).filter(isPreviewable),
    };
  });
  const isListLoading = groups.every((g) => g.isLoading);
  const isListEmpty = !isListLoading && groups.every((g) => g.voices.length === 0);

  const selected = useMemo(
    () =>
      (base[selectedProvider as keyof typeof base]?.data?.items ?? []).find(
        (v) => v.id === voiceId,
      ) ?? null,
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `base` is rebuilt each render; its queries are the real inputs
    [vapiBase.data, elevenBase.data, selectedProvider, voiceId],
  );
  const { playingId, toggle, stop, audioProps } = useAudioPreview();
  const rowKey = (v: VoiceLibraryVoice) => `${v.voice_provider}:${v.id}`;

  return (
    <>
      <audio {...audioProps} />
      <Popover
        open={open}
        onOpenChange={(next) => {
          if (!next) stop();
          setOpen(next);
        }}
        modal
      >
        {/* The avatar's play control can't live inside the trigger — a
            <button> may not nest a <button> — so the "field" is a bordered
            row holding the avatar beside the trigger button. */}
        <div
          className={cn(
            "flex min-h-16 items-center gap-3 rounded-[10px] border border-line bg-surface pl-3",
            className,
          )}
        >
          <VoiceAvatar
            isPlaying={playingId === `trigger:${voiceId}`}
            hasSample={Boolean(selected?.preview_url)}
            onToggle={() => void toggle(`trigger:${voiceId}`, selected?.preview_url)}
          />
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              role="combobox"
              aria-expanded={open}
              aria-label="Voice"
              className="h-auto min-h-16 min-w-0 flex-1 justify-between self-stretch rounded-l-none rounded-r-[10px] px-3 py-2 font-normal shadow-none hover:bg-surface-secondary/60"
            >
              <span className="flex min-w-0 flex-col items-start gap-1">
                {selected ? (
                  <>
                    <span className="truncate text-sm text-label">{voiceName(selected)}</span>
                    <ChipRow chips={voiceChips(selected)} className="max-h-5 overflow-hidden" />
                  </>
                ) : voiceId ? (
                  <>
                    <span className="truncate font-mono text-xs text-label">{voiceId}</span>
                    <span className="text-xs text-label-tertiary">
                      {providerLabel(selectedProvider)} · custom voice id
                    </span>
                  </>
                ) : (
                  <span className="text-sm text-label-tertiary">
                    {isListLoading ? "Loading voices…" : "Select voice"}
                  </span>
                )}
              </span>
              <ChevronDownIcon size={16} className="shrink-0 text-label-tertiary" aria-hidden />
            </Button>
          </PopoverTrigger>
        </div>
        <PopoverContent
          align="start"
          className="flex max-h-[var(--radix-popover-content-available-height)] w-[460px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-[10px] border-line p-0"
        >
          <Command shouldFilter={false} className="flex h-auto max-h-none min-h-0 flex-col">
            <div className="relative border-b border-line p-2">
              <Search className="pointer-events-none absolute top-1/2 left-4.5 size-4 -translate-y-1/2 text-label-tertiary" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search voice…"
                autoFocus
                autoComplete="off"
                aria-label="Search voices"
                className="h-9 rounded-[8px] border-line bg-surface-secondary pl-8 shadow-none"
              />
            </div>
            <CommandList className="max-h-[460px] min-h-0 flex-1 overflow-y-auto overscroll-contain p-1">
              {isListLoading ? (
                <div className="flex flex-col gap-2 p-2">
                  {Array.from({ length: 5 }, (_, i) => (
                    <Skeleton key={i} className="h-14 w-full rounded-[8px]" />
                  ))}
                </div>
              ) : isListEmpty ? (
                <CommandEmpty>No voices match.</CommandEmpty>
              ) : (
                groups.map((group) =>
                  group.voices.length === 0 ? null : (
                    <div key={group.id}>
                      <p className="px-2 pt-2 pb-1 text-xs text-label-tertiary">
                        {group.label} voices
                      </p>
                      {group.voices.map((voice) => {
                        const isSelected =
                          voice.voice_provider === selectedProvider && voice.id === voiceId;
                        return (
                          <CommandItem
                            key={rowKey(voice)}
                            value={rowKey(voice)}
                            onSelect={() => {
                              stop();
                              onSelect({
                                provider: voice.voice_provider,
                                id: voice.id,
                                model: voice.voice_model ?? null,
                              });
                              setOpen(false);
                            }}
                            className={cn(
                              "flex min-h-14 items-center gap-3 rounded-[8px] px-2 py-2.5",
                              isSelected && "bg-surface-secondary",
                            )}
                          >
                            <VoiceAvatar
                              isPlaying={playingId === rowKey(voice)}
                              hasSample={Boolean(voice.preview_url)}
                              onToggle={() => void toggle(rowKey(voice), voice.preview_url)}
                            />
                            <span className="flex min-w-0 flex-1 flex-col gap-1">
                              <span className="truncate text-sm text-label">
                                {voiceName(voice)}
                              </span>
                              <ChipRow chips={voiceChips(voice)} />
                              {!voice.traits?.length && voice.description ? (
                                <span className="truncate text-xs text-label-tertiary">
                                  {voice.description}
                                </span>
                              ) : null}
                            </span>
                            {isSelected ? (
                              <CheckIcon size={16} className="shrink-0 text-primary" aria-hidden />
                            ) : null}
                          </CommandItem>
                        );
                      })}
                    </div>
                  ),
                )
              )}
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </>
  );
}
