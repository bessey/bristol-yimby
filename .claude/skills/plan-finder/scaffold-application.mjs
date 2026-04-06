#!/usr/bin/env npx zx

// Creates the directory structure for a planning application and attempts
// to scrape additional details from the Bristol Planning Online portal.
//
// Creates ./applications/<slug>/documents/ and writes raw portal HTML if accessible.
//
// Usage:
//   npx zx .claude/skills/plan-finder/scaffold-application.mjs --app='<json>'
//   npx zx .claude/skills/plan-finder/scaffold-application.mjs --file=app.json

import { readFileSync, mkdirSync, writeFileSync } from "fs";
import { join } from "path";

let app;
if (argv.app) {
  app = JSON.parse(argv.app);
} else if (argv.file) {
  app = JSON.parse(readFileSync(argv.file, "utf8"));
} else {
  console.error("Usage: --app='<json>' or --file=<path>");
  process.exit(1);
}

const REPO_ROOT = (await $`git rev-parse --show-toplevel`).stdout.trim();
const appDir = join(REPO_ROOT, "applications", app.slug);
const docsDir = join(appDir, "documents");

// Create directories
mkdirSync(docsDir, { recursive: true });
console.error(`Created ${appDir}`);

// Attempt to scrape the Bristol Planning Online portal.
// The portal (pa.bristol.gov.uk) has SSL cert issues and is sometimes down (503).
// We try with curl -skL and a browser User-Agent.
const PORTAL_BASE = "https://pa.bristol.gov.uk/online-applications";
const UA =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

async function fetchPortalPage(tab) {
  const url = `${PORTAL_BASE}/applicationDetails.do?activeTab=${tab}&keyVal=${encodeURIComponent(app.reference)}`;
  try {
    const result =
      await $`curl -skL --max-time 20 -H ${`User-Agent: ${UA}`} ${url}`.quiet();
    const html = result.stdout;
    if (html.includes("Page not found") || html.includes("Page Not Found")) {
      return null;
    }
    if (result.exitCode !== 0 || html.length < 500) {
      return null;
    }
    return html;
  } catch {
    return null;
  }
}

// Try to fetch summary and documents pages
const summaryHtml = await fetchPortalPage("summary");
const documentsHtml = await fetchPortalPage("documents");

const portalData = {
  reference: app.reference,
  address: app.address,
  proposal: app.proposal,
  status: app.status,
  decision: app.decision,
  decisionDate: app.decisionDate,
  portalUrl: app.portalUrl,
  portalAccessible: false,
  documents: [],
};

if (summaryHtml) {
  portalData.portalAccessible = true;
  writeFileSync(join(docsDir, "_portal_summary.html"), summaryHtml);
  console.error(`  Saved portal summary page`);
}

if (documentsHtml) {
  writeFileSync(join(docsDir, "_portal_documents.html"), documentsHtml);
  console.error(`  Saved portal documents page`);

  // Extract document links from the HTML
  // Idox PA typically uses links like: /online-applications/files/XXXXX/document.pdf
  const linkRegex =
    /href="([^"]*\/files\/[^"]*\.(?:pdf|PDF))"/g;
  let match;
  while ((match = linkRegex.exec(documentsHtml)) !== null) {
    let href = match[1];
    if (!href.startsWith("http")) {
      href = `https://pa.bristol.gov.uk${href}`;
    }
    // Extract a filename from the URL
    const parts = href.split("/");
    const filename = decodeURIComponent(parts[parts.length - 1]);
    portalData.documents.push({ filename, url: href });
  }

  if (portalData.documents.length > 0) {
    console.error(
      `  Found ${portalData.documents.length} documents on portal`
    );
  }
}

if (!portalData.portalAccessible) {
  console.error(
    `  Portal not accessible (503/SSL issue). Using API data only.`
  );
}

// Write portal data as JSON for the summary generator to consume
writeFileSync(
  join(appDir, "_portal_data.json"),
  JSON.stringify(portalData, null, 2)
);

// Download key documents (if portal was accessible)
const KEY_DOC_PATTERNS = [
  /design\s*(?:and|&)\s*access/i,
  /planning\s+statement/i,
  /officer.*report/i,
  /committee.*report/i,
  /decision\s+notice/i,
  /transport.*(?:assessment|statement)/i,
  /travel\s+plan/i,
  /affordable\s+housing/i,
];

const docsToDownload = portalData.documents.filter((doc) =>
  KEY_DOC_PATTERNS.some((p) => p.test(doc.filename))
);

// If no key docs matched by name, take up to 5 documents
const finalDocs =
  docsToDownload.length > 0
    ? docsToDownload.slice(0, 8)
    : portalData.documents.slice(0, 5);

for (const doc of finalDocs) {
  const outPath = join(docsDir, doc.filename.replace(/[^a-zA-Z0-9._-]/g, "_"));
  try {
    await $`curl -skL --max-time 60 -H ${`User-Agent: ${UA}`} -o ${outPath} ${doc.url}`.quiet();
    console.error(`  Downloaded: ${doc.filename}`);
  } catch (e) {
    console.error(`  Failed to download: ${doc.filename} (${e.message})`);
  }
}

// Output the enriched application data to stdout
console.log(JSON.stringify(portalData, null, 2));
