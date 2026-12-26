import { runLocalPython } from "./localPython";
import { runLocalJavaScript } from "./localJavaScript";
import { z } from "zod";
const endpoint = process.env.JUDGE0_URL?.trim().replace(/\/+$/, "");
export const judgeEnabled = !!endpoint && new URL(endpoint).hostname !== "ce.judge0.com";
if (endpoint) {
  const url = new URL(endpoint);
  if (
    (url.protocol !== "https:" &&
      !(
        url.protocol === "http:" &&
        ["localhost", "127.0.0.1"].includes(url.hostname)
      )) ||
    url.username ||
    url.password ||
    url.search ||
    url.hash
  )
    throw Error("Use HTTPS or loopback for JUDGE0_URL.");
}
type Problem = {
  title: string;
  js: string;
  py: string;
  cases: [unknown[], unknown][];
};
export const problems: Record<string, Problem> = {
  q1: {
    title: "Two Sum",
    js: "twoSum",
    py: "two_sum",
    cases: [
      [
        [[2, 7, 11, 15], 9],
        [0, 1],
      ],
      [
        [[3, 2, 4], 6],
        [1, 2],
      ],
      [
        [[3, 3], 6],
        [0, 1],
      ],
    ],
  },
  q2: {
    title: "Longest Substring Without Repeating Characters",
    js: "lengthOfLongestSubstring",
    py: "length_of_longest_substring",
    cases: [
      [["abcabcbb"], 3],
      [["bbbbb"], 1],
      [["pwwkew"], 3],
      [[""], 0],
    ],
  },
  q3: {
    title: "Merge K Sorted Lists",
    js: "mergeKLists",
    py: "merge_k_lists",
    cases: [
      [
        [
          [
            [1, 4, 5],
            [1, 3, 4],
            [2, 6],
          ],
        ],
        [1, 1, 2, 3, 4, 4, 5, 6],
      ],
      [[[]], []],
      [[[[], [-1, 0]]], [-1, 0]],
    ],
  },
  q4: {
    title: "Valid Parentheses",
    js: "isValid",
    py: "is_valid",
    cases: [
      [["()[]{}"], true],
      [["(]"], false],
      [["([)]"], false],
      [["{[]}"], true],
    ],
  },
  q5: {
    title: "Binary Tree Level Order Traversal",
    js: "levelOrder",
    py: "level_order",
    cases: [
      [[[3, 9, 20, null, null, 15, 7]], [[3], [9, 20], [15, 7]]],
      [[[]], []],
      [[[1, null, 2, 3]], [[1], [2], [3]]],
    ],
  },
};
const encoder = (s: string) => Buffer.from(s).toString("base64");
const decoder = (s?: string | null) =>
  Buffer.from(s || "", "base64")
    .toString("utf8")
    .slice(0, 12000);
export const program = z.object({
  language: z.enum(["javascript", "python"]),
  code: z.string().trim().min(1).max(20000),
});
export class JudgeError extends Error {}
type JudgeResponse = {
  token?: unknown;
  status?: { id?: number };
};
const pause = (ms: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, ms));
async function submitAndPoll(base: string, id: number, code: string) {
  const url = new URL(base);
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  const token = process.env.JUDGE0_TOKEN?.trim();
  if (url.hostname === "judge0-ce.p.rapidapi.com") {
    if (!token)
      throw new JudgeError(
        "RapidAPI requires a Judge0 CE subscription key in JUDGE0_TOKEN.",
      );
    headers["X-RapidAPI-Key"] = token;
    headers["X-RapidAPI-Host"] = url.hostname;
  } else if (token) {
    headers["X-Auth-Token"] = token;
  }
  const signal = AbortSignal.timeout(25000);
  async function request(
    path: string,
    payload?: object,
  ): Promise<JudgeResponse> {
    const r = await fetch(base + path, {
      method: payload ? "POST" : "GET",
      headers,
      signal,
      redirect: "error",
      ...(payload ? { body: JSON.stringify(payload) } : {}),
    });
    if (!r.ok) {
      const status = r.status;
      const hint =
        status === 401 || status === 403
          ? "Access denied. Check the Judge0 service and its credentials."
          : status === 429
            ? "Request limit reached. Wait before retrying."
            : status === 422
              ? "Submission rejected. Check language IDs and execution limits."
              : status === 404
                ? "Check the Judge0 CE base URL and submission access."
                : status >= 500
                  ? "Service unavailable. Try again later."
                  : "Check your judge settings.";
      throw new JudgeError("Judge0 HTTP " + status + ". " + hint);
    }
    return (await r.json()) as JudgeResponse;
  }
  let reply = await request("/submissions?base64_encoded=true&wait=false", {
    language_id: id,
    source_code: encoder(code),
    cpu_time_limit: 3,
    wall_time_limit: 6,
    enable_network: false,
  });
  if ((reply.status?.id ?? 0) >= 3) return reply;
  const key = reply.token;
  if (typeof key !== "string" || !/^[a-zA-Z0-9_-]{1,128}$/.test(key))
    throw new JudgeError(
      "Missing Judge0 submission token. Check your Judge0 URL.",
    );
  const path =
    "/submissions/" +
    key +
    "?base64_encoded=true&fields=status,stdout,stderr,compile_output,time";
  for (let attempt = 0; attempt < 12; attempt++) {
    await pause(Math.min(500 + attempt * 300, 1800));
    reply = await request(path);
    if (reply.status?.id !== 1 && reply.status?.id !== 2) return reply;
  }
  throw new JudgeError(
    "Judge0 is still processing this submission. Try again later.",
  );
}
export async function runRawCode(language: string, code: string) {
  // Local WASM is used with blank settings and the previous public CE URL.
  // Explicit custom Judge0 instances retain the existing remote behavior.
  if (!endpoint || !judgeEnabled) {
    return language === "python"
      ? runLocalPython(code)
      : runLocalJavaScript(code);
  }
  const id = Number(
    language === "python"
      ? process.env.JUDGE0_PY_ID || 71
      : process.env.JUDGE0_JS_ID || 63,
  );
  if (!Number.isSafeInteger(id) || id < 1)
    throw new JudgeError("Check the language ID in server/.env.");
  try {
    const reply = await submitAndPoll(endpoint, id, code);
    if (reply.status?.id === 13 || reply.status?.id === 14)
      throw new JudgeError(
        "Judge0 could not run this program. Check the runtime and judge configuration.",
      );
    const encoded = z.string().nullish();
    const result = z
      .object({
        status: z.object({
          id: z.number().int().min(3).max(12),
          description: z.string(),
        }),
        time: z.coerce.number().nullish(),
        stdout: encoded,
        stderr: encoded,
        compile_output: encoded,
      })
      .parse(reply);
    return {
      stdout: decoder(result.stdout),
      stderr:
        decoder(result.compile_output) ||
        decoder(result.stderr) ||
        (result.status.id !== 3 ? result.status.description : ""),
      runtimeMs: Math.round((result.time || 0) * 1000),
      timedOut: result.status.id === 5,
      statusId: result.status.id,
    };
  } catch (error) {
    if (error instanceof JudgeError) throw error;
    if (error instanceof Error && error.name === "TimeoutError")
      throw new JudgeError("Judge0 timed out. Try again later.");
    if (error instanceof z.ZodError || error instanceof SyntaxError)
      throw new JudgeError(
        "Unexpected Judge0 response. Check the service URL.",
      );
    throw new JudgeError(
      "Cannot reach Judge0. Check the network and the URL in server/.env.",
    );
  }
}
// Only inputs enter the guest. Compare outputs to expected values here.
export function harness(p: Problem, language: string) {
  const args = JSON.stringify(p.cases.map((c) => c[0]));
  return language === "python"
    ? '\n\nimport json as _json\nprint("\\n__RESULT__"+_json.dumps([' +
        p.py +
        "(*a) for a in _json.loads(" +
        JSON.stringify(args) +
        ")]))\n"
    : '\n;console.log("\\n__RESULT__"+JSON.stringify(' +
        args +
        ".map(a=>" +
        p.js +
        "(...a))))\n";
}
export async function executeProblemSubmission(
  id: string,
  language: string,
  code: string,
) {
  const p = problems[id];
  const r = await runRawCode(language, code + harness(p, language));
  let values: unknown[] = [];
  const marker = "\n__RESULT__";
  const at = r.stdout.lastIndexOf(marker);
  if (at >= 0) {
    try {
      const parsed = JSON.parse(r.stdout.slice(at + marker.length));
      if (Array.isArray(parsed) && parsed.length === p.cases.length)
        values = parsed;
    } catch {
      /* malformed judge output */
    }
  }
  const testResults = p.cases.map(([args, want], testIndex) => {
    const got = values[testIndex];
    const actual = JSON.stringify(got) ?? "No result";
    const expected = JSON.stringify(want);
    const reversed =
      id === "q1" &&
      Array.isArray(got) &&
      JSON.stringify([...got].reverse()) === expected;
    return {
      testIndex,
      input: JSON.stringify(args),
      expected,
      actual,
      passed: r.statusId === 3 && (actual === expected || reversed),
    };
  });
  const passedTests = testResults.filter((t) => t.passed).length;
  const status = r.timedOut
    ? "Time Limit Exceeded"
    : r.statusId === 6
      ? "Compile Error"
      : r.statusId !== 3 || !values.length
        ? "Runtime Error"
        : passedTests === testResults.length
          ? "Accepted"
          : "Wrong Answer";
  return {
    status,
    output: at < 0 ? r.stdout : r.stdout.slice(0, at),
    error:
      r.stderr ||
      (!values.length
        ? "Check the required function name and return type."
        : ""),
    runtimeMs: r.runtimeMs,
    passedTests,
    totalTests: testResults.length,
    testResults,
  } as const;
}
