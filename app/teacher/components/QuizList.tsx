"use client";

import { useEffect, useState } from "react";
import { type Preloaded, useConvexAuth, usePreloadedQuery } from "convex/react";
import { useAutoAnimate } from "@formkit/auto-animate/react";
import { ArrowRight, CircleHelp, Clock, NotebookPen } from "lucide-react";
import Link from "next/link";
import type { Doc } from "@/convex/_generated/dataModel";
import { api } from "@/convex/_generated/api";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import UnAuthanticated from "@/app/components/UnAuthanticated";

export default function QuizList({
  preloadedTasks,
}: {
  preloadedTasks: Preloaded<typeof api.quiz.getQuizzes>;
}) {
  const data = usePreloadedQuery(preloadedTasks);
  const [quizzes, setQuizzes] = useState(data);
  const { isAuthenticated } = useConvexAuth();
  const [parent] = useAutoAnimate();

  useEffect(() => {
    if (isAuthenticated) setQuizzes(data);
  }, [isAuthenticated, data]);

  if (typeof quizzes === "string") return <UnAuthanticated />;

  if (!quizzes.length) {
    return (
      <Card className="items-center gap-2 border-dashed px-5 py-16 text-center shadow-none">
        <NotebookPen className="text-primary mb-2 size-8" />
        <h2 className="font-semibold">No quizzes yet</h2>
        <p className="text-muted-foreground text-sm">
          Select Create quiz to start adding questions.
        </p>
      </Card>
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" ref={parent}>
      {quizzes.map((quiz) => {
        return (
          <Link
            key={quiz._id}
            href={`/teacher/${quiz._id}`}
            className="group focus-visible:ring-ring rounded-xl outline-none focus-visible:ring-2"
          >
            <Card className="group-hover:border-primary/50 h-full gap-4 overflow-hidden pt-5 pb-0 transition-colors">
              <CardHeader className="flex items-start justify-between gap-3 px-5">
                <h2
                  className="line-clamp-2 font-semibold wrap-anywhere"
                  title={quiz.name}
                >
                  {quiz.name}
                </h2>
                <QuizStatus quiz={quiz} />
              </CardHeader>
              <CardContent className="text-muted-foreground grid gap-2 px-5 text-sm">
                <span className="flex items-center gap-2">
                  <Clock className="size-4" />
                  {quiz.duration
                    ? `${quiz.duration / 60000} min`
                    : "No time limit"}
                </span>
                <span className="flex items-center gap-2">
                  <CircleHelp className="size-4" />
                  {quiz.numberOfQuestions}{" "}
                  {quiz.numberOfQuestions === 1 ? "question" : "questions"}
                </span>
              </CardContent>
              <CardFooter className="bg-primary/5 text-primary mt-auto justify-between px-5 py-3 text-xs">
                <time dateTime={new Date(quiz._creationTime).toISOString()}>
                  {new Date(quiz._creationTime).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                    timeZone: "UTC",
                  })}
                </time>
                <ArrowRight className="size-4 transition-transform motion-safe:group-hover:translate-x-1" />
              </CardFooter>
            </Card>
          </Link>
        );
      })}
    </div>
  );
}

function QuizStatus({ quiz }: { quiz: Doc<"quizzes"> }) {
  const { status, expiresAt, duration, remainingTime } = quiz;
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    if (!expiresAt) {
      setExpired(false);
      return;
    }
    const delay = expiresAt - Date.now();
    setExpired(delay <= 0);
    if (delay <= 0) return;
    const timeout = setTimeout(() => setExpired(true), delay);
    return () => clearTimeout(timeout);
  }, [expiresAt]);

  const active = status === "active";
  if (duration && (active ? expired : !remainingTime)) {
    return <Badge variant="outline">Ended</Badge>;
  }
  return (
    <Badge variant={active ? "default" : "secondary"}>
      {active ? "Active" : "Paused"}
    </Badge>
  );
}
