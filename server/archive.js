import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

export function isArchiveFilename(name) {
  return /\.(zip|tar|tar\.gz|tgz)$/i.test(String(name || ''));
}

function assertSafeEntryPath(entry) {
  const cleaned = entry.replace(/\\/g, '/').trim();
  if (!cleaned) return;
  if (cleaned.startsWith('/') || /^[a-zA-Z]:/.test(cleaned)) {
    throw new Error(`Unsafe absolute path in archive: ${entry}`);
  }
  const parts = cleaned.split('/').filter(Boolean);
  if (parts.includes('..')) {
    throw new Error(`Unsafe parent traversal path in archive: ${entry}`);
  }
}

function listArchiveEntries(archivePath, filename) {
  const lower = filename.toLowerCase();
  let raw = '';
  if (lower.endsWith('.zip')) {
    raw = execFileSync('unzip', ['-Z1', archivePath], {
      encoding: 'utf8',
      maxBuffer: 20 * 1024 * 1024,
    });
  } else {
    raw = execFileSync('tar', ['-tf', archivePath], {
      encoding: 'utf8',
      maxBuffer: 20 * 1024 * 1024,
    });
  }
  return raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
}

function copyTreeFiltered(srcDir, destDir, extractedFiles = [], relBase = '') {
  const entries = fs.readdirSync(srcDir, { withFileTypes: true });
  for (const e of entries) {
    if (e.name === '__MACOSX' || e.name === '.DS_Store' || e.name.startsWith('._')) continue;
    const src = path.join(srcDir, e.name);
    const dest = path.join(destDir, e.name);
    const rel = relBase ? `${relBase}/${e.name}` : e.name;

    // Never follow symlinks from untrusted archives
    if (e.isSymbolicLink()) continue;

    if (e.isDirectory()) {
      fs.mkdirSync(dest, { recursive: true });
      copyTreeFiltered(src, dest, extractedFiles, rel);
    } else if (e.isFile()) {
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.copyFileSync(src, dest);
      extractedFiles.push(rel);
    }
  }
  return extractedFiles;
}

/**
 * Safely extracts a .zip, .tar, .tar.gz, or .tgz buffer into `targetDir`.
 * - Rejects absolute paths and `..` traversal (Zip-Slip protection).
 * - Ignores symlinks, `__MACOSX`, `.DS_Store`, and macOS resource forks (`._*`).
 * - Automatically unwraps a single top-level wrapper folder (standard Overleaf export behavior).
 */
export function extractProjectArchive(buffer, originalFilename, targetDir) {
  if (!isArchiveFilename(originalFilename)) {
    throw new Error('Unsupported archive format. Use .zip, .tar, .tar.gz, or .tgz.');
  }

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'folio-archive-'));
  const archivePath = path.join(tmpRoot, path.basename(originalFilename));
  const stageDir = path.join(tmpRoot, 'stage');

  try {
    fs.writeFileSync(archivePath, buffer);
    fs.mkdirSync(stageDir, { recursive: true });

    // 1. Pre-validate every archive entry before extracting
    const entries = listArchiveEntries(archivePath, originalFilename);
    if (entries.length === 0) {
      throw new Error('Archive is empty.');
    }
    if (entries.length > 5000) {
      throw new Error('Archive contains too many entries (limit: 5,000).');
    }
    for (const entry of entries) {
      assertSafeEntryPath(entry);
    }

    // 2. Extract into isolated staging directory
    const lower = originalFilename.toLowerCase();
    if (lower.endsWith('.zip')) {
      execFileSync('unzip', ['-qq', '-o', archivePath, '-d', stageDir], {
        stdio: 'ignore',
        maxBuffer: 20 * 1024 * 1024,
      });
    } else {
      execFileSync('tar', ['-xf', archivePath, '-C', stageDir], {
        stdio: 'ignore',
        maxBuffer: 20 * 1024 * 1024,
      });
    }

    // 3. Unwrap single top-level directory (e.g., Overleaf exports wrap files in `project-name/`)
    const topEntries = fs
      .readdirSync(stageDir, { withFileTypes: true })
      .filter((e) => e.name !== '__MACOSX' && e.name !== '.DS_Store' && !e.name.startsWith('._'));

    let copySource = stageDir;
    if (topEntries.length === 1 && topEntries[0].isDirectory()) {
      copySource = path.join(stageDir, topEntries[0].name);
    }

    // 4. Copy clean files into targetDir
    fs.mkdirSync(targetDir, { recursive: true });
    const extracted = copyTreeFiltered(copySource, targetDir);
    return extracted;
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
}
