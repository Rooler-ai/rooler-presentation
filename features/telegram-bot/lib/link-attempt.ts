import type { BotLinkRead } from "@/shared/api/generated/models";
import { getApiErrorMessage } from "@/shared/lib/errors";
import { httpStatusOf } from "@/shared/lib/monitoring";

import { isBotAvailable } from "./bot-link";

/**
 * When a link stops working: `expires_in` seconds after it was asked for. Counting from the
 * request rather than the response errs early, so the dialog never offers a dead link.
 */
export const linkExpiresAt = (issuedAtMs: number, expiresInSec: number): number =>
  issuedAtMs + expiresInSec * 1000;

/** Milliseconds a link has left, never negative. */
export const msUntilExpiry = (now: number, expiresAt: number): number =>
  Math.max(0, expiresAt - now);

/** Why no link came back. A 503 is the bot switched off; anything else says what the API said. */
export const linkErrorMessage = (error: unknown): string =>
  httpStatusOf(error) === 503
    ? "The Rooler bot is switched off right now. Try again later."
    : getApiErrorMessage(error, "Couldn't get a link. Try again.");

/** The current link token: not asked for yet, on its way, refused, live, or past its time. */
export type LinkTokenState = "idle" | "pending" | "error" | "ready" | "expired";

/** What the connect dialog shows. */
export type ConnectStep =
  | "loading"
  | "unavailable"
  | "linked"
  | "requesting"
  | "request-failed"
  | "waiting"
  | "expired";

export interface ConnectStepInput {
  me: BotLinkRead | undefined;
  /** `/me` is on its first request. */
  meLoading: boolean;
  /** A link attempt is under way — for a linked user, only after "Link a different account". */
  linking: boolean;
  token: LinkTokenState;
}

/**
 * The connect dialog's step. A user who isn't linked goes straight to a link; one who is sees
 * their link until they ask for another. Once an attempt runs it keeps the screen: `/me`
 * turning `linked` mid-attempt is the success the dialog closes on, not a cue to show the
 * linked view.
 */
export const connectStep = ({ me, meLoading, linking, token }: ConnectStepInput): ConnectStep => {
  if (!me) return meLoading ? "loading" : "unavailable";
  if (!isBotAvailable(me)) return "unavailable";
  if (me.linked && !linking) return "linked";
  if (token === "error") return "request-failed";
  if (token === "ready") return "waiting";
  if (token === "expired") return "expired";
  return "requesting";
};
