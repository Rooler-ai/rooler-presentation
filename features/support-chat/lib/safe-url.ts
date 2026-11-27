/**
 * The URL when it is a well-formed https one, `null` otherwise — for links the
 * chat did not write itself (the backend's help articles, a file's link): only
 * what a person can safely follow out of the app is made clickable.
 */
export const httpsUrl = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
};
