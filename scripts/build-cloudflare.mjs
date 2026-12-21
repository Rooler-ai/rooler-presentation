// Cloudflare build: the deck as plain files in out/.
// The slides use only /deck. The app's own pages (app/[org], app/hiring) need a
// server and serve only the capture scripts, so they step aside for this build
// and are put back after it.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";

const ASIDE = ".app-pages-aside";
const PAGES = ["[org]", "hiring"];

function restore() {
  for (const name of PAGES) {
    if (existsSync(`${ASIDE}/${name}`)) renameSync(`${ASIDE}/${name}`, `app/${name}`);
  }
  rmSync(ASIDE, { recursive: true, force: true });
}

restore(); // a build that was interrupted
mkdirSync(ASIDE);
let status = 1;
try {
  for (const name of PAGES) renameSync(`app/${name}`, `${ASIDE}/${name}`);
  rmSync("out", { recursive: true, force: true });
  status =
    spawnSync("next", ["build"], {
      stdio: "inherit",
      env: { ...process.env, DEPLOY_TARGET: "cloudflare" },
    }).status ?? 1;
} finally {
  restore();
}
if (status === 0) writeFileSync("out/_redirects", "/ /deck 307\n");
process.exit(status);
