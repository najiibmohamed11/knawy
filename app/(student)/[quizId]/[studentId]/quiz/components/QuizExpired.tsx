import { AlarmClockOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";

export default function QuizExpired({ resultUrl }: { resultUrl: string }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-4 text-center">
      <AlarmClockOff className="text-primary size-10" />
      <h1 className="text-xl font-semibold">Time’s up!</h1>
      <p className="text-muted-foreground">
        Your submitted answers have been saved.
      </p>
      <Button asChild>
        <Link href={resultUrl}>View results</Link>
      </Button>
    </main>
  );
}
