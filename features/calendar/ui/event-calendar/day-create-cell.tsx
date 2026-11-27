"use client";

import { useState } from "react";
import { Plus } from "lucide-react";

import { cn } from "@/shared/lib/cn";
import { IconPlus } from "@/shared/ui/icons";
import { Input } from "@/shared/ui/components/input";
import { Button } from "@/shared/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { Popover, PopoverAnchor, PopoverContent } from "@/shared/ui/components/popover";

interface DayCreateCellProps {
  time?: number; // For week/day views, represents hours (e.g., 9.25 for 9:15)
  children?: React.ReactNode;
  className?: string;
  onClick?: (e: React.MouseEvent) => void;
  onCreateDraft?: (rate: number, miles: number) => void;
  onCreateEvent?: (eventType: string) => void;
  /**
   * `default` — the Alternative Calendar's cell: a small grey "+" on hover.
   * `week` — the week view's design-refresh hover (Figma 5001:80063): the cell
   * goes `surface-card` and a white bordered "+" sits in its corner.
   */
  variant?: "default" | "week";
}

/**
 * One driver × day cell of a week grid: a click on it opens the new-event
 * popover, and its hover "+" opens the create menu (a draft with rate and
 * miles, or a typed event). It is not a drop target — the boards have no
 * drag-and-drop.
 */
export function DayCreateCell({
  time,
  children,
  className,
  onClick,
  onCreateDraft,
  onCreateEvent,
  variant = "default",
}: DayCreateCellProps) {
  const [isHovered, setIsHovered] = useState(false);
  const [rate, setRate] = useState("");
  const [miles, setMiles] = useState("");
  const [showInputs, setShowInputs] = useState(false);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);

  // Format time for display in tooltip (only for debugging)
  const formattedTime =
    time !== undefined
      ? `${Math.floor(time)}:${Math.round((time - Math.floor(time)) * 60)
          .toString()
          .padStart(2, "0")}`
      : null;

  const handleCreateDraft = (e: React.MouseEvent) => {
    e.stopPropagation();

    const rateNum = parseFloat(rate);
    const milesNum = parseFloat(miles);

    if (!isNaN(rateNum) && !isNaN(milesNum) && rateNum > 0 && milesNum > 0) {
      onCreateDraft?.(rateNum, milesNum);
      // Reset form
      setRate("");
      setMiles("");
      setShowInputs(false);
    }
  };

  const closeDraftForm = () => {
    setShowInputs(false);
    setRate("");
    setMiles("");
  };

  const handleCreateEvent = (eventType: string) => {
    onCreateEvent?.(eventType);
    setShowInputs(false);
  };

  const handleCellClick = (e: React.MouseEvent) => {
    // If clicking on inputs or buttons, don't trigger cell click
    if ((e.target as HTMLElement).closest(".draft-inputs")) {
      return;
    }
    onClick?.(e);
  };

  return (
    <div
      onClick={handleCellClick}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => {
        setIsHovered(false);
        if (!showInputs) {
          setRate("");
          setMiles("");
        }
      }}
      className={cn(
        "flex h-full flex-col px-0.5 py-1 sm:px-1 relative group",
        // Stays lit while its create menu or draft form is open.
        variant === "week" && "cursor-pointer transition-colors data-active:bg-surface-card",
        className,
      )}
      // The debug time stamp reads as a stray "0:00" tooltip on the week view's cells.
      title={variant === "default" && formattedTime ? `${formattedTime}` : undefined}
      data-active={isHovered || isDropdownOpen || showInputs || undefined}
    >
      {children}

      {/* Draft/Event creation - show on hover, or while its menu or draft form is open */}
      {(isHovered || isDropdownOpen || showInputs) && (
        <Popover open={showInputs} onOpenChange={(open) => !open && closeDraftForm()}>
          <PopoverAnchor asChild>
            <div
              className="draft-inputs absolute bottom-1 right-1 z-20"
              onClick={(e) => e.stopPropagation()}
            >
              <DropdownMenu open={isDropdownOpen} onOpenChange={setIsDropdownOpen}>
                <DropdownMenuTrigger asChild>
                  {variant === "week" ? (
                    <Button
                      size="icon"
                      variant="outline"
                      className="size-[26px] rounded-[12px] border-line bg-surface p-1 text-label shadow-none hover:bg-surface-secondary"
                      onClick={(e) => e.stopPropagation()}
                      title="Create draft or event"
                      aria-label="Create draft or event"
                    >
                      <IconPlus className="size-4" />
                    </Button>
                  ) : (
                    <Button
                      size="sm"
                      variant="secondary"
                      className="h-6 w-6 p-0 shadow-md opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={(e) => e.stopPropagation()}
                      title="Create draft or event"
                    >
                      <Plus className="h-3 w-3" />
                    </Button>
                  )}
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuGroup>
                    <DropdownMenuItem
                      onClick={(e) => {
                        e.stopPropagation();
                        setShowInputs(true);
                      }}
                    >
                      Draft
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel className="text-xs text-muted-foreground font-normal">
                    Event Types
                  </DropdownMenuLabel>
                  <DropdownMenuGroup>
                    <DropdownMenuItem onClick={() => handleCreateEvent("HOME")}>
                      Home
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleCreateEvent("VACATION")}>
                      Vacation
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleCreateEvent("ELD")}>
                      ELD
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleCreateEvent("INSPECTION")}>
                      Inspection
                    </DropdownMenuItem>
                    <DropdownMenuItem onClick={() => handleCreateEvent("REST")}>
                      Rest
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </PopoverAnchor>

          {/* A portal, not an inline box: the week view's day strips clip their
              overflow, so a form drawn inside a 70px row lost its top half. */}
          <PopoverContent
            align="end"
            className="w-40 space-y-1.5 p-2"
            onClick={(e) => e.stopPropagation()}
            // The menu hands focus back to "+" as it closes — that must not
            // dismiss the form it just opened. Outside clicks and Esc still do.
            onFocusOutside={(e) => e.preventDefault()}
          >
            <Input
              type="number"
              placeholder="Rate"
              value={rate}
              onChange={(e) => setRate(e.target.value)}
              className="h-7 text-xs"
              min="0"
              step="0.01"
              autoFocus
            />
            <Input
              type="number"
              placeholder="Miles"
              value={miles}
              onChange={(e) => setMiles(e.target.value)}
              className="h-7 text-xs"
              min="0"
            />
            <div className="flex gap-1">
              <Button
                size="sm"
                variant="default"
                className="h-6 text-xs flex-1"
                onClick={handleCreateDraft}
                disabled={!rate || !miles || parseFloat(rate) <= 0 || parseFloat(miles) <= 0}
              >
                Create
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="h-6 text-xs flex-1"
                onClick={closeDraftForm}
              >
                Cancel
              </Button>
            </div>
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}
