<div align="center">

# Folio (`folio-tex`)

**An agent-native, high-speed local LaTeX studio with real-time PDF preview, bidirectional SyncTeX, native LaTeX-aware spellcheck, academic writing skills, and universal AI subscription bridges.**

[![Release](https://img.shields.io/github/v/release/Anon344/folio-tex?style=flat-square&color=059669&label=version)](https://github.com/Anon344/folio-tex/releases)
[![CI](https://img.shields.io/github/actions/workflow/status/Anon344/folio-tex/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/Anon344/folio-tex/actions)
[![Stars](https://img.shields.io/github/stars/Anon344/folio-tex?style=flat-square&color=eab308)](https://github.com/Anon344/folio-tex/stargazers)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue?style=flat-square)](./LICENSE)
[![Node.js](https://img.shields.io/badge/node-%3E%3D20.0.0-339933?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org)
[![PRs Welcome](https://img.shields.io/badge/PRs-welcome-4f46e5?style=flat-square)](./CONTRIBUTING.md)

[Features](#-features) · [Quick Start](#-quick-start) · [Agent-Native Setup](#-agent-native-download--setup) · [AI Subscriptions](#-connecting-your-ai-subscription) · [Writing Skills](#-preloaded-academic-writing-skills) · [Templates](#-built-in-templates) · [Architecture](#-architecture) · [API](#-local-api--extensibility)

</div>

---

## Why Folio?

Cloud LaTeX editors introduce upload latency, compile timeouts, subscription paywalls, and lock-in—while sending unpublished manuscripts to remote servers. Meanwhile, traditional local TeX editors lack real-time zero-flicker preview, modern editing ergonomics, and native integration with the AI subscriptions researchers already pay for.

**Folio** runs 100% locally on `127.0.0.1` over your real filesystem:
- Edit with any external tool (VS Code, Neovim, Git, Antigravity) or directly inside Folio's CodeMirror 6 workspace—changes sync bidirectionally via `chokidar` and WebSockets.
- Compile dense multi-page conference papers in **~1.1s** (or **~0.5s** in Fast Draft mode) using local `tectonic` with automatic package resolution.
- Pair your manuscript with **10 curated academic writing skills** (anti-AI humanizer, IEEE/ACM systems rigor, Halmos math clarity, Reviewer #2 audit) and review every proposed edit as a **1-click Red/Green Diff Card** before touching your `.tex` source.

---

## Features

### Real-Time Compilation, Overleaf Archive Import & Performance
- **Overleaf `.zip` / `.tar` / `.tar.gz` / `.tgz` Project Import:** Upload or drag-and-drop any exported Overleaf archive directly into Folio—automatically unwraps single root folders, strips `__MACOSX` / `.DS_Store` junk, enforces Zip-Slip path safety, detects the main `.tex` file, and compiles immediately.
- **Multi-Engine Support:** Auto-detects `tectonic` (recommended—auto-fetches missing TeX packages on demand), `pdflatex`, `xelatex`, and `lualatex`.
- **Fast Draft vs. Full Mode:** Switch between 1-pass **Fast Draft** (`-C -r 0`) for rapid prose editing and **Full** builds with complete BibTeX and cross-reference resolution.
- **Smart `filecontents*` Pass Capping:** Prevents Tectonic from looping 6 passes when embedded `\begin{filecontents*}{...bib}` blocks touch the bibliography on every pass.
- **Offline Cache with Automatic Fallback:** Runs offline (`-C`) by default to eliminate network checks; automatically retries online once whenever a new `\usepackage{...}` is added.
- **Zero Wasted Builds:** SHA-1 workspace hash deduplication skips unchanged rebuilds, and superseded in-flight builds are immediately cancelled via `SIGTERM`.

### Zero-Flicker PDF.js Preview & Bidirectional SyncTeX
- **Double-Buffered HiDPI Rendering:** Pages render into offscreen canvases before atomic swaps so the viewer never flashes white or loses your scroll position on recompile.
- **Lazy Viewport Priority Queue:** `IntersectionObserver` renders only visible pages (+1 buffer page) and cancels stale `RenderTask` jobs immediately—staying smooth on 100+ page dissertations.
- **Pure-JS Bidirectional SyncTeX:** Parses `.synctex.gz` natively with Node `zlib` (no external `synctex` binary required). Press `Cmd+Shift+J` (**To PDF**) to highlight your cursor line in the PDF, or **double-click anywhere in the PDF** to jump straight back to the source line.

### Agent-Native Co-Author & Universal Subscription Support
- **Use Existing AI Subscriptions (Zero API Key):** Connect **Antigravity** (direct live in-app calls), **Claude CLI**, **OpenAI Codex CLI**, **Gemini CLI**, or 1-click Web UI bridges for **ChatGPT Plus/Pro**, **Claude.ai**, and **Gemini Web**.
- **Live Internet & Academic Citation Access:** Toggle the **`Web`** pill in chat (ON by default) so every model can read pasted `https://` URLs and search **arXiv**, **OpenAlex**, and the **Web** live—displaying clickable verified source chips with exact DOIs and BibTeX, alongside native web search for Antigravity, Claude CLI (`WebSearch`/`WebFetch`), and Gemini API (`google_search`).
- **Inline Model Switcher:** Switch models directly inside the chat composer bar (`Gemini 4 Neon`, `Gemini 4 Carbon`, `Gemini 4 Hydrogen`, `Gemini Helium`, `Claude Opus/Sonnet 5.5`, `GPT-6.3 Astra`, `GPT-6.2 Sol`, Ollama local models, or any custom model ID).
- **Interactive Diff Review:** Proposed edits render as unified Red/Green Diff Cards with **Apply & Recompile**—Folio never silently overwrites your draft.
- **Context-Aware Everywhere:** Automatically attaches active file, line selection, workspace BibTeX keys, and live compiler diagnostics. Includes a **Floating Selection Bar** (`De-AI`, `Tighten`, `Academic`, `Ask ⌘K`), Spotlight **Command Palette (`Cmd+K`)**, and 1-click **Fix with AI** buttons on compiler errors.

### Native LaTeX-Aware Spellcheck
- Combines native OS/browser `spellcheck` with a fast LaTeX-aware dictionary engine (`/usr/share/dict/words` + academic/CS/math allowlist).
- Automatically masks preamble, math (`$...$`, `\[...\]`, `equation`, `align`), code listings (`lstlisting`, `verbatim`), comments, URLs, and non-prose arguments (`\cite{}`, `\ref{}`, `\label{}`, `\texttt{}`).
- Displays subtle wavy underlines with clickable hover suggestions and persistent **+ Dictionary** storage in `<workspace>/.folio/dictionary.txt`.

---

## Performance Benchmarks

Measured on a 7-page two-column `IEEEtran` conference paper (`3,587` words, 3 tables, `listings` code block, embedded `filecontents*` BibTeX with 10 citations) on Apple Silicon:

| Operation | Before Optimization | Folio (`v0.1.0`) |
| :--- | :---: | :---: |
| Cold full build (`tectonic`) | 3.21 s | **1.35 s** (smart `-C -r 2`) |
| Warm full rebuild | 2.43 s | **1.07 s** |
| Fast Draft live edit (`-C -r 0`) | 2.43 s | **0.53 – 1.27 s** |
| App JS bundle (gzipped) | 353 kB monolithic | **28 kB** app + code-split chunks |
| Off-screen PDF pages rasterized per edit | All pages eagerly | **0** (lazy viewport observer) |

---

## Quick Start

### Option 1: One-Line Installer (Humans & Agents — Recommended)

Installs `tectonic` (via Homebrew on macOS if missing), clones Folio into `~/.folio-tex`, builds the production bundle, and links the `folio` CLI:

```bash
curl -fsSL https://raw.githubusercontent.com/Anon344/folio-tex/main/install.sh | bash
folio --open
```

### Option 2: Zero-Clone via `npx`

```bash
npx -y github:Anon344/folio-tex --open
```

### Option 3: Manual Clone

Requires **Node.js 20+** and a local LaTeX engine (`brew install tectonic` on macOS, or `pdflatex` / `xelatex` / `lualatex`):

```bash
git clone https://github.com/Anon344/folio-tex.git
cd folio-tex
npm ci
npm run build
npm start
```

Open **http://localhost:3456** in your browser.

---

## Agent-Native Download & Setup

Folio is built from the ground up so **any coding or desktop AI agent** (Antigravity, Claude Code, OpenAI Codex, Cursor, Windsurf) can download, install, verify, and operate it autonomously with zero manual prompts.

### 1. Give Your Agent One Prompt

Paste this directly into your AI agent:

> ```text
> Install Folio from https://github.com/Anon344/folio-tex (read its llms.txt and AGENTS.md), run `folio --doctor --json` to verify the LaTeX engine and AI providers, and start Folio on my current paper folder at http://localhost:3456.
> ```

### 2. Autonomous Headless Install & Health Check

Agents can execute a complete, idempotent, non-interactive installation and receive structured JSON diagnostics in one turn:

```bash
# Non-interactive download, Tectonic check/install, build, and CLI link
curl -fsSL https://raw.githubusercontent.com/Anon344/folio-tex/main/install.sh | bash

# Machine-readable environment verification (exit 0 when compiler + dist are ready)
folio --doctor --json

# Or run zero-clone directly via npx
npx -y github:Anon344/folio-tex --dir /path/to/paper --port 3456
```

Sample `folio --doctor --json` output:

```json
{
  "version": "0.1.1",
  "node": "v24.16.0",
  "distBuilt": true,
  "latexEngines": [{ "id": "tectonic", "path": "/opt/homebrew/bin/tectonic" }],
  "spellcheckDictionary": "/usr/share/dict/words",
  "liveAiProviders": [
    { "id": "antigravity", "name": "Antigravity (Live Subscription)", "defaultModel": "gemini-4-neon-high" }
  ],
  "ok": true
}
```

### 3. Machine-Readable Agent Discovery Files

| File | Raw URL | Purpose |
| :--- | :--- | :--- |
| **`llms.txt`** | `https://raw.githubusercontent.com/Anon344/folio-tex/main/llms.txt` | Compact agent index: install commands, `--doctor`, REST/WS endpoints, and `latex-patch` format. |
| **`AGENTS.md`** | `https://raw.githubusercontent.com/Anon344/folio-tex/main/AGENTS.md` | Auto-loaded agent instructions for operating Folio, editing live workspaces, and running `npm run check`. |
| **`skills/*.md`** | [`skills/`](./skills) | 10 academic writing skills with YAML frontmatter that agents can read and enforce directly. |

### 4. Live Co-Editing Loop for Agents

Once Folio is running on `http://127.0.0.1:3456`:
1. **Inspect context:** `GET /api/agent/context` returns `workspaceDir`, `mainFile`, `bibKeys`, compiler `diagnostics`, and active `skills`.
2. **Edit directly on disk:** Write to `.tex`, `.bib`, or asset files inside `workspaceDir`—Folio's `chokidar` watcher updates the browser editor and recompiles the PDF automatically.
3. **Verify zero errors:** Poll `GET /api/state` to confirm `lastCompile.success === true` and `diagnostics` has zero errors.

### CLI Usage

```bash
# Start with default workspace at http://localhost:3456
folio

# Open an existing LaTeX project folder and open browser automatically
folio ~/Documents/my-paper --open

# Custom directory and port
folio --dir ~/Documents/dissertation --port 4000

# Verify Node.js, LaTeX engines, dictionary, and detected AI subscriptions
folio --doctor
folio --doctor --json
```

---

## Connecting Your AI Subscription

Click **AI → Switch** (or press `Cmd+K` → *Connect AI Subscription*) to choose how Folio connects:

| Category | Supported Providers | API Key Required? | Mode & Models |
| :--- | :--- | :---: | :--- |
| **Live Subscriptions** | **Antigravity**, **Claude CLI**, **OpenAI Codex CLI**, **Gemini CLI** | No | **Direct live in-app streaming** with inline model picker (`Gemini 4 Neon`, `Carbon`, `Hydrogen`, `Helium`, `Claude Opus/Sonnet 5.5`, `GPT-6.3 Astra`, `GPT-6.2 Sol`). |
| **Web UI Subscriptions** | **ChatGPT Plus/Pro Web**, **Claude.ai Web**, **Gemini Web** | No | 1-click copies skill-packed prompt + selection + BibTeX + errors and opens the web UI; paste the reply back into Folio for interactive Red/Green Diff review. |
| **Local Private Models** | **Ollama**, **LM Studio**, vLLM | No | 100% offline inference (`qwen3`, `llama4`, `deepseek-r1`, etc.). Auto-probes `http://127.0.0.1:11434`. |
| **Developer APIs** | **OpenAI**, **Anthropic**, **Google Gemini**, **OpenRouter**, Custom OpenAI-Compatible | Optional BYOK | Keys are saved locally only in `~/.config/folio-tex/config.json` (`chmod 600`) or read from env vars (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, `OPENROUTER_API_KEY`). |

---

## Preloaded Academic Writing Skills

Folio ships with **10 transparent, editable Markdown skills** in [`skills/`](./skills). Toggle multiple skills simultaneously in the **AI Co-Author** panel, inspect their full rules in-app, or author project-specific skills in `<workspace>/.folio/skills/*.md`.

| Skill | Category | Default | Focus |
| :--- | :--- | :---: | :--- |
| **De-AI / Humanize Academic Prose** | Style & Voice | **ON** | Based on Wikipedia's *Signs of AI Writing*: purges LLM buzzwords (*delve, tapestry, underscore, pivotal, foster*), inflated significance, forced rule-of-three padding, negative parallelisms, and formulaic transitions. |
| **IEEE / ACM Systems & CS Rigor** | Venues | Off | Active voice, problem→mechanism→result abstracts, quantitative grounding, threat-model hygiene. |
| **Nature / General-Science Clarity** | Venues | Off | Front-loaded topic sentences, plain precision, self-contained figure/table captions. |
| **Mathematical & Proof Clarity** | Technical | Off | Halmos/Knuth conventions: explicit quantifiers, zero hand-waving, symbol collision checks. |
| **Related Work Synthesizer** | Structure | Off | Mechanism-grouped trade-off synthesis instead of author-by-author laundry lists. |
| **Reviewer #2 (Adversarial Audit)** | Critique | Off | Top-conference critique flagging unsupported claims, notation bugs, and missing baselines. |
| **Tighten for Page Limit** | Editing | Off | Cuts 15–30% word count and widow/orphan lines without losing technical substance. |
| **BibTeX & Citation Hygiene** | Technical | Off | Protects `{Acronym}` capitalization, standardizes page ranges (`--`), audits `\cite{}` keys. |
| **LaTeX Error & Typesetting Doctor** | Technical | Off | Repairs compile errors, package conflicts, and Overfull `\hbox` overflows. |
| **Peer-Review Rebuttal & Grants** | Persuasion | Off | Direct, factual point-by-point reviewer responses anchored in concrete edits. |

### Authoring a Custom Skill

Create `<workspace>/.folio/skills/my-lab-style.md` (or use **Manage all → New Custom Skill** in the UI):

```markdown
---
id: my-lab-style
name: Lab Group House Style
category: Custom
defaultEnabled: false
summary: Enforces our group's notation macros and figure caption conventions.
---

# Lab Group House Style
1. Always use `\mathbf{x}` for vectors and `\mathbf{A}` for matrices.
2. Open every figure caption with a bold 5-word takeaway sentence.
```

---

## Built-In Templates

Click **Templates** in the top bar to initialize any file from **11 Tectonic-verified templates**:

- **Conferences:** IEEE Conference Paper (`IEEEtran` two-column + BibTeX), ACM / CCS Two-Column Paper
- **ML & Science:** arXiv / NeurIPS-Style Preprint, Academic Research Article
- **Academic Ops:** Peer-Review Rebuttal Letter (`R1.1` + revision highlight boxes), Modern Technical / Academic CV
- **Long-Form & Coursework:** Thesis / Dissertation Chapter (`report` + TOC + notation table), Problem Set / Homework
- **Talks & Engineering:** Beamer Presentation (16:9), Engineering RFC / Architecture Spec, Blank Minimal Document

---

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Cmd+S` / `Cmd+Enter` | Save & compile immediately |
| `Cmd+K` | Open Spotlight Command Palette & quick AI composer |
| `Cmd+L` | Toggle AI Co-Author panel |
| `Cmd+Shift+J` | SyncTeX forward jump (Editor → PDF) |
| **Double-click PDF** | SyncTeX inverse jump (PDF → Editor) |
| `Cmd+F` | Search & replace in editor |
| `Escape` | Close active modal or command palette |

---

## Architecture

```mermaid
flowchart LR
  subgraph Browser["Frontend (React 19 + Vite)"]
    CM["CodeMirror 6<br/>sTeX + Spellcheck + Diffs"]
    PDF["PDF.js Viewer<br/>Lazy Viewport + Double Buffer"]
    AI["AI Co-Author<br/>Skills + Model Selector"]
  end

  subgraph Server["Local Node.js Server (127.0.0.1:3456)"]
    API["Express 5 REST + WS"]
    COMP["Compiler Queue<br/>Hash Dedup + SIGTERM + Tectonic"]
    SYNC["SyncTeX Engine<br/>Pure-JS .synctex.gz Parser"]
    SPELL["LaTeX Spellchecker<br/>Non-prose Mask + Dictionary"]
    BRIDGE["AI Subscription Bridge<br/>Antigravity · CLIs · Ollama · APIs"]
    WATCH["Chokidar Watcher"]
  end

  CM <-->|WebSocket| API
  PDF <-->|PDF + SyncTeX| API
  AI <-->|NDJSON Stream| BRIDGE
  API --> COMP --> SYNC
  API --> SPELL
  WATCH <-->|Live Disk Sync| Disk[(Local LaTeX Folder)]
  COMP --> Disk
```

### Project Layout

```text
folio-tex/
├── bin/folio.js            # Executable CLI entrypoint (`folio`, `folio-tex`)
├── server/
│   ├── index.js            # Express 5 + WebSocket + Chokidar server
│   ├── compiler.js         # Coalesced compiler with hash dedup, SIGTERM cancel, -C fallback
│   ├── synctex.js          # Pure-JS .synctex.gz forward & inverse search parser
│   ├── agent.js            # Universal AI bridge (Antigravity, CLIs, Web UIs, Ollama, APIs)
│   ├── skills.js           # Built-in + workspace Markdown skill loader
│   ├── spellcheck.js       # LaTeX-aware tokenizer & dictionary suggestion engine
│   └── templates.js        # 11 starter LaTeX templates
├── skills/                 # 10 preloaded academic writing skill definitions (.md)
├── src/
│   ├── App.tsx             # 4-pane studio shell & state orchestration
│   ├── patchParser.ts      # `latex-patch` parser & unified diff generator
│   ├── latexCompletions.ts # LaTeX commands, snippets, \ref{} & \cite{} autocomplete
│   └── components/         # LatexEditor, PdfViewer, FileTree, AgentPanel, Modals
└── .github/workflows/      # CI workflow (typecheck, build, syntax check, npm pack)
```

---

## Local API & Extensibility

External tools, scripts, and agents can interact with a running Folio instance on `http://localhost:3456`:

| Endpoint | Description |
| :--- | :--- |
| `GET /api/state` | Workspace path, file tree, BibTeX keys, compiler engine, and latest build status |
| `GET /api/agent/context` | Compact JSON snapshot of workspace files, citations, diagnostics, and active skills |
| `POST /api/project/import-archive` | Upload & safely extract `.zip`, `.tar`, `.tar.gz`, or `.tgz` project archive |
| `POST /api/compile` | Trigger a `fastDraft` or full rebuild |
| `GET /api/pdf` | Latest compiled PDF (`Cache-Control: no-store`) |
| `GET /api/synctex/forward` | Source `(file, line)` → PDF `(page, x, y, width, height)` |
| `GET /api/synctex/inverse` | PDF `(page, x, y)` → Source `(file, line)` |
| `POST /api/spellcheck` | Run LaTeX-aware spellcheck against submitted source text |
| `GET /api/web/search?q=...` | Live academic (arXiv / OpenAlex) and general web search returning verified URLs, DOIs & BibTeX |
| `POST /api/agent/stream` | Stream NDJSON completion chunks (with optional `webSearch: true`) using configured provider, model, and skills |

---

## Security & Privacy

- Binds strictly to **`127.0.0.1`** (localhost only).
- Enforces path-traversal confinement on all file reads, writes, renames, deletes, and uploads.
- Stores optional API keys exclusively on disk at `~/.config/folio-tex/config.json` with `0600` permissions (never stored inside project workspaces or returned unmasked over HTTP).
- See [SECURITY.md](./SECURITY.md) for full details.

---

## Development

```bash
# Run full verification suite (TypeScript + Vite production build + Node ESM syntax check)
npm run check

# Run Vite HMR dev server alongside backend
npm start           # terminal 1 (:3456)
npm run dev:client  # terminal 2 (:5173, proxies /api and /ws)
```

See [CONTRIBUTING.md](./CONTRIBUTING.md) and [CHANGELOG.md](./CHANGELOG.md) for guidelines and release notes.

---

## License

Released under the [MIT License](./LICENSE).
