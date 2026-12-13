import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/convex/_generated/api";
import { Label } from "@/components/ui/label";
import { useMutation } from "convex/react";

import React, { ChangeEvent, FormEvent, useState } from "react";
import { toast } from "sonner";
import * as z from "zod";
import { shortAnswerSchema } from "@/schema/question";
import { ConvexError } from "convex/values";
import { Id } from "@/convex/_generated/dataModel";
import { useParams } from "next/navigation";

function ShortAnswer() {
  const [form, setForm] = useState<z.infer<typeof shortAnswerSchema>>({
    question: "",
    answer: "",
    questionType: "Short Answer",
  });
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const { quizId } = useParams();

  const createShortAnswerQuestion = useMutation(api.question.createQuestion);

  const questionOnchange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    setForm((prev) => ({ ...prev, question: e.target.value }));
  };
  const answerOnchange = (e: ChangeEvent<HTMLInputElement>) => {
    setForm((prev) => ({ ...prev, answer: e.target.value }));
  };
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const result = shortAnswerSchema.safeParse(form);
    if (!result.success) {
      setError(result.error.issues[0].message);
      return;
    }

    setError("");
    setIsLoading(true);
    const creatingPromise = createShortAnswerQuestion({
      ...form,
      quizId: quizId as Id<"quizzes">,
    });

    toast.promise(creatingPromise, {
      loading: "Adding question…",
      success: () => {
        setForm({ question: "", questionType: "Short Answer", answer: "" });
        setIsLoading(false);
        return "Question added.";
      },
      error: (e) => {
        setIsLoading(false);
        const errorMessage =
          e instanceof ConvexError
            ? e.data
            : "Couldn’t save the question. Please try again.";
        setError(errorMessage);
        return errorMessage;
      },
    });
  };
  return (
    <form onSubmit={handleSubmit} className="grid gap-4">
      <Textarea
        aria-label="Question"
        value={form.question}
        placeholder="Enter your question"
        onChange={questionOnchange}
      />
      <div className="grid gap-2">
        <Label htmlFor="answer">Reference answer (optional)</Label>
        <Input value={form.answer} onChange={answerOnchange} id="answer" />
      </div>

      <p className="text-muted-foreground text-sm">
        You can grade short answers in Student Answers.
      </p>
      {error && (
        <p className="text-destructive text-sm" role="alert">
          {error}
        </p>
      )}
      <Button disabled={isLoading} type="submit">
        {isLoading ? "Adding…" : "Add question"}
      </Button>
    </form>
  );
}

export default ShortAnswer;
