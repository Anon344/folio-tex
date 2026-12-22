import express from 'express';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { exec } from 'node:child_process';
import { WebSocketServer } from 'ws';
import chokidar from 'chokidar';
import multer from 'multer';

import { LatexCompiler } from './compiler.js';
import { forwardSearch, inverseSearch } from './synctex.js';
import { TEMPLATES } from './templates.js';
import { listSkills, saveWorkspaceSkill } from './skills.js';
import { checkLatexSpelling, addWordToWorkspaceDictionary } from './spellcheck.js';
import { extractProjectArchive, isArchiveFilename } from './archive.js';
import { gatherWebContext } from './websearch.js';
import {
  detectProviders,
  loadAgentConfig,
  saveAgentConfig,
  getSanitizedConfig,
  buildSubscriptionPackage,
  streamAgentResponse,
} from './agent.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');
const BUILD_ROOT = path.join(ROOT_DIR, '.build-cache');

const IGNORED_NAMES = new Set([
  '.git',
  'node_modules',
  '.DS_Store',
  '.local-overleaf-build',
  '.build-cache',
  '.folio',
]);

const TEXT_EXTENSIONS = new Set([
  '.tex',
  '.bib',
  '.sty',
  '.cls',
  '.bst',
  '.txt',
  '.md',
  '.json',
  '.csv',
  '.tikz',
  '.pgf',
  '.cfg',
  '.def',
  '.ltx',
]);

function isTextFile(relPath) {
  const ext = path.extname(relPath).toLowerCase();
  return TEXT_EXTENSIONS.has(ext) || ext === '';
}

function safeResolve(baseDir, relPath) {
  if (!relPath || typeof relPath !== 'string') {
    throw new Error('Invalid file path');
  }
  const cleaned = relPath.replace(/^\/+/, '');
  const resolved = path.resolve(baseDir, cleaned);
  const rel = path.relative(baseDir, resolved);
  if (rel.startsWith('..') || path.isAbsolute(rel)) {
    throw new Error('Path escapes workspace directory');
  }
  return resolved;
}

function buildFileTree(dir, relBase = '') {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const result = [];

  for (const entry of entries) {
    if (IGNORED_NAMES.has(entry.name) || entry.name.startsWith('._')) continue;
    const rel = relBase ? `${relBase}/${entry.name}` : entry.name;
    const full = path.join(dir, entry.name);

    if (entry.isDirectory()) {
      result.push({
        name: entry.name,
        path: rel,
        type: 'directory',
        children: buildFileTree(full, rel),
      });
    } else if (entry.isFile()) {
      const stat = fs.statSync(full);
      result.push({
        name: entry.name,
        path: rel,
        type: 'file',
        size: stat.size,
        mtimeMs: stat.mtimeMs,
        isText: isTextFile(rel),
      });
    }
  }

  result.sort((a, b) => {
    if (a.type !== b.type) return a.type === 'directory' ? -1 : 1;
    return a.name.localeCompare(b.name);
  });
  return result;
}

function flattenFiles(tree, out = []) {
  for (const node of tree) {
    if (node.type === 'file') out.push(node);
    else if (node.children) flattenFiles(node.children, out);
  }
  return out;
}

function pickMainTexFile(dir) {
  const tree = buildFileTree(dir);
  const files = flattenFiles(tree).filter((f) => f.path.toLowerCase().endsWith('.tex'));
  if (files.length === 0) return null;

  const exactMain = files.find((f) => f.path.toLowerCase() === 'main.tex');
  if (exactMain) return exactMain.path;

  for (const f of files) {
    try {
      const content = fs.readFileSync(path.join(dir, f.path), 'utf8');
      if (content.includes('\\documentclass')) return f.path;
    } catch {
      // ignore
    }
  }
  return files[0].path;
}

function collectBibKeys(dir) {
  const keys = new Set();
  const tree = buildFileTree(dir);
  const files = flattenFiles(tree).filter(
    (f) => f.path.toLowerCase().endsWith('.bib') || f.path.toLowerCase().endsWith('.tex')
  );
  const re = /@[a-zA-Z]+\s*\{\s*([^,\s]+)\s*,/g;
  for (const f of files) {
    try {
      const raw = fs.readFileSync(path.join(dir, f.path), 'utf8');
      let m;
      while ((m = re.exec(raw)) !== null) {
        if (m[1]) keys.add(m[1].trim());
      }
    } catch {
      // ignore
    }
  }
  return Array.from(keys);
}

function countLatexWords(text) {
  if (!text) return 0;
  const bodyMatch = text.match(/\\begin\{document\}([\s\S]*?)\\end\{document\}/);
  const body = bodyMatch ? bodyMatch[1] : text;
  const cleaned = body
    .replace(/(^|[^\\])%.*$/gm, '$1 ')
    .replace(/\\[a-zA-Z@]+\*?(?:\[[^\]]*\])?/g, ' ')
    .replace(/[{}[\]$_^~&]/g, ' ')
    .trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter((w) => /[a-zA-Z0-9]/.test(w)).length;
}

function getBuildDirForWorkspace(wsDir) {
  const slug = wsDir.replace(/[^a-zA-Z0-9_-]/g, '_').slice(-60);
  return path.join(BUILD_ROOT, slug || 'default');
}

function ensureStarterWorkspace(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const existing = buildFileTree(dir);
  if (existing.length === 0) {
    const starter = TEMPLATES.find((t) => t.id === 'article') || TEMPLATES[0];
    fs.writeFileSync(path.join(dir, 'main.tex'), starter.content, 'utf8');
  }
}

export function startServer(options = {}) {
  const PORT = Number(options.port || process.env.PORT || 3456);
  let workspaceDir = path.resolve(
    options.dir || process.env.WORKSPACE_DIR || path.join(ROOT_DIR, 'workspace')
  );

  const compiler = new LatexCompiler();
  let mainFile = null;
  let activeEngine = compiler.getDefaultEngine();
  let fastDraftMode = false;
  let lastCompileResult = null;
  let pdfVersion = 0;
  let watcher = null;
  const recentlySavedByApp = new Map();

  ensureStarterWorkspace(workspaceDir);
  mainFile = pickMainTexFile(workspaceDir) || 'main.tex';

  const app = express();
  app.use(express.json({ limit: '20mb' }));

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  function broadcast(payload) {
    const msg = JSON.stringify(payload);
    for (const client of wss.clients) {
      if (client.readyState === 1) {
        client.send(msg);
      }
    }
  }

  function serializeCompileResult(result) {
    if (!result) return null;
    return {
      seq: result.seq,
      success: result.success,
      durationMs: result.durationMs,
      hasPdf: Boolean(result.pdfPath),
      hasSynctex: Boolean(result.synctexPath),
      pdfVersion,
      diagnostics: result.diagnostics,
      rawLog: result.rawLog,
      compiledAt: result.compiledAt,
      mainFile: result.mainFile,
      engine: result.engine,
      fastDraft: Boolean(result.fastDraft),
      cached: Boolean(result.cached),
    };
  }

  function triggerCompile({ overrideMainFile, overrideEngine, overrideFastDraft, force = false } = {}) {
    if (overrideMainFile) mainFile = overrideMainFile;
    if (overrideEngine) activeEngine = overrideEngine;
    if (typeof overrideFastDraft === 'boolean') fastDraftMode = overrideFastDraft;
    if (!mainFile) return;

    const absMain = path.resolve(workspaceDir, mainFile);
    if (!fs.existsSync(absMain)) return;

    const buildDir = getBuildDirForWorkspace(workspaceDir);

    compiler.scheduleCompile(
      {
        workspaceDir,
        mainFile,
        engineId: activeEngine,
        buildDir,
        fastDraft: fastDraftMode,
        force,
      },
      {
        onStart: (info) => {
          broadcast({ type: 'compile:start', ...info });
        },
        onDone: (result) => {
          lastCompileResult = result;
          if (result.pdfPath && !result.cached) {
            pdfVersion += 1;
          }
          broadcast({
            type: 'compile:done',
            result: serializeCompileResult(result),
          });
        },
      }
    );
  }

  let externalCompileTimer = null;

  function startWatcher(dir) {
    if (watcher) {
      watcher.close().catch(() => {});
    }

    watcher = chokidar.watch(dir, {
      ignored: (filePath) => {
        const base = path.basename(filePath);
        return IGNORED_NAMES.has(base) || base.startsWith('._');
      },
      ignoreInitial: true,
      persistent: true,
      awaitWriteFinish: { stabilityThreshold: 100, pollInterval: 35 },
    });

    const handleChange = (event, changedPath) => {
      const rel = path.relative(workspaceDir, changedPath).split(path.sep).join('/');
      if (!rel || rel.startsWith('..')) return;

      const savedAt = recentlySavedByApp.get(path.resolve(changedPath)) || 0;
      const isInternalSave = Date.now() - savedAt < 1100;

      if (event === 'add' || event === 'unlink' || event === 'addDir' || event === 'unlinkDir') {
        broadcast({
          type: 'files:changed',
          files: buildFileTree(workspaceDir),
          bibKeys: collectBibKeys(workspaceDir),
        });
      }

      if (event === 'change' && !isInternalSave) {
        if (isTextFile(rel)) {
          try {
            const content = fs.readFileSync(changedPath, 'utf8');
            broadcast({
              type: 'file:external-update',
              path: rel,
              content,
              wordCount: countLatexWords(content),
              bibKeys: collectBibKeys(workspaceDir),
            });
          } catch {
            // ignore
          }
        }
        clearTimeout(externalCompileTimer);
        externalCompileTimer = setTimeout(() => {
          triggerCompile();
        }, 250);
      }
    };

    watcher
      .on('add', (p) => handleChange('add', p))
      .on('change', (p) => handleChange('change', p))
      .on('unlink', (p) => handleChange('unlink', p))
      .on('addDir', (p) => handleChange('addDir', p))
      .on('unlinkDir', (p) => handleChange('unlinkDir', p));
  }

  startWatcher(workspaceDir);

  wss.on('connection', (ws) => {
    ws.send(
      JSON.stringify({
        type: 'connected',
        workspaceDir,
        mainFile,
        engine: activeEngine,
        fastDraft: fastDraftMode,
        pdfVersion,
      })
    );

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString('utf8'));
        if (msg.type === 'save' && typeof msg.path === 'string' && typeof msg.content === 'string') {
          const abs = safeResolve(workspaceDir, msg.path);
          recentlySavedByApp.set(abs, Date.now());
          fs.mkdirSync(path.dirname(abs), { recursive: true });
          fs.writeFileSync(abs, msg.content, 'utf8');
          ws.send(
            JSON.stringify({
              type: 'saved',
              path: msg.path,
              wordCount: countLatexWords(msg.content),
            })
          );
          if (msg.compile) {
            triggerCompile({
              overrideFastDraft: typeof msg.fastDraft === 'boolean' ? msg.fastDraft : undefined,
              force: Boolean(msg.force),
            });
          }
        } else if (msg.type === 'compile') {
          triggerCompile({
            overrideMainFile: msg.mainFile,
            overrideEngine: msg.engine,
            overrideFastDraft: typeof msg.fastDraft === 'boolean' ? msg.fastDraft : undefined,
            force: Boolean(msg.force),
          });
        }
      } catch (err) {
        ws.send(JSON.stringify({ type: 'error', message: err.message }));
      }
    });
  });

  // ================= WORKSPACE & FILE API =================

  app.get('/api/state', (_req, res) => {
    const files = buildFileTree(workspaceDir);
    if (mainFile && !fs.existsSync(path.resolve(workspaceDir, mainFile))) {
      mainFile = pickMainTexFile(workspaceDir);
    }
    res.json({
      workspaceDir,
      homeDir: os.homedir(),
      files,
      bibKeys: collectBibKeys(workspaceDir),
      mainFile,
      engine: activeEngine,
      fastDraft: fastDraftMode,
      availableEngines: compiler.getAvailableEngines(),
      isCompiling: compiler.isCompiling,
      pdfVersion,
      lastCompile: serializeCompileResult(lastCompileResult),
    });
  });

  app.get('/api/file', (req, res) => {
    try {
      const rel = String(req.query.path || '');
      const abs = safeResolve(workspaceDir, rel);
      if (!fs.existsSync(abs)) {
        return res.status(404).json({ error: 'File not found' });
      }
      if (!isTextFile(rel)) {
        return res.json({
          path: rel,
          isText: false,
          content: null,
          url: `/api/raw?path=${encodeURIComponent(rel)}`,
        });
      }
      const content = fs.readFileSync(abs, 'utf8');
      res.json({
        path: rel,
        isText: true,
        content,
        wordCount: countLatexWords(content),
      });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.get('/api/raw', (req, res) => {
    try {
      const rel = String(req.query.path || '');
      const abs = safeResolve(workspaceDir, rel);
      if (!fs.existsSync(abs)) return res.status(404).end();
      res.sendFile(abs, { dotfiles: 'allow' });
    } catch {
      res.status(400).end();
    }
  });

  app.put('/api/file', (req, res) => {
    try {
      const { path: rel, content, compile = false, fastDraft, force = false } = req.body || {};
      const abs = safeResolve(workspaceDir, rel);
      recentlySavedByApp.set(abs, Date.now());
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, String(content ?? ''), 'utf8');
      if (compile) {
        triggerCompile({
          overrideFastDraft: typeof fastDraft === 'boolean' ? fastDraft : undefined,
          force,
        });
      }
      res.json({ ok: true, wordCount: countLatexWords(content) });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/file/create', (req, res) => {
    try {
      const { path: rel, type = 'file', content = '' } = req.body || {};
      const abs = safeResolve(workspaceDir, rel);
      if (fs.existsSync(abs)) {
        return res.status(409).json({ error: 'File or folder already exists' });
      }
      if (type === 'directory') {
        fs.mkdirSync(abs, { recursive: true });
      } else {
        fs.mkdirSync(path.dirname(abs), { recursive: true });
        recentlySavedByApp.set(abs, Date.now());
        fs.writeFileSync(abs, content, 'utf8');
        if (!mainFile && rel.toLowerCase().endsWith('.tex')) {
          mainFile = rel;
        }
      }
      const files = buildFileTree(workspaceDir);
      broadcast({ type: 'files:changed', files, bibKeys: collectBibKeys(workspaceDir) });
      res.json({ ok: true, files, mainFile });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/file/rename', (req, res) => {
    try {
      const { oldPath, newPath } = req.body || {};
      const absOld = safeResolve(workspaceDir, oldPath);
      const absNew = safeResolve(workspaceDir, newPath);
      if (!fs.existsSync(absOld)) return res.status(404).json({ error: 'Source not found' });
      if (fs.existsSync(absNew)) return res.status(409).json({ error: 'Destination already exists' });

      fs.mkdirSync(path.dirname(absNew), { recursive: true });
      fs.renameSync(absOld, absNew);
      if (mainFile === oldPath) mainFile = newPath;

      const files = buildFileTree(workspaceDir);
      broadcast({ type: 'files:changed', files, bibKeys: collectBibKeys(workspaceDir) });
      res.json({ ok: true, files, mainFile });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.delete('/api/file', (req, res) => {
    try {
      const rel = String(req.query.path || '');
      const abs = safeResolve(workspaceDir, rel);
      if (!fs.existsSync(abs)) return res.status(404).json({ error: 'Not found' });
      fs.rmSync(abs, { recursive: true, force: true });
      if (mainFile === rel) {
        mainFile = pickMainTexFile(workspaceDir);
      }
      const files = buildFileTree(workspaceDir);
      broadcast({ type: 'files:changed', files, bibKeys: collectBibKeys(workspaceDir) });
      res.json({ ok: true, files, mainFile });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 100 * 1024 * 1024 } });

  app.post('/api/file/upload', upload.array('files', 20), (req, res) => {
    try {
      const targetFolder = String(req.body?.folder || '').trim();
      const extractArchives = req.body?.extractArchives !== 'false';
      const uploadedPaths = [];
      let extractedCount = 0;

      for (const file of req.files || []) {
        if (extractArchives && isArchiveFilename(file.originalname)) {
          const destDir = targetFolder ? safeResolve(workspaceDir, targetFolder) : workspaceDir;
          const extracted = extractProjectArchive(file.buffer, file.originalname, destDir);
          extractedCount += extracted.length;
          for (const rel of extracted) {
            const p = targetFolder ? `${targetFolder}/${rel}` : rel;
            uploadedPaths.push(p);
            recentlySavedByApp.set(path.resolve(workspaceDir, p), Date.now());
          }
        } else {
          const rel = targetFolder ? `${targetFolder}/${file.originalname}` : file.originalname;
          const abs = safeResolve(workspaceDir, rel);
          fs.mkdirSync(path.dirname(abs), { recursive: true });
          recentlySavedByApp.set(abs, Date.now());
          fs.writeFileSync(abs, file.buffer);
          uploadedPaths.push(rel);
        }
      }

      if (extractedCount > 0) {
        const picked = pickMainTexFile(workspaceDir);
        if (picked) mainFile = picked;
        compiler.resetCache();
        triggerCompile({ overrideMainFile: mainFile, force: true });
      }

      const files = buildFileTree(workspaceDir);
      const bibKeys = collectBibKeys(workspaceDir);
      broadcast({ type: 'files:changed', files, bibKeys });
      res.json({ ok: true, uploaded: uploadedPaths, extractedCount, files, mainFile });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/project/import-archive', upload.single('archive'), (req, res) => {
    try {
      const file = req.file;
      if (!file) return res.status(400).json({ error: 'No archive file provided.' });
      if (!isArchiveFilename(file.originalname)) {
        return res.status(400).json({ error: 'Supported formats: .zip, .tar, .tar.gz, .tgz' });
      }

      const mode = String(req.body?.mode || 'new-folder'); // 'new-folder' | 'current'
      let targetDir = workspaceDir;

      if (mode === 'new-folder') {
        const rawStem = file.originalname.replace(/\.(tar\.gz|tgz|tar|zip)$/i, '');
        const safeName =
          rawStem.replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'imported-project';
        const baseParent = path.join(ROOT_DIR, 'projects');
        fs.mkdirSync(baseParent, { recursive: true });
        let candidate = path.join(baseParent, safeName);
        if (fs.existsSync(candidate)) {
          candidate = path.join(baseParent, `${safeName}-${Date.now().toString().slice(-4)}`);
        }
        targetDir = candidate;
      }

      const extracted = extractProjectArchive(file.buffer, file.originalname, targetDir);

      if (mode === 'new-folder') {
        workspaceDir = targetDir;
        startWatcher(workspaceDir);
      }

      mainFile = pickMainTexFile(workspaceDir) || mainFile || 'main.tex';
      lastCompileResult = null;
      compiler.resetCache();

      const files = buildFileTree(workspaceDir);
      const bibKeys = collectBibKeys(workspaceDir);
      broadcast({ type: 'workspace:changed', workspaceDir, files, bibKeys, mainFile });
      triggerCompile({ overrideMainFile: mainFile, force: true });

      res.json({
        ok: true,
        workspaceDir,
        extractedCount: extracted.length,
        files,
        bibKeys,
        mainFile,
      });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // ================= COMPILE, PDF & SYNCTEX API =================

  app.post('/api/compile', (req, res) => {
    const { mainFile: mf, engine, fastDraft, force = true } = req.body || {};
    if (mf) {
      try {
        safeResolve(workspaceDir, mf);
        mainFile = mf;
      } catch (err) {
        return res.status(400).json({ error: err.message });
      }
    }
    if (engine) activeEngine = engine;
    if (typeof fastDraft === 'boolean') fastDraftMode = fastDraft;

    triggerCompile({
      overrideMainFile: mainFile,
      overrideEngine: activeEngine,
      overrideFastDraft: fastDraftMode,
      force,
    });
    res.json({ ok: true, mainFile, engine: activeEngine, fastDraft: fastDraftMode });
  });

  app.get('/api/pdf', (_req, res) => {
    const pdfPath = lastCompileResult?.pdfPath;
    if (!pdfPath || !fs.existsSync(pdfPath)) {
      return res.status(404).json({ error: 'No compiled PDF yet' });
    }
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Cache-Control', 'no-store');
    res.sendFile(pdfPath, { dotfiles: 'allow' });
  });

  app.get('/api/pdf/download', (_req, res) => {
    const pdfPath = lastCompileResult?.pdfPath;
    if (!pdfPath || !fs.existsSync(pdfPath)) {
      return res.status(404).json({ error: 'No compiled PDF yet' });
    }
    const stem = mainFile ? path.basename(mainFile, path.extname(mainFile)) : 'document';
    res.download(pdfPath, `${stem}.pdf`, { dotfiles: 'allow' });
  });

  app.get('/api/synctex/forward', (req, res) => {
    const file = String(req.query.file || mainFile || '');
    const line = Number(req.query.line || 1);
    const synctexPath = lastCompileResult?.synctexPath;
    if (!synctexPath) return res.json({ match: null });
    try {
      const match = forwardSearch(synctexPath, workspaceDir, file, line);
      res.json({ match });
    } catch {
      res.json({ match: null });
    }
  });

  app.get('/api/synctex/inverse', (req, res) => {
    const page = Number(req.query.page || 1);
    const x = Number(req.query.x || 0);
    const y = Number(req.query.y || 0);
    const synctexPath = lastCompileResult?.synctexPath;
    if (!synctexPath) return res.json({ match: null });
    try {
      const match = inverseSearch(synctexPath, workspaceDir, page, x, y);
      res.json({ match });
    } catch {
      res.json({ match: null });
    }
  });

  // ================= NATIVE LATEX-AWARE SPELLCHECK API =================

  app.post('/api/spellcheck', (req, res) => {
    try {
      const { content = '' } = req.body || {};
      const issues = checkLatexSpelling(String(content), workspaceDir);
      res.json({ issues });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/spellcheck/ignore', (req, res) => {
    try {
      const { word } = req.body || {};
      const dictionary = addWordToWorkspaceDictionary(workspaceDir, word);
      res.json({ ok: true, dictionary });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // ================= WRITING SKILLS & TEMPLATES API =================

  app.get('/api/skills', (_req, res) => {
    res.json({ skills: listSkills(workspaceDir) });
  });

  app.post('/api/skills', (req, res) => {
    try {
      const skill = saveWorkspaceSkill(workspaceDir, req.body || {});
      res.json({ ok: true, skill, skills: listSkills(workspaceDir) });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.get('/api/templates', (_req, res) => {
    res.json({
      templates: TEMPLATES.map(({ id, name, category, description }) => ({
        id,
        name,
        category,
        description,
      })),
    });
  });

  app.post('/api/templates/apply', (req, res) => {
    try {
      const { templateId, filePath = mainFile || 'main.tex' } = req.body || {};
      const tpl = TEMPLATES.find((t) => t.id === templateId);
      if (!tpl) return res.status(404).json({ error: 'Template not found' });
      const abs = safeResolve(workspaceDir, filePath);
      recentlySavedByApp.set(abs, Date.now());
      fs.mkdirSync(path.dirname(abs), { recursive: true });
      fs.writeFileSync(abs, tpl.content, 'utf8');
      if (filePath.toLowerCase().endsWith('.tex')) {
        mainFile = filePath;
      }
      compiler.resetCache();
      const files = buildFileTree(workspaceDir);
      broadcast({ type: 'files:changed', files, bibKeys: collectBibKeys(workspaceDir) });
      triggerCompile({ overrideMainFile: mainFile, force: true });
      res.json({
        ok: true,
        path: filePath,
        content: tpl.content,
        wordCount: countLatexWords(tpl.content),
        files,
        mainFile,
      });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // ================= AI AGENT & SUBSCRIPTION BRIDGE API =================

  app.get('/api/agent/config', async (_req, res) => {
    const providers = await detectProviders();
    const config = getSanitizedConfig(loadAgentConfig());
    res.json({ providers, config });
  });

  app.post('/api/agent/config', async (req, res) => {
    try {
      const config = saveAgentConfig(req.body || {});
      const providers = await detectProviders();
      res.json({ ok: true, config, providers });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.get('/api/agent/context', (_req, res) => {
    res.json({
      workspaceDir,
      mainFile,
      files: buildFileTree(workspaceDir),
      bibKeys: collectBibKeys(workspaceDir),
      diagnostics: lastCompileResult?.diagnostics || [],
      skills: listSkills(workspaceDir).map(({ id, name, category, summary }) => ({
        id,
        name,
        category,
        summary,
      })),
    });
  });

  app.get('/api/web/search', async (req, res) => {
    try {
      const q = String(req.query.q || '').trim();
      if (!q) return res.json({ sources: [] });
      const result = await gatherWebContext(q);
      res.json({ sources: result.sources });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/agent/package', async (req, res) => {
    try {
      const {
        provider,
        prompt = '',
        filePath = mainFile,
        content = '',
        selection = null,
        skillIds = [],
        webSearch = true,
      } = req.body || {};

      const allSkills = listSkills(workspaceDir);
      const activeSkills = allSkills.filter((s) => skillIds.includes(s.id));
      const web = webSearch ? await gatherWebContext(prompt) : { sources: [], contextMarkdown: '' };
      const packaged = buildSubscriptionPackage({
        provider: provider || loadAgentConfig().provider,
        prompt,
        workspaceDir,
        filePath,
        content,
        selection,
        diagnostics: lastCompileResult?.diagnostics || [],
        bibKeys: collectBibKeys(workspaceDir),
        webContext: web.contextMarkdown,
        activeSkills,
      });
      res.json({ ok: true, packaged, sources: web.sources });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/agent/stream', async (req, res) => {
    const {
      prompt = '',
      history = [],
      filePath = mainFile,
      content = '',
      selection = null,
      skillIds = [],
      provider,
      model,
      webSearch = true,
    } = req.body || {};

    res.setHeader('Content-Type', 'application/x-ndjson; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const ac = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) ac.abort();
    });

    const writeEvent = (obj) => {
      if (!res.writableEnded) {
        res.write(JSON.stringify(obj) + '\n');
      }
    };

    // Keep long-running reasoning/search streams alive across HTTP idle timers
    const heartbeat = setInterval(() => writeEvent({ type: 'ping' }), 8000);

    try {
      const allSkills = listSkills(workspaceDir);
      const activeSkills = allSkills.filter((s) => skillIds.includes(s.id));

      let webContext = '';
      if (webSearch) {
        writeEvent({ type: 'status', phase: 'searching', detail: 'Searching web & arXiv / OpenAlex…' });
        const web = await gatherWebContext(prompt);
        webContext = web.contextMarkdown;
        if (web.sources.length > 0) {
          writeEvent({ type: 'sources', sources: web.sources });
        }
      }
      writeEvent({ type: 'status', phase: 'thinking', detail: '' });

      await streamAgentResponse({
        prompt,
        history,
        workspaceDir,
        filePath,
        content,
        selection,
        diagnostics: lastCompileResult?.diagnostics || [],
        bibKeys: collectBibKeys(workspaceDir),
        webContext,
        webSearch,
        activeSkills,
        overrideProvider: provider,
        overrideModel: model,
        signal: ac.signal,
        onStatus: (detail) => writeEvent({ type: 'status', phase: 'thinking', detail }),
        onDelta: (text) => writeEvent({ type: 'delta', text }),
      });

      writeEvent({ type: 'done' });
    } catch (err) {
      writeEvent({ type: 'error', message: err instanceof Error ? err.message : String(err) });
    } finally {
      clearInterval(heartbeat);
      if (!res.writableEnded) res.end();
    }
  });

  // ================= LOCAL FOLDER BROWSER API =================

  app.get('/api/workspace/browse', (req, res) => {
    try {
      const requested = String(req.query.dir || workspaceDir || os.homedir());
      const resolved = path.resolve(requested.replace(/^~(?=$|\/)/, os.homedir()));
      if (!fs.existsSync(resolved) || !fs.statSync(resolved).isDirectory()) {
        return res.status(404).json({ error: 'Directory does not exist' });
      }
      const entries = fs.readdirSync(resolved, { withFileTypes: true });
      const dirs = [];
      let texCount = 0;
      for (const e of entries) {
        if (e.name.startsWith('.')) continue;
        if (e.isDirectory()) {
          dirs.push({ name: e.name, path: path.join(resolved, e.name) });
        } else if (e.isFile() && e.name.toLowerCase().endsWith('.tex')) {
          texCount++;
        }
      }
      dirs.sort((a, b) => a.name.localeCompare(b.name));
      res.json({
        current: resolved,
        parent: path.dirname(resolved) !== resolved ? path.dirname(resolved) : null,
        dirs,
        texCount,
      });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  app.post('/api/workspace/open', (req, res) => {
    try {
      const { dir, createIfMissing = false } = req.body || {};
      if (!dir) return res.status(400).json({ error: 'Missing directory path' });
      const resolved = path.resolve(String(dir).replace(/^~(?=$|\/)/, os.homedir()));
      if (!fs.existsSync(resolved)) {
        if (createIfMissing) {
          fs.mkdirSync(resolved, { recursive: true });
        } else {
          return res.status(404).json({ error: 'Directory not found' });
        }
      }
      if (!fs.statSync(resolved).isDirectory()) {
        return res.status(400).json({ error: 'Path is not a directory' });
      }

      workspaceDir = resolved;
      ensureStarterWorkspace(workspaceDir);
      mainFile = pickMainTexFile(workspaceDir) || 'main.tex';
      lastCompileResult = null;
      compiler.resetCache();
      startWatcher(workspaceDir);

      const files = buildFileTree(workspaceDir);
      const bibKeys = collectBibKeys(workspaceDir);
      broadcast({ type: 'workspace:changed', workspaceDir, files, bibKeys, mainFile });
      triggerCompile({ overrideMainFile: mainFile, force: true });

      res.json({ ok: true, workspaceDir, files, bibKeys, mainFile });
    } catch (err) {
      res.status(400).json({ error: err.message });
    }
  });

  // Ensure all /api/* errors (including PayloadTooLargeError) return JSON instead of HTML
  app.use('/api', (err, _req, res, _next) => {
    const status = Number(err?.status || err?.statusCode || 500);
    const message = err?.message || 'Internal server error';
    if (!res.headersSent) {
      res.status(status).json({ error: message });
    }
  });

  // Serve built frontend (allow dotfile parent dirs like ~/.gemini)
  if (fs.existsSync(DIST_DIR)) {
    app.use(express.static(DIST_DIR, { dotfiles: 'allow' }));
    app.get('/{*splat}', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/ws')) return next();
      res.sendFile(path.join(DIST_DIR, 'index.html'), { dotfiles: 'allow' });
    });
  }

  server.listen(PORT, '127.0.0.1', () => {
    const url = `http://localhost:${PORT}`;
    console.log(`\n  Folio (folio-tex) running at ${url}`);
    console.log(`  Workspace: ${workspaceDir}`);
    console.log(`  Main file: ${mainFile}`);
    console.log(`  Engine:    ${activeEngine}\n`);
    triggerCompile({ force: true });

    if (options.open) {
      const cmd =
        process.platform === 'darwin'
          ? `open "${url}"`
          : process.platform === 'win32'
            ? `start "" "${url}"`
            : `xdg-open "${url}"`;
      exec(cmd);
    }
  });

  return server;
}

// Direct CLI execution (`node server/index.js`)
if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const getArg = (flag, fallback) => {
    const idx = process.argv.indexOf(flag);
    return idx !== -1 && process.argv[idx + 1] ? process.argv[idx + 1] : fallback;
  };
  startServer({
    dir: getArg('--dir', process.env.WORKSPACE_DIR),
    port: getArg('--port', process.env.PORT || 3456),
    open: process.argv.includes('--open'),
  });
}
