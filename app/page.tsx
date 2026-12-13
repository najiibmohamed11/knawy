import Link from "next/link";
import { Button } from "@/components/ui/button";
import Logo from "./components/Logo";
import { ModeToggle } from "./components/ModeToggle";

export default function Home() {
  return (
    <main className="relative grid min-h-dvh place-items-center px-4 py-20">
      <div className="absolute top-4 right-4 sm:top-6 sm:right-6">
        <ModeToggle />
      </div>
      <div className="w-full max-w-md text-center">
        <Logo width={168} />
        <h1 className="mt-10 mb-5 text-xl font-medium tracking-tight">
          I am a…
        </h1>
        <div className="grid grid-cols-2 gap-3 sm:gap-5">
          <Button
            asChild
            className="group h-40 flex-col gap-3 rounded-xl text-lg sm:h-44"
          >
            <Link href="/teacher">
              <svg
                className="size-20"
                viewBox="0 0 88 80"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M38 15V9q5-2 11 0v6M32 56l-6 15m27-15 6 15M21 70h10m23 0h10" />
                <rect
                  x="10"
                  y="15"
                  width="68"
                  height="41"
                  rx="4"
                  fill="currentColor"
                  fillOpacity=".08"
                />
                <path d="M8 56h72M56 55v-5h13v5M21 27h15m-15 8h11m-11 8h18" />
                <path
                  className="transition-transform motion-safe:group-hover:-translate-y-1"
                  d="m46 33 7 7q7-10 15-16"
                  strokeWidth="4"
                />
              </svg>
              Teacher
            </Link>
          </Button>
          <Button
            asChild
            variant="outline"
            className="group border-primary/30 text-primary hover:bg-primary/5 hover:text-primary h-40 flex-col gap-3 rounded-xl text-lg sm:h-44"
          >
            <Link href="/find-quiz">
              <svg
                className="size-20"
                viewBox="0 0 88 80"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M8 31v33q18-4 36 5 16-9 36-5V31" />
                <path
                  d="M44 64Q30 54 13 58V23q17-4 31 6 14-10 31-6v35q-17-4-31 6V29"
                  fill="currentColor"
                  fillOpacity=".08"
                />
                <path d="M21 33q8-1 15 3m-15 6q8-1 15 3m16-9q7-4 15-3m-15 12q7-4 15-3" />
                <path
                  className="transition-transform motion-safe:group-hover:-translate-y-1"
                  d="M44 16V7m-9 11-5-6m23 6 5-6"
                />
              </svg>
              Student
            </Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
