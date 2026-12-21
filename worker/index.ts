/**
 * The Worker's entry on Cloudflare (wrangler.jsonc); only .mp4 requests come here.
 * Cloudflare's static files ignore the Range header, and Safari does not play a video
 * without it, so a clip leaves as 206 with the bytes asked for. Clips are small (well
 * under the Worker's memory), so the file is read whole and cut.
 */
interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

/** The bytes asked for, as [first, last]; "none" when the range is outside the file; null when there is no single range to serve. */
export const parseRange = (
  header: string | null,
  size: number,
): readonly [number, number] | "none" | null => {
  const match = /^bytes=(\d*)-(\d*)$/.exec(header?.trim() ?? "");
  if (!match || (!match[1] && !match[2])) return null;
  if (!match[1]) {
    const last = Number(match[2]);
    return last === 0 || size === 0 ? "none" : [Math.max(0, size - last), size - 1];
  }
  const start = Number(match[1]);
  const end = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  if (match[2] && Number(match[2]) < start) return null;
  return start >= size ? "none" : [start, end];
};

const serveClip = async (request: Request, env: Env): Promise<Response> => {
  const range = request.headers.get("range");
  const headers = new Headers(request.headers);
  headers.delete("range");
  headers.delete("if-range");
  const file = await env.ASSETS.fetch(
    new Request(request.url, { method: request.method, headers }),
  );
  if (file.status !== 200) return file;

  const answer = new Headers(file.headers);
  answer.set("accept-ranges", "bytes");
  const whole = () => new Response(file.body, { status: 200, headers: answer });

  if (request.method !== "GET" || !range) return whole();
  // If-Range: the browser holds a part of another version of the file, so it needs all of it.
  const ifRange = request.headers.get("if-range");
  if (ifRange && ifRange !== file.headers.get("etag")) return whole();

  const bytes = await file.arrayBuffer();
  const part = parseRange(range, bytes.byteLength);
  answer.delete("content-length");
  if (part === null) return new Response(bytes, { status: 200, headers: answer });
  if (part === "none") {
    answer.set("content-range", `bytes */${bytes.byteLength}`);
    return new Response(null, { status: 416, headers: answer });
  }
  answer.set("content-range", `bytes ${part[0]}-${part[1]}/${bytes.byteLength}`);
  return new Response(bytes.slice(part[0], part[1] + 1), { status: 206, headers: answer });
};

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    return new URL(request.url).pathname.endsWith(".mp4") ? serveClip(request, env) : env.ASSETS.fetch(request);
  },
};
