/**
 * Property Field Component
 *
 * A reusable, flexible property field component for displaying and editing data
 * Supports multiple field types: input, select, date, multi-select, read-only, etc.
 */

import React, { useState } from "react";
import { cn } from "@/shared/lib/cn";
import { Input } from "@/shared/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/shared/ui/components/select";
import { Badge } from "@/shared/ui/components/badge";
import { Calendar } from "@/shared/ui/components/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import { Button } from "@/shared/ui/components/button";
import { CalendarIcon, GripVertical } from "lucide-react";
import { format } from "date-fns";

export type PropertyFieldType =
  | "text"
  | "number"
  | "select"
  | "multi-select"
  | "date"
  | "datetime"
  | "readonly"
  | "badge"
  | "custom";

export interface SelectOption {
  label: string;
  value: string;
  color?: string;
}

export interface PropertyFieldProps {
  icon?: React.ReactNode;
  label: string;
  value: unknown;
  fieldType?: PropertyFieldType;
  editable?: boolean;
  draggable?: boolean;
  options?: SelectOption[];
  onChange?: (value: string) => void;
  customRender?: (value: unknown) => React.ReactNode;
  placeholder?: string;
  className?: string;
}

export function PropertyField({
  icon,
  label,
  value,
  fieldType = "text",
  editable = true,
  draggable = false,
  options = [],
  onChange,
  customRender,
  placeholder = "Empty",
  className,
}: PropertyFieldProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState("");

  const handleStartEdit = () => {
    // Initialize edit value from current prop value when starting to edit
    setEditValue(value != null ? String(value) : "");
    setIsEditing(true);
  };

  const handleSave = () => {
    if (onChange && editValue !== value) {
      onChange(editValue);
    }
    setIsEditing(false);
  };

  const handleCancel = () => {
    setIsEditing(false);
  };

  const renderValue = () => {
    // Custom render function takes precedence
    if (customRender) {
      return customRender(value);
    }

    switch (fieldType) {
      case "readonly":
      case "text":
      case "number":
        if (!editable || !isEditing) {
          // Show value or placeholder
          if (value === null || value === undefined || value === "") {
            return <span className="text-muted-foreground text-sm">{placeholder}</span>;
          }
          return <span className="text-sm">{String(value)}</span>;
        }
        return (
          <Input
            type={fieldType === "number" ? "number" : "text"}
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            onBlur={handleSave}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleSave();
              if (e.key === "Escape") handleCancel();
            }}
            className="h-7 text-sm"
            autoFocus
          />
        );

      case "select":
        if (!editable) {
          const option = options.find((opt) => opt.value === value);
          return (
            <Badge variant="outline" className="font-normal">
              {option?.label || String(value ?? "")}
            </Badge>
          );
        }
        return (
          <Select value={String(value)} onValueChange={onChange}>
            <SelectTrigger className="h-7 text-sm border-none shadow-none">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {options.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        );

      case "badge":
        return (
          <Badge variant="secondary" className="font-normal">
            {String(value)}
          </Badge>
        );

      case "date":
      case "datetime": {
        let dateValue: Date | null = null;
        if (value) {
          if (typeof value === "string" && value.match(/^\d{4}-\d{2}-\d{2}$/)) {
            const parts = value.split("-").map(Number);
            if (parts.length === 3 && parts[0] && parts[1] && parts[2]) {
              dateValue = new Date(parts[0], parts[1] - 1, parts[2]);
            }
          } else if (
            typeof value === "string" ||
            typeof value === "number" ||
            value instanceof Date
          ) {
            dateValue = new Date(value);
          }
        }

        if (!editable) {
          return (
            <span className="text-sm">
              {dateValue ? format(dateValue, fieldType === "datetime" ? "PPp" : "PP") : placeholder}
            </span>
          );
        }

        return (
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className={cn(
                  "w-full h-9 text-sm justify-start text-left font-normal border-input hover:bg-accent hover:text-accent-foreground",
                  !dateValue && "text-muted-foreground",
                )}
              >
                <CalendarIcon className="mr-2 h-4 w-4" />
                {dateValue
                  ? format(dateValue, fieldType === "datetime" ? "PPp" : "PP")
                  : placeholder}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar
                mode="single"
                selected={dateValue || undefined}
                onSelect={(date) => {
                  if (onChange && date) {
                    const year = date.getFullYear();
                    const month = String(date.getMonth() + 1).padStart(2, "0");
                    const day = String(date.getDate()).padStart(2, "0");
                    onChange(`${year}-${month}-${day}`);
                  }
                }}
                className="rounded-md border-0 p-3"
                captionLayout="dropdown"
                defaultMonth={dateValue || new Date()}
                startMonth={new Date(1900, 0)}
                endMonth={new Date(2100, 11)}
                autoFocus
              />
            </PopoverContent>
          </Popover>
        );
      }

      case "multi-select": {
        const values = Array.isArray(value) ? value : [];
        return (
          <div className="flex flex-wrap gap-1">
            {values.length > 0 ? (
              values.map((val, idx) => (
                <Badge key={idx} variant="secondary" className="font-normal text-xs">
                  {val}
                </Badge>
              ))
            ) : (
              <span className="text-muted-foreground text-sm">{placeholder}</span>
            )}
          </div>
        );
      }

      default:
        return <span className="text-sm">{String(value)}</span>;
    }
  };

  return (
    <div className={cn("group flex items-center gap-2 rounded-md transition-colors", className)}>
      {/* Drag Handle */}
      {draggable && (
        <div className="opacity-0 group-hover:opacity-100 cursor-grab active:cursor-grabbing transition-opacity py-2 px-2">
          <GripVertical className="h-4 w-4 text-muted-foreground" />
        </div>
      )}

      {/* Label with Icon */}
      <div className="flex items-center gap-2 min-w-[140px] shrink-0 py-2 px-3 rounded-md transition-colors hover:bg-muted/50">
        {/* Icon */}
        {icon && (
          <div className="flex items-center justify-center text-muted-foreground shrink-0">
            {icon}
          </div>
        )}

        <div className="text-sm text-muted-foreground">{label}</div>
      </div>

      {/* Value */}
      <div
        className={cn(
          "flex-1 min-w-0 py-2 px-3 rounded-md transition-colors",
          editable &&
            (fieldType === "text" || fieldType === "number") &&
            !isEditing &&
            "hover:bg-muted/50 cursor-text",
        )}
        onClick={(_e) => {
          // Only make clickable for simple text/number fields that can be edited inline
          // Don't interfere with date/datetime pickers or other interactive elements
          if (editable && !isEditing && (fieldType === "text" || fieldType === "number")) {
            handleStartEdit();
          }
        }}
      >
        {renderValue()}
      </div>
    </div>
  );
}
