"use client";
import DepartureNotice from "../../DepartureNotice";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/convex/_generated/api";
import { Doc } from "@/convex/_generated/dataModel";
import { Label } from "@/components/ui/label";
import { useConvex, useMutation } from "convex/react";
import { ConvexError } from "convex/values";
import { useParams, useRouter } from "next/navigation";
import React, { FormEvent, useState } from "react";
import z from "zod";
const formSchema = z.string().min(1, "Enter your details.");

function StudentInfoClient({ quizInfo }: { quizInfo: Doc<"quizzes"> }) {
  const [studentName, setStudentName] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const creatStudent = useMutation(api.student.createStudent);
  const { quizId } = useParams();
  const navigator = useRouter();
  const convex = useConvex();

  const onSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isLoading) return;
    setIsLoading(true);
    setError("");
    const result = formSchema.safeParse(studentName);
    if (!result.success) {
      setError(result.error.issues[0].message);
      setIsLoading(false);
      return;
    }
    if (quizInfo.restriction) {
      try {
        const studenId = await convex.query(
          api.student.findStudentInLockedQuiz,
          {
            uniqueId: studentName,
            quizId: quizId as string,
          },
        );
        if (studenId === "student not found") {
          setError(studenId);
          return;
        }
        navigator.push(`/${quizId}/${studenId}/quiz`);
      } catch (e) {
        console.log(e);
        const errorMessage =
          e instanceof ConvexError
            ? e.data
            : "Couldn’t join the quiz. Please try again.";
        setError(errorMessage);
      } finally {
        setIsLoading(false);
      }
      return;
    }

    try {
      const studenId = await creatStudent({
        name: studentName,
        quizId: quizId as string,
      });
      if (studenId) {
        navigator.push(`/${quizId}/${studenId}/quiz`);
      }
    } catch (e) {
      const errorMessage =
        e instanceof ConvexError
          ? e.data
          : "Couldn’t join the quiz. Please try again.";
      setError(errorMessage);
      console.log(e);
    } finally {
      setIsLoading(false);
    }
  };
  return (
    <form onSubmit={onSubmit} className="grid gap-5">
      <div className="grid gap-2">
        <Label htmlFor="studentIdentifier">
          {quizInfo.restriction
            ? quizInfo.restriction.uniqueColumn
            : "Your name"}
        </Label>
        <Input
          value={studentName}
          id="studentIdentifier"
          type="text"
          required
          aria-invalid={!!error}
          aria-describedby={error ? "entry-error" : undefined}
          placeholder={`Enter your ${quizInfo?.restriction ? quizInfo.restriction.uniqueColumn : "name"}`}
          onChange={(e) => {
            setError("");
            setStudentName(e.target.value);
          }}
        />
        {error && (
          <p id="entry-error" role="alert" className="text-destructive text-sm">
            {error}
          </p>
        )}
      </div>
      <DepartureNotice settings={quizInfo.settings} />
      <Button
        disabled={isLoading || !studentName.trim()}
        type="submit"
        size="lg"
      >
        {isLoading ? "Joining…" : "Start quiz"}
      </Button>
    </form>
  );
}

export default StudentInfoClient;
