import Link from "next/link";
import type { ReactNode } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardDescription,
} from "@/components/ui/card";
import Logo from "./Logo";

export default function EntryCard({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <main className="bg-muted/35 grid min-h-dvh place-items-center px-4 py-8">
      <Card className="w-full max-w-md min-w-0">
        <CardHeader>
          <Link href="/" aria-label="Knowy home" className="mb-4 w-fit">
            <Logo />
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight wrap-anywhere">
            {title}
          </h1>
          {description && <CardDescription>{description}</CardDescription>}
        </CardHeader>
        <CardContent className="space-y-5">{children}</CardContent>
      </Card>
    </main>
  );
}
