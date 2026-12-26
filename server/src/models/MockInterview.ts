import mongoose from "mongoose";

const mockInterviewSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    trackId: {
      type: String,
      default: "general",
    },
    trackTitle: {
      type: String,
      default: "Technical Interview",
    },
    difficulty: {
      type: String,
      default: "Medium",
    },
    status: {
      type: String,
      enum: ["in_progress", "completed"],
      default: "in_progress",
    },
    questions: [String],
    source: String,
    responses: [
      {
        questionIndex: Number,
        question: String,
        answer: String,
        score: Number,
        feedback: String,
        source: String,
      },
    ],
    finalScore: {
      type: Number,
      default: null,
    },
    technicalScore: {
      type: Number,
      default: null,
    },
    communicationScore: {
      type: Number,
      default: null,
    },
    summaryFeedback: {
      type: String,
      default: "",
    },
  },
  { timestamps: true },
);

export default mongoose.model("MockInterview", mockInterviewSchema);
