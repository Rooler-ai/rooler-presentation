"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { FastForward, Pause, Play, Rewind } from "lucide-react";

import { IconDownload01 } from "@/shared/ui/icons";
import { Slider } from "@/shared/ui/components/slider";
import { Spinner } from "@/shared/ui/components/spinner";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/shared/ui/components/tooltip";
import { logger } from "@/shared/lib";
import { cn } from "@/shared/lib/cn";

const SPEEDS = [1, 1.25, 1.5, 2] as const;
const SKIP_SECONDS = 15;

export interface RecordingPlayerProps {
  isLoading: boolean;
  url?: string;
  contentType?: string | null;
  storage?: string;
  errored: boolean;
}

/**
 * Audio player for voice-call recordings (Figma 3412:79059: transport on the
 * left, a 10px progress bar, then the speed and download chips). Uses a hidden native
 * <audio> as the transport and drives play/seek/speed from a tiny UI shell.
 * Presigned URLs are single-use across CDNs — we `preload="metadata"` so
 * duration shows up without pulling the full clip.
 */
export function RecordingPlayer({
  isLoading,
  url,
  contentType,
  storage,
  errored,
}: RecordingPlayerProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [speedIdx, setSpeedIdx] = useState(0);

  useEffect(() => {
    // Reset transport state when the source URL swaps (e.g., presign refetch).
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
  }, [url]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.playbackRate = SPEEDS[speedIdx] ?? 1;
  }, [speedIdx, url]);

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-sm text-label-secondary">
        <Spinner /> Fetching audio…
      </div>
    );
  }
  if (errored || !url) {
    return (
      <p className="text-sm text-label-secondary">
        Recording not yet available. Try refreshing in a moment.
      </p>
    );
  }

  const seek = (delta: number) => {
    const el = audioRef.current;
    if (!el || !isFinite(el.duration)) return;
    el.currentTime = Math.min(el.duration, Math.max(0, el.currentTime + delta));
  };
  const togglePlay = async () => {
    const el = audioRef.current;
    if (!el) return;
    if (el.paused) {
      try {
        // Rapid play → pause races the pending play() promise; the browser
        // reports that as AbortError. Swallow it — it's our own cancellation,
        // not a real failure.
        await el.play();
        setIsPlaying(true);
      } catch (err) {
        if ((err as DOMException)?.name === "AbortError") return;
        // Anything else (unsupported codec, expired presign) was an anonymous
        // unhandled rejection before; the transport just stays paused.
        logger.captureException(err, { source: "recording-player/play", contentType, storage });
        setIsPlaying(false);
      }
    } else {
      el.pause();
      setIsPlaying(false);
    }
  };
  const onScrub = (value: number[]) => {
    const el = audioRef.current;
    if (!el || value[0] == null) return;
    el.currentTime = value[0];
    setCurrentTime(value[0]);
  };
  const cycleSpeed = () => setSpeedIdx((i) => (i + 1) % SPEEDS.length);

  const speed = SPEEDS[speedIdx] ?? 1;

  return (
    <div
      className="flex items-center gap-3 rounded-xl border border-line bg-surface p-3"
      title={storage === "s3" ? "Rooler S3 (presigned)" : "Provider hosted"}
    >
      <audio
        ref={audioRef}
        src={url}
        preload="metadata"
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
        onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onEnded={() => setIsPlaying(false)}
        onError={() => setIsPlaying(false)}
        className="hidden"
      >
        {contentType ? <source src={url} type={contentType} /> : null}
      </audio>

      <div className="flex items-center gap-2">
        <TransportButton
          label={`Rewind ${SKIP_SECONDS} seconds`}
          onClick={() => seek(-SKIP_SECONDS)}
        >
          <Rewind className="size-5" />
        </TransportButton>
        <button
          type="button"
          onClick={togglePlay}
          aria-label={isPlaying ? "Pause" : "Play"}
          className="flex size-9 items-center justify-center rounded-full bg-primary text-primary-foreground transition-opacity hover:opacity-90"
        >
          {isPlaying ? <Pause className="size-5" /> : <Play className="size-5" />}
        </button>
        <TransportButton
          label={`Forward ${SKIP_SECONDS} seconds`}
          onClick={() => seek(SKIP_SECONDS)}
        >
          <FastForward className="size-5" />
        </TransportButton>
      </div>

      <div className="flex min-w-px flex-1 items-center gap-2">
        <Slider
          min={0}
          max={duration || 100}
          step={0.1}
          value={[Math.min(currentTime, duration || 0)]}
          onValueChange={onScrub}
          className="flex-1 [&>span:first-child]:h-2.5 [&>span:first-child]:rounded-xl [&>span:first-child]:bg-surface-tertiary [&_[role=slider]]:size-3 [&_[role=slider]]:border-primary [&_[role=slider]]:bg-primary"
          disabled={!isFinite(duration) || duration === 0}
          aria-label="Seek"
        />
        <span className="shrink-0 text-sm/[22px] font-medium tabular-nums text-label">
          {fmt(currentTime)} / {fmt(duration)}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              type="button"
              onClick={cycleSpeed}
              aria-label="Playback speed"
              className={cn(chipClass, "tabular-nums")}
            >
              {speed}x
            </button>
          </TooltipTrigger>
          <TooltipContent>Playback speed</TooltipContent>
        </Tooltip>
        <Tooltip>
          <TooltipTrigger asChild>
            <a
              href={url}
              download
              target="_blank"
              rel="noreferrer"
              aria-label="Download recording"
              className={chipClass}
            >
              <IconDownload01 className="size-4" />
            </a>
          </TooltipTrigger>
          <TooltipContent>Download</TooltipContent>
        </Tooltip>
      </div>
    </div>
  );
}

const chipClass =
  "inline-flex h-9 items-center justify-center rounded-[10px] border border-line bg-surface-card px-3 text-sm font-medium text-label hover:bg-surface-tertiary";

function TransportButton({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="text-label-secondary hover:text-label"
    >
      {children}
    </button>
  );
}

function fmt(seconds: number) {
  if (!isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}
