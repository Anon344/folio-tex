import { spawn, execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const EXTRA_PATH = [
  '/opt/homebrew/bin',
  '/usr/local/bin',
  '/Library/TeX/texbin',
  process.env.PATH || '',
].join(':');

function findExecutable(name) {
  try {
    const out = execFileSync('/usr/bin/which', [name], {
      env: { ...process.env, PATH: EXTRA_PATH },
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    return out || null;
  } catch {
    return null;
  }
}

export function detectEngines() {
  const candidates = [
    { id: 'tectonic', label: 'Tectonic (Auto packages, fast)' },
    { id: 'pdflatex', label: 'pdfLaTeX' },
    { id: 'xelatex', label: 'XeLaTeX' },
    { id: 'lualatex', label: 'LuaLaTeX' },
  ];

  const found = [];
  for (const c of candidates) {
    const bin = findExecutable(c.id);
    if (bin) {
      found.push({ ...c, path: bin });
    }
  }
  return found;
}

/**
 * Parse Tectonic / TeX log & stderr output into structured diagnostics.
 * Classifies Overfull/Underfull box notices as category: 'typesetting'
 * so real errors & package warnings stand out clearly.
 */
export function parseDiagnostics(combinedOutput, defaultFile) {
  const diagnostics = [];
  const seen = new Set();
  const lines = combinedOutput.split(/\r?\n/);

  const add = (diag) => {
    const key = `${diag.severity}:${diag.category}:${diag.file}:${diag.line}:${diag.message}`;
    if (!seen.has(key)) {
      seen.add(key);
      diagnostics.push(diag);
    }
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // 1. Tectonic concise format: "error: main.tex:12: Undefined control sequence"
    const tecErr = line.match(/^(error|warning):\s+([^:\s]+\.(?:tex|sty|cls|bib|bbl)):(\d+):\s*(.+)$/i);
    if (tecErr) {
      const sev = tecErr[1].toLowerCase() === 'warning' ? 'warning' : 'error';
      const msg = tecErr[4].trim();
      const isBox = /(?:Overfull|Underfull)\s+\\[hv]box/i.test(msg);
      add({
        severity: sev,
        category: sev === 'error' ? 'error' : isBox ? 'typesetting' : 'warning',
        file: tecErr[2],
        line: Number(tecErr[3]),
        message: msg,
        context: isBox ? 'Typesetting' : '',
      });
      continue;
    }

    // 2. Classic TeX "! Error message" followed within a few lines by "l.42 ..."
    if (line.startsWith('! ')) {
      const msg = line.slice(2).trim();
      let errLine = null;
      let context = '';
      for (let j = i + 1; j < Math.min(i + 8, lines.length); j++) {
        const lm = lines[j].match(/^l\.(\d+)\s*(.*)$/);
        if (lm) {
          errLine = Number(lm[1]);
          context = lm[2].trim();
          break;
        }
      }
      add({
        severity: 'error',
        category: 'error',
        file: defaultFile,
        line: errLine || 1,
        message: msg,
        context,
      });
      continue;
    }

    // 3. LaTeX Warning / Package Warning
    const warnMatch = line.match(/^(LaTeX|Package\s+\S+|Class\s+\S+)\s+Warning:\s*(.+)$/i);
    if (warnMatch) {
      let msg = warnMatch[2].trim();
      if (i + 1 < lines.length && lines[i + 1].startsWith('(')) {
        msg += ' ' + lines[i + 1].trim();
      }
      const lineNumMatch = msg.match(/on input line (\d+)/i);
      add({
        severity: 'warning',
        category: 'warning',
        file: defaultFile,
        line: lineNumMatch ? Number(lineNumMatch[1]) : null,
        message: msg,
        context: warnMatch[1],
      });
      continue;
    }

    // 4. Overfull / Underfull hbox warnings
    const boxMatch = line.match(/^((?:Overfull|Underfull)\s+\\[hv]box\s+.+?)(?:\s+at lines?\s+(\d+)(?:--(\d+))?)?$/);
    if (boxMatch) {
      add({
        severity: 'warning',
        category: 'typesetting',
        file: defaultFile,
        line: boxMatch[2] ? Number(boxMatch[2]) : null,
        message: boxMatch[1].trim(),
        context: 'Typesetting',
      });
      continue;
    }

    // 5. Generic tectonic error without file:line
    const genTecErr = line.match(/^error:\s+(.+)$/i);
    if (
      genTecErr &&
      !genTecErr[1].includes('something bad happened inside') &&
      !genTecErr[1].includes('had an unrecoverable error')
    ) {
      if (diagnostics.filter((d) => d.severity === 'error').length === 0) {
        add({
          severity: 'error',
          category: 'error',
          file: defaultFile,
          line: 1,
          message: genTecErr[1].trim(),
          context: '',
        });
      }
    }
  }

  return diagnostics;
}

const HASH_EXTENSIONS = new Set(['.tex', '.bib', '.sty', '.cls', '.bst', '.tikz', '.pgf', '.ltx']);

function computeWorkspaceHash(dir, mainFile, engineId, fastDraft) {
  const hash = crypto.createHash('sha1');
  hash.update(`${mainFile}|${engineId}|${fastDraft ? 'draft' : 'full'}`);

  const walk = (d, relBase = '') => {
    if (!fs.existsSync(d)) return;
    const entries = fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name));
    for (const e of entries) {
      if (e.name.startsWith('.') || e.name === 'node_modules') continue;
      const full = path.join(d, e.name);
      const rel = relBase ? `${relBase}/${e.name}` : e.name;
      if (e.isDirectory()) {
        walk(full, rel);
      } else if (e.isFile()) {
        const ext = path.extname(e.name).toLowerCase();
        if (HASH_EXTENSIONS.has(ext)) {
          try {
            const stat = fs.statSync(full);
            hash.update(`${rel}:${stat.size}:${stat.mtimeMs}`);
          } catch {
            // ignore
          }
        }
      }
    }
  };

  walk(dir);
  return hash.digest('hex');
}

function fileUsesFilecontents(absMain) {
  try {
    const head = fs.readFileSync(absMain, 'utf8').slice(0, 12000);
    return /\\begin\{filecontents\*?\}/.test(head);
  } catch {
    return false;
  }
}

export class LatexCompiler {
  constructor() {
    this.engines = detectEngines();
    this.isCompiling = false;
    this.pendingRequest = null;
    this.currentProc = null;
    this.currentCancelled = false;
    this.compileSeq = 0;
    this.lastSuccessHash = null;
    this.lastResult = null;
  }

  resetCache() {
    this.lastSuccessHash = null;
    this.lastResult = null;
  }

  getAvailableEngines() {
    return this.engines;
  }

  getDefaultEngine() {
    return this.engines[0]?.id || 'tectonic';
  }

  /**
   * Schedule a compilation.
   * - Deduplicates unchanged builds unless `force: true`.
   * - Immediately cancels any superseded in-flight compile via SIGTERM so edits never queue stale work.
   */
  scheduleCompile(opts, callbacks) {
    const { workspaceDir, mainFile, engineId, fastDraft = false, force = false } = opts;
    const contentHash = computeWorkspaceHash(workspaceDir, mainFile, engineId, fastDraft);

    if (!force && contentHash === this.lastSuccessHash && this.lastResult?.pdfPath && fs.existsSync(this.lastResult.pdfPath)) {
      callbacks?.onDone?.({ ...this.lastResult, cached: true, durationMs: 0 });
      return;
    }

    const req = { opts: { ...opts, contentHash }, callbacks };

    if (this.isCompiling) {
      this.pendingRequest = req;
      // Cancel stale in-flight process so latest edit starts immediately
      if (this.currentProc && !this.currentCancelled) {
        this.currentCancelled = true;
        try {
          this.currentProc.kill('SIGTERM');
        } catch {
          // ignore
        }
      }
      return;
    }

    this._runCompile(req.opts, req.callbacks, { useOfflineCache: true });
  }

  _runCompile(opts, callbacks, runFlags = { useOfflineCache: true }) {
    const { workspaceDir, mainFile, engineId, buildDir, fastDraft = false, contentHash } = opts;
    const seq = ++this.compileSeq;
    this.isCompiling = true;
    this.currentCancelled = false;

    if (runFlags.useOfflineCache) {
      callbacks?.onStart?.({ seq, mainFile, engine: engineId, fastDraft });
    }

    fs.mkdirSync(buildDir, { recursive: true });

    const engine = this.engines.find((e) => e.id === engineId) || this.engines[0];
    if (!engine) {
      this.isCompiling = false;
      callbacks?.onDone?.({
        seq,
        success: false,
        durationMs: 0,
        pdfPath: null,
        synctexPath: null,
        diagnostics: [
          {
            severity: 'error',
            category: 'error',
            file: mainFile,
            line: 1,
            message: 'No LaTeX compiler found on PATH. Install tectonic (`brew install tectonic`) or MacTeX.',
            context: '',
          },
        ],
        rawLog: 'No LaTeX compiler executable found.',
        compiledAt: Date.now(),
        mainFile,
        engine: engineId,
        fastDraft,
      });
      return;
    }

    const absMain = path.resolve(workspaceDir, mainFile);
    const mainDir = path.dirname(absMain);
    const mainBase = path.basename(absMain);
    const stem = path.basename(mainBase, path.extname(mainBase));

    let args = [];
    if (engine.id === 'tectonic') {
      args = ['--synctex', '--keep-logs', '--outdir', buildDir];
      if (runFlags.useOfflineCache) {
        args.push('-C');
      }
      if (fastDraft) {
        // Single pass for ultra-fast typing preview (~0.5s on 7-page papers)
        args.push('-r', '0');
      } else if (fileUsesFilecontents(absMain)) {
        // Prevent 6-pass loop caused by filecontents* rewriting .bib each pass; 2 reruns resolves BibTeX + refs cleanly
        args.push('-r', '2');
      }
      args.push(mainBase);
    } else {
      args = [
        '-interaction=nonstopmode',
        '-file-line-error',
        '-synctex=1',
        `-output-directory=${buildDir}`,
        mainBase,
      ];
    }

    const startTime = Date.now();
    let stdout = '';
    let stderr = '';

    const proc = spawn(engine.path, args, {
      cwd: mainDir,
      env: { ...process.env, PATH: EXTRA_PATH },
    });
    this.currentProc = proc;

    proc.stdout.on('data', (chunk) => {
      stdout += chunk.toString('utf8');
    });
    proc.stderr.on('data', (chunk) => {
      stderr += chunk.toString('utf8');
    });

    const finishOrNext = () => {
      this.currentProc = null;
      this.isCompiling = false;
      if (this.pendingRequest) {
        const next = this.pendingRequest;
        this.pendingRequest = null;
        this._runCompile(next.opts, next.callbacks, { useOfflineCache: true });
      }
    };

    proc.on('close', (code, signal) => {
      const wasCancelled = this.currentCancelled || signal === 'SIGTERM';
      if (wasCancelled) {
        finishOrNext();
        return;
      }

      const combinedRaw = [stderr, stdout].filter(Boolean).join('\n');

      // Seamless fallback: if offline -C failed because a newly added package isn't cached yet, retry online once!
      const needsOnlineBundle =
        engine.id === 'tectonic' &&
        runFlags.useOfflineCache &&
        code !== 0 &&
        /not found|cannot open|failed to open|missing|offline|cached|bundle/i.test(combinedRaw);

      if (needsOnlineBundle) {
        this.currentProc = null;
        this._runCompile(opts, callbacks, { useOfflineCache: false });
        return;
      }

      const durationMs = Date.now() - startTime;
      const pdfPath = path.join(buildDir, `${stem}.pdf`);
      const logPath = path.join(buildDir, `${stem}.log`);
      const synctexPath = path.join(buildDir, `${stem}.synctex.gz`);

      let logFileContent = '';
      try {
        if (fs.existsSync(logPath)) {
          logFileContent = fs.readFileSync(logPath, 'utf8');
        }
      } catch {
        // ignore
      }

      const combined = [stderr, stdout, logFileContent].filter(Boolean).join('\n');
      const diagnostics = parseDiagnostics(combined, mainFile);
      const pdfExists = fs.existsSync(pdfPath);
      const success = code === 0 && pdfExists;

      const result = {
        seq,
        success,
        exitCode: code,
        durationMs,
        pdfPath: pdfExists ? pdfPath : null,
        synctexPath: fs.existsSync(synctexPath) ? synctexPath : null,
        diagnostics,
        rawLog: [stderr.trim(), stdout.trim()].filter(Boolean).join('\n\n') || logFileContent,
        compiledAt: Date.now(),
        mainFile,
        engine: engine.id,
        fastDraft,
        cached: false,
      };

      if (success) {
        this.lastSuccessHash = contentHash;
        this.lastResult = result;
      }

      this.currentProc = null;
      this.isCompiling = false;
      callbacks?.onDone?.(result);

      if (this.pendingRequest) {
        const next = this.pendingRequest;
        this.pendingRequest = null;
        this._runCompile(next.opts, next.callbacks, { useOfflineCache: true });
      }
    });

    proc.on('error', (err) => {
      this.currentProc = null;
      this.isCompiling = false;
      callbacks?.onDone?.({
        seq,
        success: false,
        durationMs: Date.now() - startTime,
        pdfPath: null,
        synctexPath: null,
        diagnostics: [
          {
            severity: 'error',
            category: 'error',
            file: mainFile,
            line: 1,
            message: `Failed to launch ${engine.id}: ${err.message}`,
            context: '',
          },
        ],
        rawLog: err.stack || err.message,
        compiledAt: Date.now(),
        mainFile,
        engine: engine.id,
        fastDraft,
      });

      if (this.pendingRequest) {
        const next = this.pendingRequest;
        this.pendingRequest = null;
        this._runCompile(next.opts, next.callbacks, { useOfflineCache: true });
      }
    });
  }
}
