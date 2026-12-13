import { useState } from "react";
import { Button } from "@/components/ui/button";
import { PopoverContent } from "@/components/ui/popover";
import { api } from "@/convex/_generated/api";
import type { Doc } from "@/convex/_generated/dataModel";
import { useMutation } from "convex/react";
import { CheckCircle, CircleX } from "lucide-react";
import { toast } from "sonner";

export default function GradeAnswer({ answer }: { answer: Doc<"answers"> }) {
  const makeDecision = useMutation(api.answers.teacherDecision);
  const [pending, setPending] = useState(false);

  async function grade(decision: "correct" | "incorrect") {
    setPending(true);
    try {
      await makeDecision({ answeId: answer._id, decision });
    } catch {
      toast.error("Couldn’t save the grade. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <PopoverContent
      collisionPadding={12}
      className="max-w-[calc(100vw-1.5rem)] space-y-4"
    >
      <p className="max-h-52 overflow-auto text-sm wrap-anywhere whitespace-pre-wrap">
        {answer.answer}
      </p>
      <div className="flex flex-wrap gap-2">
        <Button
          disabled={pending}
          size="sm"
          aria-pressed={answer.decision === "correct"}
          variant={answer.decision === "correct" ? "default" : "outline"}
          onClick={() => grade("correct")}
        >
          <CheckCircle /> Correct
        </Button>
        <Button
          disabled={pending}
          size="sm"
          aria-pressed={answer.decision === "incorrect"}
          variant={answer.decision === "incorrect" ? "destructive" : "outline"}
          onClick={() => grade("incorrect")}
        >
          <CircleX /> Incorrect
        </Button>
      </div>
    </PopoverContent>
  );
}
