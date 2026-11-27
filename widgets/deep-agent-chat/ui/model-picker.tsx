"use client";

/**
 * The composer's model pill (Figma 4646:88499: grey pill, short name + chevron)
 * and its dropdown — a menu under the pill, not a dialog. Each row shows the
 * short name with the full model id under it and a check on the current one.
 *
 * The composer draws it only when there is a choice (`hasModelChoice` — two or
 * more models); the list is warmed by `DeepAgentProvider` and cached for the
 * session, and until it is there the pill shows the last model this browser
 * saw, so it never changes width once up.
 */
import { useEffect, useState } from "react";
import { useRememberedValue } from "@/shared/hooks";
import { cn } from "@/shared/lib/cn";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { IconCheck, IconChevronDown } from "@/shared/ui/icons";
import { useDeepModelsQuery } from "@/features/deep-agent";
import { modelOptions } from "../lib/model-choice";
import { modelLabel } from "../lib/model-label";

const LAST_MODEL_KEY = "ai-chat:last-model";

interface ModelPickerProps {
  value: string | undefined;
  onChange: (model: string) => void;
}

export function ModelPicker({ value, onChange }: ModelPickerProps) {
  const { data } = useDeepModelsQuery();
  const { read, write } = useRememberedValue(LAST_MODEL_KEY);
  const options = modelOptions(data);
  const current = value ?? data?.default;

  // Read after mount so the server render and the first client render agree.
  const [lastSeen, setLastSeen] = useState<string | null>(null);
  useEffect(() => setLastSeen(read()), [read]);
  useEffect(() => {
    if (current) write(current);
  }, [current, write]);

  const shown = current ?? lastSeen;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          title={shown ?? undefined}
          disabled={options.length === 0}
          className="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-surface-tertiary pr-3 pl-4 text-sm/5 font-medium text-label-secondary outline-none transition-colors hover:bg-surface-secondary hover:text-label focus-visible:ring-2 focus-visible:ring-ring/50 disabled:cursor-default disabled:hover:bg-surface-tertiary disabled:hover:text-label-secondary data-[state=open]:bg-surface-secondary data-[state=open]:text-label"
        >
          <span className={cn(!shown && "text-label-tertiary")}>
            {shown ? modelLabel(shown) : "Model"}
          </span>
          <IconChevronDown className="size-5" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        sideOffset={6}
        className="min-w-56 rounded-2xl border-line bg-surface p-1 shadow-composer"
      >
        {options.map((model) => (
          <DropdownMenuItem
            key={model}
            onSelect={() => onChange(model)}
            className="gap-3 rounded-xl px-3 py-2"
          >
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="text-sm/5 font-medium text-label">{modelLabel(model)}</span>
              <span className="truncate text-xs text-label-tertiary">{model}</span>
            </div>
            {model === current ? (
              <IconCheck className="size-4 shrink-0 text-primary" />
            ) : (
              <span className="size-4 shrink-0" />
            )}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
