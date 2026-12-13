import { getToken } from "@/app/hooks/getToken";
import UnAuthanticated from "@/app/components/UnAuthanticated";
import { api } from "@/convex/_generated/api";
import { preloadQuery } from "convex/nextjs";
import ReactivePart from "./components/ReactivePart";
interface RoomPageProps {
  params: Promise<{ quizId: string }>;
}
export default async function Room({ params }: RoomPageProps) {
  const token = await getToken();
  const { quizId } = await params;
  if (!token) return <UnAuthanticated />;

  const preloadQuizDetails = await preloadQuery(
    api.quiz.getQuizDetails,
    {
      quizId: quizId as string,
    },
    { token },
  );
  const preloadStudents = await preloadQuery(
    api.student.getAllStudentsInRoom,
    {
      quizId: quizId as string,
    },
    { token },
  );

  return (
    <ReactivePart
      preloadQuizDetails={preloadQuizDetails}
      students={preloadStudents}
      quizId={quizId}
    />
  );
}
