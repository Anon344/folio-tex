#!/usr/bin/env bash
set -euo pipefail

REPO_URL="${FOLIO_REPO_URL:-https://github.com/Anon344/folio-tex.git}"
INSTALL_DIR="${FOLIO_INSTALL_DIR:-$HOME/.folio-tex}"

info()  { printf '\033[1;32m[folio]\033[0m %s\n' "$*"; }
warn()  { printf '\033[1;33m[folio]\033[0m %s\n' "$*"; }
error() { printf '\033[1;31m[folio]\033[0m %s\n' "$*" >&2; exit 1; }

# 1. Verify Node.js >= 20
if ! command -v node >/dev/null 2>&1; then
  error "Node.js >= 20 is required. Install it via https://nodejs.org or 'brew install node'."
fi
NODE_MAJOR=$(node -p "process.versions.node.split('.')[0]")
if [ "$NODE_MAJOR" -lt 20 ]; then
  error "Node.js >= 20 is required (found $(node -v)). Please upgrade Node.js."
fi
info "Node.js $(node -v) detected."

# 2. Check / install LaTeX engine (Tectonic recommended)
if command -v tectonic >/dev/null 2>&1; then
  info "Tectonic detected ($(tectonic --version 2>/dev/null || echo 'ready'))."
elif command -v pdflatex >/dev/null 2>&1 || command -v xelatex >/dev/null 2>&1 || command -v lualatex >/dev/null 2>&1; then
  info "TeX Live / MacTeX engine detected."
else
  warn "No LaTeX compiler found on PATH."
  if [ "$(uname -s)" = "Darwin" ] && command -v brew >/dev/null 2>&1; then
    info "Installing Tectonic via Homebrew..."
    brew install tectonic
  else
    warn "Install Tectonic (recommended): https://tectonic-typesetting.github.io/"
    warn "  macOS: brew install tectonic"
    warn "  Linux: curl --proto '=https' --tlsv1.2 -fsSL https://drop-sh.fullyjustified.net | sh"
  fi
fi

# 3. Clone or update repository
if [ -d "$INSTALL_DIR/.git" ]; then
  info "Updating existing Folio installation in $INSTALL_DIR..."
  git -C "$INSTALL_DIR" pull --ff-only
else
  info "Cloning Folio into $INSTALL_DIR..."
  git clone --depth 1 "$REPO_URL" "$INSTALL_DIR"
fi

# 4. Install dependencies & build production bundle
info "Installing dependencies and building Folio..."
cd "$INSTALL_DIR"
npm ci --no-audit --no-fund
npm run build
chmod +x bin/folio.js

# 5. Link `folio` CLI globally (fall back to ~/.local/bin if npm global dir isn't writable)
if npm link >/dev/null 2>&1; then
  info "Linked global CLI: $(command -v folio || echo 'folio')"
else
  mkdir -p "$HOME/.local/bin"
  ln -sf "$INSTALL_DIR/bin/folio.js" "$HOME/.local/bin/folio"
  info "Linked CLI to $HOME/.local/bin/folio (ensure \$HOME/.local/bin is in your PATH)."
fi

info "Folio is ready!"
echo ""
echo "  Quick start:"
echo "    folio --doctor           # Verify compiler, dictionary, and AI subscriptions"
echo "    folio --open             # Launch Folio at http://localhost:3456"
echo "    folio ./my-paper --open  # Open an existing LaTeX project folder"
echo ""
