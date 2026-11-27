/**
 * Email Attribute Switcher Component
 *
 * Dropdown component for switching between email threads (attributes)
 * associated with a specific load. Shows subject, email account, and allows
 * selecting which thread to view/respond to.
 *
 * Similar to Telegram's chat switcher pattern.
 */

import React, { useState, useRef, useEffect } from "react";
import { Avatar, AvatarFallback } from "@/shared/ui/components/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/shared/ui/components/dropdown-menu";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { ChevronDown, Plus, Mail, Trash2, Pencil, Check, X } from "lucide-react";
import { cn } from "@/shared/lib/cn";
import { logger } from "@/shared/lib";
import { showApiErrorToast } from "@/shared/ui/toast-helpers";
import type { EmailAttribute } from "@/entities/email";
import { useUpdateEmailAttribute } from "@/entities/email";

interface EmailAttributeSwitcherProps {
  /** All attributes for the load */
  attributes: EmailAttribute[];
  /** Currently selected attribute UUID */
  selectedAttributeUuid?: string | null;
  /** Callback when attribute is selected */
  onSelectAttribute: (attribute: EmailAttribute) => void;
  /** Callback when user wants to add new email thread */
  onAddNewEmail?: () => void;
  /** Callback when user wants to edit an attribute */
  onEditAttribute?: (attribute: EmailAttribute) => void;
  /** Callback when user wants to delete an attribute */
  onDeleteAttribute?: (attribute: EmailAttribute) => void;
}

export function EmailAttributeSwitcher({
  attributes,
  selectedAttributeUuid,
  onSelectAttribute,
  onAddNewEmail,
  onEditAttribute: _onEditAttribute,
  onDeleteAttribute,
}: EmailAttributeSwitcherProps) {
  // Store actions
  const { mutateAsync: updateAttributeMutation } = useUpdateEmailAttribute();
  // Kept as `(uuid, data)` so the call sites below read unchanged.
  const updateAttribute = (uuid: string, data: { custom_subject: string }) =>
    updateAttributeMutation({ uuid, custom_subject: data.custom_subject });

  // Local state for editing
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editValue, setEditValue] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  // Focus input when editing starts
  useEffect(() => {
    if (editingId && inputRef.current) {
      inputRef.current.focus();
    }
  }, [editingId]);

  // Find selected attribute
  const selectedAttribute =
    attributes.find((attr) => attr.uuid === selectedAttributeUuid) || attributes[0];

  /**
   * Get initials for avatar from email
   */
  const getInitials = (attr: EmailAttribute): string => {
    const email = attr.grant.authenticated_email;
    const name = email?.split("@")[0] || "EM";
    return name.slice(0, 2).toUpperCase();
  };

  /**
   * Handle saving edited subject
   */
  const handleSave = async (uuid: string) => {
    if (!editValue.trim()) {
      setEditingId(null);
      return;
    }

    try {
      await updateAttribute(uuid, { custom_subject: editValue });
    } catch (error) {
      // HTTP failures are already reported by the interceptor (no-op here).
      logger.captureException(error, { source: "email-attribute-switcher/update-subject" });
      showApiErrorToast(error, "Could not update the subject.");
    } finally {
      // Leave edit mode either way — a failed save must not strand the row in
      // the input with the unsaved value looking accepted (F095).
      setEditingId(null);
    }
  };

  /**
   * Handle key down in input
   */
  const handleKeyDown = (e: React.KeyboardEvent, uuid: string) => {
    // Stop propagation to prevent Radix UI from interfering with typing
    e.stopPropagation();

    if (e.key === "Enter") {
      e.preventDefault();
      handleSave(uuid);
    } else if (e.key === "Escape") {
      e.preventDefault();
      setEditingId(null);
    }
  };

  /**
   * Start editing an attribute
   */
  const startEditing = (attr: EmailAttribute) => {
    setEditingId(attr.uuid);
    setEditValue(attr.custom_subject || attr.subject || "");
  };

  // Don't render if no attributes
  if (attributes.length === 0) {
    return null;
  }

  // Safety check for selectedAttribute
  if (!selectedAttribute) {
    return null;
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="h-9 px-3 hover:bg-accent min-w-[180px] justify-start gap-2"
        >
          <Avatar className="h-6 w-6 shrink-0">
            <AvatarFallback className="text-[10px] bg-primary/10 text-primary">
              {getInitials(selectedAttribute)}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1 min-w-0 text-left">
            <p className="text-xs font-medium truncate">
              {selectedAttribute.display_subject || selectedAttribute.subject || "No Subject"}
            </p>
            <p className="text-[10px] text-muted-foreground truncate">
              {selectedAttribute.grant.authenticated_email}
            </p>
          </div>
          <ChevronDown className="h-3 w-3 shrink-0 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>

      <DropdownMenuContent align="start" className="w-[240px]">
        <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground">
          Email Threads ({attributes.length})
        </div>
        <DropdownMenuSeparator />

        {attributes.map((attr) => {
          const isSelected = attr.uuid === selectedAttributeUuid;
          const isEditing = editingId === attr.uuid;

          if (isEditing) {
            return (
              <div
                key={attr.uuid}
                className="flex items-center gap-2 px-2 py-2 bg-accent"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center gap-2 flex-1 min-w-0 w-full">
                  <Input
                    ref={inputRef}
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    onKeyDown={(e) => handleKeyDown(e, attr.uuid)}
                    className="h-7 text-xs py-0 px-2"
                    onClick={(e) => e.stopPropagation()}
                  />
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-6 w-6 shrink-0 text-green-600 hover:text-green-700 hover:bg-green-50"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSave(attr.uuid);
                    }}
                  >
                    <Check className="h-3 w-3" />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-6 w-6 shrink-0 text-muted-foreground hover:text-foreground"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingId(null);
                    }}
                  >
                    <X className="h-3 w-3" />
                  </Button>
                </div>
              </div>
            );
          }

          return (
            <DropdownMenuItem
              key={attr.uuid}
              onSelect={(e) => {
                // Prevent closing dropdown when clicking delete/edit or while editing
                e.preventDefault();
              }}
              className={cn(
                "flex items-center gap-2 px-2 py-2 cursor-pointer group",
                isSelected && "bg-accent",
              )}
            >
              <div
                className="flex items-center gap-2 flex-1 min-w-0"
                onClick={() => onSelectAttribute(attr)}
              >
                <Avatar className="h-7 w-7 shrink-0">
                  <AvatarFallback className="text-[10px] bg-primary/10 text-primary">
                    {getInitials(attr)}
                  </AvatarFallback>
                </Avatar>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5">
                    <Mail className="h-3 w-3" />
                    <p className="text-xs font-medium truncate">
                      {attr.display_subject || attr.subject || "No Subject"}
                    </p>
                  </div>
                  <p className="text-[10px] text-muted-foreground truncate">
                    {attr.grant.authenticated_email}
                  </p>
                </div>

                {attr.is_unread && <div className="h-2 w-2 rounded-full bg-red-500 shrink-0" />}

                {isSelected && <div className="h-2 w-2 rounded-full bg-blue-500 shrink-0" />}
              </div>

              {/* Action icons - show on hover */}
              <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  className="text-muted-foreground hover:text-foreground p-1 hover:bg-muted rounded"
                  onClick={(e) => {
                    e.stopPropagation();
                    startEditing(attr);
                  }}
                >
                  <Pencil className="h-3 w-3" />
                </button>
                <button
                  className="text-muted-foreground hover:text-destructive p-1 hover:bg-muted rounded"
                  onClick={(e) => {
                    e.stopPropagation();
                    onDeleteAttribute?.(attr);
                  }}
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </DropdownMenuItem>
          );
        })}

        {onAddNewEmail && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={onAddNewEmail}
              className="flex items-center gap-2 px-2 py-2 cursor-pointer text-primary"
            >
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-dashed border-primary/50">
                <Plus className="h-3 w-3" />
              </div>
              <span className="text-xs font-medium">Add New Email</span>
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
