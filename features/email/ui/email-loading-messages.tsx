"use client";

import React from "react";
import { Loader2, Mail, Wifi } from "lucide-react";

interface EmailLoadingMessagesProps {
  authenticatedEmail?: string;
  message?: string;
}

/**
 * Loading state component shown while fetching email messages
 * 
 * Displayed when:
 * - Loading messages from email API
 * - Syncing email data
 * - Fetching thread messages
 * 
 * @example
 * ```tsx
 * <EmailLoadingMessages 
 *   authenticatedEmail="user@example.com"
 *   message="Loading your messages..."
 * />
 * ```
 */
export default function EmailLoadingMessages({ 
  authenticatedEmail,
  message = "Loading messages..."
}: EmailLoadingMessagesProps) {
  return (
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="max-w-md text-center space-y-6">
        {/* Animated Icon */}
        <div className="flex justify-center">
          <div className="relative">
            {/* Main spinning loader */}
            <div className="h-20 w-20 rounded-full bg-green-500/10 flex items-center justify-center relative">
              <Loader2 className="h-10 w-10 text-green-600 animate-spin" />
              
              {/* Inner static icon */}
              <div className="absolute inset-0 flex items-center justify-center">
                <Mail className="h-6 w-6 text-green-600/60" />
              </div>
            </div>
            
            {/* Connection indicator */}
            <div className="absolute -top-1 -right-1 h-6 w-6 rounded-full bg-green-500/10 flex items-center justify-center animate-pulse">
              <Wifi className="h-3 w-3 text-green-600" />
            </div>
          </div>
        </div>

        {/* Heading */}
        <div className="space-y-2">
          <h3 className="text-lg font-semibold">
            {message}
          </h3>
          {authenticatedEmail && (
            <p className="text-sm text-muted-foreground">
              Connected as <span className="font-medium text-foreground">{authenticatedEmail}</span>
            </p>
          )}
        </div>

        {/* Loading status */}
        <div className="space-y-3">
          <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground">
            <div className="flex gap-1">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-green-600 animate-bounce" style={{ animationDelay: '0ms' }} />
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-green-600 animate-bounce" style={{ animationDelay: '150ms' }} />
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-green-600 animate-bounce" style={{ animationDelay: '300ms' }} />
            </div>
          </div>

          {/* Info cards */}
          <div className="space-y-2 text-xs">
            <div className="p-3 bg-muted/50 rounded-lg text-left">
              <p className="text-muted-foreground">
                <span className="inline-block w-2 h-2 rounded-full bg-green-500 mr-2 animate-pulse" />
                Fetching email messages
              </p>
            </div>
            <div className="p-3 bg-muted/50 rounded-lg text-left">
              <p className="text-muted-foreground">
                <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 mr-2 animate-pulse" style={{ animationDelay: '300ms' }} />
                Loading attachments
              </p>
            </div>
            <div className="p-3 bg-muted/50 rounded-lg text-left">
              <p className="text-muted-foreground">
                <span className="inline-block w-2 h-2 rounded-full bg-teal-500 mr-2 animate-pulse" style={{ animationDelay: '600ms' }} />
                Preparing conversation
              </p>
            </div>
          </div>
        </div>

        {/* Help text */}
        <p className="text-xs text-muted-foreground">
          This may take a few moments
        </p>
      </div>
    </div>
  );
}
