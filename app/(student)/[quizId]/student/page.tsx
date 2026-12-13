import EntryCard from "@/app/components/EntryCard";
import { fetchQuery } from "convex/nextjs";
import { api } from "@/convex/_generated/api";
import StudentInfoClient from "./components/StudentInfoClient";
import Invalid from "@/app/components/Invalid";
interface studentProps {
  params: Promise<{ quizId: string }>;
}

async function Student({ params }: studentProps) {
  const { quizId } = await params;
  const quizInfo = await fetchQuery(api.quiz.getQuiz, {
    quizId: quizId,
  });
  if (typeof quizInfo === "string") {
    return <Invalid />;
  }
  return (
    <EntryCard
      title={quizInfo.name}
      description="Enter your details to join this quiz."
    >
      <StudentInfoClient quizInfo={quizInfo} />
    </EntryCard>
  );
}

export default Student;
