"use client";

import { useMemo, useState } from "react";
import { Check, ChevronsUpDown, Sparkles } from "lucide-react";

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
import { Badge } from "@/shared/ui/components/badge";
import { cn } from "@/shared/lib/cn";

import { useAssistantsListForSelector } from "../hooks/use-assistants-list-query";
import type { VoiceAssistantSummary } from "../model/types";

export interface AssistantSelectorProps {
  value: string | null;
  onChange: (uuid: string | null, assistant: VoiceAssistantSummary | null) => void;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  triggerId?: string;
}

export function AssistantSelector({
  value,
  onChange,
  placeholder = "Select an assistant…",
  disabled,
  className,
  triggerId,
}: AssistantSelectorProps) {
  const [open, setOpen] = useState(false);
  const { items, isLoading } = useAssistantsListForSelector();

  const selected = useMemo(() => items.find((a) => a.uuid === value) ?? null, [items, value]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={triggerId}
          variant="outline"
          role="combobox"
          disabled={disabled}
          className={cn("h-9 w-full justify-between font-normal", className)}
        >
          <span className={cn("truncate", !selected && "text-muted-foreground")}>
            {selected ? selected.name : placeholder}
          </span>
          <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[--radix-popover-trigger-width] p-0">
        <Command>
          <CommandInput placeholder="Search assistants…" />
          <CommandList>
            <CommandEmpty>{isLoading ? "Loading…" : "No assistants found."}</CommandEmpty>
            <CommandGroup>
              {items.map((a) => (
                <CommandItem
                  key={a.uuid}
                  value={`${a.name} ${a.provider}`}
                  onSelect={() => {
                    onChange(a.uuid, a);
                    setOpen(false);
                  }}
                  className="flex items-center gap-2"
                >
                  <Check
                    className={cn("h-4 w-4", value === a.uuid ? "opacity-100" : "opacity-0")}
                  />
                  <span className="flex-1 truncate">{a.name}</span>
                  {a.is_global ? (
                    <Sparkles className="h-3.5 w-3.5 text-muted-foreground" aria-label="Global" />
                  ) : null}
                  <Badge variant="outline" className="uppercase text-[10px]">
                    {a.provider}
                  </Badge>
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
