"use client";

import { useEffect } from "react";

/**
 * Console Banner for Rooler.ai
 * Displays a colorful ASCII art banner in the browser console
 */
export function printConsoleBanner(deviceInfo?: string) {
  if (typeof window === "undefined") return;

  // Primary color from theme: the brand blue
  const primaryColor = "#1f7bd1";
  const textColor = "#6b7280"; // gray-500
  const linkColor = "#4f9fe0"; // lighter brand blue

  const banner = `
%c██████╗  ██████╗  ██████╗ ██╗     ███████╗██████╗    █████╗ ██╗
██╔══██╗██╔═══██╗██╔═══██╗██║     ██╔════╝██╔══██╗  ██╔══██╗██║
██████╔╝██║   ██║██║   ██║██║     █████╗  ██████╔╝  ███████║██║
██╔══██╗██║   ██║██║   ██║██║     ██╔══╝  ██╔══██╗  ██╔══██║██║
██║  ██║╚██████╔╝╚██████╔╝███████╗███████╗██║  ██║ ██║  ██║██║
╚═╝  ╚═╝ ╚═════╝  ╚═════╝ ╚══════╝╚══════╝╚═╝  ╚═╝  ╚═╝  ╚═╝╚═╝
`;

  const tagline = `%c
🚀 We're building the Operating System for Logistics.

`;

  const hiring = `%cThink you have what it takes? Hop on board! 👇
`;

  const link = `%chttps://rooler.ai/careers
`;

  const device = deviceInfo ? `\n%c📱 Device: ${deviceInfo}\n` : "";

  // Dev/marketing banner only; intentional console output (no-console is off
  // for this file in eslint.config.js).
  console.log(
    banner + tagline + hiring + link + device,
    `color: ${primaryColor}; font-weight: bold; font-size: 10px; font-family: monospace;`,
    `color: ${textColor}; font-size: 14px; font-weight: 500;`,
    `color: ${textColor}; font-size: 12px;`,
    `color: ${linkColor}; font-size: 12px; text-decoration: underline;`,
    deviceInfo ? `color: ${primaryColor}; font-size: 12px; font-weight: bold;` : "",
  );
}

/**
 * Prints the banner once on mount (client-only).
 */
export function ConsoleBanner({ deviceInfo }: { deviceInfo?: string }): null {
  useEffect(() => {
    printConsoleBanner(deviceInfo);
  }, [deviceInfo]);

  return null;
}
