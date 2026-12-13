import { Suspense } from "react";
import { preloadQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import { getToken } from "../hooks/getToken";
import UnAuthanticated from "../components/UnAuthanticated";
import CreateQuiz from "./components/CreateQuiz";
import QuizList from "./components/QuizList";
import TeacherLoading from "./components/Loading";

export default function Teacher() {
  return (
    <>
      <div className="mb-6 flex items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold tracking-tight">My quizzes</h1>
        <CreateQuiz />
      </div>
      <Suspense fallback={<TeacherLoading />}>
        <DynamicQuizList />
      </Suspense>
    </>
  );
}

async function DynamicQuizList() {
  const token = await getToken();
  if (!token) return <UnAuthanticated />;
  const preloadedTasks = await preloadQuery(api.quiz.getQuizzes, {}, { token });
  return <QuizList preloadedTasks={preloadedTasks} />;
}
