"use client";

import { useEffect, useRef } from "react";

/**
 * Closes an inline form on a press anywhere else, so an unwanted edit never has
 * to be undone. "Anywhere else" is judged by React's tree, not the DOM: a
 * picker's list is portalled out of the form, yet its presses still pass the
 * returned `onPointerDownCapture`. The document listener decides a tick later,
 * so React has seen the press whichever of the two runs first. Not while
 * `paused` (saving) — the save closes it.
 */
export function usePressOutside(onOutside: () => void, paused: boolean) {
  const pressedInside = useRef(false);
  const latest = useRef({ onOutside, paused });
  useEffect(() => {
    latest.current = { onOutside, paused };
  });
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onPointerDown = () => {
      timer = setTimeout(() => {
        if (!pressedInside.current && !latest.current.paused) latest.current.onOutside();
        pressedInside.current = false;
      });
    };
    document.addEventListener("pointerdown", onPointerDown, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      clearTimeout(timer);
    };
  }, []);
  return () => {
    pressedInside.current = true;
  };
}
