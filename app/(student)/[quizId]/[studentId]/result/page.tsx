import { fetchQuery } from "convex/nextjs";
import Link from "next/link";
import { api } from "@/convex/_generated/api";
import Invalid from "@/app/components/Invalid";
import EntryCard from "@/app/components/EntryCard";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/Progress";

export default async function StudentScoreDisplay({
  params,
}: {
  params: Promise<{ studentId: string; quizId: string }>;
}) {
  const { quizId, studentId } = await params;
  const info = await fetchQuery(api.answers.getScore, { studentId, quizId });
  if (typeof info === "string") return <Invalid />;
  const { correctAnswers, questionsLength, waiting } = info;
  const percentage = questionsLength
    ? Math.round((correctAnswers / questionsLength) * 100)
    : 0;
  return (
    <EntryCard title={waiting ? "Current score" : "Quiz results"}>
      <div className="space-y-3">
        <p className="text-primary text-4xl font-semibold tracking-tight">
          {percentage}%
        </p>
        <Progress aria-label="Score" value={percentage} />
        <p className="text-sm">
          {correctAnswers} of {questionsLength} correct
        </p>
        {waiting > 0 && (
          <p className="text-muted-foreground text-sm">
            {waiting} {waiting === 1 ? "answer is" : "answers are"} waiting for
            teacher review.
          </p>
        )}
      </div>
      <Button variant="outline" asChild className="w-full">
        <Link href="/find-quiz">Find another quiz</Link>
      </Button>
    </EntryCard>
  );
}
