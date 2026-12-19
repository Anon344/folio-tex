# AGENTS.md — Instructions for AI Agents Using or Contributing to Folio

## Quick Setup (Non-Interactive)

1. Check prerequisites and environment:
   ```bash
   node -v          # Requires Node.js >= 20
   which tectonic pdflatex xelatex lualatex
   ```
   If no LaTeX engine is installed on macOS, install Tectonic: `brew install tectonic`.
2. Install and build:
   ```bash
   npm ci && npm run build
   ```
3. Verify environment health in JSON:
   ```bash
   node bin/folio.js --doctor --json
   ```
4. Launch Folio on a user's LaTeX folder (run as a background daemon):
   ```bash
   node bin/folio.js --dir /path/to/paper --port 3456
   ```

## Editing Manuscripts Live Alongside Folio

- Folio runs `chokidar` on the active workspace directory. Edit `.tex`, `.bib`, or asset files directly on disk and Folio automatically refreshes the browser editor and recompiles the PDF.
- Query `GET http://127.0.0.1:3456/api/agent/context` to inspect the active `workspaceDir`, `mainFile`, `bibKeys`, compiler `diagnostics`, and enabled writing `skills`.
- Respect active writing skills in `skills/*.md` (especially `skills/de-ai-academic.md`) and custom workspace skills in `<workspace>/.folio/skills/*.md`.

## Development & Verification Rules

Before committing code changes to Folio itself, run:
```bash
npm run check
```
This runs TypeScript type-checking (`tsc --noEmit`), Vite code-split production build (`vite build`), and Node ESM syntax checks across `server/*.js` and `bin/folio.js`.

## Architecture Pointers

- `bin/folio.js`: CLI flags (`--dir`, `--port`, `--open`, `--doctor`, `--json`, `--version`).
- `server/compiler.js`: Tectonic/TeX Live runner with `-C` offline caching, automatic online package-fetch fallback, `filecontents*` pass capping (`-r 2`), Fast Draft (`-r 0`), hash deduplication, and `SIGTERM` cancellation.
- `server/agent.js`: AI provider detection and streaming (live Antigravity `ConversationService`, Claude/Codex/Gemini CLIs, Web UI bridges, Ollama, BYOK APIs). Note: always abort streams on `res.on('close')` (when `!res.writableEnded`), never `req.on('close')`.
- `server/synctex.js`: Pure-JS `.synctex.gz` parser using `zlib.gunzipSync`.
- `server/spellcheck.js`: LaTeX-aware non-prose masker + dictionary suggestion engine + `<workspace>/.folio/dictionary.txt`.
- `src/components/PdfViewer.tsx`: Double-buffered lazy `IntersectionObserver` PDF.js renderer.
