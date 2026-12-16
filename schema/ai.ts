import z from "zod";

export const questionTypes = [
  "Multiple Choice",
  "True/False",
  "Short Answer",
] as const;
export const topicLimit = 2000;
const type = z.enum(questionTypes);
export const promptSchema = z.object({
  questionsTypes: z
    .array(type)
    .min(1)
    .max(questionTypes.length)
    .refine((items) => new Set(items).size === items.length),
  questionsLength: z.enum(["10", "20", "30"]),
  topicAboutTheQuiz: z.string().trim().min(1).max(topicLimit),
});

// Keep the provider schema simple. Check cross-field constraints per item so
// one malformed answer doesn't discard the rest of the batch.
export const generatedQuestion = z.object({
  questionType: type,
  question: z.string(),
  choices: z
    .object({ a: z.string(), b: z.string(), c: z.string(), d: z.string() })
    .optional()
    .describe("Only for Multiple Choice"),
  answer: z
    .string()
    .describe(
      "Option letter a, b, c, d for multiple choice, True or False for statements, or a short answer",
    ),
});

export function normalizeQuestion(item: z.infer<typeof generatedQuestion>) {
  const { questionType, question, answer, choices } = item;
  if (questionType === "Short Answer")
    return { questionType, question, answer };
  const isStatement = questionType === "True/False";
  const labels = isStatement ? ["true", "false"] : ["a", "b", "c", "d"];
  const options = isStatement
    ? ["True", "False"]
    : choices && [choices.a, choices.b, choices.c, choices.d];
  return {
    questionType,
    question,
    options,
    correctIndex: labels.indexOf(answer.trim().toLowerCase()),
  };
}

export const questionSchema = z
  .object({
    questionType: type,
    correctIndex: z.number().optional(),
    question: z.string().trim().min(1),
    options: z.array(z.string().trim().min(1)).optional(),
    answer: z.string().trim().optional(),
  })
  .refine(({ questionType, options, correctIndex, answer }) => {
    if (questionType === "Short Answer") return Boolean(answer);
    if (questionType === "True/False") {
      return (
        (correctIndex === 0 || correctIndex === 1) &&
        (!options?.length ||
          (options.length === 2 &&
            options[0].toLowerCase() === "true" &&
            options[1].toLowerCase() === "false"))
      );
    }
    return (
      options?.length === 4 &&
      new Set(options.map((option) => option.toLowerCase())).size === 4 &&
      correctIndex !== undefined &&
      Number.isInteger(correctIndex) &&
      correctIndex >= 0 &&
      correctIndex < options.length
    );
  });

export type questionSchemaType = z.infer<typeof questionSchema>;

export function createQuestionFilter(request: z.infer<typeof promptSchema>) {
  const seen = new Set<string>();
  return (item: unknown) => {
    const parsed = questionSchema.safeParse(item);
    if (
      !parsed.success ||
      !request.questionsTypes.includes(parsed.data.questionType)
    )
      return;
    const key = parsed.data.question
      .toLowerCase()
      .replace(/\s+/g, " ")
      .replace(/[?.!]+$/, "");
    if (!key || seen.has(key) || seen.size >= Number(request.questionsLength))
      return;
    seen.add(key);
    return parsed.data;
  };
}
