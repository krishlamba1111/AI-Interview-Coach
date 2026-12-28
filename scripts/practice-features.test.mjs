import test from "node:test";
import assert from "node:assert/strict";
import { PRACTICE_VARIANTS, VARIANT_TOPICS } from "../server/src/data/practiceVariants.js";
import { DSA_PROBLEMS } from "../server/src/data/dsaBank.js";
import { searchPublicCompanies, rankCompanyMatches } from "../server/src/services/publicCompanyResearch.js";
import { recommendationScore } from "../client/src/hooks/practiceRecommendations.js";

test("company acronym matches outrank unrelated parenthesized names", () => {
  const ranked = rankCompanyMatches("TCS", [
    { name: "TCS (logistics company)" }, { name: "Tata Consultancy Services" }
  ]);
  assert.equal(ranked[0].name, "Tata Consultancy Services");
});

test("recommendations respond to explicit algorithm requirements", () => {
  assert.ok(recommendationScore({ topic: "Graphs" }, "Experience with graph traversal") >
    recommendationScore({ topic: "Arrays" }, "Experience with graph traversal"));
  assert.equal(recommendationScore({ topic: "Graphs" }, "JavaScript and cloud experience"), 0);
});

test("original practice variants cover all requested topics", () => {
  assert.equal(VARIANT_TOPICS.length, 17);
  assert.equal(PRACTICE_VARIANTS.length, 850);
  const all = [...DSA_PROBLEMS, ...PRACTICE_VARIANTS];
  assert.equal(new Set(all.map(p => p.slug)).size, all.length);
  for (const topic of VARIANT_TOPICS) {
    const variants = PRACTICE_VARIANTS.filter(p => p.topic === topic);
    assert.equal(variants.length, 50);
    assert.equal(new Set(variants.map(p => p.difficulty)).size, 3);
    for (const p of variants) {
      assert.ok(p.statement && p.inputFormat && p.outputFormat && p.constraints);
      assert.ok(p.timeComplexity && p.spaceComplexity && p.hints.length);
      assert.ok(p.testCases.length >= 2);
      for (const tc of p.testCases) { JSON.parse(tc.stdin); JSON.parse(tc.expected); }
    }
  }
});

test("public source results retain links and omit disambiguation pages", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => ({
    ok: true,
    json: async () => ({ query: { pages: [
      { pageid: 1, title: "Example", extract: "Public summary", fullurl: "https://en.wikipedia.org/wiki/Example" },
      { pageid: 2, title: "Ambiguous", extract: "Other", fullurl: "https://en.wikipedia.org/wiki/Other", pageprops: { disambiguation: "" } },
    ] } }),
  });
  try {
    const results = await searchPublicCompanies("Example");
    assert.equal(results.length, 1);
    assert.equal(results[0].url, "https://en.wikipedia.org/wiki/Example");
    assert.ok(results[0].researchedAt);
  } finally { globalThis.fetch = original; }
});
