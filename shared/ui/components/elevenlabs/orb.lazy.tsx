"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";

import { cn } from "@/shared/lib/cn";
import { LazyBoundary } from "@/shared/ui/error-boundary";

const OrbChunk = dynamic(() => import("./orb").then((mod) => mod.Orb), {
  ssr: false,
  loading: () => <div className="size-full rounded-full bg-primary/5" />,
});

/**
 * Lazy `Orb` — keeps three.js out of every bundle until a voice session actually
 * shows one. The placeholder is a faint primary disc of the orb's own size, so
 * nothing shifts when the canvas arrives; a chunk that fails to load is reported
 * and marked in that box.
 */
export function Orb({ className, ...props }: ComponentProps<typeof OrbChunk>) {
  return (
    <div className={cn("relative", className)}>
      <LazyBoundary name="elevenlabs-orb" className="size-full">
        <OrbChunk {...props} className="relative size-full" />
      </LazyBoundary>
    </div>
  );
}

export type { AgentState } from "./orb";
