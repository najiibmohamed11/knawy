import { SignIn } from "@clerk/nextjs";

export default function SignInPage() {
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-8">
      <SignIn routing="path" path="/sign-in" />
    </main>
  );
}
