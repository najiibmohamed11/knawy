import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

const isTeacherRoute = createRouteMatcher(["/teacher(.*)"]);

export default clerkMiddleware(
  async (auth, request) => {
    if (isTeacherRoute(request)) await auth.protect();
  },
  { signInUrl: "/sign-in", signUpUrl: "/sign-up" },
);

export const config = {
  matcher: [
    "/teacher/:path*",
    "/sign-in/:path*",
    "/sign-up/:path*",
    "/sso-callback",
  ],
};
