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

export async function detectProviders() {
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
      ollamaModels = (data.models || []).map((m) => m.name);
    }
  } catch {
    // Ollama not running locally
  }

  return [
    // === 1. CONSUMER UI SUBSCRIPTION BRIDGES (No API key required!) ===
    {
      id: 'antigravity-bridge',
      name: 'Antigravity (Live Workspace Sync)',
      kind: 'ui-subscription',
      available: true,
      requiresApiKey: false,
      webUrl: null,
      defaultModel: 'Gemini 2.5 Pro',
      models: ['Gemini 2.5 Pro', 'Gemini 2.5 Flash', 'Claude Sonnet 4', 'Claude Opus 4', 'GPT-5'],
      setupHint:
        'Packages your active skills, file path, selection, and compiler errors for Antigravity — Antigravity edits your local .tex file directly and Folio auto-recompiles live.',
    },
    {
      id: 'chatgpt-web',
      name: 'ChatGPT Plus / Pro (Web UI)',
      kind: 'ui-subscription',
      available: true,
      requiresApiKey: false,
      webUrl: 'https://chatgpt.com/',
      defaultModel: 'GPT-5',
      models: ['GPT-5', 'GPT-5 Thinking', 'o3', 'GPT-4.1', 'GPT-4o'],
      setupHint:
        'Use your existing ChatGPT Plus/Pro web subscription with zero API cost: 1-click copies skill-packed context & opens ChatGPT; paste the reply back for instant live diff review.',
    },
    {
      id: 'claude-web',
      name: 'Claude Pro / Max (Web UI)',
      kind: 'ui-subscription',
      available: true,
      requiresApiKey: false,
      webUrl: 'https://claude.ai/new',
      defaultModel: 'Claude Sonnet 4',
      models: ['Claude Opus 4', 'Claude Sonnet 4', 'Claude 3.7 Sonnet', 'Claude 3.5 Haiku'],
      setupHint:
        'Use your existing Claude.ai web subscription with zero API cost: 1-click sends skills + LaTeX context to Claude.ai; paste the reply back for instant live diff review.',
    },
    {
      id: 'gemini-web',
      name: 'Google AI Pro / Gemini (Web UI)',
      kind: 'ui-subscription',
      available: true,
      requiresApiKey: false,
      webUrl: 'https://gemini.google.com/app',
      defaultModel: 'Gemini 2.5 Pro',
      models: ['Gemini 2.5 Pro', 'Gemini 2.5 Flash', 'Deep Research'],
      setupHint:
        'Use your existing Gemini web subscription with zero API cost: 1-click packages skills + LaTeX context; paste the reply back for instant live diff review.',
    },

    // === 2. OAUTH SUBSCRIPTION CLIs (Automated streaming via your subscription) ===
    {
      id: 'codex-cli',
      name: 'ChatGPT Subscription (Codex CLI)',
      kind: 'subscription-cli',
      available: Boolean(codexBin),
      binaryPath: codexBin,
      requiresApiKey: false,
      defaultModel: 'gpt-5',
      models: ['gpt-5', 'o3', 'o4-mini', 'gpt-4.1'],
      setupHint: 'Streams directly inside Folio using your ChatGPT Plus/Pro login (`npm i -g @openai/codex && codex login`).',
    },
    {
      id: 'gemini-cli',
      name: 'Google AI Subscription (Gemini CLI)',
      kind: 'subscription-cli',
      available: Boolean(geminiBin),
      binaryPath: geminiBin,
      requiresApiKey: false,
      defaultModel: 'gemini-2.5-pro',
      models: ['gemini-2.5-pro', 'gemini-2.5-flash'],
      setupHint: 'Streams directly inside Folio using your Google account (`npm i -g @google/gemini-cli`).',
    },
    {
      id: 'claude-cli',
      name: 'Claude Subscription (Claude CLI)',
      kind: 'subscription-cli',
      available: Boolean(claudeBin),
      binaryPath: claudeBin,
      requiresApiKey: false,
      defaultModel: 'sonnet',
      models: ['sonnet', 'opus', 'haiku'],
      setupHint: 'Streams directly inside Folio using your Claude Pro/Max login (`claude`).',
    },

    // === 3. LOCAL PRIVATE MODELS ===
    {
      id: 'ollama',
      name: 'Ollama (Local Private Models)',
      kind: 'local',
      available: ollamaAvailable,
      requiresApiKey: false,
      defaultModel: ollamaModels[0] || 'llama3.2',
      models: ollamaModels.length > 0 ? ollamaModels : ['llama3.2', 'qwen2.5:14b', 'deepseek-r1:14b'],
      defaultBaseUrl: 'http://127.0.0.1:11434/v1',
      setupHint: '100% local private inference via Ollama (http://127.0.0.1:11434).',
    },
    {
      id: 'openai-compatible',
      name: 'LM Studio / Custom OpenAI Endpoint',
      kind: 'local',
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
      available: true,
      requiresApiKey: true,
      hasEnvKey: Boolean(process.env.OPENAI_API_KEY),
      defaultModel: 'gpt-4.1',
      models: ['gpt-4.1', 'gpt-4.1-mini', 'o3-mini', 'gpt-4o'],
      setupHint: 'Direct OpenAI developer API key or OPENAI_API_KEY env var.',
    },
    {
      id: 'anthropic',
      name: 'Anthropic API (API Key)',
      kind: 'api',
      available: true,
      requiresApiKey: true,
      hasEnvKey: Boolean(process.env.ANTHROPIC_API_KEY),
      defaultModel: 'claude-sonnet-4-20250514',
      models: ['claude-sonnet-4-20250514', 'claude-opus-4-20250514', 'claude-3-5-haiku-latest'],
      setupHint: 'Direct Anthropic developer API key or ANTHROPIC_API_KEY env var.',
    },
    {
      id: 'gemini-api',
      name: 'Google Gemini API (API Key)',
      kind: 'api',
      available: true,
      requiresApiKey: true,
      hasEnvKey: Boolean(process.env.GEMINI_API_KEY),
      defaultModel: 'gemini-2.5-pro',
      models: ['gemini-2.5-pro', 'gemini-2.5-flash'],
      setupHint: 'Google AI Studio API key or GEMINI_API_KEY env var.',
    },
    {
      id: 'openrouter',
      name: 'OpenRouter (API Key)',
      kind: 'api',
      available: true,
      requiresApiKey: true,
      hasEnvKey: Boolean(process.env.OPENROUTER_API_KEY),
      defaultModel: 'anthropic/claude-sonnet-4',
      models: ['anthropic/claude-sonnet-4', 'openai/gpt-4.1', 'google/gemini-2.5-pro'],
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

  if (!raw.provider) {
    // Default gracefully to Antigravity / UI subscription bridge or installed subscription CLI
    raw.provider = 'antigravity-bridge';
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

export function buildSystemPrompt(activeSkills, { isDirectDiskAgent = false } = {}) {
  const skillSections = activeSkills.length
    ? activeSkills.map((s) => `### Skill: ${s.name}\n${s.content}`).join('\n\n')
    : 'Write clear, rigorous, human-sounding academic prose.';

  const patchInstructions = isDirectDiskAgent
    ? `You can edit the local file directly on disk (Folio watches the workspace and recompiles the PDF automatically), OR reply with fenced \`latex-patch\` blocks so the user can review and apply them inside Folio:`
    : `When proposing concrete edits to the LaTeX document, output one or more fenced \`latex-patch\` blocks using EXACT verbatim lines from the document so Folio can render an interactive diff and apply them with one click:`;

  return `You are an academic LaTeX co-author assisting inside Folio (a local real-time LaTeX studio).

## Active Writing Skills (Follow Strictly)
${skillSections}

## Editing & Patch Format
${patchInstructions}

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
3. If the user asks for a critique/review without edits, answer concisely in Markdown.`;
}

export function buildUserContextPrompt({
  prompt,
  workspaceDir,
  filePath,
  content,
  selection,
  diagnostics,
  bibKeys,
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

/**
 * Packages a complete, self-contained prompt ready to paste into ChatGPT Web, Claude.ai,
 * Gemini Web, or Antigravity so consumer UI subscriptions work seamlessly with Folio skills & diffs.
 */
export function buildSubscriptionPackage({
  provider,
  prompt,
  workspaceDir,
  filePath,
  content,
  selection,
  diagnostics,
  bibKeys,
  activeSkills = [],
}) {
  const isAntigravity = provider === 'antigravity-bridge';
  const sys = buildSystemPrompt(activeSkills, { isDirectDiskAgent: isAntigravity });
  // For Antigravity (which can read the file directly from disk!), keep the prompt clean if selection exists
  const includeFullDocument = !isAntigravity || !selection?.text;
  const userCtx = buildUserContextPrompt({
    prompt,
    workspaceDir,
    filePath,
    content,
    selection,
    diagnostics,
    bibKeys,
    includeFullDocument,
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
  activeSkills = [],
  overrideProvider,
  overrideModel,
  signal,
  onDelta,
}) {
  const cfg = loadAgentConfig();
  const provider = overrideProvider || cfg.provider;
  const model = overrideModel || cfg.model;

  if (['antigravity-bridge', 'chatgpt-web', 'claude-web', 'gemini-web'].includes(provider)) {
    throw new Error(
      'This provider uses the Web/UI Subscription Bridge. Click "Copy & Open" in the Agent panel, then paste the AI reply into "Paste & Review Diff".'
    );
  }

  const systemPrompt = buildSystemPrompt(activeSkills);
  const userMessage = buildUserContextPrompt({
    prompt,
    workspaceDir,
    filePath,
    content,
    selection,
    diagnostics,
    bibKeys,
  });

  if (provider === 'claude-cli') {
    return streamClaudeCli({ systemPrompt, userMessage, history, model, signal, onDelta });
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
    if (!apiKey) throw new Error('Anthropic API key not configured. Open AI Settings to add a key or switch to a Web/CLI subscription.');
    return streamAnthropicApi({
      apiKey,
      model: model || 'claude-sonnet-4-20250514',
      systemPrompt,
      userMessage,
      history,
      signal,
      onDelta,
    });
  }
  if (provider === 'gemini-api') {
    const apiKey = resolveApiKey(cfg, 'gemini-api');
    if (!apiKey) throw new Error('Google Gemini API key not configured. Open AI Settings to configure it or use Gemini Web UI.');
    return streamGeminiApi({
      apiKey,
      model: model || 'gemini-2.5-pro',
      systemPrompt,
      userMessage,
      history,
      signal,
      onDelta,
    });
  }

  let baseUrl = cfg.baseUrl;
  let apiKey = resolveApiKey(cfg, provider);
  let resolvedModel = model;

  if (provider === 'openai') {
    baseUrl = 'https://api.openai.com/v1';
    resolvedModel = model || 'gpt-4.1';
    if (!apiKey) throw new Error('OpenAI API key not configured. Open AI Settings or switch to ChatGPT Web UI / Codex CLI.');
  } else if (provider === 'openrouter') {
    baseUrl = 'https://openrouter.ai/api/v1';
    resolvedModel = model || 'anthropic/claude-sonnet-4';
    if (!apiKey) throw new Error('OpenRouter API key not configured.');
  } else if (provider === 'ollama') {
    baseUrl = baseUrl || 'http://127.0.0.1:11434/v1';
    resolvedModel = model || 'llama3.2';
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

function streamClaudeCli({ systemPrompt, userMessage, history, model, signal, onDelta }) {
  const bin = findBin('claude');
  if (!bin) {
    throw new Error('Claude CLI (`claude`) not found on PATH. Switch to Claude.ai Web UI or another provider in AI Settings.');
  }

  return new Promise((resolve, reject) => {
    const args = ['-p', '--no-session-persistence', '--tools', '', '--system-prompt', systemPrompt];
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
    throw new Error(`\`${binName}\` CLI not found on PATH. Install it or switch to the Web UI Subscription Bridge in AI Settings.`);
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

async function streamGeminiApi({ apiKey, model, systemPrompt, userMessage, history, signal, onDelta }) {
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

  const res = await fetch(url, {
    method: 'POST',
    signal,
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents,
    }),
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
