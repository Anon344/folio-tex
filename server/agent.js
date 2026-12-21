import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CONFIG_DIR = path.join(os.homedir(), '.config', 'folio-tex');
const CONFIG_PATH = path.join(CONFIG_DIR, 'config.json');

const EXTRA_PATH = [
  '/opt/homebrew/bin',
  '/usr/local/bin',
  path.join(os.homedir(), '.local', 'bin'),
  process.env.PATH || '',
].join(':');

function findBin(name) {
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

function hasLiveAntigravity() {
  return Boolean(process.env.ANTIGRAVITY_LS_ADDRESS && process.env.ANTIGRAVITY_CSRF_TOKEN);
}

const ANTIGRAVITY_MODELS = [
  { id: 'gemini-4-neon-high', label: 'Gemini 4 Neon (High)' },
  { id: 'gemini-4-neon-xhigh', label: 'Gemini 4 Neon (Max)' },
  { id: 'gemini-4-neon-medium', label: 'Gemini 4 Neon (Medium)' },
  { id: 'gemini-4-neon-low', label: 'Gemini 4 Neon (Low)' },
  { id: 'gemini-4-carbon-high', label: 'Gemini 4 Carbon (High)' },
  { id: 'gemini-4-carbon-medium', label: 'Gemini 4 Carbon (Medium)' },
  { id: 'gemini-4-carbon-low', label: 'Gemini 4 Carbon (Low)' },
  { id: 'gemini-4-hydrogen-high', label: 'Gemini 4 Hydrogen (High)' },
  { id: 'gemini-4-hydrogen-xhigh', label: 'Gemini 4 Hydrogen (Max)' },
  { id: 'gemini-helium-high', label: 'Gemini Helium (High)' },
  { id: 'gemini-helium-medium', label: 'Gemini Helium (Medium)' },
  { id: 'gemini-3.8-flash-tiered', label: 'Gemini 3.8 Flash' },
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash Lite' },
  { id: 'claude-opus-5-5-high', label: 'Claude Opus 5.5 (High)' },
  { id: 'claude-opus-5-5-medium', label: 'Claude Opus 5.5 (Medium)' },
  { id: 'claude-sonnet-5-5-high', label: 'Claude Sonnet 5.5 (High)' },
  { id: 'claude-sonnet-5-5-medium', label: 'Claude Sonnet 5.5 (Medium)' },
];

const OPENAI_MODELS = [
  { id: 'gpt-6.3-astra', label: 'GPT-6.3 Astra' },
  { id: 'gpt-6.2-sol', label: 'GPT-6.2 Sol' },
  { id: 'gpt-6.1-sol', label: 'GPT-6.1 Sol' },
  { id: 'gpt-6.1-terra', label: 'GPT-6.1 Terra' },
];

const ANTHROPIC_API_MODELS = [
  { id: 'claude-opus-5-5', label: 'Claude Opus 5.5' },
  { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5' },
  { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5' },
  { id: 'claude-fable-5-2', label: 'Claude Fable 5.2' },
];

const CLAUDE_CLI_MODELS = [
  { id: 'sonnet', label: 'Claude Sonnet 5.5 (sonnet)' },
  { id: 'opus', label: 'Claude Opus 5.5 (opus)' },
  { id: 'haiku', label: 'Claude Haiku 5.5 (haiku)' },
];

const GEMINI_MODELS = [
  { id: 'gemini-4-neon', label: 'Gemini 4 Neon' },
  { id: 'gemini-4-carbon', label: 'Gemini 4 Carbon' },
  { id: 'gemini-helium', label: 'Gemini Helium' },
  { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash' },
];

const OPENROUTER_MODELS = [
  { id: 'google/gemini-4-neon', label: 'Gemini 4 Neon (OpenRouter)' },
  { id: 'google/gemini-4-carbon', label: 'Gemini 4 Carbon (OpenRouter)' },
  { id: 'openai/gpt-6.3-astra', label: 'GPT-6.3 Astra (OpenRouter)' },
  { id: 'anthropic/claude-opus-5.5', label: 'Claude Opus 5.5 (OpenRouter)' },
  { id: 'anthropic/claude-sonnet-5.5', label: 'Claude Sonnet 5.5 (OpenRouter)' },
];

export async function detectProviders() {
  const agyLive = hasLiveAntigravity();
  const claudeBin = findBin('claude');
  const codexBin = findBin('codex');
  const geminiBin = findBin('gemini');

  // Probe local Ollama quickly (timeout 350ms)
  let ollamaModels = [];
  let ollamaAvailable = false;
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 350);
    const res = await fetch('http://127.0.0.1:11434/api/tags', { signal: ctrl.signal });
    clearTimeout(t);
    if (res.ok) {
      const data = await res.json();
      ollamaAvailable = true;
      ollamaModels = (data.models || []).map((m) => ({ id: m.name, label: m.name }));
    }
  } catch {
    // Ollama not running locally
  }

  return [
    // === 1. LIVE CONNECTED SUBSCRIPTIONS (Direct In-App Execution, Zero API Key) ===
    {
      id: 'antigravity',
      name: agyLive ? 'Antigravity (Live Subscription)' : 'Antigravity (Workspace Bridge)',
      kind: agyLive ? 'subscription-cli' : 'ui-subscription',
      liveDirect: agyLive,
      available: true,
      requiresApiKey: false,
      webUrl: null,
      defaultModel: 'gemini-4-neon-high',
      models: ANTIGRAVITY_MODELS,
      setupHint: agyLive
        ? `Connected directly to your running Antigravity instance (${process.env.ANTIGRAVITY_LS_ADDRESS}). Sends live AI calls in-app using Gemini 4 Neon, Carbon, Hydrogen, Helium, and Claude 5.5.`
        : 'Start Folio from inside Antigravity for direct live in-app calls, or use the Workspace Clipboard Bridge.',
    },
    {
      id: 'claude-cli',
      name: 'Claude Subscription (Claude CLI)',
      kind: 'subscription-cli',
      liveDirect: Boolean(claudeBin),
      available: Boolean(claudeBin),
      binaryPath: claudeBin,
      requiresApiKey: false,
      defaultModel: 'sonnet',
      models: CLAUDE_CLI_MODELS,
      setupHint: 'Streams directly inside Folio using your signed-in Claude Pro/Max subscription (`claude`).',
    },
    {
      id: 'codex-cli',
      name: 'ChatGPT Subscription (Codex CLI)',
      kind: 'subscription-cli',
      liveDirect: Boolean(codexBin),
      available: Boolean(codexBin),
      binaryPath: codexBin,
      requiresApiKey: false,
      defaultModel: 'gpt-6.3-astra',
      models: OPENAI_MODELS,
      setupHint: 'Streams directly inside Folio using your ChatGPT Plus/Pro login (`npm i -g @openai/codex && codex login`).',
    },
    {
      id: 'gemini-cli',
      name: 'Google AI Subscription (Gemini CLI)',
      kind: 'subscription-cli',
      liveDirect: Boolean(geminiBin),
      available: Boolean(geminiBin),
      binaryPath: geminiBin,
      requiresApiKey: false,
      defaultModel: 'gemini-4-neon',
      models: GEMINI_MODELS,
      setupHint: 'Streams directly inside Folio using your Google AI account (`npm i -g @google/gemini-cli`).',
    },

    // === 2. WEB UI SUBSCRIPTION BRIDGES (Copy-to-Chat + Paste-to-Diff) ===
    {
      id: 'chatgpt-web',
      name: 'ChatGPT Plus / Pro (Web UI)',
      kind: 'ui-subscription',
      liveDirect: false,
      available: true,
      requiresApiKey: false,
      webUrl: 'https://chatgpt.com/',
      defaultModel: 'gpt-6.3-astra',
      models: OPENAI_MODELS,
      setupHint:
        'Use your ChatGPT Plus/Pro web subscription with zero API cost: 1-click copies skill-packed context & opens ChatGPT; paste the reply back for instant Red/Green diff review.',
    },
    {
      id: 'claude-web',
      name: 'Claude Pro / Max (Web UI)',
      kind: 'ui-subscription',
      liveDirect: false,
      available: true,
      requiresApiKey: false,
      webUrl: 'https://claude.ai/new',
      defaultModel: 'claude-sonnet-5-5',
      models: ANTHROPIC_API_MODELS,
      setupHint:
        'Use your Claude.ai web subscription with zero API cost: 1-click sends skills + LaTeX context to Claude.ai; paste the reply back for instant live diff review.',
    },
    {
      id: 'gemini-web',
      name: 'Google AI Pro / Gemini (Web UI)',
      kind: 'ui-subscription',
      liveDirect: false,
      available: true,
      requiresApiKey: false,
      webUrl: 'https://gemini.google.com/app',
      defaultModel: 'gemini-4-neon',
      models: GEMINI_MODELS,
      setupHint:
        'Use your Gemini web subscription with zero API cost: 1-click packages skills + LaTeX context; paste the reply back for instant live diff review.',
    },

    // === 3. LOCAL PRIVATE MODELS ===
    {
      id: 'ollama',
      name: 'Ollama (Local Private Models)',
      kind: 'local',
      liveDirect: ollamaAvailable,
      available: ollamaAvailable,
      requiresApiKey: false,
      defaultModel: ollamaModels[0]?.id || 'qwen3:14b',
      models:
        ollamaModels.length > 0
          ? ollamaModels
          : [
              { id: 'qwen3:14b', label: 'Qwen 3 14B' },
              { id: 'llama4:scout', label: 'Llama 4 Scout' },
              { id: 'deepseek-r1:14b', label: 'DeepSeek-R1 14B' },
            ],
      defaultBaseUrl: 'http://127.0.0.1:11434/v1',
      setupHint: '100% local private inference via Ollama (http://127.0.0.1:11434).',
    },
    {
      id: 'openai-compatible',
      name: 'LM Studio / Custom OpenAI Endpoint',
      kind: 'local',
      liveDirect: true,
      available: true,
      requiresApiKey: false,
      defaultModel: 'local-model',
      models: [],
      defaultBaseUrl: 'http://127.0.0.1:1234/v1',
      setupHint: 'Connect LM Studio, vLLM, Groq, Together, DeepSeek, or institutional proxies.',
    },

    // === 4. DIRECT DEVELOPER APIs (Optional BYOK) ===
    {
      id: 'openai',
      name: 'OpenAI API (API Key)',
      kind: 'api',
      liveDirect: true,
      available: true,
      requiresApiKey: true,
      hasEnvKey: Boolean(process.env.OPENAI_API_KEY),
      defaultModel: 'gpt-6.3-astra',
      models: OPENAI_MODELS,
      setupHint: 'Direct OpenAI developer API key or OPENAI_API_KEY env var.',
    },
    {
      id: 'anthropic',
      name: 'Anthropic API (API Key)',
      kind: 'api',
      liveDirect: true,
      available: true,
      requiresApiKey: true,
      hasEnvKey: Boolean(process.env.ANTHROPIC_API_KEY),
      defaultModel: 'claude-sonnet-5-5',
      models: ANTHROPIC_API_MODELS,
      setupHint: 'Direct Anthropic developer API key or ANTHROPIC_API_KEY env var.',
    },
    {
      id: 'gemini-api',
      name: 'Google Gemini API (API Key)',
      kind: 'api',
      liveDirect: true,
      available: true,
      requiresApiKey: true,
      hasEnvKey: Boolean(process.env.GEMINI_API_KEY),
      defaultModel: 'gemini-4-neon',
      models: GEMINI_MODELS,
      setupHint: 'Google AI Studio API key or GEMINI_API_KEY env var.',
    },
    {
      id: 'openrouter',
      name: 'OpenRouter (API Key)',
      kind: 'api',
      liveDirect: true,
      available: true,
      requiresApiKey: true,
      hasEnvKey: Boolean(process.env.OPENROUTER_API_KEY),
      defaultModel: 'google/gemini-4-neon',
      models: OPENROUTER_MODELS,
      setupHint: 'Unified access to 200+ models via OpenRouter.',
    },
  ];
}

export function loadAgentConfig() {
  let raw = {};
  try {
    if (fs.existsSync(CONFIG_PATH)) {
      raw = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
    }
  } catch {
    raw = {};
  }

  // Migrate legacy id 'antigravity-bridge' -> 'antigravity'
  if (raw.provider === 'antigravity-bridge') {
    raw.provider = 'antigravity';
  }

  // Migrate stale model names if saved from previous session
  if (raw.provider === 'antigravity' && raw.model && !ANTIGRAVITY_MODELS.some((m) => m.id === raw.model)) {
    raw.model = 'gemini-4-neon-high';
  }

  if (!raw.provider) {
    if (hasLiveAntigravity()) {
      raw.provider = 'antigravity';
      raw.model = 'gemini-4-neon-high';
    } else if (findBin('claude')) {
      raw.provider = 'claude-cli';
      raw.model = 'sonnet';
    } else if (findBin('codex')) {
      raw.provider = 'codex-cli';
      raw.model = 'gpt-6.3-astra';
    } else if (findBin('gemini')) {
      raw.provider = 'gemini-cli';
      raw.model = 'gemini-4-neon';
    } else {
      raw.provider = 'antigravity';
      raw.model = 'gemini-4-neon-high';
    }
  }

  return {
    provider: raw.provider,
    model: raw.model || '',
    baseUrl: raw.baseUrl || '',
    apiKeys: raw.apiKeys || {},
  };
}

export function saveAgentConfig(partial) {
  const current = loadAgentConfig();
  const next = {
    provider: partial.provider ?? current.provider,
    model: partial.model !== undefined ? partial.model : current.model,
    baseUrl: partial.baseUrl !== undefined ? partial.baseUrl : current.baseUrl,
    apiKeys: { ...current.apiKeys },
  };

  if (partial.apiKey !== undefined && partial.apiKeyProvider) {
    const trimmed = String(partial.apiKey).trim();
    if (trimmed && !trimmed.startsWith('••••')) {
      next.apiKeys[partial.apiKeyProvider] = trimmed;
    } else if (trimmed === '') {
      delete next.apiKeys[partial.apiKeyProvider];
    }
  }

  fs.mkdirSync(CONFIG_DIR, { recursive: true, mode: 0o700 });
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(next, null, 2), { mode: 0o600 });
  return getSanitizedConfig(next);
}

export function getSanitizedConfig(cfg = loadAgentConfig()) {
  const maskedKeys = {};
  for (const [k, v] of Object.entries(cfg.apiKeys || {})) {
    if (v) maskedKeys[k] = `••••${String(v).slice(-4)}`;
  }
  return {
    provider: cfg.provider,
    model: cfg.model,
    baseUrl: cfg.baseUrl,
    savedKeys: maskedKeys,
    configPath: CONFIG_PATH,
  };
}

function resolveApiKey(cfg, provider) {
  const envMap = {
    anthropic: process.env.ANTHROPIC_API_KEY,
    openai: process.env.OPENAI_API_KEY,
    'gemini-api': process.env.GEMINI_API_KEY,
    openrouter: process.env.OPENROUTER_API_KEY,
  };
  return cfg.apiKeys?.[provider] || envMap[provider] || '';
}

export function buildSystemPrompt(activeSkills, { isDirectNoTools = false, webSearch = true } = {}) {
  const skillSections = activeSkills.length
    ? activeSkills.map((s) => `### Skill: ${s.name}\n${s.content}`).join('\n\n')
    : 'Write clear, rigorous, human-sounding academic prose.';

  const toolNotice = isDirectNoTools
    ? webSearch
      ? '\nIMPORTANT EXECUTION RULES:\n- The full LaTeX document and pre-fetched live web/arXiv/OpenAlex sources are already provided below.\n- NEVER call file, terminal, browser, or subagent tools (no read_file, edit_file, write_file, run_command, invoke_subagent). Return `latex-patch` blocks in your text response so the user can review and apply diffs inside Folio.\n- If you need additional live facts, citations, or DOIs beyond the retrieved sources below, you may call `search_web` (at most 2 focused queries) and then immediately write your final response.\n'
      : '\nIMPORTANT EXECUTION RULES:\n- Do NOT call any tools, browse the web, or modify files on disk. Everything you need is provided in this prompt.\n- Reply directly in text with concise Markdown and `latex-patch` blocks so the user can review and apply diffs with one click inside Folio.\n'
    : '';

  return `You are Folio, an academic LaTeX co-author embedded inside a real-time local LaTeX studio.${toolNotice}
## Active Writing Skills (Follow Strictly)
${skillSections}

## Editing & Patch Format
When proposing concrete edits to the LaTeX document, output one or more fenced \`latex-patch\` blocks using EXACT verbatim lines from the document so Folio renders an interactive diff:

\`\`\`latex-patch
<<<<<<< SEARCH
exact existing lines from the document (verbatim, matching whitespace)
=======
improved replacement lines
>>>>>>> REPLACE
\`\`\`

Rules:
1. Keep SEARCH blocks concise (just enough lines to be unique) and 100% verbatim.
2. Never break LaTeX syntax, math environments, \`\\label{}\`, \`\\ref{}\`, or \`\\cite{}\` keys.
3. If the user asks a pure question or critique without edits, reply concisely in Markdown without patch blocks.`;
}

export function buildUserContextPrompt({
  prompt,
  workspaceDir,
  filePath,
  content,
  selection,
  diagnostics,
  bibKeys,
  webContext,
  includeFullDocument = true,
}) {
  const parts = [];

  if (workspaceDir && filePath) {
    parts.push(`Local file path: \`${path.resolve(workspaceDir, filePath)}\``);
  } else if (filePath) {
    parts.push(`Active file: \`${filePath}\``);
  }

  if (bibKeys && bibKeys.length > 0) {
    parts.push(`Available BibTeX keys: ${bibKeys.map((k) => `\`${k}\``).join(', ')}`);
  }

  if (diagnostics && diagnostics.length > 0) {
    const top = diagnostics
      .filter((d) => d.category !== 'typesetting')
      .slice(0, 12)
      .map((d) => `- [${d.severity.toUpperCase()}] ${d.file}:${d.line || '?'} — ${d.message}`)
      .join('\n');
    if (top) {
      parts.push(`Current LaTeX compiler diagnostics:\n${top}`);
    }
  }

  if (webContext) {
    parts.push(webContext);
  }

  if (selection && selection.text) {
    parts.push(
      `Selected LaTeX (lines ${selection.fromLine}–${selection.toLine}):\n\`\`\`latex\n${selection.text}\n\`\`\``
    );
  }

  if (includeFullDocument && content) {
    let docSlice = content;
    if (content.length > 42000) {
      docSlice = content.slice(0, 42000) + '\n% [truncated for context length]';
    }
    parts.push(`Document content (\`${filePath}\`):\n\`\`\`latex\n${docSlice}\n\`\`\``);
  }

  parts.push(`Task:\n${prompt}`);
  return parts.join('\n\n');
}

export function buildSubscriptionPackage({
  provider,
  prompt,
  workspaceDir,
  filePath,
  content,
  selection,
  diagnostics,
  bibKeys,
  webContext,
  activeSkills = [],
}) {
  const sys = buildSystemPrompt(activeSkills);
  const userCtx = buildUserContextPrompt({
    prompt,
    workspaceDir,
    filePath,
    content,
    selection,
    diagnostics,
    bibKeys,
    webContext,
    includeFullDocument: !(provider === 'antigravity' && selection?.text),
  });
  return `${sys}\n\n---\n\n${userCtx}`;
}

export async function streamAgentResponse({
  prompt,
  history = [],
  workspaceDir,
  filePath,
  content,
  selection,
  diagnostics,
  bibKeys,
  webContext = '',
  webSearch = true,
  activeSkills = [],
  overrideProvider,
  overrideModel,
  signal,
  onDelta,
  onStatus,
}) {
  const cfg = loadAgentConfig();
  const provider = overrideProvider || cfg.provider;
  const model = overrideModel || cfg.model;

  if (provider === 'antigravity') {
    if (!hasLiveAntigravity()) {
      throw new Error(
        'Live Antigravity service is not detected in this shell. Launch Folio from inside Antigravity for direct calls, or switch to Claude CLI / another provider.'
      );
    }
    const systemPrompt = buildSystemPrompt(activeSkills, { isDirectNoTools: true, webSearch });
    const userMessage = buildUserContextPrompt({
      prompt,
      workspaceDir,
      filePath,
      content,
      selection,
      diagnostics,
      bibKeys,
      webContext,
    });
    return streamAntigravityLive({
      model: model || 'gemini-4-neon-high',
      systemPrompt,
      userMessage,
      history,
      signal,
      onDelta,
      onStatus,
    });
  }

  if (['chatgpt-web', 'claude-web', 'gemini-web'].includes(provider)) {
    throw new Error(
      'This provider uses the Web UI Subscription Bridge. Click the Copy & Open button, then paste the reply into "Paste AI Reply → Review Live Diff".'
    );
  }

  const systemPrompt = buildSystemPrompt(activeSkills, { webSearch });
  const userMessage = buildUserContextPrompt({
    prompt,
    workspaceDir,
    filePath,
    content,
    selection,
    diagnostics,
    bibKeys,
    webContext,
  });

  if (provider === 'claude-cli') {
    return streamClaudeCli({ systemPrompt, userMessage, history, model, webSearch, signal, onDelta });
  }
  if (provider === 'codex-cli') {
    const args = ['exec'];
    if (model) args.push('-m', model);
    args.push('-');
    return streamSimpleCli('codex', args, { systemPrompt, userMessage, history, signal, onDelta });
  }
  if (provider === 'gemini-cli') {
    const args = [];
    if (model) args.push('-m', model);
    args.push('-p', '');
    return streamSimpleCli('gemini', args, { systemPrompt, userMessage, history, signal, onDelta });
  }
  if (provider === 'anthropic') {
    const apiKey = resolveApiKey(cfg, 'anthropic');
    if (!apiKey) throw new Error('Anthropic API key not configured. Open AI Settings to add a key or switch to Claude CLI / Antigravity.');
    return streamAnthropicApi({
      apiKey,
      model: model || 'claude-sonnet-5-5',
      systemPrompt,
      userMessage,
      history,
      signal,
      onDelta,
    });
  }
  if (provider === 'gemini-api') {
    const apiKey = resolveApiKey(cfg, 'gemini-api');
    if (!apiKey) throw new Error('Google Gemini API key not configured. Open AI Settings or use Antigravity.');
    return streamGeminiApi({
      apiKey,
      model: model || 'gemini-4-neon',
      systemPrompt,
      userMessage,
      history,
      webSearch,
      signal,
      onDelta,
    });
  }

  let baseUrl = cfg.baseUrl;
  let apiKey = resolveApiKey(cfg, provider);
  let resolvedModel = model;

  if (provider === 'openai') {
    baseUrl = 'https://api.openai.com/v1';
    resolvedModel = model || 'gpt-6.3-astra';
    if (!apiKey) throw new Error('OpenAI API key not configured. Open AI Settings or switch to ChatGPT Web UI / Codex CLI.');
  } else if (provider === 'openrouter') {
    baseUrl = 'https://openrouter.ai/api/v1';
    resolvedModel = model || 'google/gemini-4-neon';
    if (!apiKey) throw new Error('OpenRouter API key not configured.');
  } else if (provider === 'ollama') {
    baseUrl = baseUrl || 'http://127.0.0.1:11434/v1';
    resolvedModel = model || 'qwen3:14b';
    apiKey = apiKey || 'ollama';
  } else {
    baseUrl = baseUrl || 'http://127.0.0.1:1234/v1';
    resolvedModel = model || 'local-model';
  }

  return streamOpenAiCompatible({
    baseUrl,
    apiKey,
    model: resolvedModel,
    systemPrompt,
    userMessage,
    history,
    signal,
    onDelta,
  });
}

function formatHistoryPrefix(history) {
  if (!history || history.length === 0) return '';
  const recent = history.slice(-6);
  return (
    'Previous conversation turns:\n' +
    recent.map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}:\n${m.content}`).join('\n\n') +
    '\n\n---\n\n'
  );
}

/**
 * Direct live execution through the documented Antigravity local ConversationService.
 * Safely waits for RUN_STATE_RUNNING -> RUN_STATE_IDLE, handles async transcript flushing,
 * surfaces live tool progress & real error steps, and cleans up the helper conversation.
 */
async function streamAntigravityLive({
  model,
  systemPrompt,
  userMessage,
  history,
  signal,
  onDelta,
  onStatus,
}) {
  const addr = process.env.ANTIGRAVITY_LS_ADDRESS;
  const csrf = process.env.ANTIGRAVITY_CSRF_TOKEN;
  const appDataDir =
    process.env.ANTIGRAVITY_APP_DATA_DIR || path.join(os.homedir(), '.gemini', 'antigravity');

  const headers = {
    'Content-Type': 'application/json',
    'Connect-Protocol-Version': '1',
    'x-antigravity-csrf-token': csrf,
  };

  const fullPrompt = `${systemPrompt}\n\n---\n\n${formatHistoryPrefix(history)}${userMessage}`;
  const startMs = Date.now();

  const createRes = await fetch(`http://${addr}/product.v1.ConversationService/CreateConversation`, {
    method: 'POST',
    signal,
    headers,
    body: JSON.stringify({
      title: 'Folio LaTeX Co-Author',
      model,
      tags: ['folio-tex'],
      prompt: [{ text: fullPrompt }],
    }),
  });

  if (!createRes.ok) {
    const errTxt = await createRes.text();
    throw new Error(`Antigravity error (${createRes.status}): ${errTxt.slice(0, 300)}`);
  }

  const created = await createRes.json();
  const cid = created?.conversation?.id;
  if (!cid) {
    throw new Error('Antigravity did not return a conversation ID.');
  }

  const cleanup = async () => {
    try {
      await fetch(`http://${addr}/product.v1.ConversationService/DeleteConversation`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ conversationId: cid }),
      });
    } catch {
      // ignore cleanup error
    }
  };

  try {
    const logsDir = path.join(appDataDir, 'brain', cid, '.system_generated', 'logs');
    const fullTranscriptPath = path.join(logsDir, 'transcript_full.jsonl');
    const compactTranscriptPath = path.join(logsDir, 'transcript.jsonl');

    const parseTranscriptFile = (filePath) => {
      if (!fs.existsSync(filePath)) return { text: '', errorMsg: '', lastTool: '', stepCount: 0 };
      const raw = fs.readFileSync(filePath, 'utf8');
      const parts = [];
      let errorMsg = '';
      let lastTool = '';
      let stepCount = 0;

      for (const line of raw.split(/\r?\n/)) {
        if (!line.trim()) continue;
        try {
          const entry = JSON.parse(line);
          stepCount++;
          const type = String(entry.type || '');
          const content =
            typeof entry.content === 'string'
              ? entry.content
              : typeof entry.text === 'string'
                ? entry.text
                : '';

          if (type === 'PLANNER_RESPONSE') {
            if (content.trim()) {
              parts.push(content);
            }
            if (Array.isArray(entry.tool_calls) && entry.tool_calls.length > 0) {
              const tc = entry.tool_calls[entry.tool_calls.length - 1];
              if (tc?.name === 'search_web' && tc?.args?.query) {
                lastTool = `Searching web: "${String(tc.args.query).slice(0, 60)}"…`;
              } else if (tc?.name) {
                lastTool = `Running ${tc.name}…`;
              }
            }
          } else if (type === 'ERROR_MESSAGE' || type === 'ERROR' || entry.error) {
            const detail = content || (typeof entry.error === 'string' ? entry.error : JSON.stringify(entry.error));
            if (detail) errorMsg = detail;
          }
        } catch {
          // ignore partial line mid-write
        }
      }

      return { text: parts.join('\n\n'), errorMsg, lastTool, stepCount };
    };

    const readTranscriptState = () => {
      const full = parseTranscriptFile(fullTranscriptPath);
      const compact = parseTranscriptFile(compactTranscriptPath);
      // Prefer whichever file currently has longer assistant text (handles async flush between full & compact)
      const bestText = full.text.length >= compact.text.length ? full.text : compact.text;
      return {
        text: bestText,
        errorMsg: full.errorMsg || compact.errorMsg,
        lastTool: full.lastTool || compact.lastTool,
        stepCount: Math.max(full.stepCount, compact.stepCount),
      };
    };

    let emittedLen = 0;
    let lastStatusText = '';
    let sawRunning = created?.conversation?.state?.runState === 'RUN_STATE_RUNNING';
    let timedOut = false;
    const deadline = Date.now() + 300_000; // 5 minutes for deep models + web search

    // Wait briefly before first poll so Antigravity finishes queuing the initial prompt
    await new Promise((r) => setTimeout(r, 600));

    while (Date.now() < deadline) {
      if (signal?.aborted) break;

      const st = readTranscriptState();
      if (st.text.length > emittedLen) {
        onDelta(st.text.slice(emittedLen));
        emittedLen = st.text.length;
      }
      if (st.lastTool && st.lastTool !== lastStatusText && emittedLen === 0) {
        lastStatusText = st.lastTool;
        onStatus?.(st.lastTool);
      }

      const pollRes = await fetch(`http://${addr}/product.v1.ConversationService/GetConversation`, {
        method: 'POST',
        signal,
        headers,
        body: JSON.stringify({ conversationId: cid }),
      });

      if (pollRes.ok) {
        const pollData = await pollRes.json();
        const runState = pollData?.conversation?.state?.runState || pollData?.state?.runState;

        if (runState === 'RUN_STATE_RUNNING') {
          sawRunning = true;
        } else if (runState === 'RUN_STATE_IDLE') {
          const elapsed = Date.now() - startMs;
          // Guard against premature IDLE before the conversation actually starts running
          if (!sawRunning && emittedLen === 0 && st.stepCount <= 1 && elapsed < 8000) {
            await new Promise((r) => setTimeout(r, 450));
            continue;
          }

          // Wait up to 3.2s for final transcript flush to hit disk if nothing emitted yet
          let finalState = readTranscriptState();
          for (let retry = 0; retry < 8 && finalState.text.length <= emittedLen && !finalState.errorMsg; retry++) {
            await new Promise((r) => setTimeout(r, 400));
            finalState = readTranscriptState();
          }

          if (finalState.text.length > emittedLen) {
            onDelta(finalState.text.slice(emittedLen));
            emittedLen = finalState.text.length;
          }

          if (emittedLen === 0 && finalState.errorMsg) {
            console.error(`[Folio AI] Antigravity error step (${model}, ${cid}): ${finalState.errorMsg}`);
            throw new Error(`Antigravity (${model}): ${finalState.errorMsg}`);
          }
          break;
        }
      }

      await new Promise((r) => setTimeout(r, 500));
    }

    if (Date.now() >= deadline && emittedLen === 0) {
      timedOut = true;
    }

    if (emittedLen === 0 && !signal?.aborted) {
      const finalDiag = readTranscriptState();
      console.error(
        `[Folio AI] Empty response: model=${model} cid=${cid} elapsed=${Date.now() - startMs}ms sawRunning=${sawRunning} steps=${finalDiag.stepCount} err=${finalDiag.errorMsg || 'none'}`
      );
      if (timedOut) {
        throw new Error(`Antigravity (${model}) timed out after 5 minutes. Try a faster model like Gemini 3.8 Flash or Gemini 4 Neon (Medium).`);
      }
      if (finalDiag.errorMsg) {
        throw new Error(`Antigravity (${model}): ${finalDiag.errorMsg}`);
      }
      throw new Error(
        `Antigravity (${model}) finished without returning text output (steps=${finalDiag.stepCount}, ${((Date.now() - startMs) / 1000).toFixed(1)}s). Try switching models (e.g. Gemini 4 Neon Medium or Gemini 3.8 Flash) or check your Antigravity quota.`
      );
    }
  } finally {
    await cleanup();
  }
}

function streamClaudeCli({ systemPrompt, userMessage, history, model, webSearch = true, signal, onDelta }) {
  const bin = findBin('claude');
  if (!bin) {
    throw new Error('Claude CLI (`claude`) not found on PATH. Switch to Antigravity or another provider in AI Settings.');
  }

  return new Promise((resolve, reject) => {
    const args = ['-p', '--no-session-persistence', '--system-prompt', systemPrompt];
    if (webSearch) {
      args.push('--allowedTools', 'WebSearch,WebFetch');
    } else {
      args.push('--tools', '');
    }
    if (model && !model.includes('/')) {
      args.push('--model', model);
    }

    const proc = spawn(bin, args, {
      env: { ...process.env, PATH: EXTRA_PATH },
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    const onAbort = () => {
      try {
        proc.kill('SIGTERM');
      } catch {
        // ignore
      }
    };
    signal?.addEventListener('abort', onAbort, { once: true });

    let stderr = '';
    proc.stdout.on('data', (chunk) => onDelta(chunk.toString('utf8')));
    proc.stderr.on('data', (chunk) => (stderr += chunk.toString('utf8')));
    proc.on('error', (err) => {
      signal?.removeEventListener('abort', onAbort);
      reject(new Error(`Failed to run claude CLI: ${err.message}`));
    });
    proc.on('close', (code) => {
      signal?.removeEventListener('abort', onAbort);
      if (signal?.aborted) return resolve();
      if (code !== 0) {
        return reject(new Error(stderr.trim() || `claude CLI exited with code ${code}.`));
      }
      resolve();
    });

    proc.stdin.write(formatHistoryPrefix(history) + userMessage);
    proc.stdin.end();
  });
}

function streamSimpleCli(binName, args, { systemPrompt, userMessage, history, signal, onDelta }) {
  const bin = findBin(binName);
  if (!bin) {
    throw new Error(`\`${binName}\` CLI not found on PATH. Install it or switch to Antigravity / Web UI Bridge.`);
  }

  return new Promise((resolve, reject) => {
    const proc = spawn(bin, args, {
      env: { ...process.env, PATH: EXTRA_PATH },
      stdio: ['pipe', 'pipe', 'pipe'],
    });

    const onAbort = () => {
      try {
        proc.kill('SIGTERM');
      } catch {
        // ignore
      }
    };
    signal?.addEventListener('abort', onAbort, { once: true });

    let stderr = '';
    proc.stdout.on('data', (chunk) => onDelta(chunk.toString('utf8')));
    proc.stderr.on('data', (chunk) => (stderr += chunk.toString('utf8')));
    proc.on('error', (err) => {
      signal?.removeEventListener('abort', onAbort);
      reject(new Error(`Failed to run ${binName}: ${err.message}`));
    });
    proc.on('close', (code) => {
      signal?.removeEventListener('abort', onAbort);
      if (signal?.aborted) return resolve();
      if (code !== 0) return reject(new Error(stderr.trim() || `${binName} exited with code ${code}`));
      resolve();
    });

    proc.stdin.write(`${systemPrompt}\n\n---\n\n${formatHistoryPrefix(history)}${userMessage}`);
    proc.stdin.end();
  });
}

async function streamAnthropicApi({ apiKey, model, systemPrompt, userMessage, history, signal, onDelta }) {
  const messages = [
    ...history.slice(-8).map((m) => ({ role: m.role, content: m.content })),
    { role: 'user', content: userMessage },
  ];

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    signal,
    headers: {
      'content-type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({ model, max_tokens: 4096, stream: true, system: systemPrompt, messages }),
  });

  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Anthropic API (${res.status}): ${txt.slice(0, 300)}`);
  }

  await consumeSse(res.body, (data) => {
    if (data.type === 'content_block_delta' && data.delta?.type === 'text_delta' && data.delta.text) {
      onDelta(data.delta.text);
    }
  });
}

async function streamOpenAiCompatible({ baseUrl, apiKey, model, systemPrompt, userMessage, history, signal, onDelta }) {
  const url = `${baseUrl.replace(/\/+$/, '')}/chat/completions`;
  const messages = [
    { role: 'system', content: systemPrompt },
    ...history.slice(-8).map((m) => ({ role: m.role, content: m.content })),
    { role: 'user', content: userMessage },
  ];

  const headers = { 'content-type': 'application/json' };
  if (apiKey) headers.authorization = `Bearer ${apiKey}`;

  const res = await fetch(url, {
    method: 'POST',
    signal,
    headers,
    body: JSON.stringify({ model, stream: true, messages }),
  });

  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`API error (${res.status}): ${txt.slice(0, 300)}`);
  }

  await consumeSse(res.body, (data) => {
    const text = data.choices?.[0]?.delta?.content;
    if (text) onDelta(text);
  });
}

async function streamGeminiApi({ apiKey, model, systemPrompt, userMessage, history, webSearch = true, signal, onDelta }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:streamGenerateContent?alt=sse&key=${encodeURIComponent(apiKey)}`;

  const contents = [
    ...history.slice(-8).map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    })),
    { role: 'user', parts: [{ text: userMessage }] },
  ];

  const payload = {
    systemInstruction: { parts: [{ text: systemPrompt }] },
    contents,
  };
  if (webSearch) {
    payload.tools = [{ google_search: {} }];
  }

  const res = await fetch(url, {
    method: 'POST',
    signal,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Gemini API (${res.status}): ${txt.slice(0, 300)}`);
  }

  await consumeSse(res.body, (data) => {
    const text = data.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('');
    if (text) onDelta(text);
  });
}

async function consumeSse(readable, onEvent) {
  const reader = readable.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() || '';
    for (const line of lines) {
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === '[DONE]') continue;
      try {
        onEvent(JSON.parse(payload));
      } catch {
        // ignore partial non-json frames
      }
    }
  }
}
