import { Card, CardContent } from "@/components/ui/card";
import { CircleHelp, Users } from "lucide-react";
import CopyToClipboard from "./CopyToClipboard";
import QuizStatusBtn from "./QuizStatusBtn";
import type { Doc } from "@/convex/_generated/dataModel";

export default function UpperCard({
  quizDetails,
  questionLength,
  studentsLength,
}: {
  quizDetails: Doc<"quizzes">;
  questionLength: number;
  studentsLength: number;
}) {
  return (
    <Card className="mt-5">
      <CardContent className="grid items-center gap-5 px-4 sm:px-6 md:grid-cols-[1fr_minmax(17rem,22rem)]">
        <div className="grid gap-4">
          <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <span className="flex items-center gap-2">
              <CircleHelp className="text-muted-foreground size-4" />
              {questionLength} {questionLength === 1 ? "question" : "questions"}
            </span>
            <span className="flex items-center gap-2">
              <Users className="text-muted-foreground size-4" />
              {studentsLength}{" "}
              {studentsLength === 1 ? "participant" : "participants"}
            </span>
          </div>
          <QuizStatusBtn quiz={quizDetails} />
        </div>
        <CopyToClipboard quizId={quizDetails._id} />
      </CardContent>
    </Card>
  );
}
