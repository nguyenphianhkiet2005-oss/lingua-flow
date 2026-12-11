import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

function isLocalHost(request: NextRequest) {
  return LOCAL_HOSTS.has(request.nextUrl.hostname);
}

/** Draft learning content is intentionally available only on the local Founder Preview boundary. */
export function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isDraftSurface = pathname === "/preview" || pathname.startsWith("/content-review") || pathname.startsWith("/academy") || pathname.startsWith("/daily");
  if (isDraftSurface && !isLocalHost(request)) {
    return new NextResponse("Local preview content is not available on this host.", { status: 404, headers: { "cache-control": "no-store" } });
  }
  return NextResponse.next();
}

export const config = { matcher: ["/preview/:path*", "/content-review/:path*", "/academy/:path*", "/daily/:path*"] };
