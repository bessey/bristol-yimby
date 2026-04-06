---
name: plan-finder
description: Finds recent large-scale planning applications (20+ bedrooms or 10+ units) in Bristol, downloads documents, and generates factual summaries.
---

# Plan Finder

Find recent large-scale residential planning applications for Bristol and create factual summaries.

## Step 1: Fetch candidates

Run the fetch script to get recent applications from Bristol's ArcGIS API:

```bash
npx zx .claude/skills/plan-finder/fetch-applications.mjs --days=90 --limit=200
```

This casts a wide net using server-side keyword filtering (flats, dwellings, residential, student, etc.) and returns a JSON array. Adjust `--days` (default 90) and `--limit` (default 200) as needed.

The script only excludes categorically irrelevant application types (tree works, conditions, certificates, screening). **It does not filter by scale** -- that's your job in Step 2.

## Step 2: Filter for significant applications

Read through the proposals returned by the script. **Only keep applications that meet at least one of:**

- **20+ bedrooms** (if the proposal states a bedroom count)
- **10+ units** (flats, dwellings, apartments, houses -- if the proposal states a unit count but not bedrooms)
- **Large-scale residential** where no count is stated but the proposal clearly describes a major development (e.g. "purpose-built student accommodation" on a whole site, "redevelopment to provide residential" as a Major application)

**Exclude:**
- Single dwellings, extensions, garages, outbuildings, garden rooms
- Small HMOs (under 20 bedrooms)
- Small flat conversions (under 10 units)
- Non-residential applications (car parks, warehouses, offices, schools, insulation, signage, landscaping-only)
- Condition variations, listed building consent for minor works
- Internal alterations to existing buildings
- Applications where the residential element is clearly incidental (e.g. "210 car parking spaces and 49 dwellings" -- include; "installing a toilet ramp" -- exclude)

Use your judgement. When in doubt about scale, include rather than exclude.

## Step 3: Scaffold each application

For each application that passes your filter, run the scaffold script:

```bash
npx zx .claude/skills/plan-finder/scaffold-application.mjs --file=<path-to-single-app.json>
```

Or pass inline JSON:
```bash
npx zx .claude/skills/plan-finder/scaffold-application.mjs --app='<json>'
```

This creates `./applications/<slug>/documents/` and attempts to scrape the Bristol Planning Online portal for details and documents. The portal (pa.bristol.gov.uk) has SSL issues and is often unavailable (503), so the script gracefully falls back to API-only data. It writes `_portal_data.json` into the application directory.

## Step 4: Generate application.md

For each scaffolded application, read `_portal_data.json` and any downloaded documents, then write `application.md` with **factual information only** (no opinions or positions):

```markdown
# <Development Name / Address>

**Reference:** <reference>
**Address:** <full address>
**Ward:** <ward if known>
**Status:** <status>
**Decision Date:** <date>
**Applicant:** <name if known>

**Portal Link:** <portal URL>

## Summary

<2-3 paragraph factual summary of what is being proposed>

## Key Details

- **Units:** <number of residential units if known>
- **Height:** <building height / storeys if known>
- **Parking:** <parking provision if known>
- **Affordable Housing:** <% or number if known>

## Documents

<List any documents downloaded to the documents/ directory, or note if portal was unavailable>
```

Where information is unavailable (e.g. portal was down), note what couldn't be retrieved and base the summary on the proposal description from the API.

## Step 5: Report summary

After processing all applications, output a summary table:

```
| Reference | Address | Units | Status |
|-----------|---------|-------|--------|
```

Suggest the user run `/plan-reviewer` to generate manifesto-aligned reviews for these applications.
