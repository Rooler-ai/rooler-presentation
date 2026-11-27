/**
 * AI API Endpoints
 *
 * Client-side functions for AI text generation and improvement.
 */

import type {
  ComposeOptions,
  ComposeResponse,
  ComposeErrorResponse,
} from "@/shared/api/types/ai.types";
import { breadcrumb } from "@/shared/lib";

/**
 * A non-2xx answer from our own `/api/ai/compose` route handler. Carries the
 * HTTP status so a call site can tell "the route answered (already captured
 * server-side)" from "fetch itself threw" (network / CORS — reported by nobody).
 */
export class ComposeHttpError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ComposeHttpError";
    this.status = status;
  }
}

/**
 * AI Compose - Generate or improve text using AI
 *
 * @param options - Compose options including mode, prompt, and optional context
 * @returns Promise<ComposeResponse> - The generated or improved text
 * @throws ComposeHttpError when the route answered with a non-2xx status; a plain
 *   Error (from `fetch`) when the request itself failed
 *
 * @example
 * ```typescript
 * // Generate new text
 * const result = await aiApi.compose({
 *   mode: 'generate',
 *   prompt: 'Write a pickup confirmation email',
 *   context: { loadNumber: 'LD-12345' }
 * });
 *
 * // Improve existing text
 * const improved = await aiApi.compose({
 *   mode: 'improve',
 *   prompt: 'Make it more professional and concise',
 *   existingText: 'hey we picked up the load its all good'
 * });
 * ```
 */
export async function compose(options: ComposeOptions): Promise<ComposeResponse> {
  const response = await fetch("/api/ai/compose", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(options),
  });

  if (!response.ok) {
    // A non-JSON error body (proxy/HTML error page) is an expected shape here —
    // the thrown Error below carries the status; the body is not worth an event (F047).
    const error: ComposeErrorResponse = await response.json().catch(() => {
      breadcrumb("ai.compose", "error body was not JSON", { status: response.status }, "warning");
      return { error: "Unknown error occurred" };
    });
    throw new ComposeHttpError(
      error.error || `Failed to compose text (HTTP ${response.status})`,
      response.status,
    );
  }

  return response.json();
}

/**
 * AI API namespace
 */
export const aiApi = {
  compose,
};
