/** PRESENTATION STAND-IN for `@workos-inc/authkit-nextjs` (server helpers): no auth. */
export const withAuth = async () => ({ user: { id: "presenter" }, accessToken: "presentation" });
export const signOut = async () => {};
export const getSignInUrl = async () => "/";
export const switchToOrganization = async () => {};
export const handleAuth = () => async () => new Response(null, { status: 204 });
export const authkit = async () => ({ session: null, headers: new Headers() });
export const authkitMiddleware = () => () => undefined;
