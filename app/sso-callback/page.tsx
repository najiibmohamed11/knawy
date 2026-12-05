"use client";

import { AuthenticateWithRedirectCallback } from "@clerk/nextjs";

export default function GoogleCallback() {
  return (
    <main className="grid min-h-dvh place-items-center">
      <p role="status">Finishing Google sign-in…</p>
      <AuthenticateWithRedirectCallback />
    </main>
  );
}
