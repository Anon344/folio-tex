# Changelog

## [0.1.1] - 2026-12-19

### Added
- **Overleaf-Compatible Archive Upload (`.zip`, `.tar`, `.tar.gz`, `.tgz`):** Import full multi-file LaTeX projects via the new Archive button, `Cmd+K` Command Palette, or drag-and-drop onto the sidebar—with Zip-Slip path protection, automatic `__MACOSX`/`.DS_Store` stripping, and single root folder unwrapping.
- **Zero-Friction Human & Agent Setup:** One-line idempotent installer (`install.sh`), `npx -y github:Anon344/folio-tex` auto-build support, `folio --doctor [--json]` diagnostics CLI, plus machine-readable `llms.txt` and `AGENTS.md`.

## [0.1.0] - 2026-12-19

### Added
- **Folio (`folio-tex`)** open-source release with executable CLI (`folio [dir] [--port] [--open]`).
- **High-efficiency compiler engine:** offline-cached Tectonic builds (`-C`) with seamless online package fallback, smart `filecontents*` pass capping, Fast Draft (`-r 0`) vs. Full mode, SHA-1 workspace hash deduplication, and immediate `SIGTERM` cancellation of stale builds.
- **Lazy viewport PDF.js renderer:** double-buffered offscreen canvas swaps, `IntersectionObserver` priority page rendering, and active `RenderTask` cancellation.
- **Agent-native Co-Author UI:** universal AI subscription bridges (**Antigravity Live Sync**, **ChatGPT Plus/Pro Web**, **Claude.ai Web**, **Gemini Web**, **Codex/Gemini/Claude CLIs**, **Ollama**, and **BYOK APIs**), floating selection action bar, `Cmd+K` Command Palette, one-click **Fix with AI** on compile errors, and interactive Red/Green Diff Cards with **Apply & Recompile**.
- **10 Preloaded Academic Writing Skills** in `skills/*.md` (including De-AI Humanizer based on Wikipedia's *Signs of AI Writing*, IEEE/ACM Rigor, Math Proof Clarity, Reviewer #2, and custom `.folio/skills/` support).
- **Native LaTeX-aware Spellcheck:** OS/browser native spellcheck + LaTeX-aware academic dictionary engine with hover quick-fix suggestions and persistent `.folio/dictionary.txt`.
- **11 Publication-Ready Templates** across Conferences, ML & Science, Academic Ops, Long-Form, Coursework, Talks, and Engineering.
