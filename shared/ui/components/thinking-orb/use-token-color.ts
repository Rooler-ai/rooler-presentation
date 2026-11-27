"use client";

import { useEffect, useState } from "react";

/**
 * A design token's colour as `rgb(r, g, b)` — for the orb's `color` prop,
 * which takes hex / rgb only while our tokens can be `oklch(…)` (the dark
 * theme's `--primary`). The token is resolved by painting one pixel with it on
 * a canvas and reading the pixel back, which handles any CSS colour syntax.
 * Re-resolved when the theme changes (`class` / `data-theme` on <html>).
 * `lightDarken` (0–1) pulls the colour toward black in the light theme only:
 * on a light page the orb fades its tint toward white with depth, so the
 * token itself reads paler than it is. `undefined` on the server and until
 * the first client resolve.
 */
export function useTokenColor(
  token: `--${string}`,
  { lightDarken = 0 }: { lightDarken?: number } = {},
): string | undefined {
  const [color, setColor] = useState<string>();

  useEffect(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1;
    canvas.height = 1;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return;

    const resolve = () => {
      const value = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
      if (!value) {
        setColor(undefined);
        return;
      }
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = value;
      ctx.fillRect(0, 0, 1, 1);
      const [r = 0, g = 0, b = 0] = ctx.getImageData(0, 0, 1, 1).data;
      const dark = document.documentElement.classList.contains("dark");
      const keep = dark ? 1 : 1 - Math.min(1, Math.max(0, lightDarken));
      const shade = (channel: number) => Math.round(channel * keep);
      setColor(`rgb(${shade(r)}, ${shade(g)}, ${shade(b)})`);
    };

    resolve();
    const observer = new MutationObserver(resolve);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class", "data-theme", "style"],
    });
    return () => observer.disconnect();
  }, [token, lightDarken]);

  return color;
}
