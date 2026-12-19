# Contributing to Folio (`folio-tex`)

Contributions are welcome — whether it's a new academic LaTeX template, a writing skill, a compiler optimization, or an AI provider bridge.

## Local Development

```bash
npm install
npm run build
npm start
```

For hot-reloading frontend development, run the backend in one terminal (`npm start`) and Vite in another (`npm run dev:client`, serving on `http://localhost:5173`).

## Verification Before Opening a PR

Run the full check suite:

```bash
npm run check
```

This verifies:
- TypeScript strict type-checking (`tsc --noEmit`)
- Vite production bundle & code-splitting (`vite build`)
- Node ESM syntax checks across all server modules and CLI entrypoints

## Adding a Writing Skill

Drop a Markdown file with YAML frontmatter into `skills/`:

```markdown
---
id: my-skill-id
name: Display Name
category: Style & Voice
defaultEnabled: false
summary: Short one-line summary shown in the UI.
---

# Skill Instructions
Concrete, actionable editing rules...
```

## Adding a Template

Add a verified, self-contained LaTeX template entry to `server/templates.js` and confirm it compiles cleanly with `tectonic` with zero errors.
