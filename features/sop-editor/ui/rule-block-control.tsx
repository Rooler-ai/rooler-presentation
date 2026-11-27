"use client";

import type { Editor } from "@tiptap/core";
import { useState } from "react";

import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { Label } from "@/shared/ui/components/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import { IconChevronDown, IconShield02 } from "@/shared/ui/icons";

import type { RuleBlockAttrs, RuleBlockKind } from "./extensions";
import { ToolFieldError } from "./toolbar-parts";

const KINDS: { value: RuleBlockKind; label: string; hint: string }[] = [
  { value: "federal_rule", label: "Federal rule", hint: "A regulation, with its citation" },
  {
    value: "company_policy",
    label: "Company policy",
    hint: "A rule on the company's own authority",
  },
];

const CITATION_REQUIRED = "Add the rule's citation, for example 49 CFR 392.9.";

/**
 * The rule block's control: outside one it wraps the selected paragraphs and
 * lists in a new block (or inserts an empty one); inside one it changes its
 * kind and citation, or turns it back into ordinary text. A federal rule is
 * never left without its citation — the backend refuses it.
 */
export function RuleBlockControl({
  editor,
  current,
}: {
  editor: Editor;
  /** The rule block around the selection, if any. */
  current: RuleBlockAttrs | null;
}) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<RuleBlockKind>("federal_rule");
  const [citation, setCitation] = useState("");
  const [error, setError] = useState<string | null>(null);

  const onOpenChange = (next: boolean) => {
    if (next) {
      setKind(current?.kind ?? "federal_rule");
      setCitation(current?.citation ?? "");
      setError(null);
    }
    setOpen(next);
  };

  const apply = () => {
    const attrs: RuleBlockAttrs = {
      kind,
      citation: kind === "federal_rule" ? citation.trim() : null,
    };
    if (kind === "federal_rule" && !attrs.citation) {
      setError(CITATION_REQUIRED);
      return;
    }
    const chain = editor.chain().focus();
    (current ? chain.updateRuleBlock(attrs) : chain.insertRuleBlock(attrs)).run();
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-pressed={Boolean(current)}
          className={cn(
            "h-8 gap-1 text-label-secondary",
            current && "bg-surface-secondary text-label",
          )}
        >
          <IconShield02 className="size-4" aria-hidden />
          Rule block
          <IconChevronDown className="size-4" aria-hidden />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-3">
        <form
          className="flex flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            apply();
          }}
        >
          <div role="radiogroup" aria-label="Kind" className="flex flex-col gap-1.5">
            {KINDS.map((option) => (
              <button
                key={option.value}
                type="button"
                role="radio"
                aria-checked={kind === option.value}
                onClick={() => {
                  setKind(option.value);
                  setError(null);
                }}
                className={cn(
                  "flex flex-col items-start rounded-lg border px-3 py-2 text-left",
                  kind === option.value
                    ? option.value === "federal_rule"
                      ? "border-accent-blue bg-accent-blue/5"
                      : "border-accent-violet bg-accent-violet/5"
                    : "border-line",
                )}
              >
                <span className="text-sm font-medium text-label">{option.label}</span>
                <span className="text-xs text-label-secondary">{option.hint}</span>
              </button>
            ))}
          </div>
          {kind === "federal_rule" ? (
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="sop-rule-citation">Citation</Label>
              <Input
                id="sop-rule-citation"
                value={citation}
                onChange={(event) => {
                  setCitation(event.target.value);
                  setError(null);
                }}
                placeholder="49 CFR 392.9"
                autoFocus
              />
              <ToolFieldError>{error}</ToolFieldError>
            </div>
          ) : null}
          <div className="flex justify-end gap-2">
            {current ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  editor.chain().focus().removeRuleBlock().run();
                  setOpen(false);
                }}
              >
                Make ordinary text
              </Button>
            ) : null}
            <Button type="submit" size="sm">
              {current ? "Apply" : "Insert"}
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  );
}
