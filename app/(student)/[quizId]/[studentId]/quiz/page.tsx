"use client";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/convex/_generated/api";
import { useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import React, { useEffect, useState } from "react";
import z from "zod";
import DepartureNotice from "../../DepartureNotice";
import Timer from "./components/Timer";
import { Id } from "@/convex/_generated/dataModel";
import { toast, Toaster } from "sonner";
import Invalid from "@/app/components/Invalid";
import NoQuestions from "./components/NoQuestions";
import QuizPaused from "./components/QuizPaused";
import QuizExpired from "./components/QuizExpired";
import QuizSkeleton from "./components/QuizSkeleton";

const answerSchema = z
  .object({
    questionId: z.string(),
    answer: z.optional(z.union([z.string(), z.number()])),
    decision: z.literal(["correct", "incorrect", "waiting"]),
  })
  .superRefine((data, ctx) => {
    if (data.answer == undefined) {
      ctx.addIssue({
        code: "custom",
        message: "answer is required ",
        path: ["field"],
      });
    }
  });
type eventType = "copy" | "paste" | "cut";
function Quiz() {
  const { quizId, studentId } = useParams<{
    quizId: string;
    studentId: string;
  }>();
  const [answeredQuestionsIds, setAnsweredQuestionsIds] = useState<
    Id<"questions">[]
  >([]);
  const [error, setError] = useState("");
  const [answer, setAnswer] = useState<z.infer<typeof answerSchema>>({
    questionId: "",
    answer: undefined,
    decision: "waiting",
  });

  const fullQuizData = useQuery(api.student.getFullQuizData, {
    studentId,
    quizId,
  });
  const submitAnswer = useMutation(api.answers.submitAnswer);
  const navigator = useRouter();
  const [isTimerEnd, setIsTimerEnd] = useState(false);
  const [randomeNumber, setRandomNumber] = useState(Math.random());

  useEffect(() => {
    const readQuestionId = () => {
      const questionIds = localStorage.getItem(studentId);
      setAnsweredQuestionsIds(questionIds ? JSON.parse(questionIds) : []);
    };

    readQuestionId();
  }, [studentId]);

  const reportFocus = useMutation(api.student.reportFocus);
  const tracking =
    !!fullQuizData &&
    typeof fullQuizData !== "string" &&
    !isTimerEnd &&
    fullQuizData.studentInfo.completedQuestions < fullQuizData.questions.length;
  useEffect(() => {
    if (!tracking) return;
    let previous: boolean | undefined;
    function report(away: boolean) {
      if (away === previous) return;
      previous = away;
      void reportFocus({
        quizId: quizId as Id<"quizzes">,
        studentId: studentId as Id<"students">,
        away,
      }).catch(() => {
        if (previous === away) previous = undefined;
      });
    }
    const leave = () => report(true);
    const resume = () => {
      if (!document.hidden) report(false);
    };
    const visibility = () => {
      if (document.hidden) leave();
      else if (document.hasFocus()) resume();
    };
    visibility();
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("blur", leave);
    window.addEventListener("focus", resume);
    return () => {
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("blur", leave);
      window.removeEventListener("focus", resume);
    };
  }, [tracking, quizId, studentId, reportFocus]);

  //perventing copy text

  useEffect(() => {
    if (
      typeof fullQuizData === "string" ||
      !fullQuizData?.quizInfo.settings.aiPrevention
    ) {
      console.log(fullQuizData);
      return;
    }
    const handleEvent = (e: ClipboardEvent) => {
      e.preventDefault();
      const eventType = e.type as eventType;
      toast.error(`not allowed to ${eventType} `, {
        description:
          "this acctions would be reported to the teacher be carefull",
        duration: 5000,
      });
    };
    document.addEventListener("copy", handleEvent);
    document.addEventListener("cut", handleEvent);
    document.addEventListener("paste", handleEvent);
    return () => {
      document.removeEventListener("copy", handleEvent);
      document.removeEventListener("cut", handleEvent);
      document.removeEventListener("paste", handleEvent);
    };
  }, [fullQuizData]);

  //validations
  if (fullQuizData === undefined) return <QuizSkeleton />;
  if (fullQuizData === null) return <Invalid />;
  if (fullQuizData === "attempt closed")
    return (
      <main className="grid min-h-dvh place-items-center px-4">
        <Card className="max-w-md p-6">
          <h1 className="text-xl font-semibold">Your attempt is closed</h1>
          <p>
            You reached the teacher’s limit for leaving this quiz. Your
            submitted answers have been saved.
          </p>
          <Link
            className="text-primary underline"
            href={`/${quizId}/${studentId}/result`}
          >
            View results
          </Link>
        </Card>
      </main>
    );
  if (fullQuizData === "paused") return <QuizPaused />;
  if (fullQuizData === "expired" || isTimerEnd) return <QuizExpired />;
  if (fullQuizData === "no questions") return <NoQuestions />;
  if (
    fullQuizData.studentInfo.completedQuestions >= fullQuizData.questions.length
  ) {
    console.log(fullQuizData.studentInfo.completedQuestions);
    navigator.replace(`/${quizId}/${studentId}/result`);
    return (
      <div className="flex min-h-[100vh] items-center justify-center">
        redarecting.....
      </div>
    );
  }

  //getting unique answered question id and then filtring
  const answeredSet = new Set(answeredQuestionsIds);
  const questions = fullQuizData.questions.filter(
    (question) => !answeredSet.has(question._id),
  );
  const quizInfo = fullQuizData.quizInfo;

  const handleNext = async () => {
    //validations
    const result = answerSchema.safeParse(answer);
    if (!result.success) {
      setError(result.error.issues[0].message);
      return;
    }
    if (answer.answer === undefined) {
      setError("answer is required");
      return;
    }

    try {
      await submitAnswer({
        questionId: answer.questionId as Id<"questions">,
        answer: answer.answer,
        studentId: studentId,
        quizId: quizId,
        decision: answer.decision,
      });

      const updated = [
        ...answeredQuestionsIds,
        answer.questionId as Id<"questions">,
      ];
      if (updated.length === fullQuizData.questions.length) {
        localStorage.removeItem(studentId);
        navigator.replace(`/${quizId}/${studentId}/result`);
        return;
      }
      setAnsweredQuestionsIds(updated);
      localStorage.setItem(studentId, JSON.stringify(updated));

      setRandomNumber(Math.random());
      setAnswer({ questionId: "", answer: undefined, decision: "waiting" });
      setError("");
    } catch (e) {
      const errorMessage =
        e instanceof ConvexError ? e.data : "something went wrong";
      setError(errorMessage);
      console.log(e);
    }
  };
  const index = quizInfo.settings.randomizingQuestions
    ? Math.floor(randomeNumber * questions.length)
    : 0;

  const currentQuestion = questions[index];
  if (!currentQuestion) {
    return (
      <div className="flex items-center justify-center">
        there is no question in this quiz
      </div>
    );
  }
  return (
    <div className="flex min-h-screen items-center justify-center">
      <Toaster position="top-center" className="bg-" />
      <Card className="w-2xl">
        <CardHeader className="flex justify-between">
          <Badge>
            question {answeredQuestionsIds.length + 1}/
            {fullQuizData.questions.length}
          </Badge>
          {quizInfo.duration != 0 && quizInfo.expiresAt != undefined && (
            <Timer
              expiresAt={quizInfo.expiresAt}
              setIsTimerEnd={setIsTimerEnd}
            />
          )}
        </CardHeader>
        <CardContent className="">
          <div className="mb-4">
            <DepartureNotice
              settings={quizInfo.settings}
              departures={fullQuizData.studentInfo.departures ?? 0}
            />
          </div>
          <h1 className="mb-6 text-xl font-bold break-words">
            {currentQuestion.question}
          </h1>
          {currentQuestion.questionType != "Short Answer" ? (
            <div className="mt-6 flex flex-col items-center justify-center gap-4">
              {currentQuestion.options ? (
                currentQuestion.options.map((option, index) => (
                  <Button
                    key={index}
                    variant={`${answer.answer === index ? "default" : "outline"}`}
                    className={`flex h-14 w-full justify-start`}
                    onClick={() =>
                      setAnswer({
                        questionId: currentQuestion._id,
                        answer: index,
                        decision:
                          currentQuestion.correctAnswerIndex === index
                            ? "correct"
                            : "incorrect",
                      })
                    }
                  >
                    {option}
                  </Button>
                ))
              ) : (
                <>
                  <Button
                    variant={`${answer.answer === 0 ? "default" : "outline"}`}
                    className={`flex h-14 w-full justify-start`}
                    onClick={() => {
                      setAnswer({
                        questionId: currentQuestion._id,
                        answer: 0,
                        decision:
                          currentQuestion.correctAnswerIndex === 0
                            ? "correct"
                            : "incorrect",
                      });
                    }}
                  >
                    True
                  </Button>
                  <Button
                    variant={`${answer.answer === 1 ? "default" : "outline"}`}
                    className={`flex h-14 w-full justify-start`}
                    onClick={() => {
                      setAnswer({
                        questionId: currentQuestion._id,
                        answer: 1,
                        decision:
                          currentQuestion.correctAnswerIndex === 1
                            ? "correct"
                            : "incorrect",
                      });
                    }}
                  >
                    False
                  </Button>
                </>
              )}
            </div>
          ) : (
            <div>
              <Textarea
                value={answer.answer ?? ""}
                placeholder="write the answer her"
                onChange={(e) =>
                  setAnswer({
                    questionId: currentQuestion._id,
                    answer: e.target.value,
                    decision: "waiting",
                  })
                }
              />
            </div>
          )}
          <p className="mt-3 text-center text-red-500">{error && error}</p>
        </CardContent>
        <CardFooter className="flex cursor-pointer justify-end">
          <Button onClick={handleNext}>Submit</Button>
        </CardFooter>
      </Card>
    </div>
  );
}

export default Quiz;
