#!/usr/bin/env npx zx

// Fetches recent planning applications for Bristol from the ArcGIS REST API.
// Applies broad server-side keyword filtering and minimal client-side exclusions.
// The LLM running the skill is expected to do the nuanced filtering.
//
// Usage:
//   npx zx .claude/skills/plan-finder/fetch-applications.mjs [--days=90] [--limit=200]
//
// Options:
//   --days   How far back to search (default: 90)
//   --limit  Max results to return (default: 200)

const days = parseInt(argv.days ?? "90", 10);
const limit = parseInt(argv.limit ?? "200", 10);

const ARCGIS_URL =
  "https://maps2.bristol.gov.uk/server2/rest/services/ext/ll_environment_and_planning/MapServer/2/query";

// Only exclude application types that are categorically never relevant
const EXCLUDE_REF_TYPES = ["/TC", "/COND", "/NMA", "/CP", "/CE", "/X", "/SCR"];

function formatAddress(raw) {
  if (!raw) return "";
  return raw
    .split(/\r|\n/)
    .map((s) => s.trim())
    .filter(Boolean)
    .join(", ");
}

function msToDate(ms) {
  if (!ms) return "";
  return new Date(ms).toISOString().split("T")[0];
}

function slugify(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

// Build date filter
const since = new Date();
since.setDate(since.getDate() - days);
const sinceStr = `${since.getFullYear()}-${String(since.getMonth() + 1).padStart(2, "0")}-${String(since.getDate()).padStart(2, "0")}`;

// Server-side keyword filtering: cast a wide net for anything potentially residential
const keywordClauses = [
  "PROPOSAL LIKE '%flats%'",
  "PROPOSAL LIKE '%apartments%'",
  "PROPOSAL LIKE '%dwellings%'",
  "PROPOSAL LIKE '%student accommod%'",
  "PROPOSAL LIKE '%mixed use%'",
  "PROPOSAL LIKE '%mixed-use%'",
  "PROPOSAL LIKE '%co-living%'",
  "PROPOSAL LIKE '%purpose-built%'",
  "PROPOSAL LIKE '%purpose built%'",
  "PROPOSAL LIKE '%residential%'",
  "PROPOSAL LIKE '%redevelopment%'",
  "PROPOSAL LIKE '%HMO%'",
  "PROPOSAL LIKE '%house in multiple%'",
  "PROPOSAL LIKE '%units%'",
  "PROPOSAL LIKE '%homes%'",
  "PROPOSAL LIKE '%accommodation%'",
  "REFVAL LIKE '%/M'",
  "REFVAL LIKE '%/FB'",
];

const where = `DEC_DATE >= '${sinceStr}' AND (${keywordClauses.join(" OR ")})`;
const params = new URLSearchParams({
  where,
  outFields: "*",
  returnGeometry: "false",
  resultRecordCount: "1000",
  orderByFields: "DEC_DATE DESC",
  f: "json",
});

const url = `${ARCGIS_URL}?${params}`;
const response = await fetch(url);
if (!response.ok) {
  console.error(`API error: ${response.status} ${response.statusText}`);
  process.exit(1);
}

const data = await response.json();
if (data.error) {
  console.error(`Query error: ${JSON.stringify(data.error)}`);
  process.exit(1);
}

const features = data.features ?? [];
if (features.length === 0) {
  console.error(`No applications found in the last ${days} days.`);
  process.exit(0);
}

// Minimal client-side filtering: only remove categorically irrelevant ref types
const filtered = features
  .filter((f) => {
    const ref = f.attributes.REFVAL || "";
    return !EXCLUDE_REF_TYPES.some((t) => ref.includes(t));
  })
  .slice(0, limit)
  .map((f) => {
    const a = f.attributes;
    return {
      reference: a.REFVAL || "",
      address: formatAddress(a.ADDRESS),
      proposal: (a.PROPOSAL || "").trim(),
      status: (a.STATUS || "").trim(),
      decision: (a.DECISION || "").trim(),
      decisionDate: msToDate(a.DEC_DATE),
      slug: slugify(
        `${msToDate(a.DEC_DATE)}-${formatAddress(a.ADDRESS).split(",")[0]}`
      ),
      portalUrl: `https://pa.bristol.gov.uk/online-applications/applicationDetails.do?keyVal=${encodeURIComponent(a.REFVAL || "")}`,
    };
  });

console.log(JSON.stringify(filtered, null, 2));
console.error(
  `Fetched ${features.length} from API, returned ${filtered.length} after excluding irrelevant types. LLM filtering still needed.`
);
