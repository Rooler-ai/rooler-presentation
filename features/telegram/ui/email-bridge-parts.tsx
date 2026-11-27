import { memo } from "react";
import { cn } from "@/shared/lib/cn";
import { Avatar, AvatarFallback } from "@/shared/ui/components/avatar";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/shared/ui/components/tooltip";
import { Loader2, Send, Mail } from "lucide-react";
import type { EmailAttribute } from "@/entities/email";

interface EmailAvatarProps {
  attribute: EmailAttribute;
  isSelected: boolean;
  onClick: () => void;
  showTooltip?: boolean;
}

interface SendButtonProps {
  isDisabled: boolean;
  onClick: () => void;
  isLoading?: boolean;
}

/** Initials from an email attribute's subject (or grant email). */
function getInitials(attribute: EmailAttribute): string {
  if (attribute.display_subject) {
    const words = attribute.display_subject.split(" ").filter((w) => w.length > 0);
    if (words.length >= 2) {
      return (words[0]?.[0] || "") + (words[1]?.[0] || "");
    }
    return attribute.display_subject.slice(0, 2).toUpperCase();
  }
  if (attribute.grant?.authenticated_email) {
    return attribute.grant.authenticated_email.slice(0, 2).toUpperCase();
  }
  return "EM";
}

function truncateText(text: string, maxLength: number): string {
  if (text.length <= maxLength) return text;
  return text.slice(0, maxLength) + "...";
}

/** Email account avatar with selection ring + unread dot + hover tooltip. */
export const EmailAvatar = memo(
  ({ attribute, isSelected, onClick, showTooltip = true }: EmailAvatarProps) => {
    const initials = getInitials(attribute);
    const hasUnread = attribute.is_unread;

    const avatarButton = (
      <button
        type="button"
        onClick={onClick}
        className={cn(
          "relative flex-shrink-0 transition-all duration-200 rounded-full",
          "focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
          isSelected
            ? "ring-2 ring-primary ring-offset-2 ring-offset-background"
            : "hover:scale-105 opacity-80 hover:opacity-100",
        )}
      >
        <Avatar className="h-8 w-8">
          <AvatarFallback
            className={cn(
              "text-xs font-medium transition-colors",
              isSelected ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary",
            )}
          >
            {initials}
          </AvatarFallback>
        </Avatar>

        {/* Unread indicator */}
        {hasUnread && (
          <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-red-500 ring-2 ring-background" />
        )}
      </button>
    );

    if (!showTooltip) return avatarButton;

    return (
      <TooltipProvider delayDuration={200}>
        <Tooltip>
          <TooltipTrigger asChild>{avatarButton}</TooltipTrigger>
          <TooltipContent side="left" className="max-w-[200px]">
            <div className="space-y-1">
              <p className="font-medium text-xs">
                {truncateText(attribute.display_subject || "No subject", 50)}
              </p>
              <p className="text-xs text-muted-foreground">{attribute.grant?.authenticated_email}</p>
              {attribute.load && (
                <p className="text-xs text-muted-foreground">Load: {attribute.load.load_number}</p>
              )}
            </div>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  },
);
EmailAvatar.displayName = "EmailAvatar";

/** Round send button with loading spinner. */
export const SendButton = memo(({ isDisabled, onClick, isLoading = false }: SendButtonProps) => {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={isDisabled || isLoading}
      aria-label="Send message to email"
      className={cn(
        "h-8 w-8 flex items-center justify-center rounded-full transition-all duration-200",
        "focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
        isDisabled || isLoading
          ? "bg-muted text-muted-foreground cursor-not-allowed opacity-50"
          : "bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer hover:shadow-md active:scale-95",
      )}
    >
      {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
    </button>
  );
});
SendButton.displayName = "SendButton";

/** Empty state when no email accounts are linked. */
export const EmptyState = memo(() => (
  <div className="flex items-center gap-2 px-3 py-2 text-muted-foreground">
    <Mail className="h-4 w-4" />
    <span className="text-xs">No linked emails</span>
  </div>
));
EmptyState.displayName = "EmptyState";
