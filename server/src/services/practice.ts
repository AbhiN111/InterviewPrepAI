export const tracks = {
  frontend: {
    title: "Frontend Engineering",
    items: [
      [
        "What is a closure? Give a practical example in a UI.",
        "Explain how a function retains access to outer variables. Show a handler using a captured value.",
      ],
      [
        "A search page displays stale results after fast typing. How would you fix it?",
        "Describe racing requests. Cancel stale requests or ignore earlier responses and test on a slow network.",
      ],
      [
        "How would you make a modal dialog keyboard accessible?",
        "Discuss initial focus, focus containment, Escape, an accessible name and returning focus.",
      ],
    ],
  },
  backend: {
    title: "Backend & Systems",
    items: [
      [
        "How can an order API prevent duplicate orders on retries?",
        "Discuss an idempotency key, a unique constraint and returning the original result.",
      ],
      [
        "When does adding a database index hurt performance?",
        "Consider write overhead, storage, selectivity and inspecting a query plan.",
      ],
      [
        "What happens when a Node.js handler performs a long CPU calculation?",
        "Explain event loop blocking and compare worker threads with a background job queue.",
      ],
    ],
  },
  dsa: {
    title: "DSA & Problem Solving",
    items: [
      [
        "How would you solve Two Sum in one pass?",
        "Look up the complement before inserting the current index. Explain duplicates and space usage.",
      ],
      [
        "How would you find a shortest path in an unweighted graph?",
        "Use breadth-first search, mark visited on enqueue and use parent links to rebuild the path.",
      ],
      [
        "How would you merge k sorted arrays efficiently?",
        "Keep the next candidate per array in a min-heap. Justify O(n log k) time and O(k) auxiliary space.",
      ],
    ],
  },
  hr: {
    title: "Behavioral & Leadership",
    items: [
      [
        "Tell me about a project and your personal contribution.",
        "Give a short context, a decision you made and an observable outcome.",
      ],
      [
        "Describe a disagreement with a teammate. How did you resolve it?",
        "Show both viewpoints, the evidence you used, your action and the result.",
      ],
      [
        "Tell me about a deadline you missed. What changed afterwards?",
        "Be specific about responsibility, communication, a process change and what improved.",
      ],
    ],
  },
};
export function average(scores: (number | null | undefined)[]) {
  if (!scores.length || scores.some((n) => typeof n !== "number")) return null;
  return Math.round(
    scores.reduce<number>((a, b) => a + (b ?? 0), 0) / scores.length,
  );
}
