"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { CheckCircle, CircleX, Clock, ChevronDown } from "lucide-react";
import LockQuizModal from "./LockQuizModal";
import UnlockQuiz from "./UnlockQuiz";
import AddQuestion from "./AddQuestion";
import GradeAnswer from "./GradeAnswer";
import ProctoringTimelineDialog from "./ProctoringTimelineDialog";

type Student = Doc<"students"> & {
  answers: Doc<"answers">[];
  events?: Doc<"proctoringEvents">[];
};

export default function StudentPerformance({
  restriction,
  questions,
  students,
  quizId,
}: {
  restriction: Doc<"quizzes">["restriction"];
  questions: Doc<"questions">[];
  students: Student[];
  quizId: string;
}) {
  const performance = students.filter(
    (student) =>
      !student.admissionDenied ||
      student.name ||
      student.completedQuestions ||
      student.answers.length ||
      student.events?.length ||
      student.sessionClaimedAt ||
      student.closedReason ||
      student.departures ||
      student.violationCount,
  );
  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-3">
        <CardTitle>Student performance</CardTitle>
        <div className="flex flex-wrap gap-2">
          <LockQuizModal
            quizId={quizId}
            students={students}
            column={restriction?.uniqueColumn}
          />
          {restriction && (
            <UnlockQuiz quizId={quizId} studentsLength={students.length} />
          )}
        </div>
      </CardHeader>
      <CardContent>
        {!questions.length ? (
          <div className="flex flex-col items-center gap-4 py-8 text-center">
            <p className="text-muted-foreground text-sm">
              Add a question to start collecting answers.
            </p>
            <AddQuestion />
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead>{restriction?.uniqueColumn ?? "Name"}</TableHead>
                {restriction?.otherColumn && (
                  <TableHead>{restriction.otherColumn}</TableHead>
                )}
                <TableHead>Score</TableHead>
                <TableHead>Integrity</TableHead>
                <TableHead>Departures</TableHead>
                {questions.map((question, index) => (
                  <TableHead key={question._id} className="pb-2 text-center">
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          size="sm"
                          variant="secondary"
                          aria-label={`Question ${index + 1}: ${question.question}`}
                        >
                          Q{index + 1} <ChevronDown />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent
                        collisionPadding={12}
                        className="max-h-80 max-w-[calc(100vw-1.5rem)] space-y-2 overflow-auto text-sm wrap-anywhere"
                      >
                        <p className="text-muted-foreground text-xs">
                          {question.questionType}
                        </p>
                        <p className="font-medium">{question.question}</p>
                        {question.correctAnswerIndex != null ? (
                          <p className="text-primary">
                            Correct answer:{" "}
                            {question.options &&
                              String.fromCharCode(
                                65 + question.correctAnswerIndex,
                              ) + ". "}
                            {
                              (question.options ?? ["True", "False"])[
                                question.correctAnswerIndex
                              ]
                            }
                          </p>
                        ) : (
                          question.answer && (
                            <p className="text-primary">
                              Answer: {question.answer}
                            </p>
                          )
                        )}
                      </PopoverContent>
                    </Popover>
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {!performance.length && (
                <TableRow>
                  <TableCell
                    className="text-muted-foreground h-24 text-center"
                    colSpan={
                      questions.length + (restriction?.otherColumn ? 5 : 4)
                    }
                  >
                    No students have joined yet.
                  </TableCell>
                </TableRow>
              )}
              {performance.map((student) => {
                const answers = new Map(
                  student.answers.map((answer) => [answer.questionId, answer]),
                );
                const correct = questions.filter(
                  (q) => answers.get(q._id)?.decision === "correct",
                ).length;
                return (
                  <TableRow key={student._id}>
                    <TableCell className="font-medium">
                      {restriction
                        ? student.uniqueId || "—"
                        : student.name ||
                          student.secondaryIdentifier ||
                          student.uniqueId ||
                          "—"}
                    </TableCell>
                    {restriction?.otherColumn && (
                      <TableCell>
                        {student.secondaryIdentifier || "—"}
                      </TableCell>
                    )}
                    <TableCell>
                      {Math.round((correct / questions.length) * 100)}%
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-col items-start gap-1">
                        <ProctoringTimelineDialog
                          quizId={quizId as Id<"quizzes">}
                          student={student}
                          studentLabel={
                            restriction
                              ? student.uniqueId || "Student"
                              : student.name ||
                                student.secondaryIdentifier ||
                                student.uniqueId ||
                                "Student"
                          }
                        />
                        {student.awaySince !== undefined && (
                          <span className="text-destructive text-xs font-medium">
                            Away now
                          </span>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      {student.departures ?? 0}
                      {student.closedReason && (
                        <span className="text-destructive block text-xs">
                          Closed ·{" "}
                          {student.closedReason === "departures"
                            ? "departure limit"
                            : student.closedReason === "awayTime"
                              ? "time away"
                              : student.closedReason === "violations"
                                ? "integrity violations"
                                : "teacher"}
                        </span>
                      )}
                    </TableCell>
                    {questions.map((question) => (
                      <TableCell key={question._id} className="text-center">
                        <StudentAnswer
                          question={question}
                          answer={answers.get(question._id)}
                        />
                      </TableCell>
                    ))}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

function StudentAnswer({
  question,
  answer,
}: {
  question: Doc<"questions">;
  answer?: Doc<"answers">;
}) {
  if (!answer) return <span className="text-muted-foreground">—</span>;
  const value = answer.answer;
  const label =
    typeof value === "string"
      ? value || (answer.timedOut ? "Timed out" : "—")
      : value < 0
        ? "Timed out"
        : question.options
          ? String.fromCharCode(65 + value)
          : value === 0
            ? "True"
            : "False";
  const icon =
    answer.decision === "correct" ? (
      <CheckCircle className="text-primary size-4 shrink-0" />
    ) : answer.decision === "incorrect" ? (
      <CircleX className="text-destructive size-4 shrink-0" />
    ) : (
      <Clock className="text-muted-foreground size-4 shrink-0" />
    );
  const content = (
    <>
      {icon}
      <span className="sr-only">{answer.decision}</span>
      <span className="max-w-24 truncate">{label}</span>
    </>
  );

  if (question.questionType !== "Short Answer")
    return <span className="inline-flex items-center gap-2">{content}</span>;

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm">
          <span className="sr-only">Review answer</span>
          {content}
        </Button>
      </PopoverTrigger>
      <GradeAnswer answer={answer} />
    </Popover>
  );
}
