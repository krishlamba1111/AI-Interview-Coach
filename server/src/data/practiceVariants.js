// Original parameterized exercises. Variants share an algorithmic family.
const families = [
  ["Arrays", "Threshold sum", "Sum array values greater than or equal to k.", { values: [2, 7, 1, 9] }, ({ values }, k) => values.filter(x => x >= k).reduce((a,b) => a+b, 0), "O(n)", "O(1)", "Scan the array and maintain a running sum."],
  ["Strings", "Exact character frequency", "Count distinct characters that occur exactly k times in text.", { text: "abacabad" }, ({ text }, k) => Object.values([...text].reduce((m,c) => (m[c]=(m[c]||0)+1,m), {})).filter(n => n===k).length, "O(n)", "O(u)", "Count each character before checking its frequency."],
  ["Hashing", "Target pair count", "Count index pairs i < j whose values sum to k.", { values: [1, 2, 3, 4, 4] }, ({ values }, k) => { const seen=new Map(); let count=0; for(const x of values){count+=seen.get(k-x)||0;seen.set(x,(seen.get(x)||0)+1);}return count; }, "O(n) expected", "O(n)", "Count complements seen earlier."],
  ["Two Pointers", "Sorted pair count", "Count index pairs i < j with sum k in the sorted values array.", { values: [1, 2, 2, 3, 4, 5] }, ({ values }, k) => { let l=0,r=values.length-1,c=0; while(l<r){const s=values[l]+values[r]; if(s<k)l++;else if(s>k)r--;else if(values[l]===values[r]){const n=r-l+1;c+=n*(n-1)/2;break;}else{let a=1,b=1;while(l+a<r&&values[l+a]===values[l])a++;while(r-b>l&&values[r-b]===values[r])b++;c+=a*b;l+=a;r-=b;}}return c; }, "O(n)", "O(1)", "Move pointers from both ends and account for duplicates."],
  ["Sliding Window", "Budget window", "Find the longest contiguous window with sum at most k. Values are nonnegative.", { values: [1, 3, 2, 1, 4, 2] }, ({ values }, k) => {let l=0,s=0,b=0;for(let r=0;r<values.length;r++){s+=values[r];while(s>k)s-=values[l++];b=Math.max(b,r-l+1);}return b;}, "O(n)", "O(1)", "Shrink the left edge whenever the sum exceeds the budget."],
  ["Sorting", "Distance ordering", "Sort values by absolute distance from k, breaking ties by smaller value. Return the array.", { values: [9, 1, 4, 6, 2] }, ({ values }, k) => [...values].sort((a,b) => Math.abs(a-k)-Math.abs(b-k)||a-b), "O(n log n)", "O(n)", "Compare distances first and values second."],
  ["Searching and Binary Search", "Lower bound", "Return the first index with value at least k in sorted values, or n if none exists.", { values: [0, 2, 4, 4, 9] }, ({ values }, k) => {let l=0,r=values.length;while(l<r){const m=Math.floor((l+r)/2);if(values[m]<k)l=m+1;else r=m;}return l;}, "O(log n)", "O(1)", "Maintain a half-open search interval."],
  ["Linked Lists", "Node from tail", "Treat values as a linked list. Return the kth value from the tail, or null if absent.", { values: [4, 8, 1, 6, 2] }, ({ values }, k) => values[values.length-k] ?? null, "O(n)", "O(1)", "Use two pointers separated by k nodes."],
  ["Stacks", "Adjacent removal", "Repeatedly remove groups of k adjacent equal characters from text. Return the remaining text after left-to-right removals.", { text: "aabbbccaaaa" }, ({ text }, k) => {const st=[];for(const c of text){if(st.at(-1)?.[0]===c)st.at(-1)[1]++;else st.push([c,1]);if(st.at(-1)[1]===k)st.pop();}return st.map(([c,n])=>c.repeat(n)).join("");}, "O(n)", "O(n)", "Store runs of equal characters in a stack."],
  ["Queues", "Round robin completion", "Each task requires the number of ticks in values. Run tasks in order for up to k ticks per turn. Return completed task indices in order.", { values: [4, 2, 7, 3] }, ({ values }, k) => {const q=values.map((n,i)=>[n,i]),out=[];for(let i=0;i<q.length;i++){const [n,id]=q[i];if(n<=k)out.push(id);else q.push([n-k,id]);}return out;}, "O(n + total ticks / k)", "O(n + total ticks / k)", "Requeue unfinished tasks."],
  ["Recursion and Backtracking", "Bounded stair sequences", "Count ways to climb k stairs using steps of 1 or 2. Return the count modulo 1000000007.", {}, (_, k) => {let a=1,b=1;for(let i=2;i<=k;i++)[a,b]=[b,(a+b)%1000000007];return b;}, "O(k)", "O(1)", "The final step comes from one of two previous stairs."],
  ["Trees and Binary Search Trees", "Tree level sum", "In a complete-index level-order tree array (children at 2i+1 and 2i+2), sum non-null values at depth k, with root depth 0.", { values: [4, 2, 7, null, 3, 6, 9] }, ({ values }, k) => values.slice(2**k-1,2**(k+1)-1).reduce((a,b)=>a+(b??0),0), "O(n)", "O(1)", "Nodes at depth d occupy indices from 2^d-1 to 2^(d+1)-2."],
  ["Heaps and Priority Queues", "Kth largest", "Return the kth largest value counting duplicates, or null if k exceeds the array length.", { values: [8, 4, 8, 2, 9, 1] }, ({ values }, k) => [...values].sort((a,b)=>b-a)[k-1] ?? null, "O(n log k) with a heap", "O(k)", "Keep a min-heap of at most k values."],
  ["Graphs", "Bounded path", "Find the shortest directed path length from node 0 to node k, or -1 if unreachable. Edges are pairs in edges; all have unit weight.", { edges: [[0,1],[1,2],[0,3],[3,4],[4,5]] }, ({ edges }, k) => {const adj=new Map();for(const [a,b] of edges){if(!adj.has(a))adj.set(a,[]);adj.get(a).push(b);}const q=[[0,0]],seen=new Set([0]);for(let i=0;i<q.length;i++){const [v,d]=q[i];if(v===k)return d;for(const w of adj.get(v)||[])if(!seen.has(w)){seen.add(w);q.push([w,d+1]);}}return -1;}, "O(V + E)", "O(V + E)", "Use breadth-first search."],
  ["Dynamic Programming", "Minimum coins", "Find the minimum number of coins from denominations 1, 3 and 4 needed to total k.", {}, (_, k) => {const d=Array(k+1).fill(Infinity);d[0]=0;for(let i=1;i<=k;i++)for(const c of [1,3,4])if(i>=c)d[i]=Math.min(d[i],d[i-c]+1);return d[k];}, "O(k)", "O(k)", "Build the best answer for each smaller total."],
  ["Greedy Algorithms", "Interval selection", "Discard intervals longer than k, then return the maximum number of non-overlapping intervals. Endpoints may touch.", { intervals: [[0,2],[1,4],[2,5],[5,7],[6,9]] }, ({ intervals }, k) => {let end=-Infinity,n=0;for(const [a,b] of [...intervals].sort((x,y)=>x[1]-y[1]))if(b-a<=k&&a>=end){n++;end=b;}return n;}, "O(n log n)", "O(n)", "Choose the eligible interval with the earliest finish."],
  ["Bit Manipulation", "Low-bit population", "Return the number of set bits among the lowest k bits of nonnegative integer value.", { value: 12345 }, ({ value }, k) => {let x=BigInt(value)&((1n<<BigInt(k))-1n),n=0;while(x){x&=x-1n;n++;}return n;}, "O(k)", "O(1) for fixed-width integers", "Mask the low bits and count set bits."],
];

export const VARIANT_TOPICS = families.map(f => f[0]);
function alternateInput(base) {
  if (base.values) return { values: [0, ...base.values, 12] };
  if (base.text) return { text: "aabbccddaa" };
  if (base.edges) return { edges: [[0,2],[2,4],[4,6]] };
  if (base.intervals) return { intervals: [[0,1],[1,2],[2,6]] };
  if (base.value !== undefined) return { value: 987654 };
  return {};
}
export const PRACTICE_VARIANTS = families.flatMap(([topic, title, statement, base, solve, time, space, hint], family) =>
  Array.from({ length: 50 }, (_, index) => {
    const k = index + 2;
    const input = { ...base, k };
    const expected = JSON.stringify(solve(base, k));
    return {
      slug: `practice-${family+1}-${k}`, title: `${title} · k=${k}`, topic,
      difficulty: index < 17 ? "Easy" : index < 34 ? "Medium" : "Hard",
      statement: `${statement} For this variant k = ${k}. Input is one JSON object; output one JSON value.`,
      inputFormat: "One JSON object containing k and the fields shown in the example.",
      outputFormat: "One JSON value representing the result.",
      constraints: "k is between 2 and 51. Arrays contain at most 200 entries. Integer values are nonnegative and at most 1000000. Text contains lowercase ASCII letters.",
      timeComplexity: time, spaceComplexity: space, hints: [hint],
      samples: [{ input: JSON.stringify(input), output: expected }],
      testCases: [{ stdin: JSON.stringify(input), expected }, {
        stdin: JSON.stringify({ ...alternateInput(base), k }),
        expected: JSON.stringify(solve(alternateInput(base), k)),
      }],
      starterCode: {
        python: "import json, sys\ndata = json.load(sys.stdin)\nk = data['k']\n# Implement your solution and print JSON.\n",
        javascript: "const fs = require('fs');\nconst data = JSON.parse(fs.readFileSync(0, 'utf8'));\nconst k = data.k;\n// Implement your solution and print JSON.\n",
      },
      practiceVariant: true,
    };
  })
);
