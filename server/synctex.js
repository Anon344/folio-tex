import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

// Standard TeX scaled points to PDF points conversion:
// 1 pt (TeX) = 65536 sp; 1 TeX pt = 72 / 72.27 PDF bp (big points)
const SP_TO_BP = (1 / 65536) * (72 / 72.27);

let cache = {
  filePath: null,
  mtimeMs: 0,
  parsed: null,
};

function parseSynctexFile(synctexGzPath) {
  if (!synctexGzPath || !fs.existsSync(synctexGzPath)) return null;
  const stat = fs.statSync(synctexGzPath);
  if (cache.filePath === synctexGzPath && cache.mtimeMs === stat.mtimeMs && cache.parsed) {
    return cache.parsed;
  }

  const raw = zlib.gunzipSync(fs.readFileSync(synctexGzPath)).toString('utf8');
  const lines = raw.split(/\r?\n/);

  const inputs = new Map(); // tag -> normalized path
  let unit = 1;
  let magnification = 1000;
  let xOffset = 0;
  let yOffset = 0;

  let currentPage = 0;
  const records = []; // { page, tag, line, x, y, w, h, d, kind }

  for (const l of lines) {
    if (!l) continue;
    if (l.startsWith('Input:')) {
      const firstColon = l.indexOf(':');
      const secondColon = l.indexOf(':', firstColon + 1);
      if (secondColon !== -1) {
        const tag = Number(l.slice(firstColon + 1, secondColon));
        const file = l.slice(secondColon + 1).trim();
        if (file) inputs.set(tag, path.normalize(file));
      }
      continue;
    }
    if (l.startsWith('Unit:')) {
      unit = Number(l.slice(5)) || 1;
      continue;
    }
    if (l.startsWith('Magnification:')) {
      magnification = Number(l.slice(14)) || 1000;
      continue;
    }
    if (l.startsWith('X Offset:')) {
      xOffset = Number(l.slice(9)) || 0;
      continue;
    }
    if (l.startsWith('Y Offset:')) {
      yOffset = Number(l.slice(9)) || 0;
      continue;
    }

    const ch = l[0];
    if (ch === '{') {
      currentPage = Number(l.slice(1)) || currentPage;
      continue;
    }
    if (ch === '}') {
      continue;
    }
    if (currentPage <= 0) continue;

    // Parse hbox '(' or hlist 'h' or node 'x', 'g', 'k', '$'
    // Format: (tag,line:h,v:W,H,D  or  h(tag,line):h,v:W,H,D  or  xtag,line:h,v
    if (ch === '(' || ch === 'h' || ch === 'x' || ch === 'g' || ch === 'k' || ch === '$') {
      const m = l.match(/^[(\[hxgk$](\d+),(\d+):(-?\d+),(-?\d+)(?::(-?\d+)(?:,(-?\d+),(-?\d+))?)?/);
      if (!m) continue;
      const tag = Number(m[1]);
      const line = Number(m[2]);
      if (!inputs.has(tag) || line <= 0) continue;

      const scale = SP_TO_BP * unit * (magnification / 1000);
      const x = (Number(m[3]) + xOffset) * scale;
      const y = (Number(m[4]) + yOffset) * scale;
      const w = m[5] ? Number(m[5]) * scale : 0;
      const h = m[6] ? Number(m[6]) * scale : 10;
      const d = m[7] ? Number(m[7]) * scale : 2;

      records.push({
        page: currentPage,
        tag,
        line,
        x,
        y, // baseline y from top of page in PDF points
        w: Math.max(w, 12),
        h: Math.max(h, 8),
        d: Math.max(d, 2),
        kind: ch,
      });
    }
  }

  const parsed = { inputs, records };
  cache = { filePath: synctexGzPath, mtimeMs: stat.mtimeMs, parsed };
  return parsed;
}

function resolveTagForFile(inputs, workspaceDir, relFile) {
  const targetAbs = path.normalize(path.resolve(workspaceDir, relFile));
  const targetReal = fs.existsSync(targetAbs) ? fs.realpathSync(targetAbs) : targetAbs;
  const targetBase = path.basename(targetAbs);

  for (const [tag, file] of inputs.entries()) {
    const candidateAbs = path.isAbsolute(file) ? file : path.resolve(workspaceDir, file);
    if (path.normalize(candidateAbs) === targetAbs) return tag;
    try {
      if (fs.existsSync(candidateAbs) && fs.realpathSync(candidateAbs) === targetReal) {
        return tag;
      }
    } catch {
      // ignore
    }
  }

  // Fallback: match relative suffix or basename
  const relNorm = path.normalize(relFile);
  for (const [tag, file] of inputs.entries()) {
    if (file.endsWith(relNorm) || path.basename(file) === targetBase) {
      return tag;
    }
  }
  return null;
}

function toWorkspaceRelative(filePath, workspaceDir) {
  const abs = path.isAbsolute(filePath) ? filePath : path.resolve(workspaceDir, filePath);
  const wsReal = fs.existsSync(workspaceDir) ? fs.realpathSync(workspaceDir) : path.resolve(workspaceDir);
  let fileReal = abs;
  try {
    if (fs.existsSync(abs)) fileReal = fs.realpathSync(abs);
  } catch {
    // ignore
  }
  const rel = path.relative(wsReal, fileReal);
  if (!rel.startsWith('..') && !path.isAbsolute(rel)) {
    return rel.split(path.sep).join('/');
  }
  return path.basename(filePath);
}

/**
 * Source (file, line) -> PDF (page, x, y, width, height) in PDF points from top-left.
 */
export function forwardSearch(synctexGzPath, workspaceDir, relFile, targetLine) {
  const parsed = parseSynctexFile(synctexGzPath);
  if (!parsed || parsed.records.length === 0) return null;

  const tag = resolveTagForFile(parsed.inputs, workspaceDir, relFile);
  if (tag === null) return null;

  const fileRecords = parsed.records.filter((r) => r.tag === tag);
  if (fileRecords.length === 0) return null;

  // Prefer exact line match, otherwise closest line
  let bestDist = Infinity;
  let bestMatches = [];

  for (const r of fileRecords) {
    const dist = Math.abs(r.line - targetLine);
    if (dist < bestDist) {
      bestDist = dist;
      bestMatches = [r];
    } else if (dist === bestDist) {
      bestMatches.push(r);
    }
  }

  // Prefer hbox '(' or 'h' over tiny glue/kern nodes
  const preferred = bestMatches.filter((r) => r.kind === '(' || r.kind === 'h');
  const pool = preferred.length > 0 ? preferred : bestMatches;
  const page = pool[0].page;
  const onPage = pool.filter((r) => r.page === page);

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const r of onPage) {
    minX = Math.min(minX, r.x);
    minY = Math.min(minY, r.y - r.h);
    maxX = Math.max(maxX, r.x + r.w);
    maxY = Math.max(maxY, r.y + r.d);
  }

  return {
    page,
    x: Math.max(0, minX),
    y: Math.max(0, minY),
    width: Math.max(40, maxX - minX),
    height: Math.max(14, maxY - minY),
    matchedLine: pool[0].line,
  };
}

/**
 * PDF (page, xPt, yPt from top-left) -> Source (file, line).
 */
export function inverseSearch(synctexGzPath, workspaceDir, page, xPt, yPt) {
  const parsed = parseSynctexFile(synctexGzPath);
  if (!parsed || parsed.records.length === 0) return null;

  const pageRecords = parsed.records.filter((r) => r.page === page);
  if (pageRecords.length === 0) return null;

  let best = null;
  let bestScore = Infinity;

  for (const r of pageRecords) {
    const top = r.y - r.h;
    const bottom = r.y + r.d;
    const left = r.x;
    const right = r.x + r.w;

    // Distance from point to box (0 if inside)
    const dx = xPt < left ? left - xPt : xPt > right ? xPt - right : 0;
    const dy = yPt < top ? top - yPt : yPt > bottom ? yPt - bottom : 0;

    // Weight vertical distance heavier (lines are horizontal), prefer specific nodes ('h', 'g', 'x', 'k') when inside
    const insideBonus = dx === 0 && dy === 0 ? (r.kind === '(' ? 2 : 0) : 10;
    const score = dy * 4 + dx + insideBonus;

    if (score < bestScore) {
      bestScore = score;
      best = r;
    }
  }

  if (!best) return null;
  const inputPath = parsed.inputs.get(best.tag);
  if (!inputPath) return null;

  return {
    file: toWorkspaceRelative(inputPath, workspaceDir),
    line: best.line,
  };
}
