import { Suspense, lazy } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";

const Home = lazy(() => import("../pages/Home"));
const Login = lazy(() => import("../pages/Login"));
const Signup = lazy(() => import("../pages/Signup"));
const Dashboard = lazy(() => import("../pages/Dashboard"));
const DSAQuestions = lazy(() => import("../pages/DSAQuestions"));
const QuestionDetails = lazy(() => import("../pages/QuestionDetails"));
const MockInterview = lazy(() => import("../pages/MockInterview"));
const CodeEditor = lazy(() => import("../pages/CodeEditor"));
const ResumeAnalyzer = lazy(() => import("../pages/ResumeAnalyzer"));
const Analytics = lazy(() => import("../pages/Analytics"));
const AICodeReview = lazy(() => import("../pages/AICodeReview"));
const Progress = lazy(() => import("../pages/Progress"));
const VoiceInterview = lazy(() => import("../pages/VoiceInterview"));

import ProtectedRoute from "../components/ProtectedRoute";

import { Toaster } from "react-hot-toast";

const AppRoutes = () => {
  return (
    <BrowserRouter>
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: "#18181b",
            color: "#f4f4f5",
            border: "1px solid #27272a",
          },
        }}
      />

      <Suspense fallback={<p className="p-8 text-zinc-300">Loading…</p>}>
        <Routes>
          <Route path="/" element={<Home />} />

          <Route path="/login" element={<Login />} />

          <Route path="/signup" element={<Signup />} />

          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />

          <Route
            path="/dsa"
            element={
              <ProtectedRoute>
                <DSAQuestions />
              </ProtectedRoute>
            }
          />

          <Route
            path="/mock-interview"
            element={
              <ProtectedRoute>
                <MockInterview />
              </ProtectedRoute>
            }
          />
          <Route
            path="/progress"
            element={
              <ProtectedRoute>
                <Progress />
              </ProtectedRoute>
            }
          />

          <Route
            path="/voice-interview"
            element={
              <ProtectedRoute>
                <VoiceInterview />
              </ProtectedRoute>
            }
          />
          <Route
            path="/questions"
            element={
              <ProtectedRoute>
                <QuestionDetails />
              </ProtectedRoute>
            }
          />

          <Route
            path="/resume-analyzer"
            element={
              <ProtectedRoute>
                <ResumeAnalyzer />
              </ProtectedRoute>
            }
          />
          <Route
            path="/editor"
            element={
              <ProtectedRoute>
                <CodeEditor />
              </ProtectedRoute>
            }
          />

          <Route
            path="/ai-review"
            element={
              <ProtectedRoute>
                <AICodeReview />
              </ProtectedRoute>
            }
          />

          <Route
            path="/analytics"
            element={
              <ProtectedRoute>
                <Analytics />
              </ProtectedRoute>
            }
          />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
};

export default AppRoutes;
