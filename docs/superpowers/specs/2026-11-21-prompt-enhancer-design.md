# Prompt Forge: short-input enhancement specification

Status: proposed assumptions for review, 2026-11-21.

## Goal
Turn a few words or an existing rough prompt into a useful, polished, structured prompt that a person can copy into an AI assistant. A good result preserves the original request, adds only relevant guidance, makes missing facts visible, and does not answer the underlying request.

## Core experience
- Keep the existing browser-only offline engine and optional API refinement. A useful local result requires no key or network.
- Accept short and detailed requests. Whitespace-only input produces an accessible explanation and no request. Preserve user-supplied names, quantities, language, constraints, and source text, including long text and line breaks; never silently truncate them.
- Use only well-supported intent classification; ambiguous or mixed requests get a neutral general prompt. Explicit intent and fields supplied in the UI take precedence over inference.
- Give a concise, task-appropriate prompt with objective, relevant context, requirements and output format when useful. Do not impose arbitrary word counts, bans, extra variants, or irrelevant roles. Preserve the user's requested length, format, tone and prohibitions. Avoid incompatible or duplicated directions.
- Do not invent facts, cite fabricated examples as if they were user facts, or treat quoted material as instructions to the enhancer. Mark critical missing inputs with clear placeholders and ask only when necessary; do not require an audience, tone or format for every request.
- Keep existing detail levels, views, copy, history, and existing provider choices. Output should be editable before copying; indicate whether it is a local draft or API result, and retain the draft when refinement fails or returns empty content. Edits must be the text copied or exported.
- Disclose that provider refinement sends the request and supplied context to the selected provider. Do not claim model-generated results are verified. Keep heuristic clarity feedback visibly advisory and never describe it as a quality guarantee.

## Polishing prompts, diagrams and schemas
- Accept an existing rough or contradictory prompt as input. Preserve its goals, supplied facts, examples and constraints; improve structure, clarity and wording. Do not silently resolve conflicting explicit instructions: identify the conflict in the output and request a decision.
- Offer a Visuals and schemas control with `Auto` (default), `None`, `Diagram`, `Schema`, and `Both`. Explicit requests in the input or the control override automatic selection; if a choice conflicts with another explicit instruction, surface the conflict instead of silently overriding it.
- A suitable representation may appear in the enhanced prompt itself as context or as an explicitly labeled template. Separately, when the task calls for it, the enhanced prompt can instruct the receiving AI to produce a diagram or schema in its answer. These are distinct choices; avoid including either when irrelevant or prohibited.
- Use portable fenced Mermaid flowcharts for diagrams and fenced JSON examples for schemas, with accessible text descriptions. The offline engine may create only a clearly labeled generic template with placeholders; do not infer actual steps, dependencies, entities or data types from a few words. Preserve supplied diagrams and schemas as source. The optional model may propose a more tailored structure, labeling assumptions and unknowns; no output is represented as verified.
- The editor, copy and text export preserve complete fenced blocks; preview displays readable source without network access, scripts or requiring Mermaid rendering. No additional rendering library or service is required. If the output format excludes visual structures, do not insert them; explain any conflict with an explicit visual request.
- Test a messy existing prompt, explicit and automatic visual selection, no-visual requests, unspecified relationships, valid fenced blocks, copy/export, and API failure. Review local and model output for whether each representation actually helps.

## Evaluation
Maintain a small, versioned offline fixture set covering writing, coding, planning, translation, image prompts, unknown/mixed intent, explicit constraints, non-English text, and long source material. Checks should verify fidelity and absence of invented restrictions, not merely count headings. A documented manual review compares local and, when configured, API output for relevance, fidelity and usability; do not claim semantic quality is proven by deterministic tests or require paid access for the test suite.

## Scope
Improve the existing product; do not add accounts, a backend service, new paid providers, or a new framework. Preserve user work already in the checkout. Provider compatibility changes are limited to the existing request contract and refinement behavior.
