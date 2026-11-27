import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

const AUTH_PAGES = new Set(["/sign-in", "/sign-up"]);

/** Where a signed-in visitor to /sign-in or /sign-up should land: the page they came for, or the dashboard. */
function afterAuth(url: URL): URL {
  const back = url.searchParams.get("redirect_url");
  if (back) {
    try {
      const target = new URL(back, url.origin);
      if (target.origin === url.origin && !AUTH_PAGES.has(target.pathname)) return target;
    } catch {
      // A malformed redirect_url falls through to the dashboard.
    }
  }
  return new URL("/dashboard", url.origin);
}

// Makes the Clerk session available to auth(). Pages and route handlers check it themselves.
// Signed-in visitors skip the sign-in and sign-up pages, so every "Get started" link works for both.
export default clerkMiddleware(async (auth, req) => {
  if (!AUTH_PAGES.has(req.nextUrl.pathname)) return;
  const { userId } = await auth();
  if (userId) return NextResponse.redirect(afterAuth(req.nextUrl));
});

export const config = {
  matcher: [
    // Skip Next.js internals and static files, unless found in search params.
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    // Always run for API routes.
    "/(api|trpc)(.*)",
  ],
};
