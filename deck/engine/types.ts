import type { ReactNode } from "react";

export type SlideProps = {
  /** Current click within the slide, 0 … beats - 1. */
  beat: number;
  /** True while this slide is on screen (false while it is preloaded next door). */
  active: boolean;
};

export type SlideDef = {
  id: string;
  /** Section shown in the progress rail, e.g. "Dispatch". */
  section: string;
  title: string;
  /** Number of clicks on this slide (1 = no beats). */
  beats: number;
  /** What the presenter says, per beat — shown in presenter notes (N). */
  notes?: string[];
  render: (props: SlideProps) => ReactNode;
};
