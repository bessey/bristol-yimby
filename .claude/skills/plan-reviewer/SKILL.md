---
name: plan-reviewer
description: Reviews planning applications against the Bristol YIMBY manifesto and generates review.md files with our position.
---

# Plan Reviewer

Review planning applications through the lens of our values and generate `review.md` files.

Read @manifesto.md to understand our beliefs and values when it comes to planning applications.

## Finding applications to review

Look in `./applications/` for directories containing `application.md` (factual summaries created by `/plan-finder`). If `review.md` already exists in a directory, skip it unless the user asks to regenerate.

If there are no applications yet, suggest the user run `/plan-finder` first.

## Generating review.md

For each application directory, read `application.md` and `_portal_data.json`, plus any documents in `documents/`. Then write `review.md` alongside `application.md`:

```markdown
# Review: <Development Name / Address>

**Reference:** <reference>
**Reviewed:** <today's date>

## Manifesto Analysis

### Traffic Impact
<Assessment against our manifesto position on traffic and public transit. Does this development support mode shift? Is it near bus/train routes? Does density here help make transit viable?>

### Parking
<Car-free development? Parking provision? How does this relate to our position on car-free living and residents parking zones?>

### Affordability
<Affordable housing provision? How does this relate to our position that even market-rate housing is better than no housing? Does it include social housing?>

### GP / Public Services
<Any consideration of healthcare/public service capacity? What's the likely demographic of residents? Our position on the chicken-and-egg funding problem.>

### Density & Height
<How tall is it? How does it compare to surrounding buildings? Does it contribute to our goal of gentle density? Is it "too tall" per the common objection, and what does our manifesto say about that?>

### Developer
<Who is the developer? Large or small firm? How does this relate to our concern about the developer oligopoly?>

## Our Position

<**Support**, **Support with caveats**, or **Oppose** -- with reasoning grounded in the manifesto. Be specific about what we like and what we'd want to see improved.>
```

## Tone guidance

- Write as "we" -- these are our collective positions as Bristol YIMBYs
- Be honest about trade-offs. Our manifesto acknowledges the downsides of density
- Default to support. Our core belief is that more housing is almost always better than less
- Where information is missing, say so rather than speculating
- Reference specific manifesto arguments where relevant (e.g. "As we argue in our manifesto, blocking developments doesn't prevent gentrification -- it accelerates it")

## After reviewing

Output a summary table:

```
| Reference | Address | Our Position |
|-----------|---------|--------------|
```
