"use client";
/**
 * The iPhone frame from the Rooler-AI Figma (instance 7751:97292) with a real
 * screen placed in its opening. Geometry from Figma: frame 451.48×920.69, the
 * screen 407.73×882.37 at (21.69, 19.52), the Dynamic Island 128×37 at (162, 31).
 */
export const PHONE_FRAME = "/figma/iphone-frame.png";

const pct = (v: number, of: number) => `${(v / of) * 100}%`;
const FW = 451.48;
const FH = 920.69;

export function FigmaPhone({ screen, width, alt = "" }: { screen: string; width: number; alt?: string }) {
  return (
    <div className="fphone" style={{ width, aspectRatio: `${FW} / ${FH}` }}>
      <img className="fphone-frame" src={PHONE_FRAME} alt="" />
      <img
        className="fphone-screen"
        src={screen}
        alt={alt}
        style={{ left: pct(21.69, FW), top: pct(19.52, FH), width: pct(407.73, FW), height: pct(882.37, FH) }}
      />
      <i className="fphone-island" style={{ left: pct(162, FW), top: pct(31, FH), width: pct(128, FW), height: pct(37, FH) }} />
    </div>
  );
}
