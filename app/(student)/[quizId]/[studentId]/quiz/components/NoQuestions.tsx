import Invalid from "@/app/components/Invalid";

export default function NoQuestions() {
  return (
    <Invalid
      title="No questions yet"
      message="Your teacher hasn’t added any questions to this quiz."
      action="Find another quiz"
      href="/find-quiz"
    />
  );
}
