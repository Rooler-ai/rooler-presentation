"use server";

import { signOut } from "@workos-inc/authkit-nextjs";

/**
 * Sign-out as OUR server action. Client code used to import `signOut` straight
 * from the package root; since AuthKit 4.3 that entry is marked `server-only`
 * (it pulls in cookies/headers/iron-session), so a client module importing it
 * fails the build. A `"use server"` module is the supported seam: the browser
 * gets an RPC reference, the server runs AuthKit's own `signOut` — which clears
 * the session cookie and `redirect()`s to the WorkOS end-session URL, exactly as
 * before.
 */
export async function signOutAction(returnTo?: string): Promise<void> {
  await signOut({ returnTo });
}
