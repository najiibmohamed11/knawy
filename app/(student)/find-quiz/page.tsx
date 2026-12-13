import EntryCard from "@/app/components/EntryCard";
import FindQuizClients from "./components/FindQuizClients";

export default function FindQuiz() {
  return (
    <EntryCard
      title="Find a quiz"
      description="Enter the quiz name your teacher gave you."
    >
      <FindQuizClients />
    </EntryCard>
  );
}
