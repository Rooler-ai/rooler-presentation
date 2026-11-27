import { cn } from "@/shared/lib/cn";
import { Button } from "@/shared/ui/components/button";
import { Image, Video, Mic, FileText, Download } from "lucide-react";
import type { GenericMessage } from "../model/generic-message";

interface EmailMediaAttachmentProps {
  message: GenericMessage;
  onDownloadMedia?: (messageId: string | number) => Promise<void>;
}

/**
 * Simple media chip shown for email messages that carry media (icon + label +
 * download). Telegram media uses the richer TelegramMediaDisplay instead.
 */
export function EmailMediaAttachment({ message, onDownloadMedia }: EmailMediaAttachmentProps) {
  const isVoiceOrAudio = message.mediaType === "voice" || message.mediaType === "audio";
  const isDocument =
    message.mediaType === "document" ||
    message.mediaType === "file" ||
    (!message.mediaType && message.hasMedia);

  return (
    <div
      className={cn(
        "flex items-center gap-3 p-2 rounded-lg min-w-[280px] mb-2",
        message.isOutgoing ? "bg-primary-foreground/5" : "bg-primary/5",
      )}
    >
      <div
        className={cn(
          "flex items-center justify-center h-12 w-12 rounded-lg shrink-0",
          message.isOutgoing ? "bg-primary-foreground/10" : "bg-primary/10",
        )}
      >
        {message.mediaType === "photo" && (
          <Image
            className={cn("h-6 w-6", message.isOutgoing ? "text-primary-foreground" : "text-primary")}
          />
        )}
        {message.mediaType === "video" && (
          <Video
            className={cn("h-6 w-6", message.isOutgoing ? "text-primary-foreground" : "text-primary")}
          />
        )}
        {isVoiceOrAudio && (
          <Mic
            className={cn("h-6 w-6", message.isOutgoing ? "text-primary-foreground" : "text-primary")}
          />
        )}
        {isDocument && (
          <FileText
            className={cn("h-6 w-6", message.isOutgoing ? "text-primary-foreground" : "text-primary")}
          />
        )}
      </div>
      <div className="flex flex-col flex-1 min-w-0">
        <span className="font-medium text-sm truncate">
          {message.mediaType === "photo" && "Photo"}
          {message.mediaType === "video" && "Video"}
          {isVoiceOrAudio && "Voice Message"}
          {message.mediaType === "document" && "Document"}
          {message.mediaType === "file" && "File"}
          {!message.mediaType && message.hasMedia && "Media file"}
        </span>
        <span
          className={cn(
            "text-xs",
            message.isOutgoing ? "text-primary-foreground/70" : "text-muted-foreground",
          )}
        >
          Click to view
        </span>
      </div>
      {onDownloadMedia && (
        <Button
          variant="ghost"
          size="icon"
          className={cn(
            "h-8 w-8 shrink-0",
            message.isOutgoing ? "hover:bg-primary-foreground/10" : "hover:bg-primary/10",
          )}
          onClick={(e) => {
            e.stopPropagation();
            onDownloadMedia(message.id);
          }}
        >
          <Download
            className={cn("h-4 w-4", message.isOutgoing ? "text-primary-foreground" : "text-foreground")}
          />
        </Button>
      )}
    </div>
  );
}
