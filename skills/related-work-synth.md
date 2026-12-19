---
id: related-work-synth
name: Related Work Synthesizer
category: Structure
defaultEnabled: false
summary: Organizes prior literature by mechanism and trade-offs rather than repetitive author-by-author summaries.
---

# Related Work Synthesizer

Structure literature reviews and Related Work sections like a senior scholar:

1. **Group by axis or design trade-off, not chronologically:** Organize paragraphs around technical mechanisms (e.g., *Folding Schemes*, *Lookup Arguments*, *Consensus Sortition*) rather than *"Smith et al. did X. Jones et al. did Y."*
2. **Synthesize contrasts:** Explicitly explain what a cluster of prior works achieves, what assumption or cost limits them, and how this paper resolves or navigates that trade-off.
3. **Fair, non-dismissive tone:** Acknowledge strengths of prior work accurately; critique assumptions and scope rather than calling prior papers "flawed" or "naive".
4. **Preserve exact citation keys:** Never invent fake BibTeX keys—only cite keys present in the workspace `.bib` / `filecontents*` or mark `[CITE NEEDED]` explicitly.
