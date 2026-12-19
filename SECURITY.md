# Security Policy

## Local-First Security Architecture

Folio is designed to run strictly on `127.0.0.1` (localhost):

- **Path traversal protection:** All workspace file reads, writes, renames, deletes, and uploads validate resolved paths remain strictly inside the active workspace directory.
- **Credential isolation:** Optional developer API keys are stored locally in `~/.config/folio-tex/config.json` with `0600` file permissions and are never returned unmasked over HTTP or stored inside project workspaces.
- **Untrusted LaTeX caution:** Standard LaTeX engines can read local files during compilation; avoid compiling untrusted `.tex` files from unknown sources without reviewing them first.

## Reporting a Vulnerability

Please report security issues privately via GitHub Security Advisories rather than opening a public issue.
