"use client";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useEffect, useState } from "react";
import { api } from "@/convex/_generated/api";
import UpperCard from "./UpperCard";
import StudentPerformance from "./StudentPerformance";
import QuestionsList from "./QuestionsList";
import Settings from "./Settings";
import { Preloaded, useConvexAuth, usePreloadedQuery } from "convex/react";
import Invalid from "@/app/components/Invalid";
import UnAuthanticated from "@/app/components/UnAuthanticated";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
interface reactivePartProp {
  preloadQuizDetails: Preloaded<typeof api.quiz.getQuizDetails>;
  students: Preloaded<typeof api.student.getAllStudentsInRoom>;
  quizId: string;
}
function ReactivePart(propert: reactivePartProp) {
  const quizData = usePreloadedQuery(propert.preloadQuizDetails);
  const studentData = usePreloadedQuery(propert.students);
  const [quizDetails, setQuizDetails] = useState(quizData);
  const [students, setStudents] = useState(studentData);
  const { isAuthenticated } = useConvexAuth();
  useEffect(() => {
    if (isAuthenticated) {
      setQuizDetails(quizData);
      setStudents(studentData);
    }
  }, [isAuthenticated, quizData, studentData]);
  if (quizData === "not authenticated" || students === "not authenticated")
    return <UnAuthanticated />;
  if (typeof quizDetails === "string" || typeof students === "string")
    return <Invalid />;

  return (
    <>
      <Button
        asChild
        size="sm"
        variant="ghost"
        className="text-muted-foreground mb-3 -ml-2"
      >
        <Link href="/teacher">
          <ArrowLeft /> My quizzes
        </Link>
      </Button>
      <h1 className="text-2xl font-semibold tracking-tight wrap-anywhere">
        {quizDetails.quizInfo.name}
      </h1>
      <UpperCard
        quizDetails={quizDetails.quizInfo}
        studentsLength={quizDetails.students}
        questionLength={quizDetails.questions.length}
      />
      <Tabs defaultValue="answers" className="mt-6 gap-4">
        <TabsList className="w-full sm:w-fit">
          <TabsTrigger value="answers">
            <span className="hidden sm:inline">Student</span> Answers
          </TabsTrigger>
          <TabsTrigger value="questions">Questions</TabsTrigger>
          <TabsTrigger value="settings">Settings</TabsTrigger>
        </TabsList>
        <TabsContent value="answers">
          <StudentPerformance
            restriction={quizDetails.quizInfo.restriction}
            questions={quizDetails.questions}
            students={students}
            quizId={propert.quizId}
          />
        </TabsContent>
        <TabsContent value="questions">
          <QuestionsList questions={quizDetails.questions} />
        </TabsContent>
        <TabsContent value="settings">
          <Settings settings={quizDetails.quizInfo.settings} />
        </TabsContent>
      </Tabs>
    </>
  );
}

export default ReactivePart;
