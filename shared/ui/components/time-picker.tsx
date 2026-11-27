"use client";

import { useState, useRef, useEffect } from "react";
import { Clock } from "lucide-react";
import { Button } from "@/shared/ui/components/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import { cn } from "@/shared/lib/cn";

interface TimePickerProps {
  value?: string | null; // Format: "HH:MM"
  onChange: (time: string) => void;
  placeholder?: string;
  inline?: boolean;
  /** Restyle the popover trigger (e.g. the 50px float-label field frame). */
  className?: string;
  disabled?: boolean;
  /**
   * Where the clock glyph sits — mirrors `DateField`. The float-label frame
   * needs `end` (or `none`): a leading icon lands under the resting label.
   */
  iconPosition?: "start" | "end" | "none";
  /**
   * Display only — `value`/`onChange` stay 24-hour `"HH:MM"` either way.
   * `24` drops the AM/PM column and lists hours `00–23`, for screens whose
   * read-only side already shows 24-hour times (load stops).
   */
  hourCycle?: 12 | 24;
}

export function TimePicker({
  value,
  onChange,
  placeholder = "Select time",
  inline = false,
  className,
  disabled = false,
  iconPosition = "start",
  hourCycle = 12,
}: TimePickerProps) {
  const is24 = hourCycle === 24;
  const [isOpen, setIsOpen] = useState(false);
  const [selectedHour, setSelectedHour] = useState<number>(7);
  const [selectedMinute, setSelectedMinute] = useState<number>(0);
  const [period, setPeriod] = useState<"AM" | "PM">("AM");

  const hourRef = useRef<HTMLDivElement>(null);
  const minuteRef = useRef<HTMLDivElement>(null);

  // Parse existing time value
  useEffect(() => {
    if (value) {
      const parts = value.split(":");
      if (parts.length === 2 && parts[0] && parts[1]) {
        const hours = parseInt(parts[0]);
        const minutes = parseInt(parts[1]);

        if (!isNaN(hours) && !isNaN(minutes)) {
          if (is24) {
            setSelectedHour(hours);
          } else if (hours === 0) {
            setSelectedHour(12);
            setPeriod("AM");
          } else if (hours === 12) {
            setSelectedHour(12);
            setPeriod("PM");
          } else if (hours > 12) {
            setSelectedHour(hours - 12);
            setPeriod("PM");
          } else {
            setSelectedHour(hours);
            setPeriod("AM");
          }
          setSelectedMinute(minutes);
        }
      }
    }
  }, [value, is24]);

  // 00-23 on the 24-hour cycle, 1-12 with an AM/PM column otherwise.
  const hours = is24
    ? Array.from({ length: 24 }, (_, i) => i)
    : Array.from({ length: 12 }, (_, i) => i + 1);

  // Generate minutes (0-59)
  const minutes = Array.from({ length: 60 }, (_, i) => i);

  const handleTimeChange = (hour?: number, minute?: number, per?: "AM" | "PM") => {
    const h = hour ?? selectedHour;
    const m = minute ?? selectedMinute;
    const p = per ?? period;

    // Convert to 24-hour format (already there on the 24-hour cycle)
    let hour24 = h;
    if (!is24) {
      if (p === "AM" && h === 12) {
        hour24 = 0;
      } else if (p === "PM" && h !== 12) {
        hour24 = h + 12;
      }
    }

    const timeString = `${hour24.toString().padStart(2, "0")}:${m.toString().padStart(2, "0")}`;
    onChange(timeString);
  };

  // Scroll to selected item when opening
  useEffect(() => {
    if (isOpen || inline) {
      setTimeout(() => {
        if (hourRef.current) {
          const selectedElement = hourRef.current.querySelector('[data-selected="true"]');
          if (selectedElement) {
            selectedElement.scrollIntoView({ block: "center", behavior: "smooth" });
          }
        }
        if (minuteRef.current) {
          const selectedElement = minuteRef.current.querySelector('[data-selected="true"]');
          if (selectedElement) {
            selectedElement.scrollIntoView({ block: "center", behavior: "smooth" });
          }
        }
      }, 100);
    }
  }, [isOpen, inline]);

  const formatDisplay = () => {
    if (!value) return placeholder;
    const parts = value.split(":");
    if (parts.length === 2 && parts[0] && parts[1]) {
      const hours = parseInt(parts[0]);
      const minutes = parts[1];
      if (is24) return `${hours.toString().padStart(2, "0")}:${minutes}`;
      const displayHour = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours;
      const displayPeriod = hours >= 12 ? "PM" : "AM";
      return `${displayHour.toString().padStart(2, "0")}:${minutes} ${displayPeriod}`;
    }
    return placeholder;
  };

  const pickerContent = (
    <div className="flex gap-3 p-3" onClick={(e) => e.stopPropagation()}>
      {/* Hours Column */}
      <div className="flex flex-col items-center gap-1">
        <div
          ref={hourRef}
          onWheel={(e) => {
            e.currentTarget.scrollTop += e.deltaY;
          }}
          className="flex flex-col h-[180px] w-[60px] overflow-y-auto rounded-lg p-[2px] gap-[4px]"
        >
          {hours.map((hour) => (
            <button
              key={hour}
              type="button"
              data-selected={hour === selectedHour}
              onClick={(e) => {
                e.stopPropagation();
                setSelectedHour(hour);
                handleTimeChange(hour, undefined, undefined);
              }}
              className={cn(
                "py-1.5 text-sm transition-all duration-150 flex items-center justify-center rounded-md",
                hour === selectedHour
                  ? "bg-primary/10 text-primary font-medium ring-1 ring-primary/20"
                  : "hover:bg-accent text-muted-foreground hover:text-foreground",
              )}
            >
              {hour.toString().padStart(2, "0")}
            </button>
          ))}
        </div>
      </div>

      {/* Minutes Column */}
      <div className="flex flex-col items-center gap-1">
        <div
          ref={minuteRef}
          onWheel={(e) => {
            e.currentTarget.scrollTop += e.deltaY;
          }}
          className="flex flex-col h-[180px] w-[60px] overflow-y-auto rounded-lg p-[2px] gap-[4px]"
        >
          {minutes.map((minute) => (
            <button
              key={minute}
              type="button"
              data-selected={minute === selectedMinute}
              onClick={(e) => {
                e.stopPropagation();
                setSelectedMinute(minute);
                handleTimeChange(undefined, minute, undefined);
              }}
              className={cn(
                "py-1.5 text-sm transition-all duration-150 flex items-center justify-center rounded-md",
                minute === selectedMinute
                  ? "bg-primary/10 text-primary font-medium ring-1 ring-primary/20"
                  : "hover:bg-accent text-muted-foreground hover:text-foreground",
              )}
            >
              {minute.toString().padStart(2, "0")}
            </button>
          ))}
        </div>
      </div>

      {/* AM/PM Column — 12-hour cycle only */}
      <div className={cn("flex flex-col items-center gap-2 justify-center", is24 && "hidden")}>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setPeriod("AM");
            handleTimeChange(undefined, undefined, "AM");
          }}
          className={cn(
            "w-[60px] py-2 text-sm font-medium rounded-lg transition-all duration-150",
            period === "AM"
              ? "bg-primary/10 text-primary ring-1 ring-primary/20"
              : "bg-secondary text-secondary-foreground hover:bg-accent",
          )}
        >
          AM
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setPeriod("PM");
            handleTimeChange(undefined, undefined, "PM");
          }}
          className={cn(
            "w-[60px] py-2 text-sm font-medium rounded-lg transition-all duration-150",
            period === "PM"
              ? "bg-primary/10 text-primary ring-1 ring-primary/20"
              : "bg-secondary text-secondary-foreground hover:bg-accent",
          )}
        >
          PM
        </button>
      </div>
    </div>
  );

  if (inline) {
    return pickerContent;
  }

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          disabled={disabled}
          className={cn(
            "w-full text-left font-normal",
            iconPosition === "end" ? "justify-between" : "justify-start",
            !value && "text-muted-foreground",
            className,
          )}
        >
          {iconPosition === "start" ? <Clock className="mr-2 h-4 w-4" /> : null}
          <span className="min-w-0 truncate">{formatDisplay()}</span>
          {iconPosition === "end" ? <Clock className="ml-2 h-4 w-4 shrink-0 opacity-60" /> : null}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        {pickerContent}
      </PopoverContent>
    </Popover>
  );
}
