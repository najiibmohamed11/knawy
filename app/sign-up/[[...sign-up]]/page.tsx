import { SignUp } from "@clerk/nextjs";

export default function SignUpPage() {
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-8">
      <SignUp routing="path" path="/sign-up" />
    </main>
  );
}
