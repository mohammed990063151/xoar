import {
  isAllowedStoragePath,
  localFileResponse,
  proxyStorageFromLaravel,
  resolveLocalStorageFile,
} from "@/lib/storage-files";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type StorageRouteContext = {
  params: Promise<{ path: string[] }>;
};

async function handle(request: Request, context: StorageRouteContext): Promise<Response> {
  const { path: segments } = await context.params;
  const relativePath = (segments ?? []).map((segment) => decodeURIComponent(segment)).join("/");

  if (!isAllowedStoragePath(relativePath)) {
    return new Response(null, { status: 404 });
  }

  const localFile = resolveLocalStorageFile(relativePath);
  if (localFile) {
    return localFileResponse(request, localFile, relativePath);
  }

  return proxyStorageFromLaravel(relativePath, request);
}

export async function GET(request: Request, context: StorageRouteContext): Promise<Response> {
  return handle(request, context);
}

export async function HEAD(request: Request, context: StorageRouteContext): Promise<Response> {
  return handle(request, context);
}
