"use client";

import { useId, useState, useEffect } from "react";
import { RiStarFill } from "@remixicon/react";

import { RadioGroup, RadioGroupItem } from "@/shared/ui/components/radio-group";
import { cn } from "@/shared/lib/cn";

interface RatingComponentProps {
  value?: number;
  onChange?: (value: number) => void;
  disabled?: boolean;
}

export default function Component({ value = 0, onChange, disabled = false }: RatingComponentProps) {
  const id = useId();
  const [hoverRating, setHoverRating] = useState("");
  const [currentRating, setCurrentRating] = useState(String(value));

  useEffect(() => {
    setCurrentRating(String(value));
  }, [value]);

  const handleRatingChange = (newValue: string) => {
    if (disabled) return;
    setCurrentRating(newValue);
    onChange?.(parseInt(newValue, 10));
  };

  return (
    <fieldset className="space-y-4" disabled={disabled} aria-disabled={disabled}>
      <RadioGroup
        className="inline-flex gap-0"
        value={currentRating}
        onValueChange={handleRatingChange}
        disabled={disabled}
      >
        {["1", "2", "3", "4", "5"].map((value) => (
          <label
            key={value}
            className={cn(
              "group relative rounded p-0.5 outline-none has-focus-visible:border-ring has-focus-visible:ring-[3px] has-focus-visible:ring-ring/50",
              disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer",
            )}
            onMouseEnter={() => {
              if (!disabled) setHoverRating(value);
            }}
            onMouseLeave={() => {
              if (!disabled) setHoverRating("");
            }}
          >
            <RadioGroupItem id={`${id}-${value}`} value={value} className="sr-only" />
            <RiStarFill
              size={24}
              className={`transition-all ${
                (hoverRating || currentRating) >= value ? "text-star" : "text-input"
              } group-hover:scale-110`}
            />
            <span className="sr-only">
              {value} star{value === "1" ? "" : "s"}
            </span>
          </label>
        ))}
      </RadioGroup>
    </fieldset>
  );
}
