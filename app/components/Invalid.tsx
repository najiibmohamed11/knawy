import { FileWarning } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function Invalid({
  title = "Quiz unavailable",
  message = "This quiz doesn’t exist or is no longer available.",
  href = "/",
  action = "Back to home",
}: {
  title?: string;
  message?: string;
  href?: string;
  action?: string;
}) {
  return (
    <div className="flex min-h-[75dvh] flex-col items-center justify-center gap-3 px-6 text-center">
      <FileWarning className="text-primary size-9" />
      <h2 className="text-2xl font-semibold">{title}</h2>
      <p className="text-muted-foreground max-w-sm">{message}</p>
      <Button asChild className="mt-3">
        <Link href={href}>{action}</Link>
      </Button>
    </div>
  );
}
