import { createReadStream, existsSync, statSync } from "node:fs";
import path from "node:path";
import { Readable } from "node:stream";
import { API_PROXY_TARGET } from "@/lib/api-base";

const MIME_BY_EXT: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".gif": "image/gif",
  ".avif": "image/avif",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".mov": "video/quicktime",
};

const ALLOWED_EXT = new Set(Object.keys(MIME_BY_EXT));

export function mimeForStoragePath(relativePath: string): string | null {
  const ext = path.extname(relativePath).toLowerCase();
  return MIME_BY_EXT[ext] ?? null;
}

export function isAllowedStoragePath(relativePath: string): boolean {
  const normalized = relativePath.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!normalized || normalized.includes("..") || normalized.includes("\0")) {
    return false;
  }
  return ALLOWED_EXT.has(path.extname(normalized).toLowerCase());
}

export function cacheControlForStoragePath(relativePath: string): string {
  if (relativePath.replace(/\\/g, "/").startsWith("seed/")) {
    return "public, max-age=86400, stale-while-revalidate=604800";
  }
  return "public, max-age=31536000, immutable";
}

function candidateRoots(): string[] {
  const roots: string[] = [];
  const configured = process.env.LARAVEL_STORAGE_PATH?.trim();
  if (configured) {
    roots.push(path.resolve(configured));
  }

  roots.push(path.resolve(process.cwd(), "..", "xoar_laravel", "storage", "app", "public"));
  roots.push(path.resolve(process.cwd(), "..", "xoar_laravel", "public", "storage"));

  return Array.from(new Set(roots));
}

export function resolveLocalStorageFile(relativePath: string): string | null {
  if (!isAllowedStoragePath(relativePath)) {
    return null;
  }

  const normalized = relativePath.replace(/\\/g, "/").replace(/^\/+/, "");

  for (const root of candidateRoots()) {
    if (!existsSync(root)) {
      continue;
    }
    const absolute = path.resolve(root, normalized);
    const rootWithSep = root.endsWith(path.sep) ? root : `${root}${path.sep}`;
    if (absolute !== root && !absolute.startsWith(rootWithSep)) {
      continue;
    }
    if (existsSync(absolute) && statSync(absolute).isFile()) {
      return absolute;
    }
  }

  return null;
}

function nodeStreamToWeb(stream: Readable): ReadableStream<Uint8Array> {
  return Readable.toWeb(stream) as ReadableStream<Uint8Array>;
}

export function localFileResponse(
  request: Request,
  absolutePath: string,
  relativePath: string,
): Response {
  const stats = statSync(absolutePath);
  const mime = mimeForStoragePath(relativePath) ?? "application/octet-stream";
  const cacheControl = cacheControlForStoragePath(relativePath);
  const range = request.headers.get("range");

  const baseHeaders = new Headers({
    "Content-Type": mime,
    "Cache-Control": cacheControl,
    "Accept-Ranges": "bytes",
    "X-Content-Type-Options": "nosniff",
    "Last-Modified": stats.mtime.toUTCString(),
    ETag: `"${stats.size.toString(16)}-${Math.trunc(stats.mtimeMs).toString(16)}"`,
  });

  if (request.method === "HEAD") {
    baseHeaders.set("Content-Length", String(stats.size));
    return new Response(null, { status: 200, headers: baseHeaders });
  }

  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (match) {
      const start = match[1] ? Number(match[1]) : 0;
      const end = match[2] ? Number(match[2]) : stats.size - 1;
      if (Number.isFinite(start) && Number.isFinite(end) && start <= end && start < stats.size) {
        const safeEnd = Math.min(end, stats.size - 1);
        const stream = createReadStream(absolutePath, { start, end: safeEnd });
        baseHeaders.set("Content-Range", `bytes ${start}-${safeEnd}/${stats.size}`);
        baseHeaders.set("Content-Length", String(safeEnd - start + 1));
        return new Response(nodeStreamToWeb(stream), { status: 206, headers: baseHeaders });
      }
    }
  }

  baseHeaders.set("Content-Length", String(stats.size));
  const stream = createReadStream(absolutePath);
  return new Response(nodeStreamToWeb(stream), { status: 200, headers: baseHeaders });
}

async function fetchUpstream(relativePath: string, request: Request): Promise<Response> {
  const encoded = relativePath
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
  const upstreamUrl = `${API_PROXY_TARGET}/storage/${encoded}`;
  const headers = new Headers();
  const range = request.headers.get("range");
  if (range) {
    headers.set("Range", range);
  }
  headers.set("Accept", request.headers.get("accept") ?? "*/*");

  return fetch(upstreamUrl, {
    method: request.method === "HEAD" ? "HEAD" : "GET",
    headers,
    redirect: "follow",
    signal: AbortSignal.timeout(12_000),
    cache: "no-store",
  });
}

export async function proxyStorageFromLaravel(
  relativePath: string,
  request: Request,
): Promise<Response> {
  let lastError: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const upstream = await fetchUpstream(relativePath, request);
      if (upstream.status >= 500 && attempt < 2) {
        await new Promise((resolve) => setTimeout(resolve, 120 * (attempt + 1)));
        continue;
      }

      const mime = mimeForStoragePath(relativePath);
      const headers = new Headers();
      const contentType = upstream.headers.get("content-type") ?? mime ?? "application/octet-stream";
      if (contentType.includes("text/html") || contentType.includes("application/json")) {
        return new Response(null, { status: upstream.ok ? 502 : upstream.status });
      }

      headers.set("Content-Type", mime ?? contentType);
      headers.set("Cache-Control", cacheControlForStoragePath(relativePath));
      headers.set("X-Content-Type-Options", "nosniff");
      const length = upstream.headers.get("content-length");
      if (length) headers.set("Content-Length", length);
      const contentRange = upstream.headers.get("content-range");
      if (contentRange) headers.set("Content-Range", contentRange);
      const acceptRanges = upstream.headers.get("accept-ranges");
      if (acceptRanges) headers.set("Accept-Ranges", acceptRanges);

      if (request.method === "HEAD") {
        return new Response(null, { status: upstream.status, headers });
      }

      return new Response(upstream.body, {
        status: upstream.status,
        headers,
      });
    } catch (error) {
      lastError = error;
      await new Promise((resolve) => setTimeout(resolve, 140 * (attempt + 1)));
    }
  }

  console.error("[storage-proxy] failed", relativePath, lastError);
  return new Response(null, { status: 502 });
}
