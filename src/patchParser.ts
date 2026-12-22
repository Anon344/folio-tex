import { LatexPatch } from './types';

export interface DiffLine {
  kind: 'same' | 'removed' | 'added';
  text: string;
}

/**
 * Extracts structured `latex-patch` blocks (`<<<<<<< SEARCH ... ======= ... >>>>>>> REPLACE`)
 * from an AI response, or falls back to a raw fenced ```latex block if `fallbackSelection` is provided.
 */
export function extractLatexPatches(markdown: string, fallbackSelection?: string): LatexPatch[] {
  const patches: LatexPatch[] = [];

  // 1. Primary structured format: <<<<<<< SEARCH ... ======= ... >>>>>>> REPLACE
  const patchRe = /<<<<<<< SEARCH\r?\n([\s\S]*?)\r?\n=======\r?\n([\s\S]*?)\r?\n>>>>>>> REPLACE/g;
  let m: RegExpExecArray | null;
  let idx = 0;
  while ((m = patchRe.exec(markdown)) !== null) {
    patches.push({
      id: `patch-${idx++}`,
      search: m[1],
      replace: m[2],
    });
  }

  // 2. Fallback for pasted Web UI responses where user highlighted text and model returned ```latex ... ```
  if (patches.length === 0 && fallbackSelection && fallbackSelection.trim().length > 0) {
    const codeRe = /```(?:latex|tex)\r?\n([\s\S]*?)\r?\n```/g;
    while ((m = codeRe.exec(markdown)) !== null) {
      patches.push({
        id: `patch-fallback-${idx++}`,
        search: fallbackSelection,
        replace: m[1],
      });
    }
  }

  return patches;
}

/**
 * Compute a concise line-level unified diff for UI preview.
 */
export function computeSimpleDiff(search: string, replace: string): DiffLine[] {
  const oldLines = search.split(/\r?\n/);
  const newLines = replace.split(/\r?\n/);

  // Trim shared prefix/suffix cleanly, showing up to 2 context lines
  let prefix = 0;
  while (prefix < oldLines.length && prefix < newLines.length && oldLines[prefix] === newLines[prefix]) {
    prefix++;
  }

  let suffix = 0;
  while (
    suffix < oldLines.length - prefix &&
    suffix < newLines.length - prefix &&
    oldLines[oldLines.length - 1 - suffix] === newLines[newLines.length - 1 - suffix]
  ) {
    suffix++;
  }

  const out: DiffLine[] = [];
  const ctxStart = Math.max(0, prefix - 2);
  for (let i = ctxStart; i < prefix; i++) {
    out.push({ kind: 'same', text: oldLines[i] });
  }
  for (let i = prefix; i < oldLines.length - suffix; i++) {
    out.push({ kind: 'removed', text: oldLines[i] });
  }
  for (let i = prefix; i < newLines.length - suffix; i++) {
    out.push({ kind: 'added', text: newLines[i] });
  }
  const suffixStart = oldLines.length - suffix;
  const ctxEnd = Math.min(oldLines.length, suffixStart + 2);
  for (let i = suffixStart; i < ctxEnd; i++) {
    out.push({ kind: 'same', text: oldLines[i] });
  }

  return out;
}

/**
 * Apply a patch cleanly to document text (exact match, with CRLF-normalized fallback).
 * Uses indexOf + slice instead of String.prototype.replace so LaTeX `$'` / `$&` / `$$`
 * sequences in math mode are ALWAYS inserted literally and never expand!
 */
export function applyLatexPatch(doc: string, patch: LatexPatch): { nextDoc: string; ok: boolean } {
  const exactIdx = doc.indexOf(patch.search);
  if (exactIdx !== -1) {
    return {
      nextDoc: doc.slice(0, exactIdx) + patch.replace + doc.slice(exactIdx + patch.search.length),
      ok: true,
    };
  }

  // Try trimmed-trailing-whitespace match per line
  const norm = (s: string) =>
    s
      .split(/\r?\n/)
      .map((l) => l.trimEnd())
      .join('\n');
  const normDoc = norm(doc);
  const normSearch = norm(patch.search);
  const pos = normDoc.indexOf(normSearch);
  if (pos !== -1) {
    const startLine = normDoc.slice(0, pos).split('\n').length - 1;
    const searchLineCount = normSearch.split('\n').length;
    const origLines = doc.split(/\r?\n/);
    const nextLines = [
      ...origLines.slice(0, startLine),
      ...patch.replace.split(/\r?\n/),
      ...origLines.slice(startLine + searchLineCount),
    ];
    return { nextDoc: nextLines.join('\n'), ok: true };
  }

  return { nextDoc: doc, ok: false };
}
