import { Response } from "express";
import { PDFParse } from "pdf-parse";
import { AuthRequest } from "../middleware/authMiddleware";
import ResumeAnalysis from "../models/ResumeAnalysis";
import Activity from "../models/Activity";
import Progress from "../models/Progress";
import {
  analyzeResumeContent,
  targets,
} from "../services/resumeAnalysisService";
function format(d: InstanceType<typeof ResumeAnalysis>) {
  const c = d.categoryScores;
  const part = (score: number | undefined, max: number) => ({
    score: score ?? 0,
    max,
  });
  return {
    fileName: d.fileName,
    wordCount: d.wordCount,
    atsScore: d.atsScore,
    skills: d.skills,
    missingSkills: d.missingSkills,
    targetRole: d.targetRole,
    suggestions: d.suggestions,
    sectionsFound: d.sectionsFound,
    isValidResume: d.isValidResume,
    categoryScores: {
      skillsMatch: part(c?.skillsMatch, 35),
      experience: part(c?.experienceRelevance, 20),
      projects: part(c?.projects, 15),
      education: part(c?.education, 10),
      keywords: part(c?.keywords, 10),
      structure: part(c?.structure, 10),
    },
  };
}
export async function analyzeResume(req: AuthRequest, res: Response) {
  const f = req.file;
  const targetRole = req.body?.targetRole || "Full Stack Engineer";
  if (typeof targetRole !== "string" || !Object.hasOwn(targets, targetRole))
    return res.status(400).json({ message: "Choose a supported role." });
  if (!f || f.buffer.subarray(0, 5).toString() !== "%PDF-")
    return res
      .status(400)
      .json({ message: "Choose a PDF with selectable text." });
  let text = "";
  try {
    const parser = new PDFParse({ data: f.buffer });
    try {
      text = (await parser.getText({ first: 10, pageJoiner: "" })).text.slice(
        0,
        100000,
      );
    } finally {
      await parser.destroy();
    }
  } catch {
    return res
      .status(422)
      .json({
        message:
          "Cannot read the PDF. Use an unlocked PDF with selectable text.",
      });
  }
  const { extractedText, ...report } = analyzeResumeContent(text, targetRole);
  if (!report.isValidResume)
    return res
      .status(422)
      .json({
        message: "Insufficient text. Use a PDF with selectable resume text.",
      });
  const userId = req.userId;
  const saved = await ResumeAnalysis.create({
    ...report,
    userId,
    targetRole,
    fileName: f.originalname,
    fileSize: f.size,
  });
  await Activity.create({
    userId,
    type: "resume_analyzed",
    title: "Analyzed resume for " + targetRole,
  });
  await Progress.updateOne(
    { userId, "achievements.id": "a5" },
    {
      $set: {
        "achievements.$.unlocked": true,
        "achievements.$.unlockedAt": new Date(),
      },
    },
  );
  res.json(format(saved));
}
export async function getLatestResume(req: AuthRequest, res: Response) {
  const doc = await ResumeAnalysis.findOne({
    userId: req.userId,
    isValidResume: true,
  }).sort({ createdAt: -1 });
  res.json(doc ? format(doc) : null);
}
