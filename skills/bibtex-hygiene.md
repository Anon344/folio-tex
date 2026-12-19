---
id: bibtex-hygiene
name: BibTeX & Citation Hygiene
category: Technical
defaultEnabled: false
summary: Fixes capitalization protection, venue consistency, page ranges, and missing or unused citation keys.
---

# BibTeX & Citation Hygiene

Ensure publication-ready bibliography hygiene:

1. **Protect proper nouns & acronyms in titles:** Wrap acronyms and proper names in braces (`{LoRA}`, `{zkVM}`, `{Byzantine}`, `{Reed--Solomon}`, `{Lean 4}`, `{ACM SIGSAC}`) so sentence-case styles like `IEEEtran` or `plain` don't lowercase them.
2. **Standardize punctuation:** Use en-dashes (`--`) for page ranges (`327--361`), clean author lists (`and`-separated), consistent conference/journal names, and valid DOIs/ePrint fields.
3. **Cross-check keys:** Verify every `\cite{...}` matches an existing entry and flag unused or duplicate entries.
4. **Never fabricate references:** Never invent DOIs, page numbers, authors, or arXiv IDs; mark missing metadata with `TODO` comments.
