"use client";
/**
 * A value hint for the room: a few handwritten lines in the free space under a slide's
 * steps — the first line the claim, the rest the why. Built from Scribble, writing on
 * line after line. Positioned in slide px (1920×1080).
 */
import { Scribble } from "./scribble";

export function Hint({ x = 96, y, lines, delay = 1200, size = 38, arrow }: {
  x?: number; y: number; lines: string[]; delay?: number; size?: number;
  /** an arrow off the first line, toward the screen */
  arrow?: { dx: number; dy: number; rotate?: number; flip?: boolean; shape?: "curl" | "swoop" | "nudge" };
}) {
  const sub = Math.round(size * 0.74);
  return (
    <>
      {lines.map((t, i) => (
        <Scribble key={t} x={x + (i ? 6 : 0)} y={y + (i ? size + 14 + (i - 1) * (sub + 12) : 0)} size={i ? sub : size}
          color={i ? "#4B5563" : "#1F2937"} text={t} delay={delay + i * 900}
          arrow={i === 0 && arrow ? arrow.shape ?? "nudge" : "none"} arrowAt={arrow ? { dx: arrow.dx, dy: arrow.dy } : undefined}
          rotate={arrow?.rotate} flip={arrow?.flip} />
      ))}
    </>
  );
}
