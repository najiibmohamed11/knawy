import { Button } from "@/components/ui/button";
import { LockKeyholeOpen } from "lucide-react";
import React from "react";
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
import { ConvexError } from "convex/values";
import { useRouter } from "next/navigation";

const UnlockQuiz = ({
  quizId,
  studentsLength,
}: {
  quizId: string;
  studentsLength: number;
}) => {
  const unlock = useMutation(api.quiz.unlockQuiz);
  const navigator = useRouter();

  const handleUnLock = async () => {
    try {
      await unlock({ quizId: quizId });
    } catch (e) {
      if (e instanceof ConvexError) {
        navigator.push("/teacher");
      }
      console.log(e);
    }
  };
  if (studentsLength === 0) {
    return (
      <Button onClick={handleUnLock}>
        <LockKeyholeOpen /> Unlock quiz
      </Button>
    );
  }
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button>
          <LockKeyholeOpen /> Unlock quiz
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Unlock this quiz?</AlertDialogTitle>
          <AlertDialogDescription>
            Students will be able to join by name. Existing answers are
            preserved.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={handleUnLock}>Continue</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export default UnlockQuiz;
