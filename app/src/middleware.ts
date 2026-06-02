import { auth } from "@/auth";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export default auth(async function middleware(req: NextRequest & { auth?: unknown }) {
  const { pathname } = req.nextUrl;

  // Public routes
  if (pathname.startsWith("/login") || pathname.startsWith("/api/auth")) {
    return NextResponse.next();
  }

  // Inject pathname header so layout can highlight active tab
  const headers = new Headers(req.headers);
  headers.set("x-pathname", pathname);

  const session = (req as NextRequest & { auth?: { user?: { email?: string } } }).auth;
  if (!session?.user?.email?.endsWith("@wildlifeprotectionsolutions.org")) {
    return NextResponse.redirect(new URL("/login", req.url));
  }

  return NextResponse.next({ request: { headers } });
});

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
