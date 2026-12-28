const TOPIC_TERMS = {
  Arrays: ["array"], Strings: ["string"], Hashing: ["hash map", "hash table", "hashing"],
  "Two Pointers": ["two pointer"], "Sliding Window": ["sliding window"],
  Sorting: ["sorting"], Searching: ["binary search"], "Searching and Binary Search": ["binary search"],
  "Linked Lists": ["linked list"], Stack: ["stack"], Stacks: ["stack"], Queue: ["queue"], Queues: ["queue"],
  Recursion: ["recursion"], "Recursion and Backtracking": ["recursion", "backtracking"],
  Trees: ["binary tree", "binary search tree"], "Trees and Binary Search Trees": ["binary tree", "binary search tree"],
  "Heaps and Priority Queues": ["heap", "priority queue"], Graphs: ["graph"],
  "Dynamic Programming": ["dynamic programming"], "Greedy Algorithms": ["greedy algorithm"],
  "Bit Manipulation": ["bit manipulation"],
};

export function recommendationScore(problem, description) {
  const text = String(description || "").toLowerCase();
  return (TOPIC_TERMS[problem.topic] || []).reduce((score, term) => score + Number(text.includes(term)), 0);
}
