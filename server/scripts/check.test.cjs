// Offline checks. Override provider settings before loading any application modules.
const test = require("node:test");
const assert = require("node:assert/strict");
const { randomBytes } = require("node:crypto");
process.env.JWT_SECRET = randomBytes(48).toString("hex");
process.env.GROQ_API_KEY = "mock";
process.env.JUDGE0_URL = "http://127.0.0.1:5555";
process.env.PORT = "5000";
const { z } = require("zod");
const { average, tracks } = require("../dist/services/practice");
const {
  analyzeResumeContent,
} = require("../dist/services/resumeAnalysisService");
const { generate, rating } = require("../dist/services/aiService");
const {
  executeProblemSubmission,
  problems,
  harness,
} = require("../dist/services/codeExecutionService");

test("Only complete sets of grades contribute to a score", () => {
  assert.equal(average([91, 85]), 88);
  assert.equal(average([0, 100]), 50);
  assert.equal(average([null, 100]), null);
  assert.equal(average([]), null);
});
test("Each practice track has three questions with self-check guidance", () => {
  assert.equal(Object.keys(tracks).length, 4);
  for (const t of Object.values(tracks)) {
    assert.equal(t.items.length, 3);
    for (const [q, tip] of t.items) assert.ok(q.length && tip.length);
  }
});
test("Resume checks use the chosen role and total all six categories", () => {
  const text =
    "Skills: HTML CSS JavaScript TypeScript React Vite Git. Education and Projects. " +
    "I built an accessible form with input validation. ".repeat(7);
  const front = analyzeResumeContent(text, "Frontend Engineer");
  const cloud = analyzeResumeContent(text, "DevOps & Cloud Engineer");
  assert.ok(front.isValidResume && front.atsScore > cloud.atsScore);
  assert.deepEqual(front.missingSkills, []);
  assert.ok(cloud.missingSkills.includes("Docker"));
  assert.equal(
    Object.values(front.categoryScores).reduce((a, b) => a + b),
    front.atsScore,
  );
  assert.equal(analyzeResumeContent("").isValidResume, false);
});
test("Provider replies must match the strict schema and pass local validation", async (t) => {
  let output = { score: 88 };
  const fake = t.mock.method(global, "fetch", async () =>
    Response.json({
      choices: [{ message: { content: JSON.stringify(output) } }],
    }),
  );
  const assess = () => generate(z.object({ score: rating }), "test", {});
  assert.deepEqual(await assess(), output);
  const schema = JSON.parse(fake.mock.calls[0].arguments[1].body)
    .response_format.json_schema;
  assert.equal(schema.strict, true);
  assert.equal(schema.schema.additionalProperties, false);
  output = { score: 110 };
  assert.equal(await assess(), null);
  output = { unexpected: true };
  assert.equal(await assess(), null);
});
test("Simulated judge checks exactly one result per test in both languages", async (t) => {
  let actual = [
    [0, 1],
    [2, 1],
    [0, 1],
  ];
  const fake = t.mock.method(global, "fetch", async () =>
    Response.json({
      status: { id: 3, description: "Accepted" },
      stdout: Buffer.from(
        "debug\n__RESULT__" + JSON.stringify(actual),
      ).toString("base64"),
      time: "0.012",
    }),
  );
  for (const lang of ["javascript", "python"]) {
    const result = await executeProblemSubmission("q1", lang, "example");
    assert.equal(result.status, "Accepted");
    assert.equal(result.passedTests, 3);
    assert.equal(result.totalTests, 3);
    const body = JSON.parse(fake.mock.calls.at(-1).arguments[1].body);
    assert.equal(body.enable_network, false);
    assert.equal(body.language_id, lang === "python" ? 71 : 63);
    for (const p of Object.values(problems))
      assert.ok(harness(p, lang).includes(lang === "python" ? p.py : p.js));
  }
  actual = [
    [1, 2],
    [0, 1],
    [0, 1],
  ];
  assert.equal(
    (await executeProblemSubmission("q1", "python", "example")).status,
    "Wrong Answer",
  );
});
test("Private routes reject unauthenticated access before contacting any provider", async (t) => {
  const { app } = require("../dist/server");
  const server = app.listen(0, "127.0.0.1");
  await require("node:events").once(server, "listening");
  t.after(() => server.close());
  const url = "http://127.0.0.1:" + server.address().port + "/api/";
  for (const path of [
    "code/run",
    "code/submit",
    "interview/start",
    "ai/review",
    "resume/analyze",
  ]) {
    const response = await fetch(url + path, { method: "POST" });
    assert.equal(response.status, 401);
  }
  assert.equal((await fetch(url + "dashboard")).status, 401);
});
