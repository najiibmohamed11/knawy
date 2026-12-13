"use client";
import { Progress } from "@/components/ui/Progress";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Label } from "@/components/ui/label";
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
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import z from "zod";
import DepartureNotice from "../../DepartureNotice";
import Timer from "./components/Timer";
import QuestionTimer from "./components/QuestionTimer";
import ProctoringOverlay from "./components/ProctoringOverlay";
import { useProctoring } from "./useProctoring";
import Invalid from "@/app/components/Invalid";
import NoQuestions from "./components/NoQuestions";
import QuizPaused from "./components/QuizPaused";
import QuizExpired from "./components/QuizExpired";
import QuizSkeleton from "./components/QuizSkeleton";
import {
  isSuspiciousTypingBurst,
  shuffleOptionsForStudent,
} from "@/lib/proctoring";

const answerSchema = z
  .object({
    questionId: z.string(),
    answer: z.optional(z.union([z.string(), z.number()])),
  })
  .superRefine((data, ctx) => {
    if (data.answer == undefined) {
      ctx.addIssue({
        code: "custom",
        message: "Answer is required",
        path: ["field"],
      });
    }
  });

function Quiz() {
  const { quizId, studentId } = useParams<{
    quizId: string;
    studentId: string;
  }>();
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [answer, setAnswer] = useState<z.infer<typeof answerSchema>>({
    questionId: "",
    answer: undefined,
  });

  const fullQuizData = useQuery(api.student.getFullQuizData, {
    studentId,
    quizId,
  });
  const submitAnswer = useMutation(api.answers.submitAnswer);
  const navigator = useRouter();
  const [isTimerEnd, setIsTimerEnd] = useState(false);

  // Per-question behavioral telemetry
  const questionStartedAtRef = useRef<number>(Date.now());
  const keystrokesRef = useRef<number>(0);
  const pasteAttemptsRef = useRef<number>(0);
  const suspiciousPasteBurstRef = useRef<boolean>(false);
  const lastInputMetaRef = useRef<{ len: number; at: number }>({
    len: 0,
    at: Date.now(),
  });

  const isLoadedQuiz = !!fullQuizData && typeof fullQuizData !== "string";

  const remainingQuestions = useMemo(() => {
    if (!isLoadedQuiz) return [];
    const answeredSet = new Set(fullQuizData.answeredQuestionIds);
    const unanswered = fullQuizData.questions.filter(
      (q) => !answeredSet.has(q._id),
    );
    if (!fullQuizData.quizInfo.settings.randomizingQuestions) {
      return unanswered;
    }
    // Deterministic per-student ordering so reactive updates don't jump questions
    return shuffleOptionsForStudent(
      unanswered.map((q) => q._id),
      studentId,
      quizId,
    ).map((entry) => unanswered[entry.originalIndex]);
  }, [isLoadedQuiz, fullQuizData, studentId, quizId]);

  const currentQuestion = remainingQuestions[0];

  const tracking =
    isLoadedQuiz &&
    !isTimerEnd &&
    fullQuizData.answeredQuestionIds.length < fullQuizData.questions.length;

  const handlePasteAttempt = useCallback(() => {
    pasteAttemptsRef.current += 1;
  }, []);

  const proctoring = useProctoring({
    active: tracking,
    quizId,
    studentId,
    currentQuestionId: currentQuestion?._id,
    settings: isLoadedQuiz ? fullQuizData.quizInfo.settings : undefined,
    activeSessionId: isLoadedQuiz
      ? fullQuizData.studentInfo.activeSessionId
      : undefined,
    onPasteAttempt: handlePasteAttempt,
  });

  // Reset per-question telemetry whenever the active question changes
  useEffect(() => {
    if (!currentQuestion?._id) return;
    questionStartedAtRef.current = Date.now();
    keystrokesRef.current = 0;
    pasteAttemptsRef.current = 0;
    suspiciousPasteBurstRef.current = false;
    lastInputMetaRef.current = { len: 0, at: Date.now() };
    setAnswer({ questionId: "", answer: undefined });
    setError("");
  }, [currentQuestion?._id]);

  // Redirect once all questions are completed
  useEffect(() => {
    if (
      isLoadedQuiz &&
      fullQuizData.answeredQuestionIds.length >= fullQuizData.questions.length
    ) {
      navigator.replace(`/${quizId}/${studentId}/result`);
    }
  }, [isLoadedQuiz, fullQuizData, navigator, quizId, studentId]);

  const displayedOptions = useMemo(() => {
    if (!currentQuestion?.options || !isLoadedQuiz) return undefined;
    if (fullQuizData.quizInfo.settings.shuffleOptions) {
      return shuffleOptionsForStudent(
        currentQuestion.options,
        studentId,
        currentQuestion._id,
      );
    }
    return currentQuestion.options.map((text, originalIndex) => ({
      text,
      originalIndex,
    }));
  }, [currentQuestion, isLoadedQuiz, fullQuizData, studentId]);

  const submitCurrentAnswer = useCallback(
    async (timedOut = false) => {
      if (!currentQuestion || !isLoadedQuiz || submitting) return;

      let valueToSubmit = answer.answer;
      if (!timedOut) {
        const result = answerSchema.safeParse({
          questionId: currentQuestion._id,
          answer: valueToSubmit,
        });
        if (!result.success) {
          setError(result.error.issues[0].message);
          return;
        }
        if (valueToSubmit === undefined) {
          setError("Answer is required");
          return;
        }
      } else if (valueToSubmit === undefined) {
        valueToSubmit =
          currentQuestion.questionType === "Short Answer" ? "" : -1;
      }

      setSubmitting(true);
      try {
        await submitAnswer({
          questionId: currentQuestion._id,
          answer: valueToSubmit,
          studentId,
          quizId,
          sessionId: proctoring.sessionId || undefined,
          timeSpentMs: Math.max(0, Date.now() - questionStartedAtRef.current),
          pasteAttempts: pasteAttemptsRef.current || undefined,
          keystrokes: keystrokesRef.current || undefined,
          suspiciousPasteBurst: suspiciousPasteBurstRef.current || undefined,
          timedOut: timedOut || undefined,
        });
        setError("");
      } catch (e) {
        const errorMessage =
          e instanceof ConvexError ? String(e.data) : "Something went wrong";
        setError(errorMessage);
      } finally {
        setSubmitting(false);
      }
    },
    [
      currentQuestion,
      isLoadedQuiz,
      submitting,
      answer.answer,
      submitAnswer,
      studentId,
      quizId,
      proctoring.sessionId,
    ],
  );

  // Validations
  if (fullQuizData === undefined) return <QuizSkeleton />;
  if (fullQuizData === null) return <Invalid />;
  if (fullQuizData === "attempt closed")
    return (
      <main className="grid min-h-dvh place-items-center px-4">
        <Card className="max-w-md space-y-3 p-6">
          <h1 className="text-xl font-semibold">Your attempt is closed</h1>
          <p className="text-muted-foreground text-sm">
            Your quiz attempt was closed due to the teacher&apos;s integrity
            rules or manual action. Any submitted answers have been saved.
          </p>
          <Link
            className="text-primary inline-block underline"
            href={`/${quizId}/${studentId}/result`}
          >
            View results
          </Link>
        </Card>
      </main>
    );
  if (fullQuizData === "paused") return <QuizPaused />;
  if (fullQuizData === "expired" || isTimerEnd)
    return <QuizExpired resultUrl={`/${quizId}/${studentId}/result`} />;
  if (fullQuizData === "no questions") return <NoQuestions />;
  if (
    fullQuizData.answeredQuestionIds.length >= fullQuizData.questions.length
  ) {
    return (
      <div className="flex min-h-[100vh] items-center justify-center">
        Redirecting to results...
      </div>
    );
  }

  if (!currentQuestion) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        There are no remaining questions in this quiz.
      </div>
    );
  }

  const quizInfo = fullQuizData.quizInfo;
  const isBlockedByOverlay =
    proctoring.sessionConflict ||
    proctoring.needsFullscreen ||
    proctoring.isSplitScreen;

  return (
    <div
      className={`flex min-h-screen items-center justify-center px-4 py-6 ${
        quizInfo.settings.aiPrevention ? "select-none" : ""
      }`}
    >
      <ProctoringOverlay
        sessionConflict={proctoring.sessionConflict}
        needsFullscreen={proctoring.needsFullscreen}
        isSplitScreen={proctoring.isSplitScreen}
        isBlurred={proctoring.isBlurred}
        onEnterFullscreen={proctoring.enterFullscreen}
        onClaimSession={proctoring.claimThisSession}
      />
      <Card
        className={`w-full max-w-2xl min-w-0 transition-all ${
          proctoring.isBlurred || isBlockedByOverlay ? "blur-md" : ""
        }`}
      >
        <CardHeader className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-sm font-medium">
            Question {fullQuizData.answeredQuestionIds.length + 1} of{" "}
            {fullQuizData.questions.length}
          </span>
          <div className="flex items-center gap-2">
            {quizInfo.settings.questionTimeLimitSeconds && (
              <QuestionTimer
                questionKey={currentQuestion._id}
                limitSeconds={quizInfo.settings.questionTimeLimitSeconds}
                paused={isBlockedByOverlay || submitting}
                onTimeout={() => void submitCurrentAnswer(true)}
              />
            )}
            {quizInfo.duration != 0 && quizInfo.expiresAt != undefined && (
              <Timer
                expiresAt={quizInfo.expiresAt}
                setIsTimerEnd={setIsTimerEnd}
              />
            )}
          </div>
          <Progress
            className="h-1.5"
            aria-label="Quiz progress"
            value={
              (100 * (fullQuizData.answeredQuestionIds.length + 1)) /
              fullQuizData.questions.length
            }
          />
        </CardHeader>
        <CardContent>
          <div className="mb-4">
            <DepartureNotice
              settings={quizInfo.settings}
              departures={fullQuizData.studentInfo.departures ?? 0}
              violations={fullQuizData.studentInfo.violationCount ?? 0}
            />
          </div>
          <h1
            id="question"
            className="mb-5 text-xl font-semibold tracking-tight wrap-anywhere"
          >
            {currentQuestion.question}
          </h1>
          {currentQuestion.questionType != "Short Answer" ? (
            <RadioGroup
              key={currentQuestion._id}
              disabled={submitting || isBlockedByOverlay}
              aria-labelledby="question"
              value={answer.answer?.toString() ?? ""}
              onValueChange={(value) => {
                setError("");
                setAnswer({
                  questionId: currentQuestion._id,
                  answer: Number(value),
                });
              }}
            >
              {(
                displayedOptions ?? [
                  { text: "True", originalIndex: 0 },
                  { text: "False", originalIndex: 1 },
                ]
              ).map(({ text, originalIndex }) => (
                <Label
                  key={originalIndex}
                  htmlFor={`choice-${originalIndex}`}
                  className="hover:bg-muted/50 has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/5 cursor-pointer gap-3 rounded-lg border p-4 leading-5 wrap-anywhere"
                >
                  <RadioGroupItem
                    id={`choice-${originalIndex}`}
                    value={String(originalIndex)}
                  />
                  {text}
                </Label>
              ))}
            </RadioGroup>
          ) : (
            <div>
              <Textarea
                className="select-text"
                aria-labelledby="question"
                disabled={submitting || isBlockedByOverlay}
                value={typeof answer.answer === "string" ? answer.answer : ""}
                placeholder="Write your answer here"
                autoComplete="off"
                spellCheck={!quizInfo.settings.aiPrevention}
                onKeyDown={() => {
                  keystrokesRef.current += 1;
                }}
                onChange={(e) => {
                  setError("");
                  const nextValue = e.target.value;
                  const now = Date.now();
                  const prev = lastInputMetaRef.current;
                  if (
                    isSuspiciousTypingBurst(
                      prev.len,
                      nextValue.length,
                      now - prev.at,
                    )
                  ) {
                    suspiciousPasteBurstRef.current = true;
                    proctoring.logEvent(
                      "paste_burst",
                      `+${nextValue.length - prev.len} chars in ${now - prev.at}ms`,
                      3000,
                    );
                  }
                  lastInputMetaRef.current = { len: nextValue.length, at: now };
                  setAnswer({
                    questionId: currentQuestion._id,
                    answer: nextValue,
                  });
                }}
              />
            </div>
          )}
          {error && (
            <p role="alert" className="text-destructive mt-3 text-sm">
              {error}
            </p>
          )}
        </CardContent>
        <CardFooter className="flex justify-end">
          <Button
            onClick={() => void submitCurrentAnswer(false)}
            disabled={submitting || isBlockedByOverlay}
          >
            {submitting
              ? "Submitting…"
              : remainingQuestions.length === 1
                ? "Finish quiz"
                : "Submit answer"}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}

export default Quiz;
