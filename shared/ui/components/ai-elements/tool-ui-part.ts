/**
 * Local `ToolUIPart`/`DynamicToolUIPart` — this app pins `ai@5.0.104`
 * (see apps/web/package.json), whose `ToolUIPart["state"]` predates
 * approval-gated (HITL) tools entirely — no `approval-requested` /
 * `approval-responded` / `output-denied`, which `Tool` and `Confirmation`
 * (below) both render. Bumping `ai` to v6 for this alone isn't worth it —
 * it's used elsewhere (app/api/ai/compose/route.ts) for an unrelated
 * feature, and a major bump there is out of scope and risky.
 *
 * These are this component library's own prop types, not `ai` SDK runtime
 * values — any caller can satisfy this shape without depending on the `ai`
 * package's version. Shape mirrors `ai@6`'s equivalent as closely as
 * inferrable from how `tool.tsx`/`confirmation.tsx` consume it.
 */

export interface ToolApproval {
  id: string;
  approved: boolean;
  reason?: string;
}

type BaseToolPart = {
  toolCallId: string;
  providerExecuted?: boolean;
};

export type ToolUIPartState =
  | (BaseToolPart & {
      state: "input-streaming";
      input: unknown;
      output?: never;
      errorText?: never;
      approval?: never;
    })
  | (BaseToolPart & {
      state: "input-available";
      input: unknown;
      output?: never;
      errorText?: never;
      approval?: never;
    })
  | (BaseToolPart & {
      state: "approval-requested";
      input: unknown;
      output?: never;
      errorText?: never;
      approval: { id: string };
    })
  | (BaseToolPart & {
      state: "approval-responded";
      input: unknown;
      output?: never;
      errorText?: never;
      approval: ToolApproval;
    })
  | (BaseToolPart & {
      state: "output-available";
      input: unknown;
      output: unknown;
      errorText?: never;
      approval?: ToolApproval;
    })
  | (BaseToolPart & {
      state: "output-denied";
      input: unknown;
      output?: never;
      errorText?: string;
      approval: ToolApproval;
    })
  | (BaseToolPart & {
      state: "output-error";
      input?: unknown;
      output?: never;
      errorText: string;
      approval?: ToolApproval;
    });

export type ToolUIPart = { type: `tool-${string}` } & ToolUIPartState;
export type DynamicToolUIPart = {
  type: "dynamic-tool";
  toolName: string;
  title?: string;
} & ToolUIPartState;
