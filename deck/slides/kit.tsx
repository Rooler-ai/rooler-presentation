"use client";
/**
 * The slide types of docs/standard.md. A slide is a config; these render it.
 * Coordinates (x, y, w, h, rings) are in the capture's page px (1600-wide
 * pages unless `nat` says otherwise). Every image used goes through `img()`,
 * which also records it for the deck's preload list.
 */
import type { ComponentType, ReactNode, SVGProps } from "react";
import type { SlideDef } from "@/deck/engine/types";
import { BrowserWindow } from "@/deck/ui/mock-browser-window";

// ------------------------------------------------------------------ images
const USED = new Set<string>();
export const img = (src: string) => (USED.add(src), src);
export const P = (name: string) => img(`/screens/page-${name}.png`);
export const S = (name: string) => img(`/screens/${name}.png`);
export const usedImages = () => [...USED];

// ------------------------------------------------------------------ chrome
export type Sec = "intro" | "dispatch" | "accounting" | "hiring" | "drivers" | "safety" | "fleet" | "close";
const SEC: Record<Sec, { label: string; color: string }> = {
  intro: { label: "Rooler", color: "var(--blue)" },
  dispatch: { label: "Dispatch", color: "var(--blue)" },
  accounting: { label: "Accounting", color: "var(--fuel)" },
  hiring: { label: "Hiring", color: "var(--hr)" },
  drivers: { label: "Drivers", color: "var(--driver)" },
  safety: { label: "Safety", color: "var(--safety)" },
  fleet: { label: "Fleet", color: "var(--fleet)" },
  close: { label: "One system", color: "var(--blue)" },
};

export const Marks = () => (
  <div className="marks"><i /><i /><i /><i /></div>
);

export const Head = ({ sec, title }: { sec: Sec; title: string }) => (
  <div className="head">
    <div className="eyebrow"><i className="dash" style={{ background: SEC[sec].color }} />{SEC[sec].label}</div>
    <h2 className="title">{title}</h2>
  </div>
);

export type Point = { t: string; d: string };
export const Points = ({ points, beat, step = true }: { points: Point[]; beat: number; step?: boolean }) => (
  <div className={`k-pts${step && beat < points.length ? " stepping" : ""}`}>
    {points.map((p, i) => (
      <div key={p.t} className={`pt${i === beat ? " on" : ""}`}><h3>{p.t}</h3><p>{p.d}</p></div>
    ))}
  </div>
);

// ------------------------------------------------------------------ cuts of a page
export type Rect = [number, number, number, number];
/** One beat's view of a page: a region (x, y, w; height from the box), or strips of it. */
export type View = {
  img?: string;
  x?: number;
  y?: number;
  w?: number;
  /** [y, h] bands of the page, stacked — to leave out what isn't the point. */
  strips?: [number, number][];
  ring?: Rect;
};

/** Renders a view `width` px wide; `height` caps a single region. Returns the cut and its height. */
function Cut({ src, nat, view, width, height }: { src: string; nat: number; view: View; width: number; height?: number }) {
  const x = view.x ?? 0;
  const w = view.w ?? nat;
  const z = width / w;
  const strips: [number, number][] = view.strips ?? [[view.y ?? 0, (height ?? 600) / z]];
  let top = 0;
  let ring: ReactNode = null;
  const bands = strips.map(([y, h], i) => {
    const hh = Math.round(h * z);
    const r = view.ring;
    if (r && r[1] >= y - 1 && r[1] < y + h) {
      ring = <div className="k-ring" style={{ left: (r[0] - x) * z, top: top + (r[1] - y) * z, width: r[2] * z, height: r[3] * z }} />;
    }
    const band = (
      <div key={i} className="k-cut" style={{ height: hh }}>
        <img src={src} alt="" style={{ width: nat * z, left: -x * z, top: -y * z }} />
      </div>
    );
    top += hh + (i < strips.length - 1 ? 1 : 0);
    return band;
  });
  return (
    <div style={{ position: "relative", width, overflow: "hidden" }}>
      {bands}
      {ring}
    </div>
  );
}

/** Height a view takes when cut `width` px wide (single region: `height`). */
const cutHeight = (view: View, nat: number, width: number, height: number) => {
  if (!view.strips) return height;
  const z = width / (view.w ?? nat);
  return view.strips.reduce((sum, [, h]) => sum + Math.round(h * z), 0) + view.strips.length - 1;
};

/** The Mac browser mockup (cult-ui) around a page; the address bar shows the domain only. */
export const DOMAIN = "app.rooler.ai";
const BAR_H = 44;
export function Browser({ width, height, children }: { width: number; height: number; children: ReactNode }) {
  return (
    <div className="k-browser" style={{ width, height: height + BAR_H + 2 }}>
      <BrowserWindow size="fit" variant="safari" headerStyle="full" url={DOMAIN} className="h-full w-full overflow-hidden bg-white">
        {children}
      </BrowserWindow>
    </div>
  );
}

// ------------------------------------------------------------------ Screen: a page in a window + points
type ScreenCfg = {
  id: string; sec: Sec; title: string; addr: string; img: string; nat?: number;
  views: View[]; points: Point[]; notes: string[];
};
const WIN_W = 1252;
const VIEW_H = 624;
export const screen = (c: ScreenCfg): SlideDef => ({
  id: c.id, section: c.sec, title: c.title, beats: Math.max(c.views.length, 1), notes: c.notes,
  render: ({ beat }) => {
    const v = c.views[Math.min(beat, c.views.length - 1)] ?? {};
    return (
      <section className="slide on">
        <Marks />
        <Head sec={c.sec} title={c.title} />
        <div className="k-area k-screen">
          <Browser width={WIN_W} height={cutHeight(v, c.nat ?? 1600, WIN_W, VIEW_H)}>
            <Cut src={v.img ?? c.img} nat={c.nat ?? 1600} view={v} width={WIN_W} height={VIEW_H} />
          </Browser>
          <Points points={c.points} beat={beat} />
        </div>
      </section>
    );
  },
});

// ------------------------------------------------------------------ Split: copy left, one component on the pane
type SplitCfg = {
  id: string; sec: Sec; title: string; img: string; nat?: number;
  /** Each view needs x, y, w and one strip ([y, h]) — the component's box. */
  views: View[]; box?: number; points: Point[]; notes: string[];
};
export const split = (c: SplitCfg): SlideDef => ({
  id: c.id, section: c.sec, title: c.title, beats: Math.max(c.views.length, 1), notes: c.notes,
  render: ({ beat }) => {
    const v = c.views[Math.min(beat, c.views.length - 1)] ?? {};
    return (
      <section className="slide on">
        <Marks />
        <div className="k-split-head">
          <Head sec={c.sec} title={c.title} />
          <Points points={c.points} beat={beat} />
        </div>
        <div className="k-pane">
          <div className="k-comp">
            <Cut src={v.img ?? c.img} nat={c.nat ?? 1600} view={v} width={c.box ?? 720} />
          </div>
        </div>
      </section>
    );
  },
});

// ------------------------------------------------------------------ Phone: copy left, the page on an iPhone
type PhoneCfg = { id: string; sec: Sec; title: string; img: string; points: Point[]; notes: string[]; beats?: number };
export const phone = (c: PhoneCfg): SlideDef => ({
  id: c.id, section: c.sec, title: c.title, beats: c.beats ?? c.points.length, notes: c.notes,
  render: ({ beat }) => (
    <section className="slide on">
      <Marks />
      <div className="k-split-head">
        <Head sec={c.sec} title={c.title} />
        <Points points={c.points} beat={beat} />
      </div>
      <div className="k-pane">
        <div className="ph"><div className="ph-screen"><img src={c.img} alt="" /></div></div>
      </div>
    </section>
  ),
});

// ------------------------------------------------------------------ Bento: a module's opener (Magic UI Bento Grid)
type Icon = ComponentType<SVGProps<SVGSVGElement>>;
export type Card = {
  title: string; text: string; icon: Icon; span: 1 | 2;
  /** The card's background: a real screen, `x`/`y` page px at zoom `z`. */
  img: string; nat?: number; x: number; y: number; z: number;
};
type BentoCfg = { id: string; sec: Sec; title: string; cards: Card[]; notes: string[] };
export const bento = (c: BentoCfg): SlideDef => ({
  // beat 0: the grid · beat n: card n is the one being talked about
  id: c.id, section: c.sec, title: c.title, beats: c.cards.length + 1, notes: c.notes,
  render: ({ beat }) => (
    <section className="slide on">
      <Marks />
      <Head sec={c.sec} title={c.title} />
      <div className={`k-area k-bento${beat ? " focusing" : ""}`}>
        {c.cards.map((k, i) => (
          <div key={k.title} className={`k-card${k.span === 2 ? " wide" : ""}${beat === i + 1 ? " on" : ""}`} style={{ gridColumn: `span ${k.span}` }}>
            <div className="bg">
              <div className="panel">
                <img src={k.img} alt="" style={{ width: (k.nat ?? 1600) * k.z, left: -k.x * k.z, top: -k.y * k.z }} />
              </div>
            </div>
            <div className="tint" />
            <div className="copy">
              <k.icon />
              <h3>{k.title}</h3>
              <p>{k.text}</p>
            </div>
            <div className="cta">Up next <span aria-hidden>→</span></div>
          </div>
        ))}
      </div>
    </section>
  ),
});
