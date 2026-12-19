import fs from 'node:fs';
import path from 'node:path';

const DICT_PATHS = ['/usr/share/dict/words', '/usr/share/dict/american-english'];

// Common academic, CS, math, and LaTeX prose terms not always in web2
const ACADEMIC_ALLOWLIST = new Set([
  'latex', 'bibtex', 'synctex', 'pdflatex', 'xelatex', 'lualatex', 'tectonic',
  'overleaf', 'arxiv', 'github', 'macos', 'linux', 'pdf', 'pdfs', 'api', 'apis',
  'cli', 'clis', 'gui', 'ui', 'ux', 'http', 'https', 'url', 'urls', 'doi', 'dois',
  'json', 'yaml', 'html', 'css', 'svg', 'png', 'jpeg', 'gpu', 'gpus', 'cpu', 'cpus',
  'llm', 'llms', 'slm', 'slms', 'lora', 'qlora', 'rag', 'mlp', 'cnn', 'rnn', 'gan',
  'transformer', 'transformers', 'quantized', 'quantization', 'finetuning', 'pretraining',
  'hyperparameter', 'hyperparameters', 'ablation', 'ablations', 'dataset', 'datasets',
  'benchmark', 'benchmarks', 'baseline', 'baselines', 'tokenizer', 'tokenization',
  'embedding', 'embeddings', 'softmax', 'layernorm', 'backpropagation', 'autoregressive',
  'blockchain', 'cryptoeconomic', 'cryptoeconomics', 'zkml', 'zkvm', 'zkvms', 'zkp', 'zkps',
  'snark', 'snarks', 'stark', 'starks', 'sumcheck', 'merkle', 'byzantine', 'sybil', 'sybils',
  'dpos', 'pos', 'pow', 'vrf', 'vrfs', 'rvrf', 'rvrfs', 'lrs', 'tee', 'tees', 'enclave', 'enclaves',
  'tpm', 'tpms', 'smt', 'llvm', 'wasm', 'precompile', 'precompiles', 'bytecode', 'prover', 'provers',
  'verifier', 'verifiers', 'validator', 'validators', 'nullifier', 'nullifiers', 'escrow', 'escrows',
  'slashing', 'unbiasable', 'equivocate', 'equivocating', 'equivocation', 'cryptographically',
  'arithmetized', 'arithmetization', 'submodule', 'submodules', 'subcommittee', 'subcommittees',
  'finality', 'finalized', 'liveness', 'anonymized', 'anonymity', 'anonymization', 'pseudonymous',
  'agentic', 'omnicentric', 'hyperscale', 'hyperscalers', 'plutocratic', 'cartelization',
  'monotonically', 'monotonicity', 'composable', 'composability', 'programmable', 'verifiable',
  'verifiably', 'falsifiable', 'computable', 'tractable', 'intractable', 'reproducible',
  'reproducibility', 'asynchrony', 'asynchronous', 'synchrony', 'synchronous', 'optimistic',
  'deflationary', 'microsecond', 'microseconds', 'millisecond', 'milliseconds', 'kib', 'mib', 'gib',
  'ieee', 'acm', 'ndss', 'ccs', 'neurips', 'icml', 'iclr', 'cvpr', 'osdi', 'sosp', 'eurocrypt',
  'asiacrypt', 'sigcomm', 'sigsac', 'usenix', 'springer', 'lean', 'coq', 'isabelle', 'pythonic',
  'typescript', 'javascript', 'rust', 'golang', 'postgresql', 'kubernetes', 'docker', 'microservice',
  'microservices', 'middleware', 'workflow', 'workflows', 'onboarding', 'metadata', 'runtime',
  'runtimes', 'codebase', 'refactor', 'refactoring', 'scalability', 'throughput', 'latency',
  'telemetry', 'observability', 'deterministic', 'deterministically', 'nondeterministic',
  'probabilistic', 'heuristics', 'asymptotic', 'asymptotics', 'polynomial', 'polynomials',
  'convexity', 'lipschitz', 'gaussian', 'eigenvalue', 'eigenvalues', 'eigenvector', 'eigenvectors',
  'bijection', 'homomorphic', 'homomorphism', 'isomorphic', 'isomorphism', 'cardinality',
  'concatenation', 'instantiation', 'instantiations', 'parameterized', 'parameterization',
  'discretized', 'discretization', 'regularized', 'regularization', 'generalization',
  'optimization', 'optimizations', 'parallelism', 'parallelization', 'deduplication',
  'whistleblowing', 'collude', 'collusion', 'adversarial', 'adversaries', 'cryptographic',
  'cryptography', 'postquantum', 'elliptic', 'lattice', 'lattices', 'unforgeable', 'soundness',
  'completeness', 'succinctness', 'multivariate', 'univariate', 'bivariate', 'bipartite',
  'spatio', 'socio', 'multi', 'inter', 'intra', 'non', 'pre', 'post', 'sub', 'meta', 'anti', 'co',
  're', 'un', 'de', 'micro', 'macro', 'pseudo', 'quasi', 'semi', 'auto', 'self', 'cross', 'over',
]);

let dictSet = null;

function loadDictionary() {
  if (dictSet) return dictSet;
  dictSet = new Set(ACADEMIC_ALLOWLIST);
  for (const p of DICT_PATHS) {
    if (fs.existsSync(p)) {
      const raw = fs.readFileSync(p, 'utf8');
      for (const line of raw.split(/\r?\n/)) {
        const w = line.trim().toLowerCase();
        if (w.length >= 2) dictSet.add(w);
      }
      break;
    }
  }
  return dictSet;
}

export function loadWorkspaceDictionary(workspaceDir) {
  const custom = new Set();
  if (!workspaceDir) return custom;
  const p = path.join(workspaceDir, '.folio', 'dictionary.txt');
  if (fs.existsSync(p)) {
    try {
      const raw = fs.readFileSync(p, 'utf8');
      for (const l of raw.split(/\r?\n/)) {
        const w = l.trim().toLowerCase();
        if (w) custom.add(w);
      }
    } catch {
      // ignore
    }
  }
  return custom;
}

export function addWordToWorkspaceDictionary(workspaceDir, word) {
  const clean = String(word || '').trim().toLowerCase();
  if (!clean) return [];
  const dir = path.join(workspaceDir, '.folio');
  fs.mkdirSync(dir, { recursive: true });
  const p = path.join(dir, 'dictionary.txt');
  const existing = loadWorkspaceDictionary(workspaceDir);
  existing.add(clean);
  const sorted = Array.from(existing).sort();
  fs.writeFileSync(p, sorted.join('\n') + '\n', 'utf8');
  return sorted;
}

function isKnownWord(word, dict, customDict) {
  const lower = word.toLowerCase();
  if (lower.length <= 2) return true;
  if (dict.has(lower) || customDict.has(lower)) return true;

  // Common English & academic inflections not individually listed in web2
  const suffixes = [
    ['ies', 'y'],
    ['ied', 'y'],
    ['ier', 'y'],
    ['iest', 'y'],
    ['ings', ''],
    ['ings', 'e'],
    ['ing', ''],
    ['ing', 'e'],
    ['eds', ''],
    ['ed', ''],
    ['ed', 'e'],
    ['es', ''],
    ['s', ''],
    ['er', ''],
    ['er', 'e'],
    ['ers', ''],
    ['ers', 'e'],
    ['est', ''],
    ['est', 'e'],
    ['ly', ''],
    ['ally', ''],
    ['ness', ''],
    ['ment', ''],
    ['ments', ''],
    ['able', ''],
    ['able', 'e'],
    ['ible', ''],
    ['ity', ''],
    ['ity', 'e'],
    ['ities', 'y'],
    ['ize', ''],
    ['ized', ''],
    ['izing', ''],
    ['izes', ''],
    ['ise', ''],
    ['ised', ''],
    ['ising', ''],
    ['ation', ''],
    ['ation', 'e'],
    ['ations', ''],
    ['ations', 'e'],
  ];

  for (const [suf, rep] of suffixes) {
    if (lower.length > suf.length + 2 && lower.endsWith(suf)) {
      const stem = lower.slice(0, -suf.length) + rep;
      if (dict.has(stem) || customDict.has(stem)) return true;
      // Doubled consonant (e.g. "running" -> "run", "logged" -> "log")
      if (rep === '' && stem.length >= 3 && stem[stem.length - 1] === stem[stem.length - 2]) {
        if (dict.has(stem.slice(0, -1))) return true;
      }
    }
  }

  // Common prefixes (un-, re-, pre-, non-, sub-, multi-, anti-, co-, inter-, intra-, de-, mis-, over-, under-)
  const prefixes = ['un', 're', 'pre', 'non', 'sub', 'multi', 'anti', 'inter', 'intra', 'over', 'under', 'mis', 'out', 'post', 'semi', 'pseudo', 'meta', 'micro', 'macro', 'hyper', 'auto', 'self', 'bi', 'tri'];
  for (const pre of prefixes) {
    if (lower.length > pre.length + 3 && lower.startsWith(pre)) {
      const rest = lower.slice(pre.length);
      if (dict.has(rest) || customDict.has(rest)) return true;
    }
  }

  return false;
}

const ALPHABET = 'abcdefghijklmnopqrstuvwxyz';

function getSuggestions(word, dict, maxSuggestions = 5) {
  const w = word.toLowerCase();
  const candidates = new Set();

  // Edit distance 1 (fast & covers ~85% of typos)
  for (let i = 0; i <= w.length; i++) {
    const left = w.slice(0, i);
    const right = w.slice(i);
    if (right.length > 0) {
      // Deletion
      const del = left + right.slice(1);
      if (dict.has(del)) candidates.add(del);
      // Transposition
      if (right.length > 1) {
        const tr = left + right[1] + right[0] + right.slice(2);
        if (dict.has(tr)) candidates.add(tr);
      }
      // Substitution
      for (let c = 0; c < ALPHABET.length; c++) {
        const sub = left + ALPHABET[c] + right.slice(1);
        if (dict.has(sub)) candidates.add(sub);
      }
    }
    // Insertion
    for (let c = 0; c < ALPHABET.length; c++) {
      const ins = left + ALPHABET[c] + right;
      if (dict.has(ins)) candidates.add(ins);
    }
  }

  const preserveCase = (s) =>
    word[0] && word[0] === word[0].toUpperCase() && word[0] !== word[0].toLowerCase()
      ? s[0].toUpperCase() + s.slice(1)
      : s;

  return Array.from(candidates)
    .sort((a, b) => Math.abs(a.length - w.length) - Math.abs(b.length - w.length) || a.localeCompare(b))
    .slice(0, maxSuggestions)
    .map(preserveCase);
}

/**
 * Mask non-prose spans of a LaTeX file with spaces (preserving exact character offsets!)
 * so spellcheck never flags LaTeX commands, math, code listings, labels, or citations.
 */
function maskLatexNonProse(src) {
  const chars = src.split('');
  const maskRange = (start, end) => {
    for (let i = start; i < end && i < chars.length; i++) {
      if (chars[i] !== '\n') chars[i] = ' ';
    }
  };

  // 1. Mask preamble before \begin{document} (if present)
  const docStart = src.indexOf('\\begin{document}');
  if (docStart !== -1) {
    maskRange(0, docStart + '\\begin{document}'.length);
  }
  const docEnd = src.indexOf('\\end{document}');
  if (docEnd !== -1) {
    maskRange(docEnd, src.length);
  }

  // 2. Mask code & math environments
  const skipEnvs = [
    'equation', 'equation\\*', 'align', 'align\\*', 'gather', 'gather\\*', 'multline', 'multline\\*',
    'eqnarray', 'eqnarray\\*', 'math', 'displaymath', 'lstlisting', 'verbatim', 'minted',
    'filecontents', 'filecontents\\*', 'tikzpicture',
  ];
  const envRe = new RegExp(`\\\\begin\\{(${skipEnvs.join('|')})\\}[\\s\\S]*?\\\\end\\{\\1\\}`, 'g');
  let m;
  while ((m = envRe.exec(src)) !== null) {
    maskRange(m.index, m.index + m[0].length);
  }

  // 3. Mask LaTeX comments (% to EOL, not \%)
  const commentRe = /(^|[^\\])%[^\n]*/g;
  while ((m = commentRe.exec(src)) !== null) {
    const start = m.index + m[1].length;
    maskRange(start, m.index + m[0].length);
  }

  // 4. Mask display math \[...\], $$...$$, and inline math $...$, \(...\)
  for (const mathRe of [/\\\[[\s\S]*?\\\]/g, /\$\$[\s\S]*?\$\$/g, /\\\([\s\S]*?\\\)/g, /(?<!\\)\$[^$\n]+(?<!\\)\$/g]) {
    while ((m = mathRe.exec(src)) !== null) {
      maskRange(m.index, m.index + m[0].length);
    }
  }

  // 5. Mask commands whose arguments are identifiers/code/keys/paths (not English prose)
  const skipArgCmds =
    /\\(?:cite[a-z]*|ref|eqref|pageref|autoref|cref|Cref|label|texttt|verb|url|href|email|usepackage|documentclass|bibliographystyle|bibliography|input|include|includegraphics|begin|end|color|definecolor|newcommand|renewcommand|DeclareMathOperator|newtheorem|theoremstyle|pagestyle|thispagestyle|hspace|vspace|setlength|lstset|lstdefinelanguage)\*?(?:\[[^\]]*\])?(?:\{[^}]*\})?/g;
  while ((m = skipArgCmds.exec(src)) !== null) {
    maskRange(m.index, m.index + m[0].length);
  }

  // 6. Mask remaining bare LaTeX control sequences like \textbf, \emph, \section, \LaTeX
  const cmdRe = /\\[a-zA-Z@]+\*?/g;
  while ((m = cmdRe.exec(src)) !== null) {
    maskRange(m.index, m.index + m[0].length);
  }

  // 7. Mask URLs and emails
  const urlRe = /https?:\/\/\S+|\S+@\S+\.\S+/g;
  while ((m = urlRe.exec(src)) !== null) {
    maskRange(m.index, m.index + m[0].length);
  }

  return chars.join('');
}

export function checkLatexSpelling(content, workspaceDir) {
  const dict = loadDictionary();
  const customDict = loadWorkspaceDictionary(workspaceDir);
  const masked = maskLatexNonProse(content);

  const issues = [];
  const suggestionCache = new Map();
  const wordRe = /\b[A-Za-z][A-Za-z'-]{2,}\b/g;

  let m;
  while ((m = wordRe.exec(masked)) !== null) {
    const raw = m[0].replace(/^['-]+|['-]+$/g, '');
    if (raw.length <= 2) continue;

    // Skip ALL-CAPS acronyms (IEEE, NDSS, DPoS-like short tags) and CamelCase identifiers (RepuStake, LatticeFold)
    if (/^[A-Z0-9-]{2,}$/.test(raw)) continue;
    if (/[a-z][A-Z]/.test(raw)) continue;
    if (/^[A-Z]{2,}[a-z]+/.test(raw)) continue; // e.g., ZKLoRA, IEEEtran

    // Check hyphenated words part-by-part
    const parts = raw.includes('-') ? raw.split('-').filter(Boolean) : [raw];
    const allKnown =
      isKnownWord(raw, dict, customDict) ||
      (parts.length > 1 && parts.every((p) => p.length <= 2 || isKnownWord(p, dict, customDict)));

    if (!allKnown) {
      const lower = raw.toLowerCase();
      let suggestions = suggestionCache.get(lower);
      if (!suggestions) {
        suggestions = getSuggestions(raw, dict, 5);
        suggestionCache.set(lower, suggestions);
      }
      issues.push({
        from: m.index,
        to: m.index + m[0].length,
        word: raw,
        suggestions,
      });
      if (issues.length >= 150) break;
    }
  }

  return issues;
}
