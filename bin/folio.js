#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startServer } from '../server/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const pkg = JSON.parse(fs.readFileSync(path.resolve(__dirname, '..', 'package.json'), 'utf8'));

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
  -v, --version       Show version number
  -h, --help          Show this help message

Examples:
  folio                        Start with default workspace at http://localhost:3456
  folio ./my-paper --open      Open ./my-paper and launch browser automatically
  folio -d ~/thesis -p 4000    Serve ~/thesis on port 4000
`);
  process.exit(0);
}

if (args.includes('-v') || args.includes('--version')) {
  console.log(pkg.version);
  process.exit(0);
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
