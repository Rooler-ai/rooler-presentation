import React from "react";
import NextImage from "next/image";
import { cn } from "@/shared/lib/cn";
import { logger } from "@/shared/lib";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import { Image, Video, Mic, FileText, FileIcon, Eye, Check, Download } from "lucide-react";
import { ChatVideoPlayer } from "./chat-video-player.lazy";
import { MediaViewer } from "./media-viewer";
import { CustomAudioPlayer } from "./custom-audio-player";
import type { GenericMessage } from "../model/generic-message";

interface TelegramMediaDisplayProps {
  message: GenericMessage;
  /** Resolved media URLs keyed by Telegram message id */
  mediaUrls: Map<number, string>;
  onDownloadMedia: (
    messageId: number,
    openInNewTab?: boolean,
  ) => Promise<string | null | undefined>;
  /** Open a cached PDF in the preview sheet */
  onPreviewPdf: (url: string) => void;
}

/**
 * Renders Telegram message media (photo / video / audio-voice / document) with
 * click-to-load behaviour, caching the resolved URL via the shared mediaUrls map.
 */
export function TelegramMediaDisplay({
  message,
  mediaUrls,
  onDownloadMedia,
  onPreviewPdf,
}: TelegramMediaDisplayProps) {
  const [mediaUrl, setMediaUrl] = React.useState<string | null>(
    mediaUrls.get(Number(message.id)) || null,
  );
  const [isLoadingMedia, setIsLoadingMedia] = React.useState(false);
  const [mediaError, setMediaError] = React.useState(false);
  const [isDownloading, setIsDownloading] = React.useState(false);
  const [viewerOpen, setViewerOpen] = React.useState(false);

  // Sync with parent Map when entries update (Map identity is stable).
  React.useEffect(() => {
    const cachedUrl = mediaUrls.get(Number(message.id));
    if (cachedUrl && cachedUrl !== mediaUrl) {
      setMediaUrl(cachedUrl);
    }
  }, [mediaUrls, message.id, mediaUrl]);

  const loadMedia = async () => {
    if (mediaUrl || isLoadingMedia) return; // Don't load if already loaded or loading

    setIsLoadingMedia(true);
    setMediaError(false);

    try {
      const url = await onDownloadMedia(Number(message.id), false);
      if (url) {
        setMediaUrl(url);
      }
    } catch (err) {
      // `onDownloadMedia` toasts its own HTTP failures; anything reaching here is local.
      logger.captureException(err, {
        source: "chat/telegram-media-display",
        messageId: message.id,
      });
      setMediaError(true);
    } finally {
      setIsLoadingMedia(false);
    }
  };

  // Telegram photos carry no filename — name the save after the message.
  const photoFilename = `photo-${message.id}.jpg`;

  // Photo/Image
  if (message.mediaType === "photo") {
    // Show loading state
    if (isLoadingMedia) {
      return (
        <div className="w-[400px] h-[300px] bg-muted rounded-lg flex items-center justify-center">
          <Spinner className="h-8 w-8 text-muted-foreground" />
        </div>
      );
    }

    // Show error state
    if (mediaError) {
      return (
        <div className="w-[400px] h-[300px] bg-muted rounded-lg flex flex-col items-center justify-center gap-2">
          <Image className="h-8 w-8 text-muted-foreground" />
          <p className="text-xs text-muted-foreground">Failed to load</p>
          <Button size="sm" variant="outline" onClick={loadMedia}>
            Retry
          </Button>
        </div>
      );
    }

    // Show loaded image
    if (mediaUrl) {
      return (
        <>
          {/* Full screen in place, not a new browser tab — the same viewer the
              App chat photos open in. */}
          <div className="cursor-pointer" onClick={() => setViewerOpen(true)}>
            <NextImage
              src={mediaUrl}
              alt="Photo"
              width={400}
              height={300}
              className="object-contain rounded-lg w-[400px] h-[300px] bg-muted"
              unoptimized
            />
          </div>

          {viewerOpen ? (
            <MediaViewer
              filename={photoFilename}
              objectUrl={mediaUrl}
              onClose={() => setViewerOpen(false)}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={mediaUrl}
                alt="Photo"
                className="max-h-full max-w-full rounded-lg object-contain"
              />
            </MediaViewer>
          ) : null}
        </>
      );
    }

    // Show placeholder - click to load (blurred placeholder)
    return (
      <div
        className="relative w-[400px] h-[300px] cursor-pointer rounded-lg overflow-hidden bg-muted"
        onClick={loadMedia}
      >
        <NextImage
          src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 300'%3E%3Crect width='400' height='300' fill='%23e5e7eb'/%3E%3Cpath d='M160 100l40 40 40-40 40 40v60H120v-60l40-40z' fill='%23d1d5db'/%3E%3C/svg%3E"
          alt="Click to load"
          width={400}
          height={300}
          className="object-contain blur-sm w-[400px] h-[300px]"
          unoptimized
        />
        <div className="absolute inset-0 flex items-center justify-center bg-black/20 hover:bg-black/30 transition-colors">
          <div className="flex flex-col items-center gap-2 text-white">
            <Image className="h-8 w-8" />
            <p className="text-xs font-medium">Click to view</p>
          </div>
        </div>
      </div>
    );
  }

  // Video
  if (message.mediaType === "video") {
    // Show loading state
    if (isLoadingMedia) {
      return (
        <div className="w-[400px] h-[300px] bg-muted rounded-lg flex items-center justify-center">
          <Spinner className="h-8 w-8 text-muted-foreground" />
        </div>
      );
    }

    // Show error state
    if (mediaError) {
      return (
        <div className="w-[400px] h-[300px] bg-muted rounded-lg flex flex-col items-center justify-center gap-2">
          <Video className="h-8 w-8 text-muted-foreground" />
          <p className="text-xs text-muted-foreground">Failed to load</p>
          <Button size="sm" variant="outline" onClick={loadMedia}>
            Retry
          </Button>
        </div>
      );
    }

    // Show loaded video
    if (mediaUrl) {
      return <ChatVideoPlayer src={mediaUrl} />;
    }

    // Show placeholder - click to load (blurred placeholder)
    return (
      <div
        className="relative w-[400px] h-[300px] cursor-pointer rounded-lg overflow-hidden bg-muted"
        onClick={loadMedia}
      >
        <NextImage
          src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 400 300'%3E%3Crect width='400' height='300' fill='%23e5e7eb'/%3E%3Cpolygon points='160,120 160,180 220,150' fill='%23d1d5db'/%3E%3C/svg%3E"
          alt="Click to load"
          width={400}
          height={300}
          className="object-contain blur-sm w-[400px] h-[300px]"
          unoptimized
        />
        <div className="absolute inset-0 flex items-center justify-center bg-black/20 hover:bg-black/30 transition-colors">
          <div className="flex flex-col items-center gap-2 text-white">
            <Video className="h-8 w-8" />
            <p className="text-xs font-medium">Click to play</p>
          </div>
        </div>
      </div>
    );
  }

  // Audio/Voice
  if (message.mediaType === "audio" || message.mediaType === "voice") {
    // Show loading state
    if (isLoadingMedia) {
      return (
        <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg min-w-[280px]">
          <Mic className="h-5 w-5 text-muted-foreground animate-pulse" />
          <span className="text-sm text-muted-foreground">Loading audio...</span>
        </div>
      );
    }

    // Show error state
    if (mediaError) {
      return (
        <div className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg min-w-[280px]">
          <Mic className="h-5 w-5 text-muted-foreground" />
          <span className="text-sm text-muted-foreground">Failed to load audio</span>
          <Button size="sm" variant="outline" onClick={loadMedia}>
            Retry
          </Button>
        </div>
      );
    }

    // Show loaded audio player
    if (mediaUrl) {
      return <CustomAudioPlayer url={mediaUrl} isVoice={message.mediaType === "voice"} />;
    }

    // Show placeholder - click to load
    return (
      <div
        className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg min-w-[280px] cursor-pointer hover:bg-muted/70 transition-colors"
        onClick={loadMedia}
      >
        <Mic className="h-5 w-5 text-muted-foreground" />
        <span className="text-sm text-muted-foreground">
          Click to play {message.mediaType === "voice" ? "voice message" : "audio"}
        </span>
      </div>
    );
  }

  // Document or other media types
  // Check if already cached/downloaded
  const cachedUrl = mediaUrls.get(Number(message.id));
  const isCached = !!cachedUrl;
  const isPdf = cachedUrl?.toLowerCase().includes(".pdf");

  return (
    <div
      className={cn(
        "flex items-center gap-3 p-3 border rounded-lg min-w-[250px] max-w-sm",
        isCached && "border-green-500/50 bg-green-500/5",
      )}
    >
      <div className={cn("p-2 rounded", isPdf ? "bg-red-500/10" : "bg-muted")}>
        {isPdf ? <FileIcon className="h-4 w-4 text-red-500" /> : <FileText className="h-4 w-4" />}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">
          {isPdf ? "PDF Document" : message.mediaType === "document" ? "Document" : "Media file"}
        </p>
        <p className="text-xs opacity-70">
          {isCached ? (isPdf ? "Click eye to preview" : "Downloaded") : "Click to download"}
        </p>
      </div>
      <div className="flex items-center gap-1">
        {/* Show eye button for cached PDFs */}
        {isCached && isPdf ? (
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8 shrink-0 text-blue-500 hover:text-blue-600 hover:bg-blue-500/10"
            onClick={(e) => {
              e.stopPropagation();
              onPreviewPdf(cachedUrl);
            }}
            title="Preview PDF"
          >
            <Eye className="h-4 w-4" />
          </Button>
        ) : (
          /* Download/Open button - only show when not a cached PDF */
          <Button
            variant="ghost"
            size="icon"
            className={cn(
              "h-8 w-8 shrink-0",
              isCached && "text-green-500 hover:text-green-600 hover:bg-green-500/10",
            )}
            onClick={async (e) => {
              e.stopPropagation();
              setIsDownloading(true);
              try {
                await onDownloadMedia(Number(message.id), true);
              } finally {
                setIsDownloading(false);
              }
            }}
            disabled={isDownloading}
            title={isCached ? "Open file" : "Download"}
          >
            {isDownloading ? (
              <Spinner className="h-4 w-4" />
            ) : isCached ? (
              <Check className="h-4 w-4" />
            ) : (
              <Download className="h-4 w-4" />
            )}
          </Button>
        )}
      </div>
    </div>
  );
}
