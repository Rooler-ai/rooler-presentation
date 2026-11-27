"use client";

import { Component, type ErrorInfo, type ReactElement, type ReactNode } from "react";

import { reportError, type ReportTags } from "@/shared/lib/monitoring";
import { CompactErrorFallback } from "./compact-error-fallback";
import { SegmentErrorFallback } from "./segment-error-fallback";

export interface ReportingBoundaryFallbackData {
  error: unknown;
  resetError: () => void;
  /** Always undefined since the PostHog migration — kept so render-prop fallbacks type-check. */
  eventId?: string;
}

export type ReportingBoundaryFallbackRender = (data: ReportingBoundaryFallbackData) => ReactElement;

export interface ReportingBoundaryProps {
  /** Becomes the `boundary` property on the event — which isolated subtree failed. */
  name: string;
  children: ReactNode;
  /**
   * `null` → render nothing (side-effect components with no UI); omitted →
   * the default fallback for `variant`; an element or a render-prop
   * (`{ error, resetError }`) → custom.
   */
  fallback?: ReactElement | ReportingBoundaryFallbackRender | null;
  /** `segment` = full panel (routes, large widgets); `compact` = one-line hole marker. */
  variant?: "segment" | "compact";
  /** Applied to the default fallback — size it so the layout keeps its shape. */
  fallbackClassName?: string;
  /** Extra properties for this subtree's events (e.g. `{ widget: "chat" }`). */
  tags?: ReportTags;
  onReset?: () => void;
}

interface BoundaryState {
  hasError: boolean;
  error: unknown;
}

/**
 * React error boundary with the app's conventions baked in: the boundary is
 * named on the event and the capture goes through `reportError`, so an error
 * already sent by a lower sink (the axios interceptor, a parent catch) is not
 * sent twice — and this capture marks the error so downstream sinks stay
 * quiet. Wrap independent subtrees (shell widgets, lazy chunks, charts) so a
 * render crash in one of them no longer unmounts the whole tenant shell
 * (F002/F022).
 */
export class ReportingBoundary extends Component<ReportingBoundaryProps, BoundaryState> {
  override state: BoundaryState = { hasError: false, error: null };

  static getDerivedStateFromError(error: unknown): BoundaryState {
    return { hasError: true, error };
  }

  override componentDidCatch(error: unknown, _info: ErrorInfo): void {
    // `reportError` dedupes via the reported marker and applies the noise policy.
    reportError(error, { tags: { boundary: this.props.name, ...this.props.tags } });
  }

  private resetError = (): void => {
    this.setState({ hasError: false, error: null });
    this.props.onReset?.();
  };

  override render(): ReactNode {
    const { children, fallback, variant = "segment", fallbackClassName } = this.props;
    if (!this.state.hasError) return children;

    if (fallback === null) return null;
    if (fallback !== undefined) {
      return typeof fallback === "function"
        ? fallback({ error: this.state.error, resetError: this.resetError })
        : fallback;
    }
    return variant === "compact" ? (
      <CompactErrorFallback onRetry={this.resetError} className={fallbackClassName} />
    ) : (
      <SegmentErrorFallback onReset={this.resetError} className={fallbackClassName} />
    );
  }
}
