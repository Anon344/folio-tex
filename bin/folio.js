#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../server/index.js';
import { detectEngines } from '../server/compiler.js';
import { detectProviders } from '../server/agent.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'package.json'), 'utf8'));

const args = process.argv.slice(2);

if (args.includes('-h') || args.includes('--help')) {
  console.log(`
Folio (folio-tex v${pkg.version}) — Agent-Native Local LaTeX Studio

Usage:
  folio [directory] [options]

Options:
  -d, --dir <path>    LaTeX project directory to open (defaults to ./workspace or [directory])
  -p, --port <port>   Port to serve on (default: 3456)
  -o, --open          Automatically open Folio in your default browser
  --doctor            Check Node.js, LaTeX engines, dictionary, and detected AI subscriptions
  --json              Output --doctor diagnostics as machine-readable JSON (great for agents)
  -v, --version       Show version number
  -h, --help          Show this help message

Examples:
  folio                        Start with default workspace at http://localhost:3456
  folio ./my-paper --open      Open ./my-paper and launch browser automatically
  folio --doctor --json        Run environment diagnostics as JSON
`);
  process.exit(0);
}

if (args.includes('-v') || args.includes('--version')) {
  console.log(pkg.version);
  process.exit(0);
}

if (args.includes('--doctor')) {
  const engines = detectEngines();
  const providers = await detectProviders();
  const distBuilt = fs.existsSync(path.join(ROOT_DIR, 'dist', 'index.html'));
  const dictFound = ['/usr/share/dict/words', '/usr/share/dict/american-english'].find((p) =>
    fs.existsSync(p)
  );

  const report = {
    version: pkg.version,
    node: process.version,
    distBuilt,
    latexEngines: engines.map((e) => ({ id: e.id, path: e.path })),
    spellcheckDictionary: dictFound || 'built-in-academic-only',
    liveAiProviders: providers
      .filter((p) => p.available && (p.kind === 'subscription-cli' || p.kind === 'local'))
      .map((p) => ({ id: p.id, name: p.name, defaultModel: p.defaultModel })),
    ok: distBuilt && engines.length > 0,
  };

  if (args.includes('--json')) {
    console.log(JSON.stringify(report, null, 2));
  } else {
    console.log(`\nFolio v${report.version} Environment Doctor\n`);
    console.log(`  Node.js:          ${report.node}`);
    console.log(`  Frontend build:   ${report.distBuilt ? 'OK (dist/ built)' : 'MISSING (run: npm run build)'}`);
    console.log(
      `  LaTeX engines:    ${
        report.latexEngines.length > 0
          ? report.latexEngines.map((e) => `${e.id} (${e.path})`).join(', ')
          : 'NONE FOUND (install tectonic: brew install tectonic)'
      }`
    );
    console.log(`  Spellcheck dict:  ${report.spellcheckDictionary}`);
    console.log(
      `  Live AI detected: ${
        report.liveAiProviders.length > 0
          ? report.liveAiProviders.map((p) => p.name).join(', ')
          : 'Web UI Subscription Bridges ready'
      }\n`
    );
  }
  process.exit(report.ok ? 0 : 1);
}

let dir = null;
let port = process.env.PORT || 3456;
let open = false;

for (let i = 0; i < args.length; i++) {
  const a = args[i];
  if (a === '-d' || a === '--dir') {
    dir = args[++i];
  } else if (a === '-p' || a === '--port') {
    port = args[++i];
  } else if (a === '-o' || a === '--open') {
    open = true;
  } else if (!a.startsWith('-') && !dir) {
    dir = a;
  }
}

startServer({ dir, port, open });
