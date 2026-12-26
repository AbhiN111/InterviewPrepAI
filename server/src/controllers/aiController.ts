import { Response } from "express";
import { z } from "zod";
import { AuthRequest } from "../middleware/authMiddleware";
import { aiEnabled, generate, rating } from "../services/aiService";
import CodeReview from "../models/CodeReview";
import Activity from "../models/Activity";
const issues = z.array(z.string().max(1200)).max(12);
const schema = z.object({
  syntaxErrors: issues,
  bugs: issues,
  improvements: issues,
  timeComplexity: z.string().max(250),
  spaceComplexity: z.string().max(250),
  score: rating,
  feedback: z.string().min(1).max(2500),
});
function format(doc: InstanceType<typeof CodeReview>) {
  return {
    code: doc.code,
    language: doc.language,
    score: doc.score,
    syntaxErrors: doc.syntaxErrors,
    bugs: doc.bugs,
    suggestions: doc.improvements,
    complexity: { time: doc.timeComplexity, space: doc.spaceComplexity },
    feedback: doc.feedback,
  };
}
export async function reviewCode(req: AuthRequest, res: Response) {
  const input = z
    .object({
      language: z.enum(["javascript", "typescript", "java", "python", "cpp"]),
      code: z.string().trim().min(1).max(16000),
      problemContext: z.string().max(1000).optional(),
    })
    .parse(req.body);
  if (!aiEnabled)
    return res
      .status(503)
      .json({
        message:
          "AI review is off. Set GROQ_API_KEY in server/.env and restart.",
      });
  const result = await generate(
    schema,
    "Review the code in its stated language without executing it. Give a 0 to 100 estimate of correctness and clarity. Identify specific syntax errors, bugs and improvements. Estimate worst-case time and space and state assumptions. Keep replies concise.",
    input,
  );
  if (!result)
    return res
      .status(502)
      .json({
        message:
          "No valid review received. Check the Groq key, model and quota.",
      });
  const doc = await CodeReview.create({
    ...input,
    ...result,
    userId: req.userId,
    syntaxValid: result.syntaxErrors.length === 0,
  });
  await Activity.create({
    userId: req.userId,
    type: "code_review",
    title: "Reviewed " + input.language + " code",
  });
  res.json(format(doc));
}
export async function getLatestReview(req: AuthRequest, res: Response) {
  const doc = await CodeReview.findOne({ userId: req.userId }).sort({
    createdAt: -1,
  });
  res.json(doc ? format(doc) : null);
}
