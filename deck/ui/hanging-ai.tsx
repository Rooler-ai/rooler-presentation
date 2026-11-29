"use client";
/**
 * The app's "hanging icons" MCP announcement visual (Rooler announcement card
 * "Connect Rooler to any chatbot"), rebuilt from docs/rebuild/hanging-ai-spec.md:
 * AI logos hanging from the top edge on thin lines, each line + bubble swaying
 * as one piece, a pulse running down every line, and the MCP logo as the
 * glowing hero. Built at the spec's own px (a 407 × 304 stage) and scaled as a
 * whole by `scale`. Styles: deck/ref/ai.css (.hai-*).
 */
import type { CSSProperties, ReactNode } from "react";
import { ClaudeLogo, GeminiLogo, OpenAILogo } from "@/deck/slides/ai-logos";

const MCP = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" fillRule="evenodd">
    <path d="M15.688 2.343a2.588 2.588 0 00-3.61 0l-9.626 9.44a.863.863 0 01-1.203 0 .823.823 0 010-1.18l9.626-9.44a4.313 4.313 0 016.016 0 4.116 4.116 0 011.204 3.54 4.3 4.3 0 013.609 1.18l.05.05a4.115 4.115 0 010 5.9l-8.706 8.537a.274.274 0 000 .393l1.788 1.754a.823.823 0 010 1.18.863.863 0 01-1.203 0l-1.788-1.753a1.92 1.92 0 010-2.754l8.706-8.538a2.47 2.47 0 000-3.54l-.05-.049a2.588 2.588 0 00-3.607-.003l-7.172 7.034-.002.002-.098.097a.863.863 0 01-1.204 0 .823.823 0 010-1.18l7.273-7.133a2.47 2.47 0 00-.003-3.537z" />
    <path d="M14.485 4.703a.823.823 0 000-1.18.863.863 0 00-1.204 0l-7.119 6.982a4.115 4.115 0 000 5.9 4.314 4.314 0 006.016 0l7.12-6.982a.823.823 0 000-1.18.863.863 0 00-1.204 0l-7.119 6.982a2.588 2.588 0 01-3.61 0 2.47 2.47 0 010-3.54l7.12-6.982z" />
  </svg>
);

const DeepSeekLogo = () => (
  <svg viewBox="0 0 24 24" fill="#4D6BFE">
    <path d="M23.748 4.482c-.254-.124-.364.113-.512.234-.051.039-.094.09-.137.136-.372.397-.806.657-1.373.626-.829-.046-1.537.214-2.163.848-.133-.782-.575-1.248-1.247-1.548-.352-.156-.708-.311-.955-.65-.172-.241-.219-.51-.305-.774-.055-.16-.11-.323-.293-.35-.2-.031-.278.136-.356.276-.313.572-.434 1.202-.422 1.84.027 1.436.633 2.58 1.838 3.393.137.093.172.187.129.323-.082.28-.18.552-.266.833-.055.179-.137.217-.329.14a5.526 5.526 0 01-1.736-1.18c-.857-.828-1.631-1.742-2.597-2.458a11.365 11.365 0 00-.689-.471c-.985-.957.13-1.743.388-1.836.27-.098.093-.432-.779-.428-.872.004-1.67.295-2.687.684a3.055 3.055 0 01-.465.137 9.597 9.597 0 00-2.883-.102c-1.885.21-3.39 1.102-4.497 2.623C.082 8.606-.231 10.684.152 12.85c.403 2.284 1.569 4.175 3.36 5.653 1.858 1.533 3.997 2.284 6.438 2.14 1.482-.085 3.133-.284 4.994-1.86.47.234.962.327 1.78.397.63.059 1.236-.03 1.705-.128.735-.156.684-.837.419-.961-2.155-1.004-1.682-.595-2.113-.926 1.096-1.296 2.746-2.642 3.392-7.003.05-.347.007-.565 0-.845-.004-.17.035-.237.23-.256a4.173 4.173 0 001.545-.475c1.396-.763 1.96-2.015 2.093-3.517.02-.23-.004-.467-.247-.588zM11.581 18c-2.089-1.642-3.102-2.183-3.52-2.16-.392.024-.321.471-.235.763.09.288.207.486.371.739.114.167.192.416-.113.603-.673.416-1.842-.14-1.897-.167-1.361-.802-2.5-1.86-3.301-3.307-.774-1.393-1.224-2.887-1.298-4.482-.02-.386.093-.522.477-.592a4.696 4.696 0 011.529-.039c2.132.312 3.946 1.265 5.468 2.774.868.86 1.525 1.887 2.202 2.891.72 1.066 1.494 2.082 2.48 2.914.348.292.625.514.891.677-.802.09-2.14.11-3.054-.614zm1-6.44a.306.306 0 01.415-.287.302.302 0 01.2.288.306.306 0 01-.31.307.303.303 0 01-.304-.308zm3.11 1.596c-.2.081-.399.151-.59.16a1.245 1.245 0 01-.798-.254c-.274-.23-.47-.358-.552-.758a1.73 1.73 0 01.016-.588c.07-.327-.008-.537-.239-.727-.187-.156-.426-.199-.688-.199a.559.559 0 01-.254-.078c-.11-.054-.2-.19-.114-.358.028-.054.16-.186.192-.21.356-.202.767-.136 1.146.016.352.144.618.408 1.001.782.391.451.462.576.685.914.176.265.336.537.445.848.067.195-.019.354-.25.452z" />
  </svg>
);

type Col = { x: number; line: number; size: number; icon: ReactNode; iconSize: number; sway: number; delay: number; hero?: boolean; key: string };
// x · line · bubble · icon · icon size · sway · delay — the spec's table
const COLS: Col[] = [
  { key: "claude", x: 87, line: 68, size: 64, icon: <ClaudeLogo />, iconSize: 30, sway: 6.2, delay: -1.2 },
  { key: "gemini", x: 154, line: 100, size: 48, icon: <GeminiLogo />, iconSize: 22, sway: 5.4, delay: -3.1 },
  { key: "mcp", x: 210, line: 168, size: 96, icon: <MCP />, iconSize: 46, sway: 7.0, delay: 0, hero: true },
  { key: "deepseek", x: 262, line: 40, size: 48, icon: <DeepSeekLogo />, iconSize: 24, sway: 5.8, delay: -2.2 },
  { key: "openai", x: 323, line: 92, size: 64, icon: <span className="hai-openai"><OpenAILogo /></span>, iconSize: 28, sway: 6.6, delay: -4.0 },
];

// twinkle dots: left %, top %, delay s
const DOTS: [number, number, number][] = [[6, 8, 0], [30, 52, 1.4], [50, 92, 2.3], [71, 6, 0.7], [94, 30, 1.9], [92, 88, 2.8], [16, 74, 1.1]];

export const HAI_W = 407;
export const HAI_H = 304;

/** The stage, `scale`× the spec's 407 × 304. */
/** `drop`: extra line length (stage px) so the whole set hangs lower, e.g. to the middle of the slide. */
export function HangingAI({ scale = 1, drop = 0, className = "", style }: { scale?: number; drop?: number; className?: string; style?: CSSProperties }) {
  return (
    <div className={`hai ${className}`} style={{ width: HAI_W * scale, height: (HAI_H + drop) * scale, ...style }}>
      <div className="hai-stage" style={{ transform: `scale(${scale})` }}>
        {DOTS.map(([l, t, d], i) => (
          <i key={i} className="hai-dot" style={{ left: `${l}%`, top: `${t}%`, animationDelay: `${d}s` }} />
        ))}
        {COLS.map((c) => (
          <div key={c.key} className="hai-col" style={{ left: c.x, animationDuration: `${c.sway}s`, animationDelay: `${c.delay}s` }}>
            <div className={`hai-line${c.hero ? " hero" : ""}`} style={{ height: c.line + drop }}>
              <i className="hai-pulse" style={{ "--len": `${c.line + drop}px`, animationDuration: c.hero ? "2.2s" : "2.8s" } as CSSProperties} />
            </div>
            <div className={c.hero ? "hai-hero" : "hai-bubble"} style={{ width: c.size, height: c.size }}>
              {c.hero && <i className="hai-halo" />}
              <span className="hai-icon" style={{ width: c.iconSize, height: c.iconSize }}>{c.icon}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
