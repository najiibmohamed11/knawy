"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { AlertCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export default function TeacherError({ reset }: { reset: () => void }) {
  const dashboard = usePathname() === "/teacher";

  return (
    <div className="mx-auto grid max-w-md gap-4 py-12">
      <Alert variant="destructive">
        <AlertCircle />
        <AlertTitle>
          {dashboard ? "Couldn’t load your quizzes" : "Couldn’t open this quiz"}
        </AlertTitle>
        <AlertDescription>
          {dashboard
            ? "Try again or sign in to refresh your session."
            : "Try again or choose another quiz from your dashboard."}
        </AlertDescription>
      </Alert>
      <div className="flex flex-wrap gap-2">
        <Button onClick={reset}>Try again</Button>
        <Button variant="outline" asChild>
          <Link href={dashboard ? "/sign-in" : "/teacher"}>
            {dashboard ? "Sign in" : "My quizzes"}
          </Link>
        </Button>
      </div>
    </div>
  );
}
