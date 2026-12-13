"use client";

import DepartureLimits from "./DepartureLimits";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import React, { useState, type FormEvent } from "react";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Separator } from "@/components/ui/separator";
import { Button, buttonVariants } from "@/components/ui/button";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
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
import { Trash } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { ConvexError } from "convex/values";

interface settingProps {
  settings: Doc<"quizzes">["settings"];
}

function Settings({ settings }: settingProps) {
  const { quizId }: { quizId: string } = useParams();
  const switchAiPrevention = useMutation(api.quiz.SwitchAiPrevention);
  const switchRandomizingQuestion = useMutation(
    api.quiz.SwitchRandomizingQuestions,
  );
  const updateAntiCheat = useMutation(api.quiz.updateAntiCheatSettings);
  const deleteQuiz = useMutation(api.quiz.deleteQuiz);
  const navigator = useRouter();

  const [questionLimit, setQuestionLimit] = useState(
    String(settings.questionTimeLimitSeconds ?? ""),
  );
  const [violationLimit, setViolationLimit] = useState(
    String(settings.violationLimit ?? ""),
  );
  const [savingRules, setSavingRules] = useState(false);
  const [ruleStatus, setRuleStatus] = useState("");

  const handleRandomizeQuestionToggle = async () => {
    try {
      await switchRandomizingQuestion({ quizId });
    } catch {
      toast.error("Couldn’t save the setting. Please try again.");
    }
  };
  const handleAiPreventionToggle = async () => {
    try {
      await switchAiPrevention({ quizId });
    } catch {
      toast.error("Couldn’t save the setting. Please try again.");
    }
  };

  const toggleAntiCheatField = async (
    field:
      | "requireFullscreen"
      | "blockSplitScreen"
      | "shuffleOptions"
      | "singleSessionLock",
    nextValue: boolean,
  ) => {
    try {
      await updateAntiCheat({
        quizId: quizId as Id<"quizzes">,
        [field]: nextValue,
      });
    } catch {
      toast.error("Couldn’t save the setting. Please try again.");
    }
  };

  const saveNumericRules = async (e: FormEvent) => {
    e.preventDefault();
    setSavingRules(true);
    setRuleStatus("");
    try {
      await updateAntiCheat({
        quizId: quizId as Id<"quizzes">,
        questionTimeLimitSeconds: questionLimit ? Number(questionLimit) : null,
        violationLimit: violationLimit ? Number(violationLimit) : null,
      });
      setRuleStatus("Anti-cheat limits saved.");
    } catch (err) {
      setRuleStatus(
        err instanceof ConvexError
          ? String(err.data)
          : "Could not save settings. Try again.",
      );
    } finally {
      setSavingRules(false);
    }
  };

  async function handleDelete() {
    try {
      await deleteQuiz({ quizId });
      navigator.replace("/teacher");
    } catch {
      toast.error("Couldn’t delete the quiz. Please try again.");
    }
  }
  return (
    <Card>
      <CardHeader>
        <h2 className="font-semibold">Settings</h2>
      </CardHeader>
      <CardContent>
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-1">
            <Label htmlFor="randomizing-questions">Randomize questions</Label>
            <p className="text-muted-foreground text-sm">
              Show questions in a different order for each student
            </p>
          </div>
          <Switch
            checked={settings.randomizingQuestions}
            onCheckedChange={handleRandomizeQuestionToggle}
            id="randomizing-questions"
          />
        </div>
        <Separator className="my-4" />
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-1">
            <Label htmlFor="shuffle-options">Shuffle answer options</Label>
            <p className="text-muted-foreground text-sm">
              Randomize MCQ option order per student so answers can&apos;t be
              shared by letter
            </p>
          </div>
          <Switch
            checked={Boolean(settings.shuffleOptions)}
            onCheckedChange={(checked) =>
              void toggleAntiCheatField("shuffleOptions", checked)
            }
            id="shuffle-options"
          />
        </div>
        <Separator className="my-4" />
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <Label htmlFor="ai-prevention">
              Restrict clipboard and shortcuts
            </Label>
            <ul className="text-muted-foreground ml-5 list-disc text-sm">
              <li>
                Blocks and logs copy, cut, paste, right-click, drag/drop, and
                DevTools/print shortcuts
              </li>
              <li>Detects suspicious text bursts in short-answer questions</li>
              <li>Hides questions immediately when the window loses focus</li>
            </ul>
          </div>
          <Switch
            checked={settings.aiPrevention}
            onCheckedChange={handleAiPreventionToggle}
            id="ai-prevention"
          />
        </div>
        <Separator className="my-4" />
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-1">
            <Label htmlFor="require-fullscreen">Require fullscreen mode</Label>
            <p className="text-muted-foreground text-sm">
              Hides the quiz and logs a violation whenever a student exits
              fullscreen
            </p>
          </div>
          <Switch
            checked={Boolean(settings.requireFullscreen)}
            onCheckedChange={(checked) =>
              void toggleAntiCheatField("requireFullscreen", checked)
            }
            id="require-fullscreen"
          />
        </div>
        <Separator className="my-4" />
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-1">
            <Label htmlFor="block-split-screen">
              Block split-screen &amp; AI sidebars
            </Label>
            <p className="text-muted-foreground text-sm">
              Pauses the quiz and logs a violation if a desktop browser window
              is shrunk for side-by-side tools
            </p>
          </div>
          <Switch
            checked={Boolean(settings.blockSplitScreen)}
            onCheckedChange={(checked) =>
              void toggleAntiCheatField("blockSplitScreen", checked)
            }
            id="block-split-screen"
          />
        </div>
        <Separator className="my-4" />
        <div className="flex items-center justify-between gap-4">
          <div className="space-y-1">
            <Label htmlFor="single-session-lock">
              Single-device session lock
            </Label>
            <p className="text-muted-foreground text-sm">
              Prevents opening the same student attempt in another tab or device
              and logs takeovers
            </p>
          </div>
          <Switch
            checked={Boolean(settings.singleSessionLock)}
            onCheckedChange={(checked) =>
              void toggleAntiCheatField("singleSessionLock", checked)
            }
            id="single-session-lock"
          />
        </div>
        <Separator className="my-4" />
        <form onSubmit={saveNumericRules} className="space-y-3">
          <h2 className="font-medium">
            Per-question timer &amp; violation cap
          </h2>
          <p className="text-muted-foreground text-sm">
            Tight per-question timers deter using a second device, and a
            violation cap auto-closes attempts after repeated integrity flags.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-sm">
              Seconds per question
              <Input
                type="number"
                min="5"
                max="3600"
                step="1"
                placeholder="No per-question limit"
                value={questionLimit}
                onChange={(e) => {
                  setRuleStatus("");
                  setQuestionLimit(e.target.value);
                }}
              />
            </label>
            <label className="grid gap-1 text-sm">
              Violations before closing
              <Input
                type="number"
                min="1"
                max="100"
                step="1"
                placeholder="Record only"
                value={violationLimit}
                onChange={(e) => {
                  setRuleStatus("");
                  setViolationLimit(e.target.value);
                }}
              />
            </label>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={savingRules}>
              {savingRules ? "Saving…" : "Save anti-cheat limits"}
            </Button>
            <span role="status" className="text-sm">
              {ruleStatus}
            </span>
          </div>
        </form>
        <Separator className="my-4" />
        <DepartureLimits
          quizId={quizId as Id<"quizzes">}
          departureLimit={settings.departureLimit}
          awaySeconds={settings.awaySeconds}
        />
        <Separator className="my-4" />
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="text-muted-foreground text-sm">
            Deleting this quiz is permanent.
          </p>
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button variant="destructive">
                <Trash /> Delete quiz
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Delete this quiz?</AlertDialogTitle>
                <AlertDialogDescription>
                  Students will lose access to this quiz. You can’t undo this
                  action.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Cancel</AlertDialogCancel>
                <AlertDialogAction
                  className={buttonVariants({ variant: "destructive" })}
                  onClick={handleDelete}
                >
                  Delete quiz
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </div>
      </CardContent>
    </Card>
  );
}

export default Settings;
