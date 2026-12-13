"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { CheckCircle, Trash2 } from "lucide-react";
import AddQuestion from "./AddQuestion";
import type { Doc } from "@/convex/_generated/dataModel";
import GenerateQuestions from "./GenerateQuestions";
import { api } from "@/convex/_generated/api";
import { useMutation } from "convex/react";
import { toast } from "sonner";

export default function QuestionsList({
  questions,
}: {
  questions: Doc<"questions">[];
}) {
  const deleteQuestion = useMutation(api.question.deleteQuestion);
  return (
    <Card>
      <CardHeader className="flex flex-wrap items-center justify-between gap-3">
        <CardTitle>Questions</CardTitle>
        <div className="flex flex-wrap gap-2">
          <GenerateQuestions />
          <AddQuestion />
        </div>
      </CardHeader>
      <CardContent>
        {!questions.length && (
          <p className="text-muted-foreground py-8 text-center text-sm">
            No questions yet.
          </p>
        )}
        <ol className="divide-y">
          {questions.map((question, index) => (
            <li
              key={question._id}
              className="grid gap-3 py-5 first:pt-0 last:pb-0"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-muted-foreground text-sm">
                  Question {index + 1}
                </span>
                <Badge variant="secondary">{question.questionType}</Badge>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button
                      className="text-muted-foreground hover:text-destructive ml-auto"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Delete question ${index + 1}`}
                    >
                      <Trash2 />
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>
                        Delete question {index + 1}?
                      </AlertDialogTitle>
                      <AlertDialogDescription>
                        This removes the question from this quiz. You can’t undo
                        this action.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        className={buttonVariants({ variant: "destructive" })}
                        onClick={() =>
                          deleteQuestion({ questionId: question._id }).catch(
                            () => toast.error("Couldn’t delete the question."),
                          )
                        }
                      >
                        Delete question
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
              <h3 className="font-medium wrap-anywhere">{question.question}</h3>
              {question.questionType === "Short Answer" ? (
                <p className="text-muted-foreground text-sm wrap-anywhere">
                  {question.answer || "Manual review"}
                </p>
              ) : (
                <ul className="grid gap-1.5 text-sm">
                  {(question.options ?? ["True", "False"]).map((option, i) => (
                    <li
                      key={i}
                      className={
                        i === question.correctAnswerIndex
                          ? "text-primary flex gap-2 font-medium wrap-anywhere"
                          : "text-muted-foreground pl-6 wrap-anywhere"
                      }
                    >
                      {i === question.correctAnswerIndex && (
                        <>
                          <CheckCircle className="mt-0.5 size-4 shrink-0" />
                          <span className="sr-only">Correct answer</span>
                        </>
                      )}
                      {option}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      </CardContent>
    </Card>
  );
}
