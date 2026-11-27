"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";

import { LazyBoundary } from "@/shared/ui/error-boundary";

const ChatVideoPlayerChunk = dynamic(
  () => import("./chat-video-player").then((mod) => mod.ChatVideoPlayer),
  {
    ssr: false,
    loading: () => <div className="w-[400px] h-[300px] rounded-lg overflow-hidden bg-muted" />,
  },
);

/**
 * Lazy `ChatVideoPlayer` — keeps the media-chrome bundle out of the chat
 * chunk; it downloads only when a video message actually renders a player.
 * The loading fallback matches the player container's exact footprint
 * (w-[400px] h-[300px] rounded bg-muted) so layout does not shift; a chunk
 * that fails to load (deploy skew) is reported and marked in that box (F065).
 */
export function ChatVideoPlayer(props: ComponentProps<typeof ChatVideoPlayerChunk>) {
  return (
    <LazyBoundary name="chat-video-player" className="w-[400px] h-[300px]">
      <ChatVideoPlayerChunk {...props} />
    </LazyBoundary>
  );
}
