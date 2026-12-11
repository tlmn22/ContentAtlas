import { NextRequest, NextResponse } from "next/server";
import { ADMIN_SESSION_COOKIE, verifySessionToken } from "@/lib/admin-auth";

/**
 * Signed-cookie session auth for /admin. /admin/login itself stays public
 * so the login form and its server action are reachable.
 */
export async function proxy(req: NextRequest) {
  if (!process.env.ADMIN_SESSION_SECRET) {
    return new NextResponse("ADMIN_SESSION_SECRET тохируулагдаагүй тул /admin хаалттай байна.", {
      status: 503,
    });
  }

  // A browser can hold several admin_session cookies (e.g. a stale one with a
  // different path); req.cookies.get() keeps only one of them, which may be the
  // stale one. Accept the request if any of them verifies.
  const tokens = sessionCookieValues(req.headers.get("cookie"));
  for (const token of tokens) {
    if (await verifySessionToken(token)) return NextResponse.next();
  }

  const loginUrl = new URL("/admin/login", req.url);
  if (process.env.NODE_ENV !== "production") {
    loginUrl.searchParams.set(
      "error",
      tokens.length
        ? `[dev] ${req.nextUrl.pathname}: ${tokens.length} admin_session cookie ирсэн ч хүчингүй (хугацаа дууссан эсвэл ADMIN_SESSION_SECRET өөрчлөгдсөн)`
        : `[dev] ${req.nextUrl.pathname}: admin_session cookie ирээгүй`
    );
  }
  return NextResponse.redirect(loginUrl);
}

function sessionCookieValues(header: string | null): string[] {
  if (!header) return [];
  return header
    .split(";")
    .map((part) => part.trim())
    .filter((part) => part.startsWith(`${ADMIN_SESSION_COOKIE}=`))
    .map((part) => decodeURIComponent(part.slice(ADMIN_SESSION_COOKIE.length + 1)));
}

export const config = {
  matcher: ["/admin", "/admin/((?!login).*)"],
};
