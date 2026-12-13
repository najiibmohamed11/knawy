import Link from "next/link";
import Logo from "@/app/components/Logo";
import { ModeToggle } from "@/app/components/ModeToggle";
import Profile from "@/app/components/Profile";

export default function TeacherLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto min-h-dvh max-w-6xl px-4 pb-12 sm:px-8">
      <header className="flex items-center justify-between border-b py-4">
        <Link href="/teacher" aria-label="My quizzes">
          <Logo width={96} />
        </Link>
        <div className="flex items-center gap-3">
          <ModeToggle />
          <Profile />
        </div>
      </header>
      <main className="pt-6 sm:pt-8">{children}</main>
    </div>
  );
}
