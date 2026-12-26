import api from "./api";
export interface Session {
  interviewId: string;
  track: string;
  title: string;
  source: "ai" | "practice";
  questions: string[];
  responses: Array<{
    question: string;
    answer: string;
    score: number | null;
    feedback: string;
  }>;
  status: "in_progress" | "completed";
  overallScore: number | null;
}
export const sessionById = (id: string) =>
  api.get<Session>("/interview/session/" + encodeURIComponent(id));
export const start = (track: string, useAI: boolean, useSkills: boolean) =>
  api.post<Session>("/interview/start", { track, useAI, useSkills });
export const answer = (s: Session, text: string) =>
  api.post<Session>("/interview/evaluate", {
    interviewId: s.interviewId,
    questionIndex: s.responses.length,
    answer: text,
  });
export const finish = (s: Session) =>
  api.post<Session>("/interview/complete", { interviewId: s.interviewId });
