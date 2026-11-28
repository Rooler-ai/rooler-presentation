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

/** `padTop`: a web page with no status bar of its own — push it below the Dynamic Island (px of the 882-high screen). */
export function FigmaPhone({ screen, width, alt = "", padTop }: { screen: string; width: number; alt?: string; padTop?: number }) {
  const box = { left: pct(21.69, FW), top: pct(19.52, FH), width: pct(407.73, FW), height: pct(882.37, FH) };
  return (
    <div className="fphone" style={{ width, aspectRatio: `${FW} / ${FH}` }}>
      <img className="fphone-frame" src={PHONE_FRAME} alt="" />
      {padTop ? (
        <div className="fphone-screen fphone-page" style={{ position: "absolute", ...box }}>
          <img src={screen} alt={alt} style={{ position: "absolute", left: 0, top: `${(padTop / 882.37) * 100}%`, width: "100%", height: "auto" }} />
        </div>
      ) : (
        <img className="fphone-screen" src={screen} alt={alt} style={box} />
      )}
      <i className="fphone-island" style={{ left: pct(162, FW), top: pct(31, FH), width: pct(128, FW), height: pct(37, FH) }} />
    </div>
  );
}
