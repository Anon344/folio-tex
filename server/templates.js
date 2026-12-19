export const TEMPLATES = [
  {
    id: 'ieee-conference',
    name: 'IEEE Conference Paper',
    category: 'Conferences',
    description: 'Two-column IEEEtran conference layout with theorems, booktabs table, code listing, and BibTeX.',
    content: String.raw`\begin{filecontents*}{refs.bib}
@inproceedings{vaswani2017attention,
  author    = {Ashish Vaswani and Noam Shazeer and Niki Parmar and Jakob Uszkoreit and Llion Jones and Aidan N. Gomez and {\L}ukasz Kaiser and Illia Polosukhin},
  title     = {Attention Is All You Need},
  booktitle = {Advances in Neural Information Processing Systems (NeurIPS)},
  year      = {2017}
}
\end{filecontents*}

\documentclass[conference]{IEEEtran}
\IEEEoverridecommandlockouts

\usepackage{cite}
\usepackage{amsmath,amssymb,amsfonts,mathtools}
\let\proof\relax
\let\endproof\relax
\usepackage{amsthm}
\usepackage{booktabs}
\usepackage{tabularx}
\usepackage{microtype}
\usepackage{balance}
\usepackage[hidelinks]{hyperref}

\newtheorem{theorem}{Theorem}
\newtheorem{definition}{Definition}

\begin{document}

\title{Your IEEE Conference Paper Title}

\author{
\IEEEauthorblockN{First Author\IEEEauthorrefmark{1}, Second Author\IEEEauthorrefmark{2}}
\IEEEauthorblockA{\IEEEauthorrefmark{1}Department of Computer Science, University Name\\
Email: first@university.edu}
}

\maketitle

\begin{abstract}
State the concrete problem, why existing approaches fall short, your core mechanism, and the headline quantitative result in 150--200 words.
\end{abstract}

\begin{IEEEkeywords}
Systems, security, machine learning, formal methods.
\end{IEEEkeywords}

\section{Introduction}
Write direct, grounded claims backed by citations~\cite{vaswani2017attention}. Define notation early and state falsifiable contributions.

\begin{theorem}[Main Guarantee]
For every input $x \in \mathcal{X}$ satisfying Assumption~1, the protocol terminates within $O(\log n)$ rounds with error probability at most $\negl(\lambda)$.
\end{theorem}

\section{Evaluation}
Table~\ref{tab:results} compares latency and memory across baselines.

\begin{table}[t]
\centering
\caption{End-to-End Performance Comparison}
\label{tab:results}
\begin{tabular}{@{}lcc@{}}
\toprule
\textbf{System} & \textbf{Latency (ms)} & \textbf{Memory (MB)} \\
\midrule
Baseline A & 48.2 & 312 \\
\textbf{Proposed} & \textbf{11.4} & \textbf{128} \\
\bottomrule
\end{tabular}
\end{table}

\balance
\bibliographystyle{IEEEtran}
\bibliography{refs}

\end{document}
`,
  },
  {
    id: 'arxiv-preprint',
    name: 'arXiv / NeurIPS Preprint',
    category: 'ML & Science',
    description: 'Clean single-column ML preprint with bold title rules, theorem blocks, algorithm, and booktabs.',
    content: String.raw`\documentclass[11pt]{article}

\usepackage[margin=1in]{geometry}
\usepackage{amsmath,amssymb,amsthm,mathtools}
\usepackage{booktabs}
\usepackage{microtype}
\usepackage{xcolor}
\usepackage[colorlinks=true,linkcolor=blue!60!black,citecolor=teal!70!black,urlcolor=blue!70!black]{hyperref}

\newtheorem{theorem}{Theorem}
\newtheorem{lemma}[theorem]{Lemma}
\newtheorem{assumption}{Assumption}

\begin{document}

\noindent\rule{\linewidth}{1.6pt}
\begin{center}
  {\LARGE \bfseries Clean Preprint Title for arXiv and Machine Learning Venues}\\[10pt]
  {\normalsize \textbf{Alex Rivera}$^{1}$ \quad \textbf{Sam Chen}$^{1,2}$}\\[4pt]
  {\small $^{1}$Department of Computer Science \quad $^{2}$AI Research Lab}\\
  {\small \texttt{\{alex, sam\}@example.edu}}
\end{center}
\noindent\rule{\linewidth}{0.8pt}

\vspace{0.8em}
\begin{abstract}
Summarize the problem, method, and key empirical or theoretical findings concisely. Avoid buzzwords; anchor claims in measurable numbers.
\end{abstract}

\section{Introduction}
Consider a differentiable objective $f : \mathbb{R}^d \to \mathbb{R}$ minimized over a compact constraint set $\mathcal{C}$.

\begin{assumption}[Smoothness]
The gradient $\nabla f$ is $L$-Lipschitz: $\|\nabla f(x) - \nabla f(y)\|_2 \le L \|x - y\|_2$ for all $x, y \in \mathcal{C}$.
\end{assumption}

\begin{theorem}[Convergence Rate]
Under Assumption~1, projected updates with step size $\eta = 1/L$ satisfy
\[
  \min_{0 \le k < T} \|\nabla f(x_k)\|_2^2 \le \frac{2L\bigl(f(x_0) - f^\star\bigr)}{T}.
\]
\end{theorem}

\section{Experiments}
\begin{table}[h]
\centering
\caption{Validation accuracy (\%) and wall-clock runtime across benchmarks.}
\begin{tabular}{@{}lccc@{}}
\toprule
Method & Dataset A & Dataset B & Runtime (s) \\
\midrule
SGD + Momentum & 88.4 & 81.2 & 42.1 \\
AdamW & 89.7 & 83.5 & 44.8 \\
\textbf{Ours} & \textbf{91.3} & \textbf{85.9} & \textbf{31.6} \\
\bottomrule
\end{tabular}
\end{table}

\end{document}
`,
  },
  {
    id: 'acm-sigconf',
    name: 'ACM / CCS Two-Column Paper',
    category: 'Conferences',
    description: 'Compact two-column ACM systems & security paper layout with abstract, keywords, and clean tables.',
    content: String.raw`\documentclass[10pt,twocolumn,letterpaper]{article}

\usepackage[margin=0.75in,columnsep=0.25in]{geometry}
\usepackage{amsmath,amssymb,amsthm}
\usepackage{booktabs}
\usepackage{microtype}
\usepackage{titlesec}
\usepackage[hidelinks]{hyperref}

\titleformat{\section}{\large\bfseries}{\thesection.}{0.5em}{}
\titleformat{\subsection}{\normalsize\bfseries}{\thesubsection}{0.5em}{}

\begin{document}

\title{\Large\bfseries Compact Two-Column Systems Paper Template}
\author{First Author \quad Second Author \\ \small Institution Name \\ \small \texttt{\{first, second\}@institution.edu}}
\date{}
\maketitle

\begin{abstract}
\noindent Present the problem statement, system architecture, security or performance guarantees, and evaluation summary in a single tight paragraph.
\end{abstract}

\noindent\textbf{Keywords:} Distributed systems, verification, performance engineering.

\section{Introduction}
Modern systems face strict latency and verification budgets. We design a minimal protocol that cuts coordination overhead by $3.1\times$ while preserving deterministic safety.

\section{System Design}
Describe threat model, trust boundaries, and state transitions concisely.

\section{Evaluation}
Report median, p95, and p99 latencies under realistic workloads.

\end{document}
`,
  },
  {
    id: 'rebuttal-letter',
    name: 'Peer-Review Rebuttal Letter',
    category: 'Academic Ops',
    description: 'Structured point-by-point response to reviewers with R1.1 tags and highlighted revision callouts.',
    content: String.raw`\documentclass[10.5pt]{article}

\usepackage[margin=0.85in]{geometry}
\usepackage{xcolor}
\usepackage{tcolorbox}
\usepackage{enumitem}
\usepackage{microtype}

\definecolor{revbg}{HTML}{F1F5F9}
\definecolor{revborder}{HTML}{475569}
\definecolor{editbg}{HTML}{ECFDF5}
\definecolor{editborder}{HTML}{16A34A}

\newtcolorbox{reviewerquote}[1]{
  colback=revbg, colframe=revborder, boxrule=0pt, leftrule=3pt,
  arc=2pt, top=5pt, bottom=5pt, left=8pt, right=8pt,
  fonttitle=\bfseries\small, title={#1}
}

\newtcolorbox{revisionbox}{
  colback=editbg, colframe=editborder, boxrule=0pt, leftrule=3pt,
  arc=2pt, top=5pt, bottom=5pt, left=8pt, right=8pt
}

\begin{document}

\begin{center}
  {\Large \textbf{Response to Reviewers}} \\[4pt]
  {\normalsize Manuscript: \textit{Your Paper Title} (Submission \#1234)}
\end{center}
\vspace{0.5em}

We thank the reviewers and meta-reviewer for their constructive technical feedback. Below we address each point directly and reference the exact changes in our revised manuscript.

\section*{Reviewer 1}

\begin{reviewerquote}{R1.1 — Sensitivity to hyperparameter $\alpha$ and missing baseline}
\emph{How sensitive is the method to $\alpha$, and how does it compare against Baseline X on larger graphs?}
\end{reviewerquote}

\noindent\textbf{Response:} We added a full sensitivity sweep over $\alpha \in \{0.1, 0.5, 1.0, 2.0\}$ and a direct comparison against Baseline~X in Section~5.3 (Table~4). Performance varies by less than $0.4\%$ across $\alpha \in [0.5, 1.5]$, and our method remains $2.2\times$ faster than Baseline~X at $n = 10^5$ nodes.

\begin{revisionbox}
\textbf{Revised text (Section 5.3, p.~6):} Across $\alpha \in [0.5, 1.5]$, validation F1 stays within $[91.1\%, 91.5\%]$, outperforming Baseline~X by $1.8$ points while cutting memory by $41\%$.
\end{revisionbox}

\section*{Reviewer 2}

\begin{reviewerquote}{R2.1 — Clarification of Theorem 2 assumptions}
\emph{Please clarify whether Assumption 1 holds when inputs are non-stationary.}
\end{reviewerquote}

\noindent\textbf{Response:} Good catch. Theorem~2 requires piecewise stationarity over each window of length $W$; we now state this explicitly in Assumption~1 and added a brief remark on drift bounds in Appendix~B.

\end{document}
`,
  },
  {
    id: 'thesis-chapter',
    name: 'Thesis / Dissertation Chapter',
    category: 'Long-Form',
    description: 'Book/report chapter structure with table of contents, notation summary, and theorem numbering.',
    content: String.raw`\documentclass[11pt,oneside]{report}

\usepackage[margin=1.1in]{geometry}
\usepackage{amsmath,amssymb,amsthm}
\usepackage{booktabs}
\usepackage{microtype}
\usepackage[hidelinks]{hyperref}

\newtheorem{theorem}{Theorem}[chapter]
\newtheorem{definition}[theorem]{Definition}

\title{\textbf{Dissertation Title}\\ \large A Thesis Submitted in Partial Fulfillment of the Requirements for the Degree of Doctor of Philosophy}
\author{Your Name}
\date{\today}

\begin{document}

\maketitle
\tableofcontents

\chapter{Introduction}
\section{Motivation and Research Questions}
Frame the core gap in existing theory or systems and list the concrete questions answered across chapters.

\section{Summary of Notation}
\begin{table}[h]
\centering
\begin{tabular}{@{}ll@{}}
\toprule
Symbol & Meaning \\
\midrule
$\mathcal{X}$ & Input domain \\
$f_\theta$ & Parameterized predictor with weights $\theta \in \mathbb{R}^d$ \\
$\epsilon$ & Target approximation tolerance \\
\bottomrule
\end{tabular}
\end{table}

\chapter{Theoretical Foundations}
\begin{definition}[Stability]
An algorithm $\mathcal{A}$ is $\beta$-uniformly stable if changing a single training example perturbs its loss by at most $\beta$.
\end{definition}

\end{document}
`,
  },
  {
    id: 'article',
    name: 'Academic Article',
    category: 'ML & Science',
    description: 'Clean single-column research paper with abstract, equations, theorem environment, and table.',
    content: String.raw`\documentclass[11pt,a4paper]{article}

\usepackage[margin=1in]{geometry}
\usepackage{amsmath,amssymb,amsthm}
\usepackage{booktabs}
\usepackage{hyperref}
\usepackage{microtype}
\usepackage{xcolor}

\hypersetup{
  colorlinks=true,
  linkcolor=blue!60!black,
  citecolor=green!50!black,
  urlcolor=blue!70!black
}

\newtheorem{theorem}{Theorem}

\title{\textbf{Folio — Local Real-Time LaTeX Studio}}
\author{Your Name \\ \small Department of Research}
\date{\today}

\begin{document}

\maketitle

\begin{abstract}
Edit this manuscript on the left and watch the compiled PDF update live on the right. Press \texttt{Cmd+K} for quick AI actions, toggle academic writing skills in the AI panel, or double-click any line in the PDF to jump back to source via SyncTeX.
\end{abstract}

\section{Introduction}
Fast local compilation removes friction from mathematical and technical writing. Because Folio runs locally with \texttt{tectonic}, packages download automatically and your files remain on disk.

\section{Mathematical Formulation}
Consider a continuously differentiable objective $f : \mathbb{R}^n \to \mathbb{R}$ with $L$-Lipschitz gradient:
\begin{equation}
  \|\nabla f(x) - \nabla f(y)\|_2 \le L \|x - y\|_2, \qquad \forall\, x, y \in \mathbb{R}^n.
  \label{eq:lipschitz}
\end{equation}

\begin{theorem}[Descent Lemma]
If $f$ satisfies~\eqref{eq:lipschitz}, gradient descent with step size $\eta = \frac{1}{L}$ achieves
\[
  f(x_{k+1}) \le f(x_k) - \frac{1}{2L}\|\nabla f(x_k)\|_2^2.
\]
\end{theorem}

\section{Summary Table}
\begin{table}[h]
  \centering
  \caption{Sample convergence comparison across optimization methods.}
  \begin{tabular}{lccc}
    \toprule
    Method & Iterations & Final Loss & Runtime (s) \\
    \midrule
    Gradient Descent & 420 & $1.42 \times 10^{-4}$ & 0.84 \\
    Nesterov Accelerated & 138 & $3.10 \times 10^{-6}$ & 0.31 \\
    L-BFGS & 46 & $8.75 \times 10^{-9}$ & 0.19 \\
    \bottomrule
  \end{tabular}
\end{table}

\end{document}
`,
  },
  {
    id: 'homework',
    name: 'Problem Set / Homework',
    category: 'Coursework',
    description: 'Clean problem & solution layout with boxed answers and running headers.',
    content: String.raw`\documentclass[11pt]{article}

\usepackage[margin=1in]{geometry}
\usepackage{amsmath,amssymb,amsthm}
\usepackage{fancyhdr}

\pagestyle{fancy}
\fancyhf{}
\lhead{Course Name — Problem Set 1}
\rhead{Your Name}
\cfoot{\thepage}

\newenvironment{solution}{\begin{proof}[Solution]}{\end{proof}}

\begin{document}

\begin{center}
  {\Large \textbf{Problem Set 1}} \\[4pt]
  {\normalsize Your Name \quad $\cdot$ \quad \today}
\end{center}
\vspace{0.5em}\hrule\vspace{1em}

\section*{Problem 1}
Evaluate the Gaussian integral $I = \int_{-\infty}^{\infty} e^{-x^2}\,dx$.

\begin{solution}
Squaring $I$ and switching to polar coordinates $(r, \theta)$ gives:
\[
  I^2 = \int_0^{2\pi}\int_0^{\infty} e^{-r^2} r\,dr\,d\theta
      = 2\pi \left[-\frac{1}{2}e^{-r^2}\right]_0^\infty = \pi.
\]
Since $I > 0$, we conclude $\boxed{I = \sqrt{\pi}}$.
\end{solution}

\end{document}
`,
  },
  {
    id: 'beamer',
    name: 'Beamer Presentation (16:9)',
    category: 'Talks',
    description: 'Widescreen 16:9 presentation slides for conferences, seminars, and lectures.',
    content: String.raw`\documentclass[aspectratio=169]{beamer}

\usetheme{Madrid}
\usecolortheme{seahorse}

\title{Conference Talk Title}
\subtitle{Clear, Crisp Technical Slides}
\author{Your Name}
\date{\today}

\begin{document}

\begin{frame}
  \titlepage
\end{frame}

\begin{frame}{Core Idea}
  \begin{itemize}
    \item Local compilation in milliseconds with \texttt{tectonic}
    \item Vector equations: $\nabla \cdot \mathbf{E} = \frac{\rho}{\varepsilon_0}$
    \item Live preview preserving current slide position
  \end{itemize}
\end{frame}

\begin{frame}{Trade-offs at a Glance}
  \begin{columns}
    \begin{column}{0.48\textwidth}
      \begin{block}{Design Principle}
        Keep slides sparse: one claim and one visual or equation per frame.
      \end{block}
    \end{column}
    \begin{column}{0.48\textwidth}
      \begin{exampleblock}{Key Identity}
        \[
          e^{i\pi} + 1 = 0
        \]
      \end{exampleblock}
    \end{column}
  \end{columns}
\end{frame}

\end{document}
`,
  },
  {
    id: 'technical-rfc',
    name: 'Engineering RFC / Design Spec',
    category: 'Engineering',
    description: 'Structured architecture RFC with metadata table, invariants, and risk analysis.',
    content: String.raw`\documentclass[10.5pt]{article}

\usepackage[margin=0.9in]{geometry}
\usepackage{booktabs}
\usepackage{tabularx}
\usepackage{xcolor}
\usepackage{microtype}
\usepackage[hidelinks]{hyperref}

\begin{document}

\noindent{\LARGE \textbf{RFC-001: System Architecture Specification}}\\[6pt]
\begin{tabularx}{\textwidth}{@{}l X l X@{}}
\toprule
\textbf{Author} & Engineering Team & \textbf{Status} & Draft \\
\textbf{Date} & \today & \textbf{Reviewers} & Core Systems \\
\bottomrule
\end{tabularx}

\section{Summary}
State the proposed architectural change, why it is required now, and what measurable SLA it improves.

\section{Non-Goals}
\begin{itemize}
  \item Explicitly list scope boundaries to keep review focused.
\end{itemize}

\section{Invariants \& Failure Modes}
\begin{table}[h]
\centering
\begin{tabularx}{\textwidth}{@{}l X X@{}}
\toprule
\textbf{Failure Mode} & \textbf{Detection} & \textbf{Mitigation} \\
\midrule
Network partition & Heartbeat timeout ($> 3\text{s}$) & Quorum lease expiry; read-only fallback \\
Disk corruption & Per-page CRC32C checksum & Automatic replica rebuild \\
\bottomrule
\end{tabularx}
\end{table}

\end{document}
`,
  },
  {
    id: 'resume',
    name: 'Modern Resume / CV',
    category: 'Academic Ops',
    description: 'Single-page clean technical & academic resume with crisp typography.',
    content: String.raw`\documentclass[10.5pt,letterpaper]{article}

\usepackage[left=0.65in,right=0.65in,top=0.55in,bottom=0.55in]{geometry}
\usepackage{enumitem}
\usepackage{hyperref}
\usepackage{titlesec}
\usepackage{xcolor}

\definecolor{accent}{HTML}{1E3A5F}
\hypersetup{colorlinks=true, urlcolor=accent}

\pagestyle{empty}
\setlength{\parindent}{0pt}

\titleformat{\section}{\large\bfseries\color{accent}\uppercase}{}{0em}{}[\titlerule]
\titlespacing{\section}{0pt}{10pt}{6pt}

\newcommand{\entry}[4]{
  \textbf{#1} \hfill \textit{#2} \\
  \textit{#3} \hfill #4
}

\begin{document}

\begin{center}
  {\LARGE \textbf{Alex Rivera}} \\[4pt]
  San Francisco, CA \quad$\cdot$\quad \href{mailto:alex@example.com}{alex@example.com} \quad$\cdot$\quad \href{https://github.com}{github.com/alexrivera}
\end{center}

\section{Experience}
\entry{Senior Software Engineer}{2023 -- Present}{Acme Systems}{San Francisco, CA}
\begin{itemize}[leftmargin=1.4em, itemsep=2pt, topsep=3pt]
  \item Architected a low-latency distributed indexing pipeline processing 120k events/sec at 99.98\% availability.
  \item Cut p99 query latency by 44\% by redesigning caching layers and execution plans.
\end{itemize}

\section{Education}
\entry{B.S. in Computer Science}{2016 -- 2020}{University of California}{GPA: 3.92 / 4.00}

\section{Skills}
\textbf{Languages:} TypeScript, Python, Rust, C++, SQL, \LaTeX \\
\textbf{Systems:} Distributed Systems, PostgreSQL, Docker, Kubernetes, Linux

\end{document}
`,
  },
  {
    id: 'blank',
    name: 'Blank Document',
    category: 'Minimal',
    description: 'Minimal starting point ready for your own preamble.',
    content: String.raw`\documentclass[11pt]{article}
\usepackage[margin=1in]{geometry}
\usepackage{amsmath,amssymb}

\begin{document}

Start writing here.

\end{document}
`,
  },
];
