import React, { useEffect, useState } from "react";
import NextImage from "next/image";
import { Image, Video, Mic, FileText, Download } from "lucide-react";

import { logger } from "@/shared/lib";
import { Button } from "@/shared/ui/components/button";
import { Spinner } from "@/shared/ui/components/spinner";
import type { MessageInfo as TelegramApiMessage } from "@/shared/api/generated/models";

import { ChatVideoPlayer } from "./chat-video-player.lazy";
import { MediaViewer } from "./media-viewer";
import { CustomAudioPlayer } from "./custom-audio-player";

type MediaDisplayProps = {
  message: TelegramApiMessage;
  mediaUrls: Map<number, string>;
  handleDownloadMedia: (
    messageId: number,
    openInNewTab?: boolean,
  ) => Promise<string | null | undefined>;
};

export function MediaDisplay({ message, mediaUrls, handleDownloadMedia }: MediaDisplayProps) {
  const [mediaUrl, setMediaUrl] = useState<string | null>(
    mediaUrls.get(message.message_id) || null,
  );
  const [isLoadingMedia, setIsLoadingMedia] = useState(false);
  const [mediaError, setMediaError] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [viewerOpen, setViewerOpen] = useState(false);

  // Sync with parent Map when entries update (Map identity is stable).
  useEffect(() => {
    const cachedUrl = mediaUrls.get(message.message_id);
    if (cachedUrl && cachedUrl !== mediaUrl) {
      setMediaUrl(cachedUrl);
    }
  }, [mediaUrls, message.message_id, mediaUrl]);

  const loadMedia = async () => {
    if (mediaUrl || isLoadingMedia) return; // Don't load if already loaded or loading

    setIsLoadingMedia(true);
    setMediaError(false);

    try {
      const url = await handleDownloadMedia(message.message_id, false);
      if (url) {
        setMediaUrl(url);
      }
    } catch (err) {
      // `handleDownloadMedia` toasts its own HTTP failures; anything reaching here is local.
      logger.captureException(err, { source: "chat/media-display", messageId: message.message_id });
      setMediaError(true);
    } finally {
      setIsLoadingMedia(false);
    }
  };

  // Photo/Image
  if (message.media_type === "photo") {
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
              chat panel opens a photo in. */}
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
              filename={`photo-${message.message_id}.jpg`}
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
  if (message.media_type === "video") {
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
  if (message.media_type === "audio" || message.media_type === "voice") {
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
      return <CustomAudioPlayer url={mediaUrl} isVoice={message.media_type === "voice"} />;
    }

    // Show placeholder - click to load
    return (
      <div
        className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg min-w-[280px] cursor-pointer hover:bg-muted/70 transition-colors"
        onClick={loadMedia}
      >
        <Mic className="h-5 w-5 text-muted-foreground" />
        <span className="text-sm text-muted-foreground">
          Click to play {message.media_type === "voice" ? "voice message" : "audio"}
        </span>
      </div>
    );
  }

  // Document or other media types
  return (
    <div className="flex items-center gap-3 p-3 border rounded-lg min-w-[250px] max-w-sm">
      <div className="p-2 bg-muted rounded">
        <FileText className="h-4 w-4" />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">
          {message.media_type === "document" ? "Document" : "Media file"}
        </p>
        <p className="text-xs opacity-70">Click to download</p>
      </div>
      <Button
        variant="ghost"
        size="icon"
        className="h-8 w-8 shrink-0"
        onClick={async (e) => {
          e.stopPropagation();
          setIsDownloading(true);
          try {
            await handleDownloadMedia(message.message_id, true);
          } finally {
            setIsDownloading(false);
          }
        }}
        disabled={isDownloading}
      >
        {isDownloading ? <Spinner className="h-4 w-4" /> : <Download className="h-4 w-4" />}
      </Button>
    </div>
  );
}
