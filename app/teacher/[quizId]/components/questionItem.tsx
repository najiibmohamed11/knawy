import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Spinner } from "@/components/ui/spinner";
import { Check, ChevronDown, Plus } from "lucide-react";
import type { questionSchemaType } from "@/schema/ai";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useParams } from "next/navigation";
import type { Id } from "@/convex/_generated/dataModel";
import { toast } from "sonner";

export default function QuestionItem({
  question,
}: {
  question: questionSchemaType;
}) {
  const [loading, setLoading] = useState(false);
  const [added, setAdded] = useState(false);
  const addQuestion = useMutation(api.question.createQuestion);
  const { quizId } = useParams<{ quizId: string }>();
  const { questionType, answer, options, correctIndex } = question;

  async function save() {
    setLoading(true);
    try {
      await addQuestion({
        quizId: quizId as Id<"quizzes">,
        question: question.question,
        questionType: questionType === "Multiple Choice" ? "MCQ" : questionType,
        options: questionType === "Multiple Choice" ? options : undefined,
        correctAnswerIndex:
          questionType === "Short Answer" ? undefined : correctIndex,
        answer: questionType === "Short Answer" ? answer : undefined,
      });
      setAdded(true);
    } catch {
      toast.error("Couldn’t add this question. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Collapsible className="grid gap-2 py-3 pr-2 text-sm wrap-anywhere">
      <p className="font-medium">{question.question}</p>
      <div className="flex items-center justify-between gap-2">
        <CollapsibleTrigger asChild>
          <Button variant="ghost" size="sm" className="group">
            {questionType}
            <ChevronDown className="group-data-[state=open]:rotate-180" />
          </Button>
        </CollapsibleTrigger>
        <Button
          disabled={loading || added}
          variant="outline"
          size="sm"
          onClick={save}
        >
          {loading ? (
            <Spinner />
          ) : added ? (
            <>
              <Check /> Added
            </>
          ) : (
            <>
              <Plus /> Add
            </>
          )}
        </Button>
      </div>
      <CollapsibleContent className="space-y-1">
        {questionType === "Short Answer"
          ? answer || "Manual review"
          : (questionType === "True/False" ? ["True", "False"] : options)?.map(
              (option, i) => (
                <p
                  key={i}
                  className={
                    i === correctIndex
                      ? "text-primary font-medium"
                      : "text-muted-foreground"
                  }
                >
                  {i === correctIndex && "✓ "}
                  {option}
                </p>
              ),
            )}
      </CollapsibleContent>
    </Collapsible>
  );
}
