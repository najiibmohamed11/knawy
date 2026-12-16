import { useState } from "react";
import { experimental_useObject as useObject } from "@ai-sdk/react";
import { RotateCw, WandSparkles } from "lucide-react";
import z from "zod";
import {
  questionTypes as types,
  topicLimit,
  questionSchema,
  type questionSchemaType,
} from "@/schema/ai";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Spinner } from "@/components/ui/spinner";
import QuestionItem from "./questionItem";

export default function GenerateQuestions() {
  const {
    object: questions,
    isLoading,
    error,
    clear,
    stop,
    submit,
  } = useObject({
    api: "/api/generateQuestions",
    schema: z.array(questionSchema),
  });
  const [questionsTypes, setTypes] = useState<
    questionSchemaType["questionType"][]
  >(["Multiple Choice"]);
  const [questionsLength, setLength] = useState("10");
  const [topic, setTopic] = useState("");

  const ready = (questions ?? []).flatMap((item) => {
    const result = questionSchema.safeParse(item);
    return result.success ? [result.data] : [];
  });

  return (
    <Dialog
      onOpenChange={(open) => {
        if (!open && isLoading) stop();
      }}
    >
      <DialogTrigger asChild>
        <Button variant="outline">
          <WandSparkles /> Generate questions
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Generate questions</DialogTitle>
          <DialogDescription>
            Review each suggestion before adding it to your quiz.
          </DialogDescription>
        </DialogHeader>
        {!questions && !isLoading ? (
          <form
            className="grid gap-5"
            onSubmit={(event) => {
              event.preventDefault();
              if (isLoading || !topic.trim() || !questionsTypes.length) return;
              submit({
                questionsLength,
                questionsTypes,
                topicAboutTheQuiz: topic.trim(),
              });
            }}
          >
            <div className="grid gap-2">
              <Label htmlFor="topic">Topic</Label>
              <Textarea
                id="topic"
                maxLength={topicLimit}
                required
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="What should the questions cover?"
              />
            </div>
            <fieldset>
              <legend className="mb-3 text-sm font-medium">
                Question types
              </legend>
              <div className="flex flex-wrap gap-4">
                {types.map((type) => (
                  <Label key={type}>
                    <Checkbox
                      checked={questionsTypes.includes(type)}
                      onCheckedChange={(checked) =>
                        setTypes((current) =>
                          checked
                            ? [...current, type]
                            : current.filter((item) => item !== type),
                        )
                      }
                    />
                    {type}
                  </Label>
                ))}
              </div>
            </fieldset>
            <div className="grid gap-2">
              <Label htmlFor="question-count">Number of questions</Label>
              <Select value={questionsLength} onValueChange={setLength}>
                <SelectTrigger id="question-count" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {["10", "20", "30"].map((count) => (
                    <SelectItem key={count} value={count}>
                      {count}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button
              type="submit"
              disabled={isLoading || !topic.trim() || !questionsTypes.length}
            >
              Generate questions
            </Button>
          </form>
        ) : (
          <>
            <p
              role="status"
              className="text-muted-foreground flex items-center gap-2 text-sm"
            >
              {isLoading && <Spinner />}
              {ready.length} of {questionsLength} questions ready
              {!isLoading &&
                ready.length < Number(questionsLength) &&
                ". Some questions were missing or didn’t pass validation."}
            </p>
            <div className="max-h-[50dvh] divide-y overflow-y-auto">
              {ready.map((item) => (
                <QuestionItem key={item.question} question={item} />
              ))}
            </div>
            {isLoading ? (
              <Button variant="outline" onClick={stop}>
                Stop generating
              </Button>
            ) : (
              <Button variant="outline" onClick={clear}>
                <RotateCw /> Start over
              </Button>
            )}
          </>
        )}
        {error && (
          <p role="alert" className="text-destructive text-sm">
            {error.message === "quota"
              ? "Gemini’s request limit was reached. Wait a minute before trying again. If the daily limit is reached, it resets at midnight Pacific time."
              : "Couldn’t generate questions. Please try again."}
          </p>
        )}
      </DialogContent>
    </Dialog>
  );
}
