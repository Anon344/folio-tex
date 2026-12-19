# Folio (`folio-tex`)

**An agent-native, high-speed local LaTeX studio with real-time PDF preview, bidirectional SyncTeX, native LaTeX-aware spellcheck, preloaded academic writing skills, and universal AI subscription bridges.**

Think Overleaf's live workflow meets a modern local-first IDE — your manuscripts never leave your machine, builds finish in milliseconds, and you can connect the AI subscription you already pay for (**Antigravity**, **ChatGPT Plus/Pro**, **Claude.ai**, **Gemini**, **Ollama**, or API keys).

---

## Highlights

- **Fast, Efficient Local Compilation**
  - Auto-detects `tectonic` (recommended — auto-downloads missing LaTeX packages on demand), `pdflatex`, `xelatex`, and `lualatex`.
  - **Offline cache (`-C`)** with automatic one-time online fallback whenever you add a new `\usepackage{...}`.
  - **Fast Draft vs. Full Mode**: 1-pass `~0.5s` builds for rapid prose editing, or full multi-pass BibTeX + cross-reference builds (`~1.3s` on dense 7-page IEEEtran papers with smart `filecontents*` pass capping).
  - **Content-hash deduplication** & **instant `SIGTERM` cancellation** of superseded in-flight builds so your PDF never lags behind edits.
- **Zero-Flicker, Lazy-Rendered PDF Preview**
  - Double-buffered HiDPI **PDF.js** canvas rendering preserves scroll position and zoom across every rebuild.
  - **IntersectionObserver lazy viewport rendering** renders only visible pages (+ 1 buffer page) and cancels stale render tasks immediately, staying responsive even on 100-page theses.
  - **Bidirectional SyncTeX**: Click **To PDF** (`Cmd+Shift+J`) to highlight your cursor line in the PDF; **double-click anywhere in the PDF** to jump straight back to the source line.
- **Agent-Native Co-Author + Universal Subscription Support**
  - **Use Existing Consumer UI Subscriptions (Zero API Key):** Native 1-click bridges for **Antigravity** (live workspace disk sync!), **ChatGPT Plus/Pro (Web UI)**, **Claude.ai (Web UI)**, and **Gemini (Web UI)** — packages your active writing skills, selection, BibTeX keys, and compiler errors onto your clipboard and lets you paste replies back into interactive **Red/Green Diff Cards** with 1-click **Apply & Recompile**.
  - **Signed-In Subscription CLIs (In-App Streaming):** Auto-detects **OpenAI Codex CLI**, **Gemini CLI**, and **Claude CLI**.
  - **Local Private Models & Developer APIs:** Auto-detects **Ollama**, plus **LM Studio / Custom OpenAI-compatible**, **OpenAI API**, **Anthropic API**, **Google Gemini API**, and **OpenRouter**.
  - **Floating Selection Pill & Command Palette (`Cmd+K`)**: Highlight any paragraph to *De-AI*, *Tighten*, *Polish*, or run custom instructions; click **Fix with AI** directly on any compiler error.
- **10 Preloaded Academic Writing Skills (Markdown)**
  - Grounded in Wikipedia's *Signs of AI Writing*, Halmos/Knuth mathematical style, and IEEE/ACM/Nature editorial norms — inspect, toggle, or add custom `.folio/skills/*.md` rules per project.
- **Native LaTeX-Aware Spellcheck**
  - Combines native OS/browser `spellcheck` with a fast LaTeX-aware academic dictionary engine that skips commands, math mode, code listings, labels, and citations — with hover quick-fix suggestions and a persistent per-project `.folio/dictionary.txt`.
- **11 Publication-Ready Templates**
  - IEEE Conference (`IEEEtran`), arXiv / NeurIPS Preprint, ACM / CCS Two-Column, Peer-Review Rebuttal Letter, Thesis / Dissertation Chapter, Academic Article, Homework / Problem Set, Beamer 16:9 Slides, Engineering RFC, Modern Technical CV, and Minimal Blank.

---

## Quick Start

### Prerequisites
1. **Node.js 20+**
2. A local LaTeX engine — **Tectonic** is strongly recommended (fast, zero-config, auto-fetches packages):
   ```bash
   # macOS (Homebrew)
   brew install tectonic
   ```
   *(MacTeX / TeX Live `pdflatex`, `xelatex`, or `lualatex` are also auto-detected if installed.)*

### Run Folio

```bash
# Install & build
git clone https://github.com/Anon344/folio-tex.git
cd folio-tex
npm install
npm run build

# Start on http://localhost:3456
npm start
```

### CLI Usage

```bash
# Open default workspace
folio

# Open an existing LaTeX project folder and launch browser automatically
folio ~/Documents/my-paper --open

# Specify a custom port
folio --dir ~/Documents/thesis --port 4000
```

---

## Connecting Your AI Subscription

Click **AI → Switch** (or press `Cmd+K` → *Connect AI Subscription*) to choose how Folio connects to AI:

| Category | Supported Options | API Key Needed? | How It Works |
| :--- | :--- | :---: | :--- |
| **Live Subscriptions** | **Antigravity** (`Gemini 4 Neon`, `Carbon`, `Hydrogen`, `Helium`, `Claude 5.5`), **Claude CLI**, **OpenAI Codex CLI**, **Gemini CLI** | No | Streams real AI responses directly inside Folio with an inline model switcher and 1-click Red/Green Diff Cards. |
| **Web UI Subscriptions** | **ChatGPT Plus/Pro Web** (`GPT-6.3 Astra`, `6.2 Sol`), **Claude.ai Web** (`Claude 5.5`, `Fable 5.2`), **Gemini Web** | No | 1-click copies active writing skills + selection + BibTeX + errors; paste the reply back for instant live Diff review. |
| **Local Private Models** | **Ollama**, **LM Studio**, vLLM | No | 100% offline inference on local hardware. |
| **Developer APIs** | **OpenAI**, **Anthropic**, **Google Gemini**, **OpenRouter** | Optional BYOK | Keys are saved locally only in `~/.config/folio-tex/config.json` (`chmod 600`) or read from env vars. |

---

## Preloaded Academic Writing Skills

All built-in skills live as editable Markdown files in [`skills/`](./skills):

| Skill | Focus |
| :--- | :--- |
| **De-AI / Humanize Academic Prose** *(Default ON)* | Eliminates LLM buzzwords (*delve, tapestry, underscore, pivotal, foster*), significance puffery, forced rule-of-three lists, negative parallelisms, and repetitive transitions. |
| **IEEE / ACM Systems & CS Rigor** | Active voice, problem→mechanism→result claims, quantitative grounding, threat-model hygiene. |
| **Nature / General-Science Clarity** | Front-loaded topic sentences, plain precision, self-contained figure/table captions. |
| **Mathematical & Proof Clarity** | Halmos/Knuth conventions: explicit quantifiers, zero hand-waving, clean equation punctuation. |
| **Related Work Synthesizer** | Mechanism-grouped trade-off synthesis instead of author-by-author laundry lists. |
| **Reviewer #2 (Adversarial Audit)** | Top-conference critique flagging unsupported claims, notation bugs, and missing baselines. |
| **Tighten for Page Limit** | Cuts 15–30% word count and orphan lines without losing technical substance. |
| **BibTeX & Citation Hygiene** | Protects `{Acronym}` capitalization, standardizes ranges/venues, audits `\cite{}` keys. |
| **LaTeX Error & Typesetting Doctor** | Repairs compile errors, package conflicts, and Overfull `\hbox` overflows. |
| **Peer-Review Rebuttal & Grants** | Direct, factual point-by-point reviewer responses anchored in concrete edits. |

Add project-specific skills anytime via **Skills → New Custom Skill** (stored in `<workspace>/.folio/skills/*.md`).

---

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Cmd+S` / `Cmd+Enter` | Save & compile immediately |
| `Cmd+K` | Open Command Palette & quick AI composer |
| `Cmd+L` | Toggle AI Co-Author panel |
| `Cmd+Shift+J` | SyncTeX forward jump (Editor → PDF) |
| **Double-click PDF** | SyncTeX inverse jump (PDF → Editor) |
| `Cmd+F` | Search & replace in editor |

---

## Development & Verification

```bash
npm run check      # TypeScript check + Vite production build + Node syntax verification
npm run dev:client # Run Vite HMR dev server (proxies /api and /ws to :3456)
```

---

## License

MIT — see [LICENSE](./LICENSE).
