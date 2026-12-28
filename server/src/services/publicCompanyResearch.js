const API = "https://en.wikipedia.org/w/api.php";

export class PublicSourceError extends Error {}

export function rankCompanyMatches(query, candidates) {
  const q = query.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
  function score(name) {
    const base = name.replace(/\s*\([^)]*\)\s*$/, "").trim();
    const full = name.toLowerCase().replace(/[^a-z0-9]/g, "");
    const initials = base.split(/\s+/).filter(Boolean).map(w => w[0]).join("").toLowerCase();
    if (full === q) return 5;
    if (q.length >= 2 && initials === q) return 4;
    if (base.toLowerCase().replace(/[^a-z0-9]/g, "") === q) return 3;
    return 0;
  }
  return [...candidates].sort((a, b) => score(b.name) - score(a.name));
}

async function wikiQuery(params) {
  const url = new URL(API);
  url.search = new URLSearchParams({ ...params, format: "json", formatversion: "2" });
  try {
    const response = await fetch(url, {
      headers: { "User-Agent": "InterviewCoach/1.0 (educational local application)" },
      signal: AbortSignal.timeout(10000),
    });
    if (response.status === 429) throw new PublicSourceError("Wikipedia rate limit reached. Please retry later.");
    if (!response.ok) throw new PublicSourceError(`Wikipedia returned HTTP ${response.status}. Please retry.`);
    const data = await response.json();
    if (data.error) throw new PublicSourceError("Wikipedia could not process the search. Try a different name.");
    return data;
  } catch (error) {
    if (error instanceof PublicSourceError) throw error;
    throw new PublicSourceError(error.name === "TimeoutError" || error.name === "AbortError"
      ? "Wikipedia timed out. Please retry." : "Cannot reach Wikipedia or read its response. Check the internet connection.");
  }
}

export async function searchPublicCompanies(query) {
  const data = await wikiQuery({
    action: "query", generator: "search", gsrsearch: `${query} company`,
    gsrnamespace: "0", gsrlimit: "6", prop: "extracts|info|pageprops",
    exintro: "1", explaintext: "1", exchars: "1200", inprop: "url",
  });
  const candidates = (data.query?.pages || [])
    .filter((page) => !page.missing && !Object.hasOwn(page.pageprops || {}, "disambiguation") && page.extract && page.fullurl)
    .sort((a, b) => (a.index || 0) - (b.index || 0))
    .map((page) => ({
      pageId: page.pageid, name: page.title, overview: page.extract,
      url: page.fullurl, wikidataId: page.pageprops?.wikibase_item || null,
      source: "Wikipedia", researchedAt: new Date().toISOString(),
    }));
  return rankCompanyMatches(query, candidates);
}

export async function publicCompanyFacts(entityId) {
  if (!/^Q\d+$/.test(entityId || "")) return null;
  async function entities(ids, props) {
    const url = new URL("https://www.wikidata.org/w/api.php");
    url.search = new URLSearchParams({ action: "wbgetentities", ids: ids.join("|"), props, languages: "en", format: "json" });
    const response = await fetch(url, {
      headers: { "User-Agent": "InterviewCoach/1.0 (educational local application)" },
      signal: AbortSignal.timeout(7000),
    });
    if (!response.ok) throw new Error("Source unavailable");
    return (await response.json()).entities || {};
  }
  try {
    const entity = (await entities([entityId], "claims"))[entityId];
    const values = (property) => (entity?.claims?.[property] || [])
      .filter(c => c.rank !== "deprecated")
      .map(c => c.mainsnak?.datavalue?.value).filter(Boolean);
    const ids = [...new Set(["P452","P159","P1056"].flatMap(p => values(p).map(v => v.id)).filter(Boolean))].slice(0, 40);
    const labels = ids.length ? await entities(ids, "labels") : {};
    const names = p => values(p).map(v => labels[v.id]?.labels?.en?.value).filter(Boolean);
    return { industries: names("P452"), headquarters: names("P159"), products: names("P1056"),
      website: values("P856").find(v => typeof v === "string" && /^https?:\/\//.test(v)) || null,
      sourceUrl: `https://www.wikidata.org/wiki/${entityId}` };
  } catch { return null; }
}
