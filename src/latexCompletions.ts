import { CompletionContext, CompletionResult, snippetCompletion } from '@codemirror/autocomplete';

const COMMAND_SNIPPETS = [
  snippetCompletion('\\section{${Title}}\n${}', { label: '\\section', detail: 'Section heading', type: 'keyword' }),
  snippetCompletion('\\subsection{${Title}}\n${}', { label: '\\subsection', detail: 'Subsection heading', type: 'keyword' }),
  snippetCompletion('\\subsubsection{${Title}}\n${}', { label: '\\subsubsection', detail: 'Subsubsection heading', type: 'keyword' }),
  snippetCompletion('\\textbf{${text}}${}', { label: '\\textbf', detail: 'Bold text', type: 'function' }),
  snippetCompletion('\\textit{${text}}${}', { label: '\\textit', detail: 'Italic text', type: 'function' }),
  snippetCompletion('\\texttt{${code}}${}', { label: '\\texttt', detail: 'Monospace text', type: 'function' }),
  snippetCompletion('\\emph{${text}}${}', { label: '\\emph', detail: 'Emphasized text', type: 'function' }),
  snippetCompletion('\\underline{${text}}${}', { label: '\\underline', detail: 'Underline text', type: 'function' }),
  snippetCompletion('\\frac{${num}}{${den}}${}', { label: '\\frac', detail: 'Fraction', type: 'function' }),
  snippetCompletion('\\sqrt{${x}}${}', { label: '\\sqrt', detail: 'Square root', type: 'function' }),
  snippetCompletion('\\sum_{${i=1}}^{${n}} ${}', { label: '\\sum', detail: 'Summation', type: 'function' }),
  snippetCompletion('\\int_{${a}}^{${b}} ${}\\,dx', { label: '\\int', detail: 'Integral', type: 'function' }),
  snippetCompletion('\\lim_{${x \\to \\infty}} ${}', { label: '\\lim', detail: 'Limit', type: 'function' }),
  snippetCompletion('\\mathbb{${R}}${}', { label: '\\mathbb', detail: 'Blackboard bold', type: 'function' }),
  snippetCompletion('\\mathcal{${L}}${}', { label: '\\mathcal', detail: 'Calligraphic', type: 'function' }),
  snippetCompletion('\\mathbf{${x}}${}', { label: '\\mathbf', detail: 'Bold math', type: 'function' }),
  snippetCompletion('\\text{${text}}${}', { label: '\\text', detail: 'Text inside math', type: 'function' }),
  snippetCompletion('\\label{${key}}${}', { label: '\\label', detail: 'Reference label', type: 'keyword' }),
  snippetCompletion('\\ref{${key}}${}', { label: '\\ref', detail: 'Cross-reference', type: 'keyword' }),
  snippetCompletion('\\eqref{${key}}${}', { label: '\\eqref', detail: 'Equation reference', type: 'keyword' }),
  snippetCompletion('\\cite{${key}}${}', { label: '\\cite', detail: 'Citation', type: 'keyword' }),
  snippetCompletion('\\usepackage{${pkg}}${}', { label: '\\usepackage', detail: 'Import package', type: 'keyword' }),
  snippetCompletion('\\includegraphics[width=${0.8}\\textwidth]{${file}}${}', {
    label: '\\includegraphics',
    detail: 'Insert image',
    type: 'function',
  }),
  snippetCompletion('\\begin{equation}\n  ${}\n  \\label{eq:${name}}\n\\end{equation}', {
    label: '\\begin{equation}',
    detail: 'Numbered equation',
    type: 'class',
  }),
  snippetCompletion('\\begin{align}\n  ${a} &= ${b} \\\\\n  ${c} &= ${d}\n\\end{align}', {
    label: '\\begin{align}',
    detail: 'Aligned equations',
    type: 'class',
  }),
  snippetCompletion('\\begin{itemize}\n  \\item ${First item}\n  \\item ${}\n\\end{itemize}', {
    label: '\\begin{itemize}',
    detail: 'Bulleted list',
    type: 'class',
  }),
  snippetCompletion('\\begin{enumerate}\n  \\item ${First item}\n  \\item ${}\n\\end{enumerate}', {
    label: '\\begin{enumerate}',
    detail: 'Numbered list',
    type: 'class',
  }),
  snippetCompletion(
    '\\begin{figure}[t]\n  \\centering\n  \\includegraphics[width=${0.8}\\textwidth]{${image.png}}\n  \\caption{${Caption}}\n  \\label{fig:${name}}\n\\end{figure}',
    { label: '\\begin{figure}', detail: 'Figure float', type: 'class' }
  ),
  snippetCompletion(
    '\\begin{table}[t]\n  \\centering\n  \\caption{${Caption}}\n  \\label{tab:${name}}\n  \\begin{tabular}{${lcc}}\n    \\toprule\n    ${Col 1} & ${Col 2} & ${Col 3} \\\\\n    \\midrule\n    ${A} & ${B} & ${C} \\\\\n    \\bottomrule\n  \\end{tabular}\n\\end{table}',
    { label: '\\begin{table}', detail: 'Booktabs table', type: 'class' }
  ),
  snippetCompletion('\\begin{pmatrix}\n  ${a} & ${b} \\\\\n  ${c} & ${d}\n\\end{pmatrix}', {
    label: '\\begin{pmatrix}',
    detail: 'Parenthesized matrix',
    type: 'class',
  }),
  snippetCompletion('\\begin{proof}\n  ${}\n\\end{proof}', {
    label: '\\begin{proof}',
    detail: 'Proof environment',
    type: 'class',
  }),
  snippetCompletion('\\begin{theorem}\n  ${}\n\\end{theorem}', {
    label: '\\begin{theorem}',
    detail: 'Theorem environment',
    type: 'class',
  }),
  snippetCompletion('\\begin{${env}}\n  ${}\n\\end{${env}}', {
    label: '\\begin',
    detail: 'Custom environment',
    type: 'class',
  }),
];

const SIMPLE_SYMBOLS = [
  '\\alpha', '\\beta', '\\gamma', '\\delta', '\\epsilon', '\\varepsilon', '\\zeta', '\\eta',
  '\\theta', '\\lambda', '\\mu', '\\nu', '\\xi', '\\pi', '\\rho', '\\sigma', '\\tau',
  '\\phi', '\\varphi', '\\chi', '\\psi', '\\omega', '\\Gamma', '\\Delta', '\\Theta',
  '\\Lambda', '\\Pi', '\\Sigma', '\\Phi', '\\Psi', '\\Omega',
  '\\infty', '\\partial', '\\nabla', '\\cdot', '\\times', '\\pm', '\\mp',
  '\\le', '\\ge', '\\neq', '\\approx', '\\equiv', '\\sim', '\\propto',
  '\\in', '\\notin', '\\subset', '\\subseteq', '\\cup', '\\cap', '\\emptyset',
  '\\forall', '\\exists', '\\to', '\\mapsto', '\\implies', '\\iff', '\\rightarrow', '\\leftarrow',
  '\\left(', '\\right)', '\\left[', '\\right]', '\\left\\{', '\\right\\}',
  '\\quad', '\\qquad', '\\item', '\\hline', '\\toprule', '\\midrule', '\\bottomrule',
  '\\centering', '\\caption', '\\maketitle', '\\tableofcontents', '\\newpage', '\\clearpage',
  '\\noindent', '\\vspace', '\\hspace', '\\footnote', '\\LaTeX',
].map((label) => ({ label, type: 'constant' as const }));

export function createLatexCompletionSource(getBibKeys: () => string[]) {
  return (context: CompletionContext): CompletionResult | null => {
    // 1. Dynamic \cite{...} completion from workspace BibTeX keys
    const citeMatch = context.matchBefore(/\\cite[a-z]*\{[^}]*/);
    if (citeMatch) {
      const keys = getBibKeys();
      if (keys.length > 0) {
        const lastDelim = Math.max(citeMatch.text.lastIndexOf('{'), citeMatch.text.lastIndexOf(','));
        return {
          from: citeMatch.from + lastDelim + 1,
          options: keys.map((k) => ({ label: k, type: 'variable', detail: 'citation' })),
        };
      }
    }

    // 2. Dynamic \ref{...} / \eqref{...} completion from \label{...} in document
    const refMatch = context.matchBefore(/\\(?:eq|auto|c|C)?ref\{[^}]*/);
    if (refMatch) {
      const docText = context.state.doc.toString();
      const labels = new Set<string>();
      const re = /\\label\{([^}]+)\}/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(docText)) !== null) {
        labels.add(m[1]);
      }
      if (labels.size > 0) {
        const braceIdx = refMatch.text.indexOf('{');
        return {
          from: refMatch.from + braceIdx + 1,
          options: Array.from(labels).map((lbl) => ({
            label: lbl,
            type: 'variable',
            detail: 'label',
          })),
        };
      }
    }

    // 3. Command completion triggered after backslash
    const cmdMatch = context.matchBefore(/\\[a-zA-Z{}]*$/);
    if (!cmdMatch) return null;
    if (cmdMatch.from === cmdMatch.to && !context.explicit) return null;

    return {
      from: cmdMatch.from,
      options: [...COMMAND_SNIPPETS, ...SIMPLE_SYMBOLS],
      validFor: /^\\[a-zA-Z{}]*$/,
    };
  };
}
