"use client";

import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";
import { Button } from "@/shared/ui/components/button";
import { useRealtimeStatus } from "./use-realtime-status";

/** How long the connection must stay down before we surface the banner —
 *  centrifuge-js usually reconnects within a couple of seconds, and flashing a
 *  banner on every blip would be noise. */
const SHOW_AFTER_MS = 4000;

/**
 * Floating "live updates paused" banner. Renders only when the realtime
 * connection has been down for a while (never during the initial connect), and
 * disappears as soon as it is restored — reconnect re-sync then refreshes the
 * stale queries automatically.
 *
 * A `failed` status is terminal (token handshake exhausted, or centrifuge
 * stopped on an unauthorized/protocol code): nothing will reconnect, so it
 * shows at once, armed or not, with a Reload CTA instead of "Reconnecting…" —
 * which used to be promised forever (F023, F025).
 */
export function RealtimeStatusBanner() {
  const status = useRealtimeStatus();
  // Arm only after a connection has been established once — the initial
  // "connecting" phase (slow network, login) must not flash the banner.
  const [armed, setArmed] = useState(false);
  const [visible, setVisible] = useState(false);
  const isFailed = status === "failed";
  const isDown = armed && (status === "disconnected" || status === "connecting");

  useEffect(() => {
    if (status === "connected") setArmed(true);
    if (status === "idle") setArmed(false); // deliberate teardown (logout/company switch)
  }, [status]);

  useEffect(() => {
    if (isFailed) {
      setVisible(true);
      return;
    }
    if (!isDown) {
      setVisible(false);
      return;
    }
    const handle = window.setTimeout(() => setVisible(true), SHOW_AFTER_MS);
    return () => window.clearTimeout(handle);
  }, [isDown, isFailed]);

  if (!visible) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800 shadow-md"
    >
      <WifiOff className="h-4 w-4 shrink-0" />
      {isFailed ? (
        <>
          <span>Live updates are unavailable — reload the page to reconnect.</span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="ml-1"
            onClick={() => window.location.reload()}
          >
            Reload
          </Button>
        </>
      ) : (
        <span>Connection lost — live updates paused. Reconnecting…</span>
      )}
    </div>
  );
}
