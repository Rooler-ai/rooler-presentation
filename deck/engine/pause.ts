/**
 * Space freezes the stage: every slide's loop (setTimeout / setInterval /
 * requestAnimationFrame), every CSS animation/transition and every video stop
 * where they are, and pick up again on the next Space or slide change.
 * Done by wrapping the timer functions once, so slides need no changes.
 */
let paused = false;
const queue: (() => void)[] = [];

if (typeof window !== "undefined" && !(window as unknown as { __deckPause?: boolean }).__deckPause) {
  (window as unknown as { __deckPause?: boolean }).__deckPause = true;
  const nTimeout = window.setTimeout.bind(window);
  const nInterval = window.setInterval.bind(window);
  const nRaf = window.requestAnimationFrame.bind(window);
  const hold = (fn: () => void) => (paused ? queue.push(fn) : fn());

  window.setTimeout = ((fn: TimerHandler, ms?: number, ...a: unknown[]) =>
    nTimeout(() => hold(() => (typeof fn === "function" ? fn(...a) : undefined)), ms)) as typeof window.setTimeout;
  // an interval simply skips its ticks while paused
  window.setInterval = ((fn: TimerHandler, ms?: number, ...a: unknown[]) =>
    nInterval(() => { if (!paused && typeof fn === "function") fn(...a); }, ms)) as typeof window.setInterval;
  window.requestAnimationFrame = ((cb: FrameRequestCallback) =>
    nRaf((t) => hold(() => cb(t)))) as typeof window.requestAnimationFrame;
}

export const isPaused = () => paused;

export function setPaused(v: boolean) {
  if (paused === v) return;
  paused = v;
  // CSS animations and transitions (the cursor's glide included) freeze mid-way and resume from there
  document.getAnimations().forEach((a) => (v ? a.pause() : a.play()));
  document.querySelectorAll("video").forEach((el) => (v ? el.pause() : void el.play().catch(() => {})));
  if (!v) queue.splice(0).forEach((fn) => fn());
}
