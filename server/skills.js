import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BUILTIN_SKILLS_DIR = path.resolve(__dirname, '..', 'skills');

function parseSkillMarkdown(raw, fallbackId, source) {
  let meta = {};
  let body = raw.trim();

  const fmMatch = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (fmMatch) {
    body = fmMatch[2].trim();
    for (const line of fmMatch[1].split(/\r?\n/)) {
      const idx = line.indexOf(':');
      if (idx === -1) continue;
      const key = line.slice(0, idx).trim();
      let val = line.slice(idx + 1).trim();
      if (val === 'true') val = true;
      else if (val === 'false') val = false;
      meta[key] = val;
    }
  }

  return {
    id: String(meta.id || fallbackId),
    name: String(meta.name || fallbackId),
    category: String(meta.category || 'Custom'),
    summary: String(meta.summary || ''),
    defaultEnabled: Boolean(meta.defaultEnabled),
    source, // 'builtin' | 'workspace'
    content: body,
  };
}

function loadSkillsFromDir(dir, source) {
  if (!dir || !fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const skills = [];
  for (const e of entries) {
    if (!e.isFile() || !e.name.endsWith('.md')) continue;
    try {
      const raw = fs.readFileSync(path.join(dir, e.name), 'utf8');
      const fallbackId = path.basename(e.name, '.md');
      skills.push(parseSkillMarkdown(raw, fallbackId, source));
    } catch {
      // ignore unreadable skill
    }
  }
  return skills;
}

export function listSkills(workspaceDir) {
  const builtins = loadSkillsFromDir(BUILTIN_SKILLS_DIR, 'builtin');
  const wsSkillsDir = workspaceDir ? path.join(workspaceDir, '.folio', 'skills') : null;
  const custom = loadSkillsFromDir(wsSkillsDir, 'workspace');

  // Workspace skills can override builtin skills by id
  const byId = new Map();
  for (const s of builtins) byId.set(s.id, s);
  for (const s of custom) byId.set(s.id, s);

  const list = Array.from(byId.values());
  const order = ['de-ai-academic', 'ieee-acm-systems', 'nature-clarity', 'math-proof-rigor', 'related-work-synth', 'reviewer-two', 'page-limit-tighten', 'bibtex-hygiene', 'latex-doctor', 'rebuttal-craft'];
  list.sort((a, b) => {
    const ia = order.indexOf(a.id);
    const ib = order.indexOf(b.id);
    if (ia !== -1 && ib !== -1) return ia - ib;
    if (ia !== -1) return -1;
    if (ib !== -1) return 1;
    return a.name.localeCompare(b.name);
  });

  return list;
}

export function saveWorkspaceSkill(workspaceDir, { id, name, category = 'Custom', summary = '', content }) {
  const safeId = String(id || name || 'custom-skill')
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'custom-skill';

  const dir = path.join(workspaceDir, '.folio', 'skills');
  fs.mkdirSync(dir, { recursive: true });

  const md = [
    '---',
    `id: ${safeId}`,
    `name: ${name || safeId}`,
    `category: ${category}`,
    `defaultEnabled: false`,
    `summary: ${summary}`,
    '---',
    '',
    String(content || '').trim(),
    '',
  ].join('\n');

  fs.writeFileSync(path.join(dir, `${safeId}.md`), md, 'utf8');
  return listSkills(workspaceDir).find((s) => s.id === safeId);
}
