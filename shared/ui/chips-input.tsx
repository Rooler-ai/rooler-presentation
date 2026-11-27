/**
 * Chips input — free-text chip list on top of emblor.
 * NOT the tagging system (see entities/tag TagControl) — used for domain chip
 * lists like CDL endorsements on the driver compliance form.
 */

"use client";

import React, { useState } from "react";
import { Tag, TagInput } from "emblor";

import { cn } from "@/shared/lib/cn";

interface ChipsInputProps {
  tags: Tag[];
  onChange: (tags: Tag[]) => void;
  placeholder?: string;
  disabled?: boolean;
  /** At most this many chips; the input locks once it is full. */
  maxTags?: number;
  /** Shown in the locked input once `maxTags` is reached. */
  placeholderWhenFull?: string;
  /** A typed chip that fails this is not added (e.g. numbers only). */
  validateTag?: (text: string) => boolean;
  /** A typed chip is added when the input loses focus, not only on Enter. */
  addOnBlur?: boolean;
  /**
   * Extra attributes for the typing input (`inputMode`, `aria-label`,
   * `onBeforeInput` to refuse keystrokes). emblor spreads these after its own
   * props, so the ones it sets itself are left out — passing them would
   * replace its handlers or its controlled value.
   */
  inputProps?: Omit<
    React.InputHTMLAttributes<HTMLInputElement>,
    "onChange" | "onKeyDown" | "onFocus" | "onBlur" | "value" | "placeholder" | "id" | "type"
  >;
  /** Classes for the box around the chips and the input. */
  className?: string;
}

export function ChipsInput({
  tags,
  onChange,
  placeholder = "Add a tag",
  disabled = false,
  maxTags,
  placeholderWhenFull,
  validateTag,
  addOnBlur = false,
  inputProps,
  className,
}: ChipsInputProps) {
  const [activeTagIndex, setActiveTagIndex] = useState<number | null>(null);

  const handleTagsChange = (newTags: React.SetStateAction<Tag[]>) => {
    if (disabled) return;
    const resolvedTags = typeof newTags === "function" ? newTags(tags) : newTags;
    onChange(resolvedTags);
  };

  return (
    <TagInput
      tags={tags}
      setTags={handleTagsChange}
      disabled={disabled}
      placeholder={placeholder}
      maxTags={maxTags}
      placeholderWhenFull={placeholderWhenFull}
      validateTag={validateTag}
      addTagsOnBlur={addOnBlur}
      inputProps={inputProps}
      styleClasses={{
        inlineTagsContainer: cn(
          "border-input rounded-md bg-background shadow-xs transition-[color,box-shadow] focus-within:border-ring outline-none focus-within:ring-[3px] focus-within:ring-ring/50 p-1 gap-1",
          className,
        ),
        input: "w-full min-w-[80px] shadow-none px-2 h-7",
        tag: {
          body: "h-7 relative bg-background border border-input hover:bg-background rounded-md font-medium text-xs ps-2 pe-7",
          closeButton:
            "absolute -inset-y-px -end-px p-0 rounded-e-md flex size-7 transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] text-muted-foreground/80 hover:text-foreground",
        },
      }}
      activeTagIndex={activeTagIndex}
      setActiveTagIndex={setActiveTagIndex}
    />
  );
}
