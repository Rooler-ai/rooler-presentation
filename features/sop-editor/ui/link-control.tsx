"use client";

import type { Editor } from "@tiptap/core";
import { useState } from "react";

import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { Label } from "@/shared/ui/components/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { IconLink03 } from "@/shared/ui/icons";
import { cn } from "@/shared/lib/cn";

import { normalizeSopLink } from "../lib/links";
import { ToolFieldError } from "./toolbar-parts";

/**
 * Add, change or remove the link on the selection. Only a web link, a
 * `mailto:` address or a Rooler file path is kept (the backend's rule);
 * "fmcsa.dot.gov" is read as `https://fmcsa.dot.gov`.
 */
export function LinkControl({ editor, active }: { editor: Editor; active: boolean }) {
  const [open, setOpen] = useState(false);
  const [href, setHref] = useState("");
  const [error, setError] = useState<string | null>(null);

  const onOpenChange = (next: boolean) => {
    if (next) {
      setHref(String(editor.getAttributes("link").href ?? ""));
      setError(null);
    }
    setOpen(next);
  };

  const apply = () => {
    if (!href.trim()) {
      editor.chain().focus().extendMarkRange("link").unsetLink().run();
      setOpen(false);
      return;
    }
    const url = normalizeSopLink(href);
    if (!url) {
      setError("Use a web link (https://…), a mailto: address or a Rooler file link.");
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Link"
              aria-pressed={active}
              className={cn(
                "size-8 text-label-secondary",
                active && "bg-surface-secondary text-label",
              )}
            >
              <IconLink03 className="size-4" aria-hidden />
            </Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>Link</TooltipContent>
      </Tooltip>
      <PopoverContent align="start" className="flex w-80 flex-col gap-2 p-3">
        <form
          className="flex flex-col gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            apply();
          }}
        >
          <Label htmlFor="sop-link-href">Link address</Label>
          <Input
            id="sop-link-href"
            value={href}
            onChange={(event) => {
              setHref(event.target.value);
              setError(null);
            }}
            placeholder="https://…"
            autoFocus
          />
          <ToolFieldError>{error}</ToolFieldError>
          <div className="flex justify-end gap-2">
            {active ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  editor.chain().focus().extendMarkRange("link").unsetLink().run();
                  setOpen(false);
                }}
              >
                Remove link
              </Button>
            ) : null}
            <Button type="submit" size="sm">
              Apply
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  );
}
