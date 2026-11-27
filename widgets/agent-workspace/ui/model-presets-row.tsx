"use client";

import type { VoiceAiOptionsResponse } from "@/entities/voice-assistant";
import { cn } from "@/shared/lib/cn";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";

import {
  availablePresets,
  describePreset,
  detectActivePreset,
  type CurrentPipeline,
  type ResolvedPreset,
} from "../model/model-presets";

/**
 * The one-click pipelines, with the current state on the left. "Customized"
 * is a READING of the pipeline, not a button — there is nothing to apply when
 * the legs were picked by hand, so it renders as a label.
 */
export function ModelPresetsRow({
  current,
  options,
  onApply,
}: {
  current: CurrentPipeline;
  options: VoiceAiOptionsResponse | undefined;
  onApply: (resolved: ResolvedPreset) => void;
}) {
  const presets = availablePresets(options);
  if (presets.length === 0) return null;

  const active = detectActivePreset(current, options);

  return (
    <div
      role="group"
      aria-label="Pipeline presets"
      className="flex flex-wrap items-center gap-1.5 border-y border-line py-3"
    >
      {presets.map((resolved) => {
        const isActive = active === resolved.preset.id;
        return (
          <Tooltip key={resolved.preset.id}>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => onApply(resolved)}
                aria-pressed={isActive}
                className={cn(
                  "h-9 cursor-pointer rounded-xl border border-line bg-surface px-3 text-sm font-medium text-label transition-colors",
                  // The house selection idiom: an outline can't shift the row the
                  // way a second border pixel would, and inset keeps it clear of
                  // the label.
                  "outline-2 -outline-offset-2 outline-transparent",
                  isActive
                    ? "outline-primary"
                    : "shadow-[0px_0px_4px_0px_rgba(181,181,181,0.25)] hover:bg-surface-secondary",
                )}
              >
                {resolved.preset.label}
              </button>
            </TooltipTrigger>
            <TooltipContent className="max-w-xs">
              {resolved.preset.description}
              <span className="mt-0.5 block text-[11px] opacity-70">
                Sets {describePreset(resolved)}.
              </span>
            </TooltipContent>
          </Tooltip>
        );
      })}
      {active === null && current.model ? (
        <span className="text-sm text-label-secondary">Customized</span>
      ) : null}
    </div>
  );
}
