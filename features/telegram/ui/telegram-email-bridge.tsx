"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { EMAIL_TEMPLATES, IMPROVE_OPTIONS } from "../model/email-bridge-templates";
import { EmailAvatar, SendButton, EmptyState } from "./email-bridge-parts";
import { cn } from "@/shared/lib/cn";
import { Sparkles, Wand2, FileText, Loader2 } from "lucide-react";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/shared/ui/components/tooltip";
import { Popover, PopoverContent, PopoverTrigger } from "@/shared/ui/components/popover";
import { ScrollArea, ScrollBar } from "@/shared/ui/components/scroll-area";
import { Tabs, TabsList, TabsTrigger } from "@/shared/ui/components/tabs";
import { Button } from "@/shared/ui/components/button";
import { Input } from "@/shared/ui/components/input";
import { Skeleton } from "@/shared/ui/components/skeleton";
import { aiApi, ComposeHttpError } from "@/features/telegram/lib/ai-api";
import { breadcrumb, reportError } from "@/shared/lib";
import { showApiErrorToast } from "@/shared/ui/toast-helpers";
import type { EmailAttribute } from "@/entities/email";

/**
 * `aiApi.compose` is a plain fetch to our own route handler (F094). When the
 * route answered, the 5xx is already captured server-side (`ai/compose` tag)
 * and a 400/401 is an expected outcome — either way only a breadcrumb here.
 * The one case nothing else reports is `fetch` itself throwing (network/CORS).
 */
const noteComposeFailure = (error: unknown, mode: "generate" | "improve") => {
  if (error instanceof ComposeHttpError) {
    breadcrumb("ai.compose", "compose rejected", { status: error.status, mode }, "warning");
    return;
  }
  reportError(error, { tags: { flow: "ai.compose", mode } });
};

// ===== TYPES =====

interface TelegramEmailBridgeProps {
  /**
   * Email attributes connected to this Telegram chat
   */
  emailAttributes: EmailAttribute[];
  /**
   * Placeholder text for the input field
   */
  placeholder?: string;
  /**
   * Function called when message is sent (can be async for loading state)
   */
  onSend?: (
    message: string,
    selectedEmail: EmailAttribute,
    attachmentMessageIds?: number[],
  ) => void | Promise<void>;
  /**
   * Whether the input is disabled
   */
  disabled?: boolean;
  /**
   * Additional class names
   */
  className?: string;
  /**
   * Pre-selected message IDs to include as attachments
   */
  attachmentMessageIds?: number[];
  /**
   * Session UUID for Telegram session context
   */
  sessionUuid?: string;
  /**
   * Chat ID for the Telegram chat
   */
  chatId?: number;
}

// ===== MAIN COMPONENT =====

export default function TelegramEmailBridge({
  emailAttributes,
  placeholder = "Send message to email...",
  onSend,
  disabled = false,
  className,
  attachmentMessageIds = [],
  sessionUuid: _sessionUuid,
  chatId: _chatId,
}: TelegramEmailBridgeProps) {
  // State
  const [message, setMessage] = useState("");
  const [selectedAttributeUuid, setSelectedAttributeUuid] = useState<string | null>(null);
  const [isAvatarHovered, setIsAvatarHovered] = useState(false);
  const [isTemplatesHovered, setIsTemplatesHovered] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);

  // AI State
  const [isGenerateOpen, setIsGenerateOpen] = useState(false);
  const [generatePrompt, setGeneratePrompt] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedText, setSelectedText] = useState("");
  const [selectionRange, setSelectionRange] = useState<{ start: number; end: number } | null>(null);
  const [isImproveOpen, setIsImproveOpen] = useState(false);
  const [isImproving, setIsImproving] = useState(false);
  const [isCustomImproveOpen, setIsCustomImproveOpen] = useState(false);
  const [customImprovePrompt, setCustomImprovePrompt] = useState("");
  const [isSending, setIsSending] = useState(false);

  // Derived state
  const hasAttachments = attachmentMessageIds.length > 0;

  // Refs
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Auto-select first attribute
  useEffect(() => {
    if (emailAttributes.length > 0 && !selectedAttributeUuid) {
      setSelectedAttributeUuid(emailAttributes[0]?.uuid || null);
    }
  }, [emailAttributes, selectedAttributeUuid]);

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      const scrollHeight = textareaRef.current.scrollHeight;
      const lineHeight = 22;
      const maxHeight = lineHeight * 3 + 16;
      textareaRef.current.style.height = Math.min(scrollHeight, maxHeight) + "px";
    }
  }, [message]);

  // Handle send
  const handleSend = useCallback(async () => {
    if (!message.trim() || !selectedAttributeUuid || disabled || isSending) return;

    const selectedAttribute = emailAttributes.find((a) => a.uuid === selectedAttributeUuid);
    if (selectedAttribute && onSend) {
      setIsSending(true);
      try {
        await onSend(
          message.trim(),
          selectedAttribute,
          attachmentMessageIds.length > 0 ? attachmentMessageIds : undefined,
        );
        setMessage("");
        setSelectedTemplate(null);
      } finally {
        setIsSending(false);
      }
    }
  }, [
    message,
    selectedAttributeUuid,
    emailAttributes,
    onSend,
    disabled,
    attachmentMessageIds,
    isSending,
  ]);

  // Handle template selection
  const handleTemplateSelect = useCallback(
    (templateId: string) => {
      const template = EMAIL_TEMPLATES.find((t) => t.id === templateId);
      const selectedAttr = emailAttributes.find((a) => a.uuid === selectedAttributeUuid);

      if (template && selectedAttr) {
        const loadNumber = selectedAttr.load?.load_number || "[Load #]";
        setMessage(template.getContent(loadNumber));
        setSelectedTemplate(templateId);

        // Focus textarea after selecting template
        setTimeout(() => {
          textareaRef.current?.focus();
        }, 100);
      }
    },
    [emailAttributes, selectedAttributeUuid],
  );

  // Handle key down
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSend();
      }
    },
    [handleSend],
  );

  // Handle text selection in textarea
  const handleSelect = useCallback(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;

    if (start !== end) {
      const selected = message.substring(start, end);
      setSelectedText(selected);
      setSelectionRange({ start, end });
      setIsImproveOpen(true);
    } else {
      setSelectedText("");
      setSelectionRange(null);
      setIsImproveOpen(false);
    }
  }, [message]);

  // Handle AI Generate
  const handleGenerate = useCallback(async () => {
    if (!generatePrompt.trim() || isGenerating) return;

    const selectedAttr = emailAttributes.find((a) => a.uuid === selectedAttributeUuid);

    setIsGenerating(true);
    try {
      const result = await aiApi.compose({
        mode: "generate",
        prompt: generatePrompt,
        context: {
          loadNumber: selectedAttr?.load?.load_number,
          recipientEmail: selectedAttr?.grant?.authenticated_email,
          subject: selectedAttr?.display_subject,
        },
      });

      setMessage(result.content);
      setGeneratePrompt("");
      setIsGenerateOpen(false);
      setSelectedTemplate(null);

      // Focus textarea
      setTimeout(() => {
        textareaRef.current?.focus();
      }, 100);
    } catch (error) {
      noteComposeFailure(error, "generate");
      showApiErrorToast(error, "Could not generate the text.");
    } finally {
      setIsGenerating(false);
    }
  }, [generatePrompt, isGenerating, emailAttributes, selectedAttributeUuid]);

  // Handle AI Improve
  const handleImprove = useCallback(
    async (instruction: string) => {
      if (!selectedText || !selectionRange || isImproving) return;

      const selectedAttr = emailAttributes.find((a) => a.uuid === selectedAttributeUuid);

      setIsImproving(true);
      try {
        const result = await aiApi.compose({
          mode: "improve",
          prompt: instruction,
          existingText: selectedText,
          context: {
            loadNumber: selectedAttr?.load?.load_number,
          },
        });

        // Replace selected text with improved text
        const newMessage =
          message.substring(0, selectionRange.start) +
          result.content +
          message.substring(selectionRange.end);

        setMessage(newMessage);
        setSelectedText("");
        setSelectionRange(null);
        setIsImproveOpen(false);
        setSelectedTemplate(null);

        // Focus textarea
        setTimeout(() => {
          textareaRef.current?.focus();
        }, 100);
      } catch (error) {
        noteComposeFailure(error, "improve");
        showApiErrorToast(error, "Could not improve the text.");
      } finally {
        setIsImproving(false);
      }
    },
    [selectedText, selectionRange, isImproving, message, emailAttributes, selectedAttributeUuid],
  );

  // Get selected attribute and other attributes
  const selectedAttribute = emailAttributes.find((a) => a.uuid === selectedAttributeUuid);
  const otherAttributes = emailAttributes.filter((a) => a.uuid !== selectedAttributeUuid);
  const isSubmitDisabled = disabled || !message.trim() || !selectedAttribute;
  const hasMultipleAttributes = emailAttributes.length > 1;

  // If no attributes, show empty state
  if (emailAttributes.length === 0) {
    return (
      <div
        className={cn(
          "relative flex items-center rounded-full",
          "bg-background/80 backdrop-blur-xl",
          "border border-primary/20",
          "shadow-sm",
          className,
        )}
      >
        <EmptyState />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative flex items-center gap-2 p-1.5 rounded-full",
        "bg-background/80 backdrop-blur-xl",
        "border border-primary/30",
        "shadow-[0_0_15px_rgba(var(--primary),0.1)]",
        "transition-all duration-300",
        "hover:border-primary/50 hover:shadow-[0_0_20px_rgba(var(--primary),0.15)]",
        "focus-within:border-primary/60 focus-within:shadow-[0_0_25px_rgba(var(--primary),0.2)]",
        className,
      )}
    >
      {/* Email Avatar Section with Vertical Stack on Hover */}
      <div
        className="relative flex items-end pl-1"
        onMouseEnter={() => setIsAvatarHovered(true)}
        onMouseLeave={() => setIsAvatarHovered(false)}
      >
        {/* Vertical stack of other avatars - appears on hover */}
        {hasMultipleAttributes && isAvatarHovered && (
          <>
            {/* Invisible bridge to keep hover when moving to stack */}
            <div className="absolute bottom-full left-0 w-10 h-3" />
            <div className="absolute bottom-full left-0 mb-2 flex flex-col-reverse gap-2 p-1">
              {otherAttributes.map((attr, index) => (
                <div
                  key={attr.uuid}
                  className="animate-in fade-in slide-in-from-bottom-2 duration-200"
                  style={{ animationDelay: `${index * 50}ms` }}
                >
                  <EmailAvatar
                    attribute={attr}
                    isSelected={false}
                    onClick={() => {
                      setSelectedAttributeUuid(attr.uuid);
                      setIsAvatarHovered(false);
                    }}
                  />
                </div>
              ))}
            </div>
          </>
        )}

        {/* Main selected avatar */}
        {selectedAttribute && (
          <div className="relative">
            <EmailAvatar
              attribute={selectedAttribute}
              isSelected={true}
              onClick={() => {}}
              showTooltip={!isAvatarHovered}
            />
            {/* Badge showing count of other emails */}
            {hasMultipleAttributes && !isAvatarHovered && (
              <span className="absolute -bottom-1 -right-1 h-4 w-4 flex items-center justify-center rounded-full bg-muted text-[10px] font-medium text-muted-foreground ring-2 ring-background">
                +{otherAttributes.length}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Divider */}
      <div className="h-6 w-px bg-border/50" />

      {/* Input Area with Floating Templates */}
      <div
        className="relative flex-1 flex items-center gap-2 pr-1"
        onMouseEnter={() => setIsTemplatesHovered(true)}
        onMouseLeave={() => setIsTemplatesHovered(false)}
      >
        {/* Floating Templates Tabs - appears on hover */}
        {isTemplatesHovered && (
          <>
            {/* Invisible bridge to keep hover when moving to templates */}
            <div className="absolute bottom-full left-0 right-0 h-2" />
            <div className="absolute bottom-full left-0 right-0 mb-2 animate-in fade-in slide-in-from-bottom-2 duration-200">
              <ScrollArea className="w-full">
                <div className="flex items-center gap-1">
                  {/* Template buttons */}
                  <Tabs value={selectedTemplate ?? ""} onValueChange={handleTemplateSelect}>
                    <TabsList className="gap-1 bg-transparent justify-start">
                      {EMAIL_TEMPLATES.map((template) => (
                        <TabsTrigger
                          key={template.id}
                          value={template.id}
                          className="rounded-full text-xs px-2.5 py-1 h-7 data-[state=active]:bg-primary data-[state=active]:text-primary-foreground data-[state=active]:shadow-none bg-background/90 backdrop-blur-sm border border-border/50 shadow-sm"
                        >
                          <span className="-ms-0.5 me-1.5 opacity-60">{template.icon}</span>
                          {template.name}
                        </TabsTrigger>
                      ))}
                    </TabsList>
                  </Tabs>

                  {/* AI Generate Button */}
                  <Popover open={isGenerateOpen} onOpenChange={setIsGenerateOpen}>
                    <PopoverTrigger asChild>
                      <button
                        type="button"
                        className={cn(
                          "rounded-full text-xs px-2.5 py-1 h-7 inline-flex items-center gap-1.5",
                          "bg-gradient-to-r from-violet-500/90 to-purple-500/90 text-white",
                          "border border-violet-400/50 shadow-sm",
                          "hover:from-violet-500 hover:to-purple-500 transition-all",
                          "focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/50",
                        )}
                      >
                        <Sparkles className="h-3 w-3" />
                        Generate
                      </button>
                    </PopoverTrigger>
                    <PopoverContent
                      className="w-72 p-3"
                      side="top"
                      align="start"
                      onInteractOutside={(e) => {
                        // Don't close when clicking inside
                        if (isGenerating) e.preventDefault();
                      }}
                    >
                      <div className="space-y-2">
                        <p className="text-xs text-muted-foreground">
                          Describe what you want to write
                        </p>
                        <div className="flex gap-2">
                          <Input
                            value={generatePrompt}
                            onChange={(e) => setGeneratePrompt(e.target.value)}
                            placeholder="e.g., pickup confirmation..."
                            className="h-8 text-xs"
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleGenerate();
                              }
                            }}
                            disabled={isGenerating}
                          />
                          <Button
                            size="sm"
                            className="h-8 px-3"
                            onClick={handleGenerate}
                            disabled={!generatePrompt.trim() || isGenerating}
                          >
                            {isGenerating ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <Sparkles className="h-3 w-3" />
                            )}
                          </Button>
                        </div>
                      </div>
                    </PopoverContent>
                  </Popover>
                </div>
                <ScrollBar orientation="horizontal" />
              </ScrollArea>
            </div>
          </>
        )}

        {/* AI Improve Popover - shows when text is selected OR custom popover is open */}
        {(isImproveOpen || isCustomImproveOpen) && selectedText && (
          <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 animate-in fade-in slide-in-from-bottom-2 duration-200 z-20">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-background/95 backdrop-blur-sm border border-border shadow-lg">
              {/* Quick improve options */}
              {IMPROVE_OPTIONS.map((option) => (
                <TooltipProvider key={option.label} delayDuration={200}>
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        onClick={() => handleImprove(option.instruction)}
                        disabled={isImproving}
                        className={cn(
                          "rounded-md px-2 py-1.5 text-xs inline-flex items-center gap-1.5",
                          "hover:bg-muted transition-colors",
                          "focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                          "disabled:opacity-50 disabled:cursor-not-allowed",
                        )}
                      >
                        {isImproving ? <Loader2 className="h-3 w-3 animate-spin" /> : option.icon}
                        {option.label}
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="top" className="text-xs">
                      {option.instruction}
                    </TooltipContent>
                  </Tooltip>
                </TooltipProvider>
              ))}

              {/* Divider */}
              <div className="w-px h-5 bg-border mx-0.5" />

              {/* Custom improve popover */}
              <Popover open={isCustomImproveOpen} onOpenChange={setIsCustomImproveOpen}>
                <PopoverTrigger asChild>
                  <button
                    type="button"
                    disabled={isImproving}
                    className={cn(
                      "rounded-md px-2 py-1.5 text-xs inline-flex items-center gap-1.5",
                      "bg-gradient-to-r from-violet-500/10 to-purple-500/10",
                      "hover:from-violet-500/20 hover:to-purple-500/20 transition-colors",
                      "focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/50",
                      "disabled:opacity-50 disabled:cursor-not-allowed",
                    )}
                  >
                    <Wand2 className="h-3 w-3 text-violet-500" />
                    Custom
                  </button>
                </PopoverTrigger>
                <PopoverContent
                  className="w-64 p-3"
                  side="top"
                  align="end"
                  onInteractOutside={(e) => {
                    if (isImproving) e.preventDefault();
                  }}
                >
                  <div className="space-y-2">
                    <p className="text-xs text-muted-foreground">How should this be improved?</p>
                    <div className="flex gap-2">
                      <Input
                        value={customImprovePrompt}
                        onChange={(e) => setCustomImprovePrompt(e.target.value)}
                        placeholder="e.g., make it urgent..."
                        className="h-8 text-xs"
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            if (customImprovePrompt.trim()) {
                              handleImprove(customImprovePrompt);
                              setCustomImprovePrompt("");
                              setIsCustomImproveOpen(false);
                            }
                          }
                        }}
                        disabled={isImproving}
                      />
                      <Button
                        size="sm"
                        className="h-8 px-3"
                        onClick={() => {
                          if (customImprovePrompt.trim()) {
                            handleImprove(customImprovePrompt);
                            setCustomImprovePrompt("");
                            setIsCustomImproveOpen(false);
                          }
                        }}
                        disabled={!customImprovePrompt.trim() || isImproving}
                      >
                        {isImproving ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Wand2 className="h-3 w-3" />
                        )}
                      </Button>
                    </div>
                  </div>
                </PopoverContent>
              </Popover>
            </div>
          </div>
        )}

        {/* Textarea with AI Loading Overlay */}
        <div className="relative flex-1">
          <textarea
            ref={textareaRef}
            value={message}
            onChange={(e) => {
              setMessage(e.target.value);
              // Clear template selection if user manually edits
              if (selectedTemplate) setSelectedTemplate(null);
            }}
            onKeyDown={handleKeyDown}
            onSelect={handleSelect}
            onBlur={() => {
              // Delay closing to allow clicking improve options
              setTimeout(() => {
                if (!isImproving && !isCustomImproveOpen) {
                  setIsImproveOpen(false);
                }
              }, 200);
            }}
            placeholder={placeholder}
            disabled={disabled || isGenerating || isImproving || isSending}
            rows={1}
            className={cn(
              "w-full min-h-[32px] max-h-[76px] py-1.5 px-2",
              "bg-transparent text-sm text-foreground placeholder:text-muted-foreground",
              "border-0 outline-none resize-none overflow-hidden",
              "disabled:cursor-not-allowed disabled:opacity-50",
              (isGenerating || isImproving) && "invisible",
            )}
            style={{
              lineHeight: "22px",
            }}
          />

          {/* AI Loading Skeleton */}
          {(isGenerating || isImproving) && (
            <div className="absolute inset-0 flex items-center gap-2 py-1.5 px-2 animate-in fade-in duration-200">
              <div className="flex items-center gap-2 flex-1">
                <Sparkles className="h-3.5 w-3.5 text-violet-500 animate-pulse" />
                <div className="flex-1 space-y-1.5">
                  <Skeleton className="h-3 w-3/4 bg-violet-500/20" />
                  <Skeleton className="h-3 w-1/2 bg-violet-500/15" />
                </div>
              </div>
              <span className="text-xs text-muted-foreground animate-pulse">
                {isGenerating ? "Generating..." : "Improving..."}
              </span>
            </div>
          )}
        </div>

        {/* Attachment Badge - shows when messages are selected */}
        {hasAttachments && (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <div className="flex items-center gap-1 px-2 py-1 rounded-full bg-blue-500/10 text-blue-600 text-xs font-medium">
                  <FileText className="h-3 w-3" />
                  <span>{attachmentMessageIds.length}</span>
                </div>
              </TooltipTrigger>
              <TooltipContent side="top" className="text-xs">
                {attachmentMessageIds.length} attachment
                {attachmentMessageIds.length !== 1 ? "s" : ""} selected
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        )}

        {/* Send Button */}
        <SendButton isDisabled={isSubmitDisabled} onClick={handleSend} isLoading={isSending} />
      </div>
    </div>
  );
}

// Export named for convenience
export { TelegramEmailBridge };
