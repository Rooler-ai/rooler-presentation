"use client";

import React from "react";
import { Button } from "@/shared/ui/components/button";
import { MessageSquarePlus, Search, Users } from "lucide-react";

interface TelegramNoChatsProps {
  driverName?: string;
  onAddChats: () => void;
}

/**
 * Empty state component shown when no Telegram chats are associated with a driver
 * 
 * Displayed in chat component when:
 * - Driver has no associated Telegram attributes
 * - No tracked conversations for this driver
 * 
 * @example
 * ```tsx
 * <TelegramNoChats 
 *   driverName="John Doe"
 *   onAddChats={() => setShowChatSelector(true)}
 * />
 * ```
 */
export default function TelegramNoChats({
  driverName: _driverName,
  onAddChats
}: TelegramNoChatsProps) {
  return (
    <div className="flex-1 flex items-center justify-center p-8">
      <div className="max-w-md text-center space-y-6">
        {/* Icon */}
        <div className="flex justify-center">
          <div className="relative">
            <div className="h-20 w-20 rounded-full bg-muted flex items-center justify-center">
              <MessageSquarePlus className="h-10 w-10 text-muted-foreground" />
            </div>
            {/* Decorative background circles */}
            <div className="absolute -top-1 -right-1 h-6 w-6 rounded-full bg-primary/10 flex items-center justify-center">
              <Users className="h-3 w-3 text-primary" />
            </div>
          </div>
        </div>

        {/* Heading */}
        <div className="space-y-2">
          <h3 className="text-lg font-semibold">
            No Chats Associated
          </h3>
        </div>

        {/* Description */}
        <div className="space-y-3 text-sm text-muted-foreground">
          <p>
            Start tracking conversations by adding Telegram chats to this driver&apos;s profile.
          </p>
          <div className="flex items-start gap-3 text-left p-3 bg-muted/50 rounded-lg">
            <Search className="h-4 w-4 mt-0.5 shrink-0 text-primary" />
            <div className="space-y-1">
              <p className="font-medium text-foreground text-xs">
                Search and Associate
              </p>
              <p className="text-xs leading-relaxed">
                Browse your Telegram conversations and link them to this driver for easy tracking.
              </p>
            </div>
          </div>
        </div>

        {/* Action Button */}
        <Button 
          onClick={onAddChats}
          className="w-full"
          size="lg"
        >
          <MessageSquarePlus className="h-4 w-4 mr-2" />
          Add Telegram Chats
        </Button>

        {/* Help text */}
        <p className="text-xs text-muted-foreground">
          You can always manage chat associations from the driver&apos;s profile settings.
        </p>
      </div>
    </div>
  );
}
