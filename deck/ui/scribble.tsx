"use client";
/**
 * A handwritten note with a hand-drawn arrow — the "also done for you" kind of
 * clue. The text writes on, then the arrow draws itself toward what it points at.
 * Positioned in slide px (1920×1080). `arrow` is one of the shapes below, drawn
 * from the end of the text; `flip` mirrors it, `rotate` turns it.
 */
import type { CSSProperties } from "react";

const ARROWS = {
  // a loop, then off to the right — the reference's curl
  curl: { w: 210, h: 90, d: "M6 14 C 30 70, 90 78, 112 52 C 128 32, 104 14, 92 30 C 78 50, 120 74, 196 60", head: "M178 46 L198 60 L176 72" },
  // a lazy swoop down-right
  swoop: { w: 190, h: 110, d: "M6 8 C 40 20, 70 60, 92 80 C 112 98, 150 104, 182 92", head: "M162 82 L184 92 L166 106" },
  // a short straight-ish nudge
  nudge: { w: 130, h: 40, d: "M4 22 C 40 14, 80 30, 122 20", head: "M106 8 L124 20 L106 32" },
} as const;

type Props = {
  x: number; y: number; text: string;
  arrow?: keyof typeof ARROWS | "none"; arrowAt?: { dx: number; dy: number };
  flip?: boolean; rotate?: number; delay?: number; size?: number; color?: string; show?: boolean;
};

export function Scribble({ x, y, text, arrow = "curl", arrowAt = { dx: 20, dy: 46 }, flip, rotate = 0, delay = 0, size = 46, color = "#1F2937", show = true }: Props) {
  const a = arrow === "none" ? null : ARROWS[arrow];
  const st = { "--d": `${delay}ms` } as CSSProperties;
  return (
    <div className={`scribble${show ? " on" : ""}`} style={{ left: x, top: y, color, ...st }}>
      <span className="scribble-text" style={{ fontSize: size }}>{text}</span>
      {a && <svg className="scribble-arrow" width={a.w} height={a.h} viewBox={`0 0 ${a.w} ${a.h}`}
        style={{ left: arrowAt.dx, top: arrowAt.dy, transform: `${flip ? "scaleX(-1) " : ""}rotate(${rotate}deg)` }}>
        <path d={a.d} pathLength={1} />
        <path d={a.head} pathLength={1} className="scribble-head" />
      </svg>}
    </div>
  );
}
