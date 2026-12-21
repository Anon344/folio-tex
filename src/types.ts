export interface FileNode {
  name: string;
  path: string;
  type: 'file' | 'directory';
  size?: number;
  mtimeMs?: number;
  isText?: boolean;
  children?: FileNode[];
}

export interface Diagnostic {
  severity: 'error' | 'warning';
  category?: 'error' | 'warning' | 'typesetting';
  file: string;
  line: number | null;
  message: string;
  context?: string;
}

export interface SpellIssue {
  from: number;
  to: number;
  word: string;
  suggestions: string[];
}

export interface CompileResult {
  seq: number;
  success: boolean;
  durationMs: number;
  hasPdf: boolean;
  hasSynctex: boolean;
  pdfVersion: number;
  diagnostics: Diagnostic[];
  rawLog: string;
  compiledAt: number;
  mainFile: string;
  engine: string;
  fastDraft?: boolean;
  cached?: boolean;
}

export interface EngineInfo {
  id: string;
  label: string;
  path: string;
}

export interface TemplateInfo {
  id: string;
  name: string;
  category: string;
  description: string;
}

export interface WritingSkill {
  id: string;
  name: string;
  category: string;
  summary: string;
  defaultEnabled: boolean;
  source: 'builtin' | 'workspace';
  content: string;
}

export interface ModelOption {
  id: string;
  label: string;
}

export interface AiProvider {
  id: string;
  name: string;
  kind: 'ui-subscription' | 'subscription-cli' | 'local' | 'api';
  liveDirect?: boolean;
  available: boolean;
  binaryPath?: string | null;
  requiresApiKey: boolean;
  hasEnvKey?: boolean;
  webUrl?: string | null;
  defaultModel: string;
  models: ModelOption[];
  defaultBaseUrl?: string;
  setupHint: string;
}

export interface AiConfig {
  provider: string;
  model: string;
  baseUrl: string;
  savedKeys: Record<string, string>;
  configPath: string;
}

export interface EditorSelection {
  text: string;
  from: number;
  to: number;
  fromLine: number;
  toLine: number;
  rect?: { top: number; left: number };
}

export interface SyncHighlight {
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  nonce: number;
}

export interface LatexPatch {
  id: string;
  search: string;
  replace: string;
  applied?: boolean;
}

export interface WebSource {
  kind: 'arxiv' | 'paper' | 'web' | 'url';
  title: string;
  url: string;
  authors?: string;
  year?: string;
  doi?: string;
  arxivId?: string;
  snippet?: string;
}

export interface AgentMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
  provider?: string;
  skills?: string[];
  sources?: WebSource[];
  phase?: 'searching' | 'thinking';
  statusDetail?: string;
  error?: string;
}
