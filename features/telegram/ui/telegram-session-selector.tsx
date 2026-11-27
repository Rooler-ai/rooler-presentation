"use client";

import { useState } from "react";
import Image from "next/image";
import { Avatar, AvatarFallback, AvatarImage } from "@/shared/ui/components/avatar";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/shared/ui/components/tooltip";
import { CheckCircle2, ArrowUpRight, Info } from "lucide-react";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/shared/ui/components/carousel";
import type { TelegramSessionInfo as TelegramSession } from "@/shared/api/generated/models";
import { DOCS_TELEGRAM_SESSIONS_URL } from "@/shared/config/external-links";

interface TelegramSessionSelectorProps {
  sessions: TelegramSession[];
  onSelectSession: (session: TelegramSession) => void;
  onStartNewAuth?: () => void;
  isLoading?: boolean;
}

export default function TelegramSessionSelector({
  sessions,
  onSelectSession,
  onStartNewAuth,
  isLoading,
}: TelegramSessionSelectorProps) {
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);

  const handleActivate = () => {
    const session = sessions.find((s) => s.uuid === selectedSessionId);
    if (session) {
      onSelectSession(session);
    }
  };

  const formatPhoneNumber = (phone: string) => {
    // Format phone number nicely
    if (phone.startsWith("+")) {
      return phone;
    }
    return `+${phone}`;
  };

  return (
    <div className="flex flex-col items-center justify-center h-full p-6 space-y-6">
      {/* Telegram Logo */}
      <div className="flex flex-col items-center space-y-4">
        <Image
          src="/svg/shield.svg"
          alt="Telegram"
          width={80}
          height={80}
          className="object-contain dark:invert dark:brightness-0 dark:filter"
        />
        <div className="text-center space-y-2">
          <h2 className="text-xl font-semibold">Select Telegram Account</h2>
          <p className="text-muted-foreground text-sm">
            Choose an account to activate and start chatting
          </p>
          <TooltipProvider delayDuration={0}>
            <Tooltip>
              <TooltipTrigger asChild>
                {/* TODO: Create documentation at https://docs.rooler.ai/integrations/telegram/sessions */}
                <Button
                  variant="link"
                  className="text-muted-foreground h-auto p-0"
                  size="sm"
                  asChild
                >
                  <a href={DOCS_TELEGRAM_SESSIONS_URL} target="_blank" rel="noopener noreferrer">
                    <Info className="mr-1 h-3 w-3" />
                    Learn More <ArrowUpRight className="ml-1 h-3 w-3" />
                  </a>
                </Button>
              </TooltipTrigger>
              <TooltipContent className="dark px-2 py-1 text-xs max-w-xs" showArrow={true}>
                We use secure sessions instead of keeping connections live to protect your privacy
                and reduce server load. Sessions can be easily reactivated when needed.
              </TooltipContent>
            </Tooltip>
          </TooltipProvider>
        </div>
      </div>

      {/* Sessions Carousel */}
      <div className="w-full max-w-md">
        <Carousel className="w-full">
          <CarouselContent>
            {sessions.map((session) => (
              <CarouselItem key={session.uuid}>
                <div className="flex flex-col items-center gap-4 p-2">
                  {/* Avatar with selection indicator */}
                  <div
                    onClick={() => setSelectedSessionId(session.uuid)}
                    className="relative cursor-pointer group"
                  >
                    <div
                      className={`
                        relative rounded-full p-1 transition-all
                        ${
                          selectedSessionId === session.uuid
                            ? "bg-primary/15 ring-2 ring-primary"
                            : "hover:bg-accent"
                        }
                      `}
                    >
                      <Avatar className="h-24 w-24">
                        <AvatarImage src={session.avatar_url ?? undefined} />
                        <AvatarFallback className="text-2xl bg-primary/10 text-primary">
                          {session.first_name?.[0] || session.username?.[0] || "TG"}
                        </AvatarFallback>
                      </Avatar>
                    </div>

                    {/* Selected checkmark */}
                    {selectedSessionId === session.uuid && (
                      <div className="absolute -top-1 -right-1 bg-background rounded-full">
                        <CheckCircle2 className="h-7 w-7 text-primary" />
                      </div>
                    )}
                  </div>

                  {/* User Info */}
                  <div className="flex flex-col items-center text-center space-y-1">
                    <p className="font-semibold text-base">
                      {session.first_name
                        ? `${session.first_name}${session.last_name ? " " + session.last_name : ""}`
                        : session.username
                          ? `@${session.username}`
                          : "Telegram User"}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {formatPhoneNumber(session.phone_number ?? "")}
                    </p>
                    {session.username && (
                      <p className="text-sm text-muted-foreground">@{session.username}</p>
                    )}
                  </div>
                </div>
              </CarouselItem>
            ))}
          </CarouselContent>
          {sessions.length > 1 && (
            <>
              <CarouselPrevious />
              <CarouselNext />
            </>
          )}
        </Carousel>
      </div>

      {/* Action Buttons */}
      <div className="w-full max-w-md space-y-2">
        <Button
          onClick={handleActivate}
          disabled={!selectedSessionId || isLoading}
          className="w-full"
          size="lg"
        >
          {isLoading ? (
            <>
              <Spinner className="mr-2" />
              Activating...
            </>
          ) : (
            "Activate & Continue"
          )}
        </Button>

        {onStartNewAuth && (
          <Button
            onClick={onStartNewAuth}
            variant="outline"
            disabled={isLoading}
            className="w-full"
            size="lg"
          >
            Connect New Account
          </Button>
        )}
      </div>

      {/* Info text */}
      <div className="text-center">
        <p className="text-xs text-muted-foreground">
          Select an account to reactivate your Telegram session
        </p>
      </div>
    </div>
  );
}
