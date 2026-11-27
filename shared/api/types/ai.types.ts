/**
 * AI Compose API Types
 *
 * Types for AI text generation and improvement features.
 */

import { z } from "zod";

// ===== REQUEST TYPES =====

/**
 * Mode for AI compose operations
 * - generate: Create new text based on a prompt
 * - improve: Enhance existing text with instructions
 */
export type ComposeMode = "generate" | "improve";

/**
 * Size caps of a compose request. The route sends these strings to OpenAI on
 * the company's key, so an unbounded body is an unbounded bill: an instruction
 * is a sentence or two, the text to improve is one message or email.
 */
export const COMPOSE_PROMPT_MAX = 2_000;
export const COMPOSE_TEXT_MAX = 20_000;
export const COMPOSE_CONTEXT_MAX = 500;

/**
 * Request schema for AI compose endpoint
 */
export const composeRequestSchema = z.object({
  /**
   * Mode of operation
   */
  mode: z.enum(["generate", "improve"]),

  /**
   * For 'generate': The prompt describing what to write
   * For 'improve': Instructions on how to improve (e.g., "make it more professional")
   */
  prompt: z.string().min(1, "Prompt is required").max(COMPOSE_PROMPT_MAX, "Prompt is too long"),

  /**
   * For 'improve' mode: The existing text to improve
   * Optional for 'generate' mode
   */
  existingText: z.string().max(COMPOSE_TEXT_MAX, "Text is too long").optional(),

  /**
   * Optional context to help AI understand the situation
   * e.g., load number, recipient info, etc.
   */
  context: z
    .object({
      loadNumber: z.string().max(COMPOSE_CONTEXT_MAX).optional(),
      recipientName: z.string().max(COMPOSE_CONTEXT_MAX).optional(),
      recipientEmail: z.string().max(COMPOSE_CONTEXT_MAX).optional(),
      subject: z.string().max(COMPOSE_CONTEXT_MAX).optional(),
      additionalInfo: z.string().max(COMPOSE_PROMPT_MAX).optional(),
    })
    .optional(),
});

export type ComposeRequest = z.infer<typeof composeRequestSchema>;

// ===== RESPONSE TYPES =====

/**
 * Response schema for AI compose endpoint
 */
export const composeResponseSchema = z.object({
  /**
   * The generated or improved text
   */
  content: z.string(),
});

export type ComposeResponse = z.infer<typeof composeResponseSchema>;

/**
 * Error response from AI compose endpoint
 */
export interface ComposeErrorResponse {
  error: string;
  details?: string;
}

// ===== CLIENT-SIDE TYPES =====

/**
 * Options for the compose API client function
 */
export interface ComposeOptions {
  /**
   * Mode of operation
   */
  mode: ComposeMode;

  /**
   * The prompt or improvement instructions
   */
  prompt: string;

  /**
   * Existing text to improve (required for 'improve' mode)
   */
  existingText?: string;

  /**
   * Optional context
   */
  context?: {
    loadNumber?: string;
    recipientName?: string;
    recipientEmail?: string;
    subject?: string;
    additionalInfo?: string;
  };
}
