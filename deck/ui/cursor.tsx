"use client";
/**
 * The deck cursor, from the Rooler-AI Figma (Animated cursor + Frost set):
 * it travels as the animated arrow (its sparkle twinkles), becomes the Frost
 * hand over what it is about to click, and shows the press state on click.
 * `x`/`y` is the point being clicked; each state's hotspot is aligned to it.
 */
export type CursorState = "move" | "hover" | "press";

type Art = { src: string; w: number; h: number; hx: number; hy: number };
// Natural SVG size and hotspot (arrow tip / fingertip) in SVG px.
const ARROW: Art = { src: "/cursors/animated-arrow.svg", w: 455, h: 664, hx: 78, hy: 158 };
const SPARKLE: Art = { src: "/cursors/animated-sparkle.svg", w: 455, h: 664, hx: 78, hy: 158 };
const HOVER: Art = { src: "/cursors/frost-hover.svg", w: 105, h: 153, hx: 55, hy: 40 };
const PRESS: Art = { src: "/cursors/frost-press.svg", w: 106, h: 136, hx: 47, hy: 38 };

/** Every cursor image — preload with the deck. */
export const CURSOR_ASSETS = [ARROW.src, SPARKLE.src, HOVER.src, PRESS.src];

type Props = { x: number; y: number; state?: CursorState; height?: number; moveMs?: number };

export function DeckCursor({ x, y, state = "move", height = 92, moveMs = 650 }: Props) {
  const layer = (art: Art, h: number, extra?: string) => {
    const k = h / art.h;
    return (
      <img
        src={art.src}
        alt=""
        className={extra}
        style={{ position: "absolute", left: -art.hx * k, top: -art.hy * k, width: art.w * k, height: art.h * k, maxWidth: "none" }}
      />
    );
  };
  return (
    <div
      aria-hidden
      className="deck-cursor"
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        zIndex: 40,
        pointerEvents: "none",
        transform: `translate(${x}px, ${y}px)`,
        transition: `transform ${moveMs}ms cubic-bezier(.3,.7,.2,1)`,
      }}
    >
      {state === "move" && (
        <>
          {layer(ARROW, height * 1.55)}
          {layer(SPARKLE, height * 1.55, "deck-cursor-sparkle")}
        </>
      )}
      {state === "hover" && layer(HOVER, height)}
      {state === "press" && layer(PRESS, height * 0.89)}
    </div>
  );
}
