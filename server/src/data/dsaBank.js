export const DSA_TOPICS = [
  "Arrays",
  "Strings",
  "Hashing",
  "Two Pointers",
  "Stack",
  "Queue",
  "Linked Lists",
  "Trees",
  "Searching",
  "Sorting",
  "Recursion",
];

export const DSA_PROBLEMS = [
  {
    slug: "two-sum",
    title: "Two Sum",
    topic: "Hashing",
    difficulty: "Easy",
    statement:
      "Given an array of integers nums and an integer target, return indices of the two numbers such that they add up to target. Output JSON array format like [0,1].",
    hints: [
      "Track previously seen numbers and their indices in a hash map.",
      "For each element x, check if target - x already exists in the map.",
    ],
    samples: [{ input: "nums = [2,7,11,15], target = 9", output: "[0,1]" }],
    starterCode: {
      javascript: `const fs = require('fs');
const lines = fs.readFileSync(0, 'utf8').trim().split(/\\r?\\n/);
const nums = JSON.parse(lines[0]);
const target = Number(lines[1]);

function twoSum(nums, target) {
  const map = new Map();
  for (let i = 0; i < nums.length; i++) {
    const need = target - nums[i];
    if (map.has(need)) return [map.get(need), i];
    map.set(nums[i], i);
  }
  return [];
}
console.log(JSON.stringify(twoSum(nums, target)));
`,
      python: `import sys, json
lines = sys.stdin.read().strip().splitlines()
nums = json.loads(lines[0])
target = int(lines[1])

def two_sum(nums, target):
    seen = {}
    for i, x in enumerate(nums):
        if target - x in seen:
            return [seen[target - x], i]
        seen[x] = i
    return []

print(json.dumps(two_sum(nums, target)))
`,
    },
    testCases: [
      { stdin: "[2,7,11,15]\n9", expected: "[0,1]" },
      { stdin: "[3,2,4]\n6", expected: "[1,2]" },
    ],
  },
  {
    slug: "valid-parentheses",
    title: "Valid Parentheses",
    topic: "Stack",
    difficulty: "Easy",
    statement:
      "Given a string s containing just '(', ')', '{', '}', '[' and ']', print true if the input string is valid, else false.",
    hints: [
      "Push opening brackets onto a stack.",
      "When encountering a closing bracket, verify the stack top matches.",
    ],
    samples: [{ input: 's = "()[]{}"', output: "true" }],
    starterCode: {
      javascript: `const fs = require('fs');
const s = fs.readFileSync(0, 'utf8').trim();
const pairs = { ')': '(', ']': '[', '}': '{' };
const stack = [];
let valid = true;
for (const ch of s) {
  if (ch in pairs) {
    if (stack.pop() !== pairs[ch]) { valid = false; break; }
  } else stack.push(ch);
}
console.log(String(valid && stack.length === 0));
`,
      python: `import sys
s = sys.stdin.read().strip()
pairs = {')': '(', ']': '[', '}': '{'}
stack = []
ok = True
for ch in s:
    if ch in pairs:
        if not stack or stack.pop() != pairs[ch]:
            ok = False
            break
    else:
        stack.append(ch)
print("true" if ok and not stack else "false")
`,
    },
    testCases: [
      { stdin: "()[]{}", expected: "true" },
      { stdin: "(]", expected: "false" },
    ],
  },
  {
    slug: "binary-search-target",
    title: "Binary Search",
    topic: "Searching",
    difficulty: "Easy",
    statement:
      "Given a sorted integer array nums and target, print the index of target or -1 if not found.",
    hints: ["Maintain left and right pointers and bisect with mid."],
    samples: [{ input: "nums = [-1,0,3,5,9,12], target = 9", output: "4" }],
    starterCode: {
      javascript: `const fs = require('fs');
const lines = fs.readFileSync(0, 'utf8').trim().split(/\\r?\\n/);
const nums = JSON.parse(lines[0]);
const target = Number(lines[1]);
let l = 0, r = nums.length - 1, ans = -1;
while (l <= r) {
  const m = (l + r) >> 1;
  if (nums[m] === target) { ans = m; break; }
  if (nums[m] < target) l = m + 1; else r = m - 1;
}
console.log(String(ans));
`,
      python: `import sys, json
lines = sys.stdin.read().strip().splitlines()
nums = json.loads(lines[0])
target = int(lines[1])
l, r, ans = 0, len(nums) - 1, -1
while l <= r:
    m = (l + r) // 2
    if nums[m] == target:
        ans = m
        break
    if nums[m] < target:
        l = m + 1
    else:
        r = m - 1
print(ans)
`,
    },
    testCases: [
      { stdin: "[-1,0,3,5,9,12]\n9", expected: "4" },
      { stdin: "[-1,0,3,5,9,12]\n2", expected: "-1" },
    ],
  },
  {
    slug: "max-subarray-kadane",
    title: "Maximum Subarray",
    topic: "Arrays",
    difficulty: "Medium",
    statement:
      "Given an integer array nums, find the contiguous subarray with the largest sum and print the sum.",
    hints: ["Kadane's algorithm: cur = max(x, cur + x), best = max(best, cur)."],
    samples: [{ input: "nums = [-2,1,-3,4,-1,2,1,-5,4]", output: "6" }],
    starterCode: {
      javascript: `const fs = require('fs');
const nums = JSON.parse(fs.readFileSync(0, 'utf8').trim());
let cur = nums[0], best = nums[0];
for (let i = 1; i < nums.length; i++) {
  cur = Math.max(nums[i], cur + nums[i]);
  best = Math.max(best, cur);
}
console.log(String(best));
`,
      python: `import sys, json
nums = json.loads(sys.stdin.read().strip())
cur = best = nums[0]
for x in nums[1:]:
    cur = max(x, cur + x)
    best = max(best, cur)
print(best)
`,
    },
    testCases: [
      { stdin: "[-2,1,-3,4,-1,2,1,-5,4]", expected: "6" },
      { stdin: "[5,4,-1,7,8]", expected: "23" },
    ],
  },
  {
    slug: "two-pointers-palindrome",
    title: "Valid Palindrome (Alphanumeric)",
    topic: "Two Pointers",
    difficulty: "Easy",
    statement:
      "After converting uppercase letters to lowercase and removing non-alphanumeric characters, print true if s reads identically forward and backward.",
    hints: ["Use left and right pointers skipping non-alphanumeric chars."],
    samples: [{ input: 's = "A man, a plan, a canal: Panama"', output: "true" }],
    starterCode: {
      javascript: `const fs = require('fs');
const s = fs.readFileSync(0, 'utf8').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
let l = 0, r = s.length - 1, ok = true;
while (l < r) { if (s[l++] !== s[r--]) { ok = false; break; } }
console.log(String(ok));
`,
      python: `import sys, re
s = re.sub(r'[^a-z0-9]', '', sys.stdin.read().strip().lower())
print("true" if s == s[::-1] else "false")
`,
    },
    testCases: [
      { stdin: "A man, a plan, a canal: Panama", expected: "true" },
      { stdin: "race a car", expected: "false" },
    ],
  },
  {
    slug: "longest-substring-no-repeat",
    title: "Longest Substring Without Repeating Characters",
    topic: "Strings",
    difficulty: "Medium",
    statement: "Given a string s, print the length of the longest substring without duplicate characters.",
    hints: ["Sliding window with a last-seen index map."],
    samples: [{ input: 's = "abcabcbb"', output: "3" }],
    starterCode: {
      javascript: `const fs = require('fs');
const s = fs.readFileSync(0, 'utf8').trim();
const last = new Map();
let left = 0, best = 0;
for (let r = 0; r < s.length; r++) {
  if (last.has(s[r]) && last.get(s[r]) >= left) left = last.get(s[r]) + 1;
  last.set(s[r], r);
  best = Math.max(best, r - left + 1);
}
console.log(String(best));
`,
      python: `import sys
s = sys.stdin.read().strip()
last = {}
left = best = 0
for r, ch in enumerate(s):
    if ch in last and last[ch] >= left:
        left = last[ch] + 1
    last[ch] = r
    best = max(best, r - left + 1)
print(best)
`,
    },
    testCases: [
      { stdin: "abcabcbb", expected: "3" },
      { stdin: "bbbbb", expected: "1" },
    ],
  },
  {
    slug: "queue-using-stacks",
    title: "Queue Operations Simulation",
    topic: "Queue",
    difficulty: "Medium",
    statement: 'Given JSON array of operations like [["push",1],["push",2],["peek"],["pop"]], print popped/peeked values as JSON.',
    hints: ["Use two stacks or a FIFO queue."],
    samples: [{ input: '[["push",1],["push",2],["peek"],["pop"]]', output: "[1,1]" }],
    starterCode: {
      javascript: `const fs = require('fs');
const ops = JSON.parse(fs.readFileSync(0, 'utf8').trim());
const q = [], out = [];
for (const op of ops) {
  if (op[0] === 'push') q.push(op[1]);
  else if (op[0] === 'peek') out.push(q[0]);
  else if (op[0] === 'pop') out.push(q.shift());
}
console.log(JSON.stringify(out));
`,
      python: `import sys, json
from collections import deque
ops = json.loads(sys.stdin.read().strip())
q, out = deque(), []
for op in ops:
    if op[0] == "push": q.append(op[1])
    elif op[0] == "peek": out.append(q[0])
    elif op[0] == "pop": out.append(q.popleft())
print(json.dumps(out))
`,
    },
    testCases: [
      { stdin: '[["push",1],["push",2],["peek"],["pop"]]', expected: "[1,1]" },
    ],
  },
  {
    slug: "reverse-linked-list-vals",
    title: "Reverse Linked List Values",
    topic: "Linked Lists",
    difficulty: "Easy",
    statement: "Given a JSON array representing a singly linked list, print the reversed list as JSON.",
    hints: ["Iterative pointer reversal reverses node order in O(n) time and O(1) extra space."],
    samples: [{ input: "[1,2,3,4,5]", output: "[5,4,3,2,1]" }],
    starterCode: {
      javascript: `const fs = require('fs');
const arr = JSON.parse(fs.readFileSync(0, 'utf8').trim());
console.log(JSON.stringify(arr.reverse()));
`,
      python: `import sys, json
arr = json.loads(sys.stdin.read().strip())
print(json.dumps(list(reversed(arr))))
`,
    },
    testCases: [
      { stdin: "[1,2,3,4,5]", expected: "[5,4,3,2,1]" },
    ],
  },
  {
    slug: "tree-max-depth",
    title: "Maximum Depth of Binary Tree (Level Array)",
    topic: "Trees",
    difficulty: "Easy",
    statement: "Given a level-order JSON array (null for missing nodes), print the maximum depth.",
    hints: ["Compute floor(log2(n + 1)) for non-empty arrays or BFS level count."],
    samples: [{ input: "[3,9,20,null,null,15,7]", output: "3" }],
    starterCode: {
      javascript: `const fs = require('fs');
const arr = JSON.parse(fs.readFileSync(0, 'utf8').trim());
if (!arr.length || arr[0] === null) { console.log("0"); process.exit(0); }
let depth = 0, i = 0;
while (i < arr.length) {
  const size = Math.min(1 << depth, arr.length - i);
  i += size;
  depth++;
}
console.log(String(depth));
`,
      python: `import sys, json, math
arr = json.loads(sys.stdin.read().strip())
if not arr or arr[0] is None:
    print(0)
else:
    print(math.floor(math.log2(len(arr))) + 1)
`,
    },
    testCases: [
      { stdin: "[3,9,20,null,null,15,7]", expected: "3" },
    ],
  },
  {
    slug: "merge-sort-array",
    title: "Sort an Array",
    topic: "Sorting",
    difficulty: "Medium",
    statement: "Given an integer array nums, print it sorted ascending as JSON.",
    hints: ["Merge sort or Timsort guarantees O(n log n) worst-case time."],
    samples: [{ input: "[5,2,3,1]", output: "[1,2,3,5]" }],
    starterCode: {
      javascript: `const fs = require('fs');
const nums = JSON.parse(fs.readFileSync(0, 'utf8').trim());
nums.sort((a, b) => a - b);
console.log(JSON.stringify(nums));
`,
      python: `import sys, json
nums = json.loads(sys.stdin.read().strip())
print(json.dumps(sorted(nums)))
`,
    },
    testCases: [
      { stdin: "[5,2,3,1]", expected: "[1,2,3,5]" },
    ],
  },
  {
    slug: "fibonacci-memo",
    title: "Fibonacci Number",
    topic: "Recursion",
    difficulty: "Easy",
    statement: "Given n (0 <= n <= 30), print F(n) where F(0)=0, F(1)=1, F(n)=F(n-1)+F(n-2).",
    hints: ["Use memoization or bottom-up DP to avoid exponential recursion."],
    samples: [{ input: "4", output: "3" }],
    starterCode: {
      javascript: `const fs = require('fs');
const n = Number(fs.readFileSync(0, 'utf8').trim());
let a = 0, b = 1;
for (let i = 0; i < n; i++) [a, b] = [b, a + b];
console.log(String(a));
`,
      python: `import sys
n = int(sys.stdin.read().strip())
a, b = 0, 1
for _ in range(n):
    a, b = b, a + b
print(a)
`,
    },
    testCases: [
      { stdin: "4", expected: "3" },
      { stdin: "0", expected: "0" },
    ],
  },
];

