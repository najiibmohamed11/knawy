import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import React, { ChangeEvent, FormEvent, useState } from "react";
import { Textarea } from "@/components/ui/textarea";
import * as z from "zod";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { toast } from "sonner";
import { TrueFalseSchema } from "@/schema/question";
import { ConvexError } from "convex/values";
import { useParams } from "next/navigation";
import { Id } from "@/convex/_generated/dataModel";

function TrueFalse() {
  const [form, setForm] = useState<z.infer<typeof TrueFalseSchema>>({
    question: "",
    correctAnswerIndex: undefined,
    questionType: "True/False",
  });
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const createTrueFalseQuestion = useMutation(api.question.createQuestion);
  const { quizId } = useParams();

  const questionOnchange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    setForm((prev) => {
      return {
        ...prev,
        question: e.target.value,
      };
    });
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const result = TrueFalseSchema.safeParse(form);
    if (!result.success) {
      setError(result.error.issues[0].message);
      return;
    }

    setError("");
    setIsLoading(true);
    const creatingPromise = createTrueFalseQuestion({
      ...form,
      quizId: quizId as Id<"quizzes">,
    });

    toast.promise(creatingPromise, {
      loading: "Adding question…",
      success: () => {
        setForm({
          question: "",
          correctAnswerIndex: undefined,
          questionType: "True/False",
        });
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
      <div className="grid gap-3">
        <RadioGroup
          aria-label="Correct answer"
          className="grid-cols-2"
          value={form.correctAnswerIndex?.toString() ?? ""}
          onValueChange={(value) =>
            setForm((prev) => {
              return {
                ...prev,
                correctAnswerIndex: value == "0" ? 0 : 1,
              };
            })
          }
        >
          {["True", "False"].map((label, i) => (
            <Label
              key={label}
              htmlFor={label}
              className="has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-primary/5 cursor-pointer rounded-md border p-3"
            >
              <RadioGroupItem id={label} value={String(i)} />
              {label}
            </Label>
          ))}
        </RadioGroup>
      </div>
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

export default TrueFalse;
