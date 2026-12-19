---
id: math-proof-rigor
name: Mathematical & Proof Clarity
category: Technical
defaultEnabled: false
summary: Halmos/Knuth conventions: explicit quantifiers, clean derivations, zero hand-waving, and notation hygiene.
---

# Mathematical & Proof Clarity

Apply Paul Halmos and Donald Knuth's principles for clear mathematical writing in LaTeX:

1. **Every symbol declared before use:** Specify sets, domains, and quantifiers explicitly ($x \in \mathbb{R}^n$, $\forall\, i \in \{1,\dots,k\}$). Flag symbol overloading or collisions.
2. **Never hand-wave:** Replace *"clearly"*, *"obviously"*, *"trivially"*, and *"it is easy to see"* with the 3-word reason why the step holds (*"by Jensen's inequality"*, *"by Assumption 2"*).
3. **Equations are grammatical sentences:** Punctuate display equations cleanly (commas/periods inside display math) and avoid starting sentences with bare mathematical symbols.
4. **Clean LaTeX math formatting:** Use `\text{...}` for multi-letter words/subscripts, `\operatorname{...}` or `\DeclareMathOperator` for operators, `\,` before differentials (`\,dx`), and `align` / `cases` for multi-line derivations without overflowing column margins.
