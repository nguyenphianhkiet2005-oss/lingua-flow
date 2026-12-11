import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

function isLocalHost(request: NextRequest) {
  return LOCAL_HOSTS.has(request.nextUrl.hostname);
}

/** Public routes remain reachable; pending curriculum is filtered by the catalog and lesson route. */
export function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isLocalPreviewSurface = pathname === "/preview" || pathname.startsWith("/content-review");
  if (isLocalPreviewSurface && !isLocalHost(request)) {
    return new NextResponse("Local preview content is not available on this host.", { status: 404, headers: { "cache-control": "no-store" } });
  }
  return NextResponse.next();
}

export const config = { matcher: ["/preview/:path*", "/content-review/:path*"] };
