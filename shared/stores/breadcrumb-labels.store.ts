import { create } from "zustand";

/**
 * Human-readable labels for dynamic breadcrumb path segments (e.g. a uuid in the
 * URL → "PR-000007"). Detail pages register a label for their segment while
 * mounted (via `useBreadcrumbLabel`); the breadcrumb widget reads this map and
 * falls back to the humanized segment when there's no entry.
 */
export interface BreadcrumbLabelsState {
  labels: Record<string, string>;
  setLabel: (segment: string, label: string) => void;
  clearLabel: (segment: string) => void;
}

export const useBreadcrumbLabelsStore = create<BreadcrumbLabelsState>((set) => ({
  labels: {},
  setLabel: (segment, label) =>
    set((state) =>
      state.labels[segment] === label ? state : { labels: { ...state.labels, [segment]: label } },
    ),
  clearLabel: (segment) =>
    set((state) => {
      if (!(segment in state.labels)) return state;
      const { [segment]: _removed, ...rest } = state.labels;
      return { labels: rest };
    }),
}));
