"use client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/convex/_generated/api";
import { Label } from "@/components/ui/label";
import { useConvex } from "convex/react";
import { ConvexError } from "convex/values";
import { useRouter } from "next/navigation";
import React, { FormEvent, useState } from "react";
import z from "zod";

const formSchema = z.string().min(1, "Enter a quiz name.");

function FindQuizClients() {
  const [quizName, setQuizName] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const convex = useConvex();
  const navigator = useRouter();

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isLoading) return;
    setIsLoading(true);
    const result = formSchema.safeParse(quizName.trim());
    if (!result.success) {
      setError(result.error.issues[0].message);
      setIsLoading(false);
      return;
    }

    try {
      const isQuizExsist = await convex.query(api.quiz.FindQuiz, {
        quizName: result.data,
      });
      if (typeof isQuizExsist === "string") {
        setError(isQuizExsist);
        return;
      }
      navigator.push(`/${isQuizExsist._id}/student`);
    } catch (error) {
      const message =
        error instanceof ConvexError
          ? error.data
          : "Couldn’t find the quiz. Please try again.";
      setError(message);
    } finally {
      setIsLoading(false);
    }
  };
  return (
    <form onSubmit={onSubmit} className="grid gap-5">
      <div className="grid gap-2">
        <Label htmlFor="quizName">Quiz name</Label>
        <Input
          value={quizName}
          id="quizName"
          type="text"
          required
          aria-invalid={!!error}
          aria-describedby={error ? "entry-error" : undefined}
          placeholder="Quiz name"
          onChange={(e) => {
            setError("");
            setQuizName(e.target.value);
          }}
        />
        {error && (
          <p id="entry-error" role="alert" className="text-destructive text-sm">
            {error}
          </p>
        )}
      </div>
      <Button disabled={isLoading || !quizName.trim()} type="submit" size="lg">
        {isLoading ? "Searching…" : "Find quiz"}
      </Button>
    </form>
  );
}

export default FindQuizClients;
