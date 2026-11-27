"use client";

import { useEffect, useState } from "react";

import { Button } from "@/shared/ui/components/button";

/**
 * Inlined at compile time — the release version this tab was built from
 * (apps/web/package.json `version`). Deliberately NOT the per-build id: only
 * a deploy that bumps the version should interrupt users, so a run of small
 * commits ships silently and the banner appears once, when it matters.
 */
const CURRENT_RELEASE_VERSION = process.env.NEXT_PUBLIC_RELEASE_VERSION;

const POLL_INTERVAL_MS = 60_000;

/**
 * The release version `/api/version` reports for the server currently live,
 * or null when the answer is unusable. A failed poll is expected background noise (laptop
 * offline, the deploy itself mid-swap) — never a reportable error: the next
 * tick simply retries.
 */
async function fetchServerReleaseVersion(): Promise<string | null> {
  try {
    const res = await fetch("/api/version", { cache: "no-store" });
    if (!res.ok) return null;
    const data: unknown = await res.json();
    const version = (data as { releaseVersion?: unknown }).releaseVersion;
    return typeof version === "string" && version ? version : null;
  } catch {
    return null;
  }
}

/**
 * Floating "a new version shipped — refresh" banner. Polls `/api/version`
 * once a minute (and whenever the tab regains visibility, so a laptop opened
 * in the morning learns about last night's deploy immediately) and compares
 * the answer with the release version baked into this bundle.
 *
 * The mismatch LATCHES: during a rolling deploy both versions answer for a
 * while, and a banner that flickered in and out would read as a glitch. Once
 * a different version is seen the banner stays until the page reloads.
 */
export function AppUpdateBanner() {
  const [updateReady, setUpdateReady] = useState(false);

  useEffect(() => {
    // No version baked in (misconfigured build) — comparing would be meaningless.
    if (!CURRENT_RELEASE_VERSION) return;
    let cancelled = false;

    const check = async () => {
      const serverVersion = await fetchServerReleaseVersion();
      if (!cancelled && serverVersion && serverVersion !== CURRENT_RELEASE_VERSION) {
        setUpdateReady(true);
      }
    };

    const interval = setInterval(() => void check(), POLL_INTERVAL_MS);
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") void check();
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      cancelled = true;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, []);

  if (!updateReady) return null;

  return (
    <div
      role="status"
      className="fixed top-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-lg border border-line bg-surface py-2 pr-2 pl-4 shadow-lg"
    >
      <span className="text-sm text-label">
        A new version of Rooler is available.
        <span className="ml-1 text-label-secondary">Refresh to get the latest.</span>
      </span>
      <Button size="sm" onClick={() => window.location.reload()}>
        Refresh
      </Button>
    </div>
  );
}
