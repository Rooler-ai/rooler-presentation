"use client";
/**
 * "AI is reading this document": a document image with a blue scan line sweeping
 * top to bottom (≈1.6 s), a soft blurred glow trailing behind it and a light-blue
 * tint over what's already been read, fading upward. CSS only (kit.css, .dscan).
 * `running` starts it (remount or toggle to replay); `loop` keeps sweeping;
 * `passes` is the count when not looping. Sizes in slide px.
 */
import type { CSSProperties } from "react";

type Props = {
  src: string; width: number; height: number; alt?: string;
  running?: boolean; loop?: boolean; passes?: number; duration?: number; delay?: number;
};

export function DocScan({ src, width, height, alt = "", running = true, loop = false, passes = 1, duration = 1600, delay = 0 }: Props) {
  const st = {
    width, height,
    "--dscan-t": `${duration}ms`, "--dscan-d": `${delay}ms`, "--dscan-n": loop ? "infinite" : String(passes),
  } as CSSProperties;
  return (
    <div className={`dscan${running ? " on" : ""}`} style={st}>
      <img src={src} alt={alt} />
      <div className="dscan-sweep"><i className="dscan-tint" /><i className="dscan-glow" /><i className="dscan-line" /></div>
    </div>
  );
}
