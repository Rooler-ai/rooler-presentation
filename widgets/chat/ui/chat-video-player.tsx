"use client";

import {
  VideoPlayer,
  VideoPlayerContent,
  VideoPlayerControlBar,
  VideoPlayerPlayButton,
  VideoPlayerTimeRange,
  VideoPlayerTimeDisplay,
  VideoPlayerMuteButton,
} from "@/shared/ui/kibo-ui/video-player";

type ChatVideoPlayerProps = {
  src: string;
};

/** Inline player for chat video messages (shared by both media displays). */
export function ChatVideoPlayer({ src }: ChatVideoPlayerProps) {
  return (
    <div className="w-[400px] h-[300px] rounded-lg overflow-hidden bg-muted">
      <VideoPlayer className="w-full h-full">
        <VideoPlayerContent
          slot="media"
          src={src}
          preload="metadata"
          className="w-full h-full object-contain"
        />
        <VideoPlayerControlBar>
          <VideoPlayerPlayButton />
          <VideoPlayerTimeRange />
          <VideoPlayerTimeDisplay showDuration />
          <VideoPlayerMuteButton />
        </VideoPlayerControlBar>
      </VideoPlayer>
    </div>
  );
}
