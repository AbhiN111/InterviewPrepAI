import api from "./api";

export const reviewCodeAI = async (code: string, language?: string, problemContext?: string) => {
  const response = await api.post("/ai/review", {
    code,
    language: language || "javascript",
    problemContext,
  });
  return response.data;
};

// Get Latest Code Review for authenticated user
export const getLatestReview = async () => {
  const response = await api.get("/ai/latest-review");
  return response.data;
};