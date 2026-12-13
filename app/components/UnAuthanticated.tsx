import Invalid from "./Invalid";

export default function Unauthenticated() {
  return (
    <Invalid
      title="Sign in required"
      message="Sign in to access your quizzes."
      action="Sign in"
      href="/sign-in"
    />
  );
}
