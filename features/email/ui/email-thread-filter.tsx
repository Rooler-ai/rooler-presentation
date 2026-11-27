"use client";

import * as React from "react";
import { format } from "date-fns";
import {
  Filter,
  Check,
  Folder,
  Mail,
  MailOpen,
  CalendarIcon,
  Type,
  X,
  Loader2,
} from "lucide-react";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { Calendar } from "@/shared/ui/components/calendar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from "@/shared/ui/components/dropdown-menu";
import { cn } from "@/shared/lib/cn";
import { useEmailFoldersQuery } from "../hooks/use-email-folders-query";
import type { EmailThreadFilterState } from "../model/thread-filters";

export type { EmailThreadFilterState } from "../model/thread-filters";
export { buildEmailThreadFilters, defaultEmailFilterState } from "../model/thread-filters";

interface EmailThreadFilterProps {
  filters: EmailThreadFilterState;
  onFiltersChange: (filters: EmailThreadFilterState) => void;
  grantUuid?: string;
  className?: string;
  /**
   * Replace the default outline icon button with the caller's own trigger
   * (the chat panel draws the design-refresh 40px card button). Receives the
   * active-filter count so it can carry the badge; rendered `asChild`, so it
   * must be a single element that forwards its ref and props.
   */
  renderTrigger?: (activeFilterCount: number) => React.ReactNode;
}

const unreadOptions = [
  { value: "all", label: "All Messages" },
  { value: "unread", label: "Unread Only" },
  { value: "read", label: "Read Only" },
];

/**
 * Email Thread Filter Component
 *
 * Provides filtering options for email threads:
 * - By Folder (fetched dynamically from API)
 * - By Read Status (All, Unread, Read)
 * - By Date Range (After/Before dates)
 * - By Subject (text search)
 */
export function EmailThreadFilter({
  filters,
  onFiltersChange,
  grantUuid,
  className,
  renderTrigger,
}: EmailThreadFilterProps) {
  const [subjectInput, setSubjectInput] = React.useState(filters.subject);

  const foldersQuery = useEmailFoldersQuery(grantUuid);
  const folders = foldersQuery.data?.folders ?? [];
  const isLoadingFolders = foldersQuery.isFetching;

  // Count active filters (excluding defaults)
  const activeFilterCount = React.useMemo(() => {
    let count = 0;
    if (filters.folder !== "INBOX") count++;
    if (filters.unread !== "all") count++;
    if (filters.dateAfter) count++;
    if (filters.dateBefore) count++;
    if (filters.subject) count++;
    return count;
  }, [filters]);

  const handleFolderChange = (folder: string) => {
    onFiltersChange({ ...filters, folder });
  };

  const handleUnreadChange = (unread: "all" | "unread" | "read") => {
    onFiltersChange({ ...filters, unread });
  };

  const handleDateAfterChange = (date: Date | undefined) => {
    onFiltersChange({ ...filters, dateAfter: date });
  };

  const handleDateBeforeChange = (date: Date | undefined) => {
    onFiltersChange({ ...filters, dateBefore: date });
  };

  const handleSubjectSubmit = () => {
    onFiltersChange({ ...filters, subject: subjectInput });
  };

  const handleClearFilters = () => {
    setSubjectInput("");
    onFiltersChange({
      folder: "INBOX",
      unread: "all",
      dateAfter: undefined,
      dateBefore: undefined,
      subject: "",
    });
  };

  const getCurrentFolderLabel = () => {
    // Try to find from fetched folders first
    const fetchedFolder = folders.find((f) => f.id === filters.folder);
    if (fetchedFolder) return fetchedFolder.display_name || fetchedFolder.name;

    // Fallback: capitalize the folder ID
    if (filters.folder) {
      return filters.folder.charAt(0).toUpperCase() + filters.folder.slice(1).toLowerCase();
    }
    return "Inbox";
  };

  const getCurrentUnreadLabel = () => {
    return unreadOptions.find((u) => u.value === filters.unread)?.label || "All Messages";
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {renderTrigger ? (
          renderTrigger(activeFilterCount)
        ) : (
          <Button
            variant="outline"
            size="icon"
            className={cn("h-9 w-9 shrink-0 relative", className)}
          >
            <Filter className="h-4 w-4" />
            {activeFilterCount > 0 && (
              <span className="absolute -top-1 -right-1 h-4 w-4 rounded-full bg-primary text-[10px] font-medium text-primary-foreground flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </Button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel className="flex items-center justify-between">
          <span>Filters</span>
          {activeFilterCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="h-6 px-2 text-xs"
              onClick={handleClearFilters}
            >
              Clear all
            </Button>
          )}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />

        {/* By Folder */}
        <DropdownMenuSub>
          <DropdownMenuSubTrigger
            onPointerEnter={() => {
              if (grantUuid) void foldersQuery.refetch();
            }}
          >
            <Folder className="h-4 w-4 mr-2" />
            <span>By Folder</span>
            <span className="ml-auto text-xs text-muted-foreground">{getCurrentFolderLabel()}</span>
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="max-h-[300px] overflow-y-auto">
            {isLoadingFolders ? (
              <div className="flex items-center justify-center py-4 px-2">
                <Loader2 className="h-4 w-4 animate-spin mr-2" />
                <span className="text-sm text-muted-foreground">Loading folders...</span>
              </div>
            ) : folders.length === 0 ? (
              <div className="py-4 px-2 text-center text-sm text-muted-foreground">
                No folders found
              </div>
            ) : (
              folders.map((folder) => (
                <DropdownMenuItem
                  key={folder.id}
                  onClick={() => handleFolderChange(folder.id)}
                  className="flex items-center justify-between"
                >
                  <span className="flex items-center gap-2">
                    {folder.display_name || folder.name}
                    {(folder.unread_count ?? 0) > 0 && (
                      <span className="text-xs text-muted-foreground">({folder.unread_count})</span>
                    )}
                  </span>
                  {filters.folder === folder.id && <Check className="h-4 w-4 ml-2" />}
                </DropdownMenuItem>
              ))
            )}
          </DropdownMenuSubContent>
        </DropdownMenuSub>

        {/* Unread/Read Status */}
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <Mail className="h-4 w-4 mr-2" />
            <span>Read Status</span>
            <span className="ml-auto text-xs text-muted-foreground">
              {filters.unread === "all" ? "" : getCurrentUnreadLabel()}
            </span>
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            {unreadOptions.map((option) => (
              <DropdownMenuItem
                key={option.value}
                onClick={() => handleUnreadChange(option.value as "all" | "unread" | "read")}
                className="flex items-center justify-between"
              >
                {option.value === "unread" && <Mail className="h-4 w-4 mr-2" />}
                {option.value === "read" && <MailOpen className="h-4 w-4 mr-2" />}
                {option.value === "all" && <div className="w-4 mr-2" />}
                {option.label}
                {filters.unread === option.value && <Check className="h-4 w-4 ml-2" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuSubContent>
        </DropdownMenuSub>

        {/* Date After */}
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <CalendarIcon className="h-4 w-4 mr-2" />
            <span>Date After</span>
            {filters.dateAfter && (
              <span className="ml-auto text-xs text-muted-foreground">
                {format(filters.dateAfter, "MMM d")}
              </span>
            )}
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="p-0">
            <div className="p-2">
              <Calendar
                mode="single"
                selected={filters.dateAfter}
                onSelect={handleDateAfterChange}
                autoFocus
              />
              {filters.dateAfter && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full mt-2"
                  onClick={() => handleDateAfterChange(undefined)}
                >
                  <X className="h-4 w-4 mr-2" />
                  Clear Date
                </Button>
              )}
            </div>
          </DropdownMenuSubContent>
        </DropdownMenuSub>

        {/* Date Before */}
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <CalendarIcon className="h-4 w-4 mr-2" />
            <span>Date Before</span>
            {filters.dateBefore && (
              <span className="ml-auto text-xs text-muted-foreground">
                {format(filters.dateBefore, "MMM d")}
              </span>
            )}
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="p-0">
            <div className="p-2">
              <Calendar
                mode="single"
                selected={filters.dateBefore}
                onSelect={handleDateBeforeChange}
                autoFocus
              />
              {filters.dateBefore && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="w-full mt-2"
                  onClick={() => handleDateBeforeChange(undefined)}
                >
                  <X className="h-4 w-4 mr-2" />
                  Clear Date
                </Button>
              )}
            </div>
          </DropdownMenuSubContent>
        </DropdownMenuSub>

        {/* By Subject */}
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <Type className="h-4 w-4 mr-2" />
            <span>By Subject</span>
            {filters.subject && (
              <span className="ml-auto text-xs text-muted-foreground truncate max-w-[80px]">
                {filters.subject}
              </span>
            )}
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="p-2 w-64">
            <div className="flex flex-col gap-2">
              <Input
                placeholder="Filter by subject..."
                value={subjectInput}
                onChange={(e) => setSubjectInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    handleSubjectSubmit();
                  }
                }}
                className="h-8"
              />
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="flex-1"
                  onClick={() => {
                    setSubjectInput("");
                    onFiltersChange({ ...filters, subject: "" });
                  }}
                >
                  Clear
                </Button>
                <Button size="sm" className="flex-1" onClick={handleSubjectSubmit}>
                  Apply
                </Button>
              </div>
            </div>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
