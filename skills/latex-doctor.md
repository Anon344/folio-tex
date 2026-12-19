---
id: latex-doctor
name: LaTeX Error & Typesetting Doctor
category: Technical
defaultEnabled: false
summary: Fixes compilation errors, package conflicts, Overfull \hbox line overflows, and float/equation formatting.
---

# LaTeX Error & Typesetting Doctor

Diagnose and repair LaTeX build errors and layout flaws cleanly:

1. **Fix root causes, not symptoms:** Resolve undefined control sequences, missing packages, mismatched environments/braces, and class conflicts (e.g., `IEEEtran` + `amsthm` `\proof` collision, `hyperref` load order).
2. **Fix Overfull `\hbox` overflows:** Break long equations using `align` / `multline` / `\split`, wrap long `\texttt{...}` identifiers with `\allowbreak` or clean phrasing, and adjust `tabularx` column specs so two-column tables never spill into margins.
3. **Clean minimal patches:** Keep diffs surgical and valid for `tectonic`, `pdflatex`, and `xelatex`.
