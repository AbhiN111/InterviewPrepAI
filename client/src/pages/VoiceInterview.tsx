import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Mic, Volume2 } from "lucide-react";
import { isAxiosError } from "axios";
import DashboardLayout from "../layouts/DashboardLayout";
import api from "../services/api";
import {
  type Session,
  sessionById,
  start,
  answer,
  finish,
} from "../services/interviewService";
type Recognition = {
  start(): void;
  stop(): void;
  abort(): void;
  lang: string;
  onend: () => void;
  onerror: () => void;
  onresult: (e: {
    results: ArrayLike<ArrayLike<{ transcript: string }>>;
  }) => void;
};
type RecCtor = new () => Recognition;
const browser = window as Window & {
  SpeechRecognition?: RecCtor;
  webkitSpeechRecognition?: RecCtor;
};
const Recognizer = browser.SpeechRecognition || browser.webkitSpeechRecognition;
const action =
  "bg-violet-600 hover:bg-violet-500 disabled:opacity-50 cursor-pointer rounded-xl px-5 py-3 font-semibold text-sm";
const secondary =
  "inline-flex items-center gap-2 border border-zinc-700 rounded-xl px-4 py-2 text-sm hover:bg-zinc-800 cursor-pointer";
export default function VoiceInterview() {
  const [params, setParams] = useSearchParams();
  const id = params.get("session");
  const [s, set] = useState<Session>();
  const [text, write] = useState("");
  const [error, warn] = useState("");
  const [busy, wait] = useState(false);
  const [available, enable] = useState(false);
  const [ai, setAI] = useState(false);
  const [skills, personalize] = useState(false);
  const [listening, listen] = useState(false);
  const mic = useRef<Recognition | null>(null);
  const [track, choose] = useState(
    localStorage.getItem("selected_interview_track") || "frontend",
  );
  useEffect(() => {
    let valid = true;
    api
      .get("/health")
      .then((r) => {
        if (valid) enable(r.data.aiEnabled);
      })
      .catch(() => {});
    if (id)
      sessionById(id)
        .then((r) => {
          if (valid) set(r.data);
        })
        .catch(() => {
          if (valid)
            warn(
              "Unable to open this interview. Select another track to start again.",
            );
        });
    else set(undefined);
    return () => {
      valid = false;
      mic.current?.abort();
      window.speechSynthesis?.cancel();
    };
  }, [id]);
  const index = s?.responses.length || 0;
  const question = s?.questions[index];
  const completed = s?.status === "completed";
  async function submit() {
    if (busy || listening) return;
    wait(true);
    warn("");
    window.speechSynthesis?.cancel();
    try {
      const r = await (!s
        ? start(track, ai, skills)
        : question
          ? answer(s, text)
          : finish(s));
      if (!s) {
        setParams({ session: r.data.interviewId }, { replace: true });
        if (ai && r.data.source !== "ai")
          warn("AI is unavailable. Using the practice questions instead.");
      }
      set(r.data);
      write("");
    } catch (e) {
      warn(
        (isAxiosError(e) && e.response?.data?.message) ||
          "Please check your connection and retry.",
      );
    } finally {
      wait(false);
    }
  }
  function dictate() {
    if (listening) {
      mic.current?.stop();
      return;
    }
    if (!Recognizer) return;
    window.speechSynthesis?.cancel();
    const rec = new Recognizer();
    mic.current = rec;
    rec.lang = "en-IN";
    rec.onend = () => listen(false);
    rec.onerror = () => {
      listen(false);
      warn("Speech input unavailable. You can type your answer.");
    };
    rec.onresult = (e) => {
      const words = e.results[0][0].transcript;
      write((t) => (t + " " + words).trim().slice(0, 5000));
    };
    try {
      warn("");
      rec.start();
      listen(true);
    } catch {
      rec.onerror();
    }
  }
  return (
    <DashboardLayout>
      <div className="max-w-3xl w-full mx-auto space-y-5 pb-10">
        <Link className="text-violet-300 text-sm" to="/mock-interview">
          ← All interview tracks
        </Link>
        <section className="mt-5 bg-zinc-900/60 border border-zinc-800 rounded-3xl p-5 sm:p-8 space-y-5">
          <p className="text-xs uppercase tracking-widest font-semibold text-violet-300">
            {s
              ? s.source === "ai"
                ? "AI interview • estimated scores"
                : "Practice • ungraded"
              : "Interview setup"}
          </p>
          <h1 className="font-bold text-3xl">
            {completed ? "Interview complete" : s?.title || "Mock interview"}
          </h1>
          {error && (
            <p role="alert" className="text-amber-300">
              {error}
            </p>
          )}
          {!s && id && !error && <p>Loading interview…</p>}
          {!s && !id && (
            <>
              <label className="block">
                Track
                <select
                  value={track}
                  onChange={(e) => choose(e.target.value)}
                  className="block w-full bg-zinc-950 rounded-xl p-3 mt-2 border border-zinc-700"
                >
                  <option value="frontend">Frontend Engineering</option>
                  <option value="backend">Backend &amp; Systems</option>
                  <option value="dsa">DSA &amp; Problem Solving</option>
                  <option value="hr">Behavioral &amp; Leadership</option>
                </select>
              </label>
              <p className="text-zinc-300">
                Answer three questions by typing or dictating. Practice mode
                provides self-check tips. Submitted answers are saved to your
                account.
              </p>
              {available ? (
                <>
                  <label className="block">
                    <input
                      type="checkbox"
                      checked={ai}
                      onChange={(e) => setAI(e.target.checked)}
                    />{" "}
                    Use Groq for questions and feedback. Your answers will be
                    sent to Groq.
                  </label>
                  {ai && (
                    <label className="block">
                      <input
                        type="checkbox"
                        checked={skills}
                        onChange={(e) => personalize(e.target.checked)}
                      />{" "}
                      Include detected skills from my latest resume if available
                    </label>
                  )}
                </>
              ) : (
                <p className="text-sm text-zinc-400">
                  AI is off. Add GROQ_API_KEY to server/.env and restart to
                  enable it.
                </p>
              )}
            </>
          )}
          {s && (
            <>
              <div className="flex gap-2">
                {s.questions.map((q, i) => (
                  <div
                    key={q}
                    className={
                      "flex-1 h-1.5 rounded-full " +
                      (i < index ? "bg-violet-400" : "bg-zinc-700")
                    }
                  />
                ))}
              </div>
              {completed ? (
                <>
                  <p className="text-xl">
                    {s.overallScore === null
                      ? "3 answers saved · No overall score"
                      : "Overall estimate · " + s.overallScore + "/100"}
                  </p>
                  <Link to="/mock-interview" className={secondary}>
                    Practice again
                  </Link>
                </>
              ) : (
                <>
                  {index > 0 && (
                    <div
                      role="status"
                      className="bg-violet-950/40 border border-violet-800/40 rounded-xl p-4 space-y-2"
                    >
                      <strong>
                        Question {index} ·{" "}
                        {s.responses[index - 1].score === null
                          ? "Ungraded"
                          : s.responses[index - 1].score + "/100"}
                      </strong>
                      <p>{s.responses[index - 1].feedback}</p>
                    </div>
                  )}
                  {question && (
                    <>
                      <h2 className="text-xl font-medium">
                        {index + 1}. {question}
                      </h2>
                      <div className="flex gap-2 flex-wrap">
                        {"speechSynthesis" in window && (
                          <button
                            className={secondary}
                            disabled={listening}
                            onClick={() => {
                              speechSynthesis.cancel();
                              speechSynthesis.speak(
                                new SpeechSynthesisUtterance(question),
                              );
                            }}
                          >
                            <Volume2 size={16} />
                            Read question
                          </button>
                        )}
                        {Recognizer && (
                          <button
                            disabled={busy}
                            onClick={dictate}
                            className={secondary}
                          >
                            <Mic size={16} />
                            {listening ? "Stop listening" : "Dictate"}
                          </button>
                        )}
                      </div>
                      {Recognizer && (
                        <p className="text-xs text-zinc-400">
                          Dictation may send audio to your browser’s speech
                          service. Review the text before submitting.
                        </p>
                      )}
                      <textarea
                        aria-label="Your answer"
                        rows={6}
                        maxLength={5000}
                        value={text}
                        disabled={busy}
                        onChange={(e) => write(e.target.value)}
                        placeholder="Your answer…"
                        className="w-full rounded-xl bg-zinc-950 border border-zinc-700 p-4 focus:outline-violet-400"
                      />
                    </>
                  )}
                </>
              )}
            </>
          )}
          {!completed && (!id || s) && (
            <button
              className={action}
              onClick={submit}
              disabled={busy || listening || (!!question && !text.trim())}
            >
              {busy
                ? "Please wait…"
                : !s
                  ? "Start interview"
                  : question
                    ? "Submit answer"
                    : "Finish interview"}
            </button>
          )}
        </section>
        {s?.responses.map((r, i) => (
          <details
            open={completed}
            key={r.question}
            className="rounded-2xl p-5 bg-zinc-900 border border-zinc-800"
          >
            <summary className="cursor-pointer font-medium">
              {i + 1}. {r.question}
            </summary>
            <p className="my-4 whitespace-pre-wrap break-words text-zinc-300">
              {r.answer}
            </p>
            <p className="text-violet-200">
              {r.score !== null && r.score + "/100 · "}
              {r.feedback}
            </p>
          </details>
        ))}
      </div>
    </DashboardLayout>
  );
}
