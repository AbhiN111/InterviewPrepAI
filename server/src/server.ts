import express, { type ErrorRequestHandler } from "express";
import path from "node:path";
import cors from "cors";
import { rateLimit } from "express-rate-limit";
import mongoose from "mongoose";
import { port } from "./config/settings";
import authRoutes from "./routes/authRoutes";
import aiRoutes from "./routes/aiRoutes";
import resumeRoutes from "./routes/resumeRoutes";
import interviewRoutes from "./routes/interviewRoutes";
import analyticsRoutes from "./routes/analyticsRoutes";
import progressRoutes from "./routes/progressRoutes";
import codeRoutes from "./routes/codeRoutes";
import dashboardRoutes from "./routes/dashboardRoutes";
import { aiEnabled } from "./services/aiService";
import { judgeEnabled } from "./services/codeExecutionService";

export const app = express();
app.disable("x-powered-by");
const origins = [port, 5173].flatMap((n) => [
  "http://127.0.0.1:" + n,
  "http://localhost:" + n,
]);
app.use(
  "/api",
  (req, res, next) => {
    const origin = req.get("origin");
    if (origin && !origins.includes(origin)) return res.sendStatus(403);
    res.set("Cache-Control", "no-store");
    next();
  },
  cors({ origin: origins }),
  express.json({ limit: "100kb" }),
);
const throttle = (max: number) =>
  rateLimit({
    windowMs: 60000,
    limit: max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Too many requests. Try again in a minute." },
  });
app.get("/api/health", (_req, res) => {
  const ok = mongoose.connection.readyState === 1;
  res
    .status(ok ? 200 : 503)
    .json({
      status: ok ? "ok" : "error",
      database: ok ? "connected" : "disconnected",
      aiEnabled,
      judgeEnabled,
      codeRunner: judgeEnabled ? "judge0" : "local-wasm",
    });
});
app.use("/api/auth", throttle(40), authRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/code", throttle(15), codeRoutes);
app.use("/api/progress", progressRoutes);
app.use("/api/analytics", analyticsRoutes);
app.use("/api/ai", throttle(15), aiRoutes);
app.use("/api/resume", throttle(15), resumeRoutes);
app.use("/api/interview", throttle(35), interviewRoutes);
app.use("/api", (_req, res) => res.sendStatus(404));
const publicDir = path.resolve(__dirname, "../../client/dist");
app.use(express.static(publicDir));
app.get("/{*path}", (_req, res) =>
  res.sendFile(path.join(publicDir, "index.html")),
);
const errors: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err.code === "LIMIT_FILE_SIZE")
    return res.status(413).json({ message: "Choose a PDF under 5 MB." });
  if (
    err.name === "MulterError" ||
    err.name === "ZodError" ||
    err.name === "CastError" ||
    err.status === 400
  )
    return res
      .status(400)
      .json({ message: "Please check the submitted fields." });
  if (err.status === 413)
    return res.status(413).json({ message: "Request too large." });
  console.error("Request failed", err.name);
  res
    .status(500)
    .json({ message: "Unable to complete request. Please retry." });
};
app.use(errors);
if (require.main === module) {
  const uri = process.env.MONGO_URI;
  if (!uri) throw Error("Missing MONGO_URI. Check server/.env");
  mongoose
    .connect(uri, { serverSelectionTimeoutMS: 6000 })
    .then(() => {
      app
        .listen(port, "127.0.0.1", () =>
          console.log(
            "Interview Prep AI running at http://127.0.0.1:" +
              port +
              " · " +
              (aiEnabled ? "Groq configured" : "Practice mode") +
              " · " +
              (judgeEnabled ? "Custom Judge0" : "Local JavaScript and Python"),
          ),
        )
        .on("error", () => {
          console.error("Could not open the port. Check PORT in server/.env.");
          process.exit(1);
        });
    })
    .catch(() => {
      console.error(
        "MongoDB connection failed. Start the MongoDB service or check MONGO_URI in server/.env.",
      );
      process.exit(1);
    });
}
