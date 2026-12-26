const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
process.env.JUDGE0_URL = "https://ce.judge0.com";
process.env.PREP_PRIVATE_TEST = "private";
global.fetch = async () => {
  throw Error("No external requests during tests");
};
const {
  runRawCode,
  executeProblemSubmission,
} = require("../dist/services/codeExecutionService");
const source = fs.readFileSync(
  path.resolve(__dirname, "../../client/src/pages/CodeEditor.tsx"),
  "utf8",
);
const templates = [...source.matchAll(/python:\s*`([^`]+)`/g)].map((m) => m[1]);
const run = (code) => runRawCode("python", code);
const submit = (id, code) => executeProblemSubmission(id, "python", code);
test("Python Two Sum runs and passes all 3 cases offline", async () => {
  const result = await run(templates[0]);
  assert.equal(result.stdout.trim(), "[0, 1]", JSON.stringify(result));
  const r = await submit("q1", templates[0]);
  assert.equal(r.status, "Accepted", JSON.stringify(r));
  assert.equal(r.totalTests, 3);
  assert.equal(r.passedTests, 3);
});
test("All other Python question harnesses work", async () => {
  for (const [id, code] of [
    ["q4", templates[1]],
    ["q2", templates[2]],
    [
      "q3",
      "import heapq\ndef merge_k_lists(lists):\n    return list(heapq.merge(*lists))",
    ],
    [
      "q5",
      `def level_order(tree):
    result, n, i = [], 1, 0
    while i < len(tree) and n:
        row = [x for x in tree[i:i+n] if x is not None]
        i += n
        n = 2*len(row)
        if row: result.append(row)
    return result`,
    ],
  ]) {
    const r = await submit(id, code);
    assert.equal(r.status, "Accepted", JSON.stringify(r));
  }
});
test("Python distinguishes an incorrect solution from syntax and runtime errors", async () => {
  assert.equal(
    (await submit("q1", "def two_sum(nums,target):return []")).status,
    "Wrong Answer",
  );
  assert.equal((await run("def incomplete(:")).statusId, 6);
  assert.equal((await run("print(1/0)")).statusId, 11);
});
test("Python sees no private host environment or files", async () => {
  const r = await run(
    "import os\nprint(os.getenv('PREP_PRIVATE_TEST'))\ntry: open('package.json')\nexcept OSError: print('blocked')",
  );
  assert.equal(r.stdout.trim(), "None\nblocked", JSON.stringify(r));
});
test("Python enforces memory, output and time limits and recovers", async () => {
  assert.notEqual((await run("x=bytearray(100*1024*1024)")).statusId, 3);
  assert.notEqual((await run('print("x"*15000)')).statusId, 3);
  assert.equal((await run("while True: pass")).timedOut, true);
  assert.equal((await run("print(42)")).stdout.trim(), "42");
});
