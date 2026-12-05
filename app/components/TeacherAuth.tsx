"use client";

import { useAuth, useSignIn, useSignUp } from "@clerk/nextjs";
import {
  useEffect,
  useState,
  type ComponentProps,
  type FormEvent,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Step =
  | "account"
  | "verify"
  | "recovery"
  | "resetCode"
  | "newPassword"
  | "device";
const headings = {
  verify: "Verify your email",
  recovery: "Reset your password",
  resetCode: "Check your email",
  newPassword: "Choose a new password",
  device: "Verify this sign-in",
};

function Field({
  label,
  name,
  ...props
}: ComponentProps<typeof Input> & { label: string; name: string }) {
  return (
    <label className="grid gap-1.5 text-sm font-medium" htmlFor={name}>
      {label}
      <Input id={name} name={name} required className="h-11" {...props} />
    </label>
  );
}

function teacherDestination() {
  const target = new URLSearchParams(window.location.search).get(
    "redirect_url",
  );
  if (target) {
    try {
      const url = new URL(target, window.location.origin);
      if (
        url.origin === window.location.origin &&
        /^\/teacher(?:\/|$)/.test(url.pathname)
      ) {
        return url.pathname + url.search + url.hash;
      }
    } catch {
      /* Fall back to the teacher dashboard. */
    }
  }
  return "/teacher";
}

export default function TeacherAuth({
  register = false,
}: {
  register?: boolean;
}) {
  const { signIn } = useSignIn();
  const { signUp } = useSignUp();
  const { isLoaded, isSignedIn } = useAuth();
  const [step, setStep] = useState<Step>("account");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [factor, setFactor] = useState<"email_code" | "totp">("email_code");
  const [returnQuery, setReturnQuery] = useState("");
  useEffect(() => {
    if (isSignedIn) window.location.replace(teacherDestination());
    else if (teacherDestination() !== "/teacher")
      setReturnQuery(
        "?redirect_url=" + encodeURIComponent(teacherDestination()),
      );
  }, [isSignedIn]);

  function change(next: Step) {
    setError("");
    setNotice("");
    setStep(next);
  }

  async function run(action: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
    } catch (err) {
      setError(
        err instanceof Error && err.name === "FormError"
          ? err.message
          : "Something went wrong. Please try again.",
      );
    } finally {
      setBusy(false);
    }
  }

  function check(result: { error: { longMessage?: string } | null }) {
    if (result.error) {
      const message = result.error.longMessage;
      const err = new Error(
        message && !/clerk|https?:\/\//i.test(message)
          ? message
          : "Could not complete this request. Please try again.",
      );
      err.name = "FormError";
      throw err;
    }
  }

  const navigate = ({
    decorateUrl,
  }: {
    decorateUrl: (url: string) => string;
  }) => {
    window.location.assign(decorateUrl(teacherDestination()));
  };

  async function finishSignIn() {
    if (signIn.status === "complete") {
      check(await signIn.finalize({ navigate }));
      return;
    }
    if (
      signIn.status === "needs_client_trust" ||
      signIn.status === "needs_second_factor"
    ) {
      if (
        signIn.supportedSecondFactors.some(
          (method) => method.strategy === "totp",
        )
      ) {
        setFactor("totp");
      } else {
        check(await signIn.mfa.sendEmailCode());
        setFactor("email_code");
      }
      change("device");
      return;
    }
    setError("Sign-in could not be completed. Please try again.");
  }

  async function sendCode() {
    if (step === "verify") check(await signUp.verifications.sendEmailCode());
    else if (step === "device") check(await signIn.mfa.sendEmailCode());
    else check(await signIn.resetPasswordEmailCode.sendCode());
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (key: string) => String(data.get(key) ?? "");
    const password = value("password"),
      code = value("code").trim();
    await run(async () => {
      switch (step) {
        case "account":
          if (register) {
            check(
              await signUp.password({
                firstName: value("firstName").trim(),
                lastName: value("lastName").trim() || undefined,
                emailAddress: email.trim(),
                password,
              }),
            );
            if (signUp.status === "complete") {
              check(await signUp.finalize({ navigate }));
              return;
            }
            change("verify");
            check(await signUp.verifications.sendEmailCode());
          } else {
            check(
              await signIn.password({ identifier: email.trim(), password }),
            );
            await finishSignIn();
          }
          return;
        case "verify":
          check(await signUp.verifications.verifyEmailCode({ code }));
          if (signUp.status === "complete") {
            check(await signUp.finalize({ navigate }));
          } else {
            change("account");
            setError(
              "Registration is incomplete. Check your details and try again.",
            );
          }
          return;
        case "recovery":
          check(await signIn.create({ identifier: email.trim() }));
          check(await signIn.resetPasswordEmailCode.sendCode());
          change("resetCode");
          return;
        case "resetCode":
          check(await signIn.resetPasswordEmailCode.verifyCode({ code }));
          change("newPassword");
          return;
        case "newPassword":
          check(
            await signIn.resetPasswordEmailCode.submitPassword({ password }),
          );
          await finishSignIn();
          return;
        case "device":
          check(
            factor === "totp"
              ? await signIn.mfa.verifyTOTP({ code })
              : await signIn.mfa.verifyEmailCode({ code }),
          );
          await finishSignIn();
          return;
      }
    });
  }

  const account = step === "account";
  const verifying =
    step === "verify" || step === "resetCode" || step === "device";
  const title = account
    ? register
      ? "Create a teacher account"
      : "Teacher sign in"
    : headings[step];
  return (
    <main className="bg-muted/35 grid min-h-dvh place-items-center px-4 py-8">
      <section className="bg-card w-full max-w-md space-y-6 rounded-2xl border p-6 shadow-sm sm:p-9">
        <header className="space-y-5">
          <Link href="/" aria-label="Knowy home" className="inline-block">
            <Image
              src="/logo-light.svg"
              width={104}
              height={32}
              alt="Knowy"
              className="dark:hidden"
            />
            <Image
              src="/logo-dark.svg"
              width={104}
              height={32}
              alt="Knowy"
              className="hidden dark:block"
            />
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        </header>
        {verifying && (
          <p className="text-muted-foreground text-sm">
            {step === "device" && factor === "totp"
              ? "Enter the code from your authenticator app."
              : "Enter the verification code sent to " + email + "."}
          </p>
        )}
        <form key={step} onSubmit={submit} className="grid gap-4">
          {account && register && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field
                name="firstName"
                label="First name"
                autoComplete="given-name"
              />
              <Field
                name="lastName"
                label="Last name (optional)"
                autoComplete="family-name"
                required={false}
              />
            </div>
          )}
          {(account || step === "recovery") && (
            <Field
              label="Email address"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          )}
          {(account || step === "newPassword") && (
            <Field
              label={step === "newPassword" ? "New password" : "Password"}
              name="password"
              type="password"
              autoComplete={
                register || !account ? "new-password" : "current-password"
              }
            />
          )}
          {account && !register && (
            <button
              type="button"
              onClick={() => change("recovery")}
              className="text-primary justify-self-start text-sm underline-offset-4 hover:underline"
            >
              Forgot password?
            </button>
          )}
          {verifying && (
            <Field
              label="Verification code"
              name="code"
              autoComplete="one-time-code"
              inputMode="numeric"
              autoFocus
            />
          )}
          {account && register && <div id="clerk-captcha" />}
          {error && (
            <p role="alert" className="text-destructive text-sm">
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="text-sm">
              {notice}
            </p>
          )}
          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={!isLoaded || busy}
          >
            {busy
              ? "Please wait…"
              : account
                ? register
                  ? "Create account"
                  : "Sign in"
                : step === "recovery"
                  ? "Send reset code"
                  : step === "newPassword"
                    ? "Save password"
                    : "Verify code"}
          </Button>
        </form>
        {account ? (
          <>
            <div className="text-muted-foreground flex items-center gap-3 text-xs">
              <span className="grow border-t" />
              or
              <span className="grow border-t" />
            </div>
            <Button
              variant="outline"
              size="lg"
              className="w-full"
              disabled={!isLoaded || busy}
              onClick={() =>
                run(async () => {
                  const flow = register ? signUp : signIn;
                  check(
                    await flow.sso({
                      strategy: "oauth_google",
                      redirectUrl: teacherDestination(),
                      redirectCallbackUrl: "/sso-callback",
                    }),
                  );
                })
              }
            >
              <Image src="/googl-logo.svg" width={16} height={16} alt="" />
              Continue with Google
            </Button>
            <p className="text-muted-foreground text-center text-sm">
              {register ? "Already have an account?" : "New to Knowy?"}{" "}
              <Link
                className="text-primary font-medium underline-offset-4 hover:underline"
                href={(register ? "/sign-in" : "/sign-up") + returnQuery}
              >
                {register ? "Sign in" : "Create an account"}
              </Link>
            </p>
          </>
        ) : (
          <div className="flex flex-wrap justify-between gap-2 text-sm">
            <button disabled={busy} onClick={() => change("account")}>
              Back to {register ? "sign up" : "sign in"}
            </button>
            {verifying && !(step === "device" && factor === "totp") && (
              <button
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    await sendCode();
                    setNotice("A new code has been sent.");
                  })
                }
              >
                Resend code
              </button>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
