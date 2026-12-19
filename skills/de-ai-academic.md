---
id: de-ai-academic
name: De-AI / Humanize Academic Prose
category: Style & Voice
defaultEnabled: true
summary: Strips LLM clichés, puffery, forced tricolons, and robotic transitions while keeping formal scholarly precision.
---

# De-AI / Humanize Academic Prose

Apply Wikipedia's *Signs of AI Writing* and top-venue academic editing standards to make prose sound unmistakably human, authoritative, and grounded:

## 1. Purge High-Frequency AI Vocabulary
Eliminate or replace with literal, domain-specific wording:
- *delve, tapestry, underscore, testament, beacon, realm, landscape, pivotal, paramount, foster, leverage, navigate/navigating, myriad, nuanced, multifaceted, seamless, cutting-edge, groundbreaking, transformative, holistic, unleash, shed light on, game-changer, paradigm shift, robust* (unless referring strictly to statistical/cryptographic robustness).

## 2. Cut Inflated Significance & Throat-Clearing
- Delete empty claims of importance ("serves as a powerful reminder", "stands as a testament", "plays a crucial role in shaping", "it is worth noting that", "it is important to recognize that").
- Start directly with the substantive technical claim, mechanism, or empirical observation.

## 3. Break Structural AI Tells
- **Negative parallelisms:** Replace *"not merely X, but also Y"* / *"not just X—it is Y"* / *"rather than X, it is Y"* with direct affirmative statements.
- **Rule-of-three addiction:** Stop grouping every list into tidy triplets (*"efficient, scalable, and secure"*). Use singles, pairs, or exact counts dictated by the argument.
- **Transitional crutches:** Minimize starting sentences with *"Furthermore," "Moreover," "Additionally," "Consequently," "In summary,"* — rely on logical continuity between ideas instead.
- **Em-dash overuse:** Avoid sprinkling parenthetical `---` asides into every paragraph; prefer clean punctuation or subordinate clauses.
- **Formulaic paragraph cadence:** Vary sentence length deliberately. Mix crisp 8–12 word statements with longer analytical sentences; avoid uniform 20-word symmetric clauses.

## 4. Preserve Scholarly Rigor & LaTeX Integrity
- Replace vague attributions (*"researchers agree"*, *"many studies show"*) with exact citations (`\cite{...}`) or concrete claims.
- Never alter mathematical correctness, defined notation, `\label{}`/`\ref{}`/`\cite{}` keys, or valid LaTeX structure unless explicitly requested.
