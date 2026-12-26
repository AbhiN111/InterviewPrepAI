import { Response } from "express";
import { z } from "zod";
import { AuthRequest } from "../middleware/authMiddleware";
import MockInterview from "../models/MockInterview";
import ResumeAnalysis from "../models/ResumeAnalysis";
import Progress from "../models/Progress";
import Activity from "../models/Activity";
import { generate, rating } from "../services/aiService";
import { tracks, average } from "../services/practice";
type Session = InstanceType<typeof MockInterview>;
function view(s: Session) {
  return {
    interviewId: s.id,
    track: s.trackId,
    title: s.trackTitle,
    source: s.source,
    questions: s.questions,
    responses: s.responses,
    status: s.status,
    overallScore: s.finalScore,
  };
}
export async function getSession(req: AuthRequest, res: Response) {
  const s = await MockInterview.findOne({
    _id: req.params.id,
    userId: req.userId,
  });
  if (!s?.questions.length)
    return res.status(404).json({ message: "Session not found." });
  res.json(view(s));
}
const track = z.enum(["frontend", "backend", "dsa", "hr"]);
const interviewId = z.string().regex(/^[a-f0-9]{24}$/i);
export async function startInterview(req: AuthRequest, res: Response) {
  const input = z
    .object({
      track,
      useSkills: z.boolean().optional(),
      useAI: z.boolean().optional(),
    })
    .parse(req.body);
  const bank = tracks[input.track];
  const skills =
    input.useAI && input.useSkills
      ? (
          await ResumeAnalysis.findOne({
            userId: req.userId,
            isValidResume: true,
          })
            .sort({ createdAt: -1 })
            .select("skills")
        )?.skills.slice(0, 16)
      : undefined;
  const generated = input.useAI
    ? await generate(
        z.object({
          questions: z.array(z.string().trim().min(10).max(450)).length(3),
        }),
        "Generate exactly three different, specific entry-level interview questions for this track. Use supplied skills where relevant. Give no answers.",
        { track: bank.title, skills },
      )
    : null;
  const live = generated && new Set(generated.questions).size === 3;
  const s = await MockInterview.create({
    userId: req.userId,
    trackId: input.track,
    trackTitle: bank.title,
    difficulty: "Entry level",
    questions: live ? generated.questions : bank.items.map((i) => i[0]),
    source: live ? "ai" : "practice",
    finalScore: null,
  });
  res.json(view(s));
}
export async function evaluateAnswer(req: AuthRequest, res: Response) {
  const input = z
    .object({
      interviewId,
      questionIndex: z.number().int().min(0).max(2),
      answer: z.string().trim().min(1).max(5000),
    })
    .parse(req.body);
  const filter = {
    _id: input.interviewId,
    userId: req.userId,
    status: "in_progress" as const,
    "responses.questionIndex": { $ne: input.questionIndex },
  };
  const s = await MockInterview.findOne(filter);
  const i = input.questionIndex;
  if (!s || s.responses.length !== i || !s.questions[i])
    return res
      .status(409)
      .json({ message: "Session changed. Reload to see your saved answers." });
  const question = s.questions[i];
  const result =
    s.source === "ai"
      ? await generate(
          z.object({
            score: rating,
            feedback: z.string().trim().min(5).max(2000),
          }),
          "Assess only this interview answer, from 0 to 100. Weight relevance and correctness 60%, reasoning and examples 25%, clarity 15%. Explain one strength or gap and give a concrete improvement in under 120 words.",
          { track: s.trackTitle, question, answer: input.answer },
        )
      : null;
  const feedback =
    result?.feedback ??
    (s.source === "ai"
      ? "AI feedback unavailable. Your answer is saved without a score."
      : "Self-check • " + tracks[track.parse(s.trackId)].items[i][1]);
  const updated = await MockInterview.findOneAndUpdate(
    filter,
    {
      $push: {
        responses: {
          questionIndex: i,
          question,
          answer: input.answer,
          score: result?.score ?? null,
          feedback,
          source: result ? "ai" : "practice",
        },
      },
    },
    { returnDocument: "after" },
  );
  if (!updated)
    return res
      .status(409)
      .json({ message: "Answer already saved. Reload the page." });
  res.json(view(updated));
}
export async function completeInterview(req: AuthRequest, res: Response) {
  const id = interviewId.parse(req.body?.interviewId);
  const filter = { _id: id, userId: req.userId };
  const s = await MockInterview.findOne(filter);
  if (!s?.questions.length || s.responses.length !== s.questions.length)
    return res.status(409).json({ message: "Answer all questions first." });
  const finalScore = average(s.responses.map((r) => r.score));
  const done = await MockInterview.findOneAndUpdate(
    { ...filter, status: "in_progress" },
    { $set: { status: "completed", finalScore } },
    { returnDocument: "after" },
  );
  if (!done) return res.json(view((await MockInterview.findOne(filter))!));
  await Progress.updateOne(
    { userId: req.userId },
    { $inc: { interviewsCompleted: 1, xp: 50 } },
    { upsert: true },
  );
  await Progress.updateOne(
    { userId: req.userId, "achievements.id": "a4" },
    {
      $set: {
        "achievements.$.unlocked": true,
        "achievements.$.unlockedAt": new Date(),
      },
    },
  );
  await Activity.create({
    userId: req.userId,
    type: "mock_interview",
    title: "Completed " + s.trackTitle,
    xpEarned: 50,
  });
  res.json(view(done));
}
