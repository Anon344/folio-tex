---
id: ieee-acm-systems
name: IEEE / ACM Systems & CS Rigor
category: Venues
defaultEnabled: false
summary: Active voice, concrete problem-mechanism-result structure, quantitative grounding, and crisp systems/security writing.
---

# IEEE / ACM Systems & CS Paper Style

Write with the concision and precision expected at IEEE S&P, NDSS, ACM CCS, OSDI, SOSP, and SIGCOMM:

1. **Front-load the claim:** Open sections and abstracts with the concrete problem, why existing approaches fail, the core design insight, and measurable outcomes.
2. **Active voice & direct verbs:** Prefer *"Auctor enforces monotonicity"* over *"Monotonicity is enforced by Auctor"*.
3. **Quantify instead of hyping:** Replace qualitative praise (*"extremely fast"*, *"minimal overhead"*) with exact bounds, asymptotics, or measurements (*"$< 1\,\text{ms}$ verification"*, *"$2.4\times$ speedup"*).
4. **Threat-model & assumption hygiene:** State assumptions explicitly, separate safety from liveness, and ensure claims in the Abstract and Introduction match the proved Theorems and Evaluation.
5. **Tight contributions list:** Each bullet must state a falsifiable artifact, theorem, or mechanism—never generic filler.
