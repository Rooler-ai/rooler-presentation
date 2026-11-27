"use client";

import type { Editor } from "@tiptap/core";
import { useMemo, useState } from "react";

import { useSopTokensQuery } from "@/entities/sop";
import { getApiErrorMessage } from "@/shared/lib/errors";
import { Button } from "@/shared/ui/components/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/shared/ui/components/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { IconChevronDown, IconCurrencyDollarCircle } from "@/shared/ui/icons";

import { groupSopTokens, sopTokenValuesText } from "../lib/live-values";

function Trigger({ disabled }: { disabled?: boolean }) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      disabled={disabled}
      className="h-8 gap-1 text-label-secondary"
    >
      <IconCurrencyDollarCircle className="size-4" aria-hidden />
      Live value
      <IconChevronDown className="size-4" aria-hidden />
    </Button>
  );
}

/**
 * "Insert live value": a number from Rooler's settings (`GET /core/sop-tokens`),
 * grouped by section, each with today's value in the selected companies;
 * picking one inserts `{type: "liveValue", attrs: {key}}` at the cursor.
 * `disabledReason` (a Part 382 SOP) turns it off and says why; a
 * translation offers only the live values of the version it translates
 * (`allowedKeys` — the backend refuses any other).
 */
export function LiveValueControl({
  editor,
  disabledReason,
  allowedKeys,
}: {
  editor: Editor;
  disabledReason: string | null;
  /** A translation: only the keys of the version it translates; `null` = any. */
  allowedKeys: ReadonlySet<string> | null;
}) {
  const [open, setOpen] = useState(false);
  const tokens = useSopTokensQuery(!disabledReason);
  const groups = useMemo(
    () =>
      groupSopTokens(
        (tokens.data ?? []).filter((token) => !allowedKeys || allowedKeys.has(token.key)),
      ),
    [allowedKeys, tokens.data],
  );

  if (disabledReason) {
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          {/* A disabled button fires no pointer events: the span carries the tooltip. */}
          <span tabIndex={0} aria-label={`Live value: ${disabledReason}`}>
            <Trigger disabled />
          </span>
        </TooltipTrigger>
        <TooltipContent className="max-w-xs">{disabledReason}</TooltipContent>
      </Tooltip>
    );
  }

  const insert = (key: string) => {
    editor.chain().focus().insertContent({ type: "liveValue", attrs: { key } }).run();
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Trigger />
      </PopoverTrigger>
      <PopoverContent align="start" className="w-96 p-0">
        <Command>
          <CommandInput placeholder="Search live values…" />
          <CommandList className="max-h-80">
            {tokens.isLoading ? (
              <p className="px-3 py-6 text-center text-sm text-label-secondary">Loading…</p>
            ) : tokens.isError ? (
              <p role="alert" className="px-3 py-6 text-center text-sm text-accent-red">
                {getApiErrorMessage(tokens.error, "Couldn't load the live values.")}
              </p>
            ) : (
              <CommandEmpty>
                {allowedKeys?.size === 0
                  ? "The version this translates has no live values."
                  : "No live values."}
              </CommandEmpty>
            )}
            {groups.map((group) => (
              <CommandGroup key={group.section} heading={group.section}>
                {group.tokens.map((token) => (
                  <CommandItem
                    key={token.key}
                    value={`${token.label} ${token.key}`}
                    onSelect={() => insert(token.key)}
                    className="flex flex-col items-start gap-0.5"
                  >
                    <span className="text-sm text-label">{token.label}</span>
                    <span className="text-xs text-label-secondary">
                      {sopTokenValuesText(token)}
                    </span>
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
