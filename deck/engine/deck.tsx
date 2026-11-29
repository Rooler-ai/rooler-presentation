"use client";
/**
 * The deck: a 1920×1080 stage scaled to the window, driven by a clicker.
 *   → / ↓ / PageDown               next beat, then next slide
 *   ← / ↑ / PageUp                 back
 *   Space                          freeze / resume every animation on the stage
 *   tap / click                    left third: back · elsewhere: next
 *   Home / End                     first / last slide
 *   F  fullscreen     N  presenter notes
 * Changes are instant — no transitions. Every image the deck uses is
 * preloaded on open, so nothing loads on stage.
 * The position lives in the hash (#slide.beat) so a reload stays put.
 */
import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { isPaused, setPaused } from "./pause";
import type { SlideDef } from "./types";

const W = 1920;
const H = 1080;

const parseHash = (count: number): [number, number] => {
  const m = /^#(\d+)(?:\.(\d+))?$/.exec(window.location.hash);
  if (!m) return [0, 0];
  return [Math.min(Math.max(+m[1]! - 1, 0), count - 1), +(m[2] ?? 0)];
};

function useStageScale() {
  const [scale, setScale] = useState(1);
  useLayoutEffect(() => {
    const fit = () => setScale(Math.min(window.innerWidth / W, window.innerHeight / H));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);
  return scale;
}

export function Deck({ slides, preload = [] }: { slides: SlideDef[]; preload?: string[] }) {
  // Rendered client-only (see app/deck/page.tsx), so the hash is readable here.
  const [[index, beat], setPos] = useState<[number, number]>(() => parseHash(slides.length));
  const [notes, setNotes] = useState(false);
  const scale = useStageScale();

  useEffect(() => {
    history.replaceState(null, "", `#${index + 1}${beat ? `.${beat}` : ""}`);
    setPaused(false); // a new beat or slide always plays
  }, [index, beat]);

  // Decode every image up front, so the first time one shows it's already in memory.
  useEffect(() => {
    const keep = preload.map((src) => {
      const im = new Image();
      im.src = src;
      im.decode().catch(() => {});
      return im;
    });
    return () => void keep.length;
  }, [preload]);

  const next = useCallback(() => {
    setPos(([i, b]) => {
      if (b < slides[i]!.beats - 1) return [i, b + 1];
      return i < slides.length - 1 ? [i + 1, 0] : [i, b];
    });
  }, [slides]);

  const prev = useCallback(() => {
    setPos(([i, b]) => {
      if (b > 0) return [i, b - 1];
      return i > 0 ? [i - 1, slides[i - 1]!.beats - 1] : [i, b];
    });
  }, [slides]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === " ") { e.preventDefault(); setPaused(!isPaused()); }
      else if (["ArrowRight", "ArrowDown", "PageDown"].includes(e.key)) { e.preventDefault(); next(); }
      else if (["ArrowLeft", "ArrowUp", "PageUp"].includes(e.key)) { e.preventDefault(); prev(); }
      else if (e.key === "Home") setPos([0, 0]);
      else if (e.key === "End") setPos([slides.length - 1, 0]);
      else if (e.key === "f" || e.key === "F") {
        if (document.fullscreenElement) void document.exitFullscreen();
        else void document.documentElement.requestFullscreen();
      } else if (e.key === "n" || e.key === "N") setNotes((v) => !v);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev, slides.length]);

  const current = slides[index]!;

  return (
    <div
      className="fixed inset-0 overflow-hidden"
      style={{ background: "#0b0c0f", touchAction: "manipulation" }}
      // tap or click: the left third goes back, anywhere else goes forward (phones have no arrow keys)
      onClick={(e) => { if (e.clientX < window.innerWidth / 3) prev(); else next(); }}
    >
      <div
        id="stage"
        style={{ left: "50%", top: "50%", transform: `translate(-50%, -50%) scale(${scale})`, transformOrigin: "center" }}
      >
        {current.render({ beat, active: true })}
        {index > 0 && (
          <div id="hud">
            <img className="brand" src="/ref/logos/rooler_black.svg" alt="" />
            <span style={{ flex: 1 }} />
            <span className="count">
              {String(index + 1).padStart(2, "0")} / {String(slides.length).padStart(2, "0")}
            </span>
          </div>
        )}
      </div>

      {/* Everything the slides show, loaded up front. */}
      <div aria-hidden style={{ position: "absolute", width: 0, height: 0, overflow: "hidden" }}>
        {preload.map((src) => (
          <img key={src} src={src} alt="" />
        ))}
      </div>

      {notes && (
        <div
          style={{ position: "fixed", right: 16, bottom: 16, maxWidth: 440, borderRadius: 12, background: "rgba(0,0,0,.82)", padding: 16, fontSize: 14, color: "#fff" }}
          onClick={(e) => e.stopPropagation()}
        >
          <div style={{ marginBottom: 4, fontSize: 12, opacity: 0.6 }}>
            {index + 1}/{slides.length} · {current.title} · beat {beat + 1}/{current.beats}
          </div>
          <div>{current.notes?.[beat] ?? current.notes?.[0] ?? "—"}</div>
        </div>
      )}
    </div>
  );
}
