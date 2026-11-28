#!/usr/bin/env node
/** The masked POD for load 4561 (scripts/data/pod-4561.html) → public/figma/pod-4561.png at 2×. */
import { chromium } from "playwright";
import path from "node:path";
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 800, height: 940 }, deviceScaleFactor: 2 });
await page.goto("file://" + path.join(root, "scripts/data/pod-4561.html"));
await page.screenshot({ path: path.join(root, "public/figma/pod-4561.png"), clip: { x: 0, y: 0, width: 800, height: 940 } });
await browser.close();
