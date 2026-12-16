import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";

const isProtectedRoute = createRouteMatcher([
  "/teacher(.*)",
  "/api/generateQuestions",
]);

export default clerkMiddleware(
  async (auth, request) => {
    if (isProtectedRoute(request)) await auth.protect();
  },
  { signInUrl: "/sign-in", signUpUrl: "/sign-up" },
);

export const config = {
  matcher: [
    "/teacher/:path*",
    "/api/generateQuestions",
    "/sign-in/:path*",
    "/sign-up/:path*",
    "/sso-callback",
  ],
};
