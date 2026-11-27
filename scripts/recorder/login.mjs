// Opens a visible browser on the local app; sign in, then the session is kept in ./profile.
import { chromium } from "playwright";
const ctx = await chromium.launchPersistentContext(new URL("../../.recorder/profile", import.meta.url).pathname, {
  headless: false,
  viewport: null,
  args: ["--start-maximized"],
});
const page = ctx.pages()[0] ?? (await ctx.newPage());
await page.goto(process.argv[2] ?? "http://localhost:3000/");
console.log("Sign in in the browser window. Waiting up to 15 minutes…");
await page.waitForURL(
  (u) => u.host === "localhost:3000" && !u.pathname.startsWith("/callback") && u.pathname !== "/",
  { timeout: 15 * 60_000 },
);
await page.waitForTimeout(3000);
console.log("Signed in at", page.url());
await ctx.close();
