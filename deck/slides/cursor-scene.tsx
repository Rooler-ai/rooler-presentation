"use client";
/**
 * The cursor scene (the driver-score slide's style): title and steps on the
 * left, the whole page in the browser mockup on the right, and the Figma cursor
 * walking through real captured states. Each beat is a frame:
 *   - `to`   where the cursor goes (page px of a 1600-wide capture)
 *   - `img`  the state shown once it gets there
 *   - `click` true: hover → press → the new state; false: the state shows on arrival (a hover)
 */
import { useEffect, useState, type ReactNode } from "react";
import type { SlideDef } from "@/deck/engine/types";
import { DeckCursor, type CursorState } from "@/deck/ui/cursor";
import { Browser, Marks, type Sec } from "./kit";

export type Frame = {
  img: string; to: { x: number; y: number }; click?: boolean; step: string;
  /** Drawn over the capture in its page px (1600 wide) — e.g. a panel the click opens. */
  overlay?: ReactNode;
  /** Zoom into a region of the capture (page px): left/top and the width shown. */
  crop?: { x: number; y: number; w: number };
  /** After the state shows, the camera eases in on this region (page px). */
  zoom?: { x: number; y: number; w: number };
  /** More states that play on their own after this one, on a loop (one beat, an animated sequence). */
  seq?: Sub[];
};
type Sub = { img: string; to: { x: number; y: number }; click?: boolean; zoom?: { x: number; y: number; w: number }; overlay?: ReactNode };
type Cfg = { id: string; sec: Sec; eyebrow: string; color: string; title: string; frames: Frame[]; notes: string[] };

const SCALE = 1164 / 1600;
const TRAVEL = 650;
const SEQ_MS = 3600;

function Scene({ c, beat }: { c: Cfg; beat: number }) {
  const [img, setImg] = useState(c.frames[Math.min(beat, c.frames.length - 1)]!.img);
  const [state, setState] = useState<CursorState>("move");
  const [zoomed, setZoomed] = useState(false);
  const [si, setSi] = useState(0); // which state of the beat's sequence
  const fr = c.frames[Math.min(beat, c.frames.length - 1)]!;
  const subs: Sub[] = [fr, ...(fr.seq ?? [])];
  const f = subs[si % subs.length]!;

  // play one state: travel → (press) → show → zoom
  useEffect(() => {
    setZoomed(false);
    if (beat === 0 && si === 0) { setImg(fr.img); setState("move"); return; }
    setState("move");
    const zoomAt = (f.click ? TRAVEL + 280 : TRAVEL) + 450;
    const t = f.click
      ? [
          setTimeout(() => setState("hover"), TRAVEL),
          setTimeout(() => setState("press"), TRAVEL + 160),
          setTimeout(() => { setImg(f.img); setState("hover"); }, TRAVEL + 280),
        ]
      : [setTimeout(() => { setImg(f.img); setState("hover"); }, TRAVEL)];
    if (f.zoom) t.push(setTimeout(() => setZoomed(true), zoomAt));
    return () => t.forEach(clearTimeout);
  }, [beat, si, f, fr.img]);

  // a sequence advances on its own; a new beat starts it over
  useEffect(() => {
    setSi(0);
    if (!fr.seq?.length) return;
    const id = setInterval(() => setSi((n) => n + 1), SEQ_MS);
    return () => clearInterval(id);
  }, [beat, fr.seq?.length]);

  // the panel a click opened stays until the next state's click lands
  const [ov, setOv] = useState<ReactNode>(null);
  useEffect(() => {
    if (!f.overlay) { setOv(null); return; }
    const t = setTimeout(() => setOv(f.overlay), f.click ? TRAVEL + 280 : TRAVEL);
    return () => clearTimeout(t);
  }, [f]);

  const imgs = [...new Set(c.frames.flatMap((x) => [x.img, ...(x.seq ?? []).map((q) => q.img)]))];

  const z = f.zoom ? 1600 / f.zoom.w : 1;
  const zoomStyle = zoomed && f.zoom
    ? { transform: `translate(${-f.zoom.x * SCALE * z}px, ${-f.zoom.y * SCALE * z}px) scale(${z})` }
    : { transform: "none" };

  return (
    <section className="slide on">
      <Marks />
      <div className="score-head">
        <div className="eyebrow"><i className="dash" style={{ background: c.color }} />{c.eyebrow}</div>
        <h2 className="display">{c.title}</h2>
        <div className="steps">
          {c.frames.map((s, i) => <div key={s.step} className={i === beat ? "on" : ""}>{s.step}</div>)}
        </div>
      </div>
      <div className="score-window">
        <Browser width={1164} height={836 - 46}>
          <div className="view">
          <div className={`cs-zoom${zoomed ? " in" : ""}`} style={zoomStyle}>
            {imgs.map((src) => {
              const owner = c.frames.find((x) => x.img === src);
              const k = owner?.crop ? 1164 / owner.crop.w : SCALE;
              const st = owner?.crop ? { position: "absolute" as const, maxWidth: "none", width: 1600 * k, left: -owner.crop.x * k, top: -owner.crop.y * k } : {};
              return <img key={src} src={src} alt="" style={{ ...st, display: src === img ? "block" : "none" }} />;
            })}
            {ov && img === f.img && (
              <div className="cs-overlay" style={{ transform: `scale(${SCALE})` }}>{ov}</div>
            )}
            <DeckCursor
              x={fr.crop ? (f.to.x - fr.crop.x) * (1164 / fr.crop.w) : f.to.x * SCALE}
              y={fr.crop ? (f.to.y - fr.crop.y) * (1164 / fr.crop.w) : f.to.y * SCALE}
              state={state} moveMs={TRAVEL} />
          </div>
          </div>
        </Browser>
      </div>
    </section>
  );
}

export const cursorScene = (c: Cfg): SlideDef => ({
  id: c.id, section: c.sec, title: c.title, beats: c.frames.length, notes: c.notes,
  render: ({ beat }) => <Scene c={c} beat={beat} />,
});
